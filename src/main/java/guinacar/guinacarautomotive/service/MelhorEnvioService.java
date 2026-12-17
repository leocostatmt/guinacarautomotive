package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.dto.frete.CotacaoFreteRequest;
import guinacar.guinacarautomotive.dto.frete.OpcaoFreteResponse;
import guinacar.guinacarautomotive.exception.RegraNegocioException;
import guinacar.guinacarautomotive.model.Pedido;
import guinacar.guinacarautomotive.model.Produto;
import guinacar.guinacarautomotive.model.StatusPedido;
import guinacar.guinacarautomotive.repository.PedidoRepository;
import guinacar.guinacarautomotive.repository.ProdutoRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
public class MelhorEnvioService {

    private static final Logger log = LoggerFactory.getLogger(MelhorEnvioService.class);
    private static final BigDecimal FRETE_GRATIS_LIMITE = new BigDecimal("300.00");

    private final ProdutoRepository produtoRepository;
    private final PedidoRepository pedidoRepository;
    private final PromocaoService promocaoService;
    private final EmailService emailService;
    private final RestClient restClient;

    private final String token;
    private final boolean sandbox;
    private final String originCep;
    private final String userAgent;
    private final String webhookSecret;

    public MelhorEnvioService(
            ProdutoRepository produtoRepository,
            PedidoRepository pedidoRepository,
            PromocaoService promocaoService,
            EmailService emailService,
            @Value("${app.melhorenvio.token:}") String token,
            @Value("${app.melhorenvio.sandbox:true}") boolean sandbox,
            @Value("${app.melhorenvio.origin-cep:06445060}") String originCep,
            @Value("${app.melhorenvio.user-agent:GuinaCar Automotive (guinacarautomotive@guinacar.com.br)}") String userAgent,
            @Value("${app.melhorenvio.webhook-secret:}") String webhookSecret
    ) {
        this.produtoRepository = produtoRepository;
        this.pedidoRepository = pedidoRepository;
        this.promocaoService = promocaoService;
        this.emailService = emailService;
        this.token = token != null ? token.trim() : "";
        this.sandbox = sandbox;
        this.originCep = originCep != null ? originCep.replaceAll("\\D", "") : "06417010";
        this.userAgent = userAgent;
        this.webhookSecret = webhookSecret != null ? webhookSecret.trim() : "";
        this.restClient = RestClient.builder().build();
        if (!this.token.isBlank() && this.webhookSecret.isBlank()) {
            log.warn("[SEGURANÇA] MELHORENVIO_TOKEN está ativo sem MELHORENVIO_WEBHOOK_SECRET configurado. "
                    + "Configure o segredo HMAC para autenticar webhooks de rastreamento.");
        }
    }

    public boolean isIntegracaoAtiva() {
        return !token.isBlank();
    }

    @Transactional(readOnly = true)
    public List<OpcaoFreteResponse> cotarFrete(CotacaoFreteRequest request) {
        String cepLimpo = limparCep(request.cepDestino());
        if (cepLimpo.length() != 8) {
            throw new RegraNegocioException("Informe um CEP de destino válido com 8 dígitos");
        }

        Map<String, Integer> quantidades = new LinkedHashMap<>();
        for (CotacaoFreteRequest.ItemFreteRequest item : request.itens()) {
            if (item == null || item.produtoSlug() == null || item.produtoSlug().isBlank()) continue;
            int qtd = item.quantidade() != null && item.quantidade() > 0 ? item.quantidade() : 1;
            quantidades.merge(item.produtoSlug().trim(), qtd, Integer::sum);
        }
        if (quantidades.isEmpty()) {
            throw new RegraNegocioException("Nenhum item válido informado para cotação");
        }

        return cotarPorMapa(cepLimpo, quantidades, null);
    }

    @Transactional(readOnly = true)
    public OpcaoFreteResponse resolverFreteParaPedido(
            String cepDestino,
            String tipoEntregaRaw,
            String servicoFreteId,
            Map<String, Integer> quantidadesPorSlug,
            BigDecimal subtotal
    ) {
        if ("RETIRADA".equalsIgnoreCase(tipoEntregaRaw) || "RETIRADA".equalsIgnoreCase(servicoFreteId)) {
            return criarOpcaoRetirada(!isIntegracaoAtiva());
        }

        String cepLimpo = limparCep(cepDestino);
        if (cepLimpo.length() != 8) {
            throw new RegraNegocioException("Informe um CEP válido com 8 dígitos para calcular o frete");
        }

        List<OpcaoFreteResponse> opcoes = cotarPorMapa(cepLimpo, quantidadesPorSlug, subtotal);

        if (servicoFreteId != null && !servicoFreteId.isBlank()) {
            Optional<OpcaoFreteResponse> exata = opcoes.stream()
                    .filter(o -> o.id().equalsIgnoreCase(servicoFreteId.trim())
                            || o.codigoServico().equalsIgnoreCase(servicoFreteId.trim()))
                    .findFirst();
            if (exata.isPresent()) {
                return exata.get();
            }
        }

        if ("EXPRESSA".equalsIgnoreCase(tipoEntregaRaw)) {
            return opcoes.stream()
                    .filter(o -> "EXPRESSA".equalsIgnoreCase(o.tipoEntrega()))
                    .findFirst()
                    .orElse(opcoes.get(0));
        }

        return opcoes.stream()
                .filter(o -> "PADRAO".equalsIgnoreCase(o.tipoEntrega()))
                .findFirst()
                .orElse(opcoes.get(0));
    }

    private List<OpcaoFreteResponse> cotarPorMapa(
            String cepDestino,
            Map<String, Integer> quantidadesPorSlug,
            BigDecimal subtotalInformado
    ) {
        Map<Long, PromocaoService.PromocaoAplicada> promosAtivas = promocaoService.resolverPromocoesAtivas();
        List<Map<String, Object>> productsPayload = new ArrayList<>();

        BigDecimal pesoTotalKg = BigDecimal.ZERO;
        BigDecimal subtotalCalculado = BigDecimal.ZERO;

        for (Map.Entry<String, Integer> entry : quantidadesPorSlug.entrySet()) {
            String slug = entry.getKey();
            int qtd = entry.getValue();
            Optional<Produto> prodOpt = produtoRepository.findBySlug(slug);

            BigDecimal peso = new BigDecimal("1.000");
            int altura = 15;
            int largura = 20;
            int comprimento = 25;
            BigDecimal precoUnitario = new BigDecimal("100.00");

            if (prodOpt.isPresent()) {
                Produto p = prodOpt.get();
                if (p.getPesoKg() != null && p.getPesoKg().compareTo(BigDecimal.ZERO) > 0) {
                    peso = p.getPesoKg();
                }
                if (p.getAlturaCm() != null && p.getAlturaCm() > 0) altura = p.getAlturaCm();
                if (p.getLarguraCm() != null && p.getLarguraCm() > 0) largura = p.getLarguraCm();
                if (p.getComprimentoCm() != null && p.getComprimentoCm() > 0) comprimento = p.getComprimentoCm();
                PromocaoService.PromocaoAplicada promo = promosAtivas.get(p.getId());
                precoUnitario = promo != null ? promo.precoFinal() : p.getPrice();
            }

            pesoTotalKg = pesoTotalKg.add(peso.multiply(BigDecimal.valueOf(qtd)));
            subtotalCalculado = subtotalCalculado.add(precoUnitario.multiply(BigDecimal.valueOf(qtd)));

            Map<String, Object> itemMap = new LinkedHashMap<>();
            itemMap.put("id", slug);
            itemMap.put("width", largura);
            itemMap.put("height", altura);
            itemMap.put("length", comprimento);
            itemMap.put("weight", peso);
            itemMap.put("insurance_value", precoUnitario.setScale(2, RoundingMode.HALF_UP));
            itemMap.put("quantity", qtd);
            productsPayload.add(itemMap);
        }

        BigDecimal subtotalBase = subtotalInformado != null ? subtotalInformado : subtotalCalculado;
        List<OpcaoFreteResponse> opcoes = new ArrayList<>();

        if (isIntegracaoAtiva()) {
            List<OpcaoFreteResponse> reais = consultarApiMelhorEnvio(cepDestino, productsPayload, subtotalBase);
            if (!reais.isEmpty()) {
                opcoes.addAll(reais);
                opcoes.add(criarOpcaoRetirada(false));
                return opcoes;
            }
        }

        // Fallback inteligente por região do CEP + peso real quando o token ainda não foi configurado
        opcoes.addAll(calcularCotacaoSimulada(cepDestino, pesoTotalKg, subtotalBase));
        opcoes.add(criarOpcaoRetirada(true));
        return opcoes;
    }

    private List<OpcaoFreteResponse> consultarApiMelhorEnvio(
            String cepDestino,
            List<Map<String, Object>> productsPayload,
            BigDecimal subtotalBase
    ) {
        String baseUrl = sandbox
                ? "https://sandbox.melhorenvio.com.br"
                : "https://melhorenvio.com.br";

        Map<String, Object> body = Map.of(
                "from", Map.of("postal_code", originCep),
                "to", Map.of("postal_code", cepDestino),
                "products", productsPayload,
                "options", Map.of("receipt", false, "own_hand", false)
        );

        try {
            List<Map<String, Object>> responseList = restClient.post()
                    .uri(baseUrl + "/api/v2/me/shipment/calculate")
                    .header("Authorization", "Bearer " + token)
                    .header("User-Agent", userAgent)
                    .accept(MediaType.APPLICATION_JSON)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {});

            if (responseList == null || responseList.isEmpty()) {
                return List.of();
            }

            List<OpcaoFreteResponse> resultados = new ArrayList<>();
            for (Map<String, Object> row : responseList) {
                if (row == null || row.get("error") != null) continue;

                Object rawPrice = row.get("custom_price") != null ? row.get("custom_price") : row.get("price");
                if (rawPrice == null) continue;

                BigDecimal preco;
                try {
                    preco = new BigDecimal(String.valueOf(rawPrice)).setScale(2, RoundingMode.HALF_UP);
                } catch (NumberFormatException e) {
                    continue;
                }

                String serviceId = String.valueOf(row.get("id"));
                String nomeServico = String.valueOf(row.getOrDefault("name", "Envio"));
                int prazo = parseIntSafe(row.get("custom_delivery_time"),
                        parseIntSafe(row.get("delivery_time"), 5));

                String transportadora = "Melhor Envio";
                String logoUrl = null;
                Object companyObj = row.get("company");
                if (companyObj instanceof Map<?, ?> company) {
                    if (company.get("name") != null) transportadora = String.valueOf(company.get("name"));
                    if (company.get("picture") != null) logoUrl = String.valueOf(company.get("picture"));
                }

                boolean isExpresso = prazo <= 2
                        || nomeServico.toUpperCase().contains("SEDEX")
                        || nomeServico.toUpperCase().contains("EXPRESS")
                        || nomeServico.toUpperCase().contains(".COM");

                String tipoEntrega = isExpresso ? "EXPRESSA" : "PADRAO";
                String prazoTexto = prazo <= 1
                        ? "1 dia útil"
                        : prazo + " dias úteis";

                resultados.add(new OpcaoFreteResponse(
                        "ME-" + serviceId,
                        serviceId,
                        transportadora + " · " + nomeServico,
                        transportadora,
                        logoUrl,
                        preco,
                        prazo,
                        prazoTexto,
                        tipoEntrega,
                        false
                ));
            }

            resultados.sort(Comparator.comparing(OpcaoFreteResponse::valor));

            // Aplica frete grátis na opção mais econômica padrão se subtotal >= R$ 300,00
            if (subtotalBase.compareTo(FRETE_GRATIS_LIMITE) >= 0 && !resultados.isEmpty()) {
                for (int i = 0; i < resultados.size(); i++) {
                    OpcaoFreteResponse opt = resultados.get(i);
                    if ("PADRAO".equals(opt.tipoEntrega())) {
                        resultados.set(i, new OpcaoFreteResponse(
                                opt.id(), opt.codigoServico(), opt.nome() + " (Frete Grátis)",
                                opt.transportadora(), opt.logoUrl(), BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP),
                                opt.prazoDiasUteis(), opt.prazoTexto(), opt.tipoEntrega(), false
                        ));
                        break;
                    }
                }
            }

            return resultados.stream().limit(5).toList();
        } catch (Exception e) {
            log.warn("Falha ao consultar API do Melhor Envio (usando fallback local): {}", e.getMessage());
            return List.of();
        }
    }

    private List<OpcaoFreteResponse> calcularCotacaoSimulada(
            String cepDestino,
            BigDecimal pesoTotalKg,
            BigDecimal subtotal
    ) {
        int regiao = Character.getNumericValue(cepDestino.charAt(0));
        // Fator de distância saindo de Barueri/SP (CEP 06xxx)
        double fatorDistancia;
        int prazoBasePac;
        int prazoBaseSedex;

        if (regiao == 0) { // Grande SP
            fatorDistancia = 0.85;
            prazoBasePac = 3;
            prazoBaseSedex = 1;
        } else if (regiao == 1) { // Interior SP
            fatorDistancia = 1.0;
            prazoBasePac = 4;
            prazoBaseSedex = 2;
        } else if (regiao == 2 || regiao == 3) { // RJ, ES, MG
            fatorDistancia = 1.18;
            prazoBasePac = 5;
            prazoBaseSedex = 2;
        } else if (regiao >= 7 && regiao <= 9) { // Sul e Centro-Oeste
            fatorDistancia = 1.28;
            prazoBasePac = 6;
            prazoBaseSedex = 3;
        } else { // Norte e Nordeste (4, 5, 6)
            fatorDistancia = 1.55;
            prazoBasePac = 9;
            prazoBaseSedex = 4;
        }

        double peso = Math.max(pesoTotalKg.doubleValue(), 0.5);
        double adicionalPeso = Math.max(0, peso - 1.0) * 3.80;

        BigDecimal valorPacBruto = BigDecimal.valueOf((18.90 + adicionalPeso) * fatorDistancia)
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal valorPac = subtotal.compareTo(FRETE_GRATIS_LIMITE) >= 0
                ? BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP)
                : valorPacBruto;

        BigDecimal valorJadlog = BigDecimal.valueOf((21.50 + adicionalPeso * 0.9) * fatorDistancia)
                .setScale(2, RoundingMode.HALF_UP);

        BigDecimal valorSedex = BigDecimal.valueOf((32.90 + adicionalPeso * 1.45) * fatorDistancia)
                .setScale(2, RoundingMode.HALF_UP);

        return List.of(
                new OpcaoFreteResponse(
                        "SIM-PAC", "1",
                        subtotal.compareTo(FRETE_GRATIS_LIMITE) >= 0
                                ? "Correios · PAC (Frete Grátis)"
                                : "Correios · PAC",
                        "Correios", null,
                        valorPac, prazoBasePac,
                        prazoBasePac + " a " + (prazoBasePac + 2) + " dias úteis",
                        "PADRAO", true
                ),
                new OpcaoFreteResponse(
                        "SIM-JADLOG", "3",
                        "Jadlog · .Package",
                        "Jadlog", null,
                        valorJadlog, Math.max(2, prazoBasePac - 1),
                        Math.max(2, prazoBasePac - 1) + " a " + (prazoBasePac + 1) + " dias úteis",
                        "PADRAO", true
                ),
                new OpcaoFreteResponse(
                        "SIM-SEDEX", "2",
                        "Correios · SEDEX Expresso",
                        "Correios", null,
                        valorSedex, prazoBaseSedex,
                        prazoBaseSedex == 1 ? "1 a 2 dias úteis" : prazoBaseSedex + " a " + (prazoBaseSedex + 1) + " dias úteis",
                        "EXPRESSA", true
                )
        );
    }

    private OpcaoFreteResponse criarOpcaoRetirada(boolean simulado) {
        return new OpcaoFreteResponse(
                "RETIRADA",
                "RETIRADA",
                "Retirar na Loja · Barueri/SP",
                "GuinaCar Loja Física",
                null,
                BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP),
                0,
                "Pronto para retirada em até 2 horas úteis",
                "RETIRADA",
                simulado
        );
    }

    /**
     * Recebe eventos de rastreamento do Melhor Envio (order.posted, order.delivered, etc.)
     * e atualiza o pedido automaticamente.
     */
    @Transactional
    public void processarWebhook(String assinaturaHeader, String rawBody, Map<String, Object> payload) {
        if (!webhookSecret.isBlank()) {
            if (!validarAssinaturaHmac(assinaturaHeader, rawBody, webhookSecret)) {
                throw new RegraNegocioException("Assinatura de webhook Melhor Envio inválida");
            }
        }

        if (payload == null) return;
        String event = payload.get("event") != null ? String.valueOf(payload.get("event")).toLowerCase() : "";
        Object dataObj = payload.get("data");
        if (!(dataObj instanceof Map<?, ?> data)) {
            return;
        }

        String meOrderId = data.get("id") != null ? String.valueOf(data.get("id")) : null;
        String tracking = data.get("tracking") != null ? String.valueOf(data.get("tracking")) : null;

        Optional<Pedido> pedidoOpt = Optional.empty();
        if (meOrderId != null && !meOrderId.isBlank()) {
            pedidoOpt = pedidoRepository.findByMelhorEnvioOrderId(meOrderId);
        }
        if (pedidoOpt.isEmpty() && tracking != null && !tracking.isBlank()) {
            pedidoOpt = pedidoRepository.findByCodigoRastreioIgnoreCase(tracking);
        }

        if (pedidoOpt.isEmpty()) {
            log.info("Webhook Melhor Envio evento '{}' recebido sem pedido vinculado (meOrderId={}, tracking={})",
                    event, meOrderId, tracking);
            return;
        }

        Pedido pedido = pedidoOpt.get();
        if (tracking != null && !tracking.isBlank()) {
            pedido.setCodigoRastreio(tracking.trim().toUpperCase());
        }

        StatusPedido statusAntes = pedido.getStatus();
        if (event.contains("posted") || event.contains("released")) {
            if (pedido.getStatus() != StatusPedido.ENTREGUE && pedido.getStatus() != StatusPedido.CANCELADO) {
                pedido.setStatus(StatusPedido.ENVIADO);
                if (pedido.getEnviadoEm() == null) {
                    pedido.setEnviadoEm(LocalDateTime.now());
                }
            }
        } else if (event.contains("delivered")) {
            if (pedido.getStatus() != StatusPedido.CANCELADO) {
                pedido.setStatus(StatusPedido.ENTREGUE);
                if (pedido.getEnviadoEm() == null) {
                    pedido.setEnviadoEm(LocalDateTime.now());
                }
                pedido.setEntregueEm(LocalDateTime.now());
            }
        }

        Pedido salvo = pedidoRepository.save(pedido);
        if (salvo.getStatus() == StatusPedido.ENVIADO && statusAntes != StatusPedido.ENVIADO) {
            emailService.enviarEmailPedidoEnviado(salvo);
        } else if (salvo.getStatus() == StatusPedido.ENTREGUE && statusAntes != StatusPedido.ENTREGUE) {
            emailService.enviarEmailPedidoEntregue(salvo);
        }
        log.info("Pedido #{} atualizado via webhook Melhor Envio (evento={})", pedido.getId(), event);
    }

    private boolean validarAssinaturaHmac(String signatureHeader, String body, String secret) {
        if (signatureHeader == null || signatureHeader.isBlank() || body == null) {
            return false;
        }
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] digest = mac.doFinal(body.getBytes(StandardCharsets.UTF_8));
            String expectedBase64 = Base64.getEncoder().encodeToString(digest);
            StringBuilder hex = new StringBuilder();
            for (byte b : digest) {
                hex.append(String.format("%02x", b));
            }
            byte[] providedBytes = signatureHeader.trim().getBytes(StandardCharsets.UTF_8);
            byte[] providedLowerBytes = signatureHeader.trim().toLowerCase().getBytes(StandardCharsets.UTF_8);
            return MessageDigest.isEqual(providedBytes, expectedBase64.getBytes(StandardCharsets.UTF_8))
                    || MessageDigest.isEqual(providedLowerBytes, hex.toString().getBytes(StandardCharsets.UTF_8));
        } catch (Exception e) {
            return false;
        }
    }

    private String limparCep(String cep) {
        return cep != null ? cep.replaceAll("\\D", "") : "";
    }

    private int parseIntSafe(Object value, int fallback) {
        if (value == null) return fallback;
        try {
            return Integer.parseInt(String.valueOf(value).trim());
        } catch (NumberFormatException e) {
            return fallback;
        }
    }
}
