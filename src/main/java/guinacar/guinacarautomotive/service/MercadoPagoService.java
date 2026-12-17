package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.dto.pagamento.PagamentoConfigResponse;
import guinacar.guinacarautomotive.dto.pedido.PagamentoRequest;
import guinacar.guinacarautomotive.exception.RegraNegocioException;
import guinacar.guinacarautomotive.model.FormaPagamento;
import guinacar.guinacarautomotive.model.ItemPedido;
import guinacar.guinacarautomotive.model.Pedido;
import guinacar.guinacarautomotive.model.StatusPagamento;
import guinacar.guinacarautomotive.model.StatusPedido;
import guinacar.guinacarautomotive.model.Usuario;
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
import org.springframework.web.client.RestClientResponseException;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;

@Service
public class MercadoPagoService {

    private static final Logger log = LoggerFactory.getLogger(MercadoPagoService.class);
    private static final String MP_BASE_URL = "https://api.mercadopago.com";
    private static final DateTimeFormatter MP_ISO_OFFSET =
            DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss.SSSXXX");

    private final PedidoRepository pedidoRepository;
    private final ProdutoRepository produtoRepository;
    private final CupomService cupomService;
    private final EmailService emailService;
    private final PedidoEventoService pedidoEventoService;
    private final NotificacaoService notificacaoService;
    private final RestClient restClient;

    private final String accessToken;
    private final String publicKey;
    private final String webhookSecret;
    private final String notificationUrl;
    private final boolean allowSimulatedConfirmation;

    public MercadoPagoService(
            PedidoRepository pedidoRepository,
            ProdutoRepository produtoRepository,
            CupomService cupomService,
            EmailService emailService,
            PedidoEventoService pedidoEventoService,
            NotificacaoService notificacaoService,
            @Value("${app.mercadopago.access-token:}") String accessToken,
            @Value("${app.mercadopago.public-key:}") String publicKey,
            @Value("${app.mercadopago.webhook-secret:}") String webhookSecret,
            @Value("${app.mercadopago.notification-url:}") String notificationUrl,
            @Value("${app.payments.allow-simulated-confirmation:true}") boolean allowSimulatedConfirmation
    ) {
        this.pedidoRepository = pedidoRepository;
        this.produtoRepository = produtoRepository;
        this.cupomService = cupomService;
        this.emailService = emailService;
        this.pedidoEventoService = pedidoEventoService;
        this.notificacaoService = notificacaoService;
        this.accessToken = accessToken != null ? accessToken.trim() : "";
        this.publicKey = publicKey != null ? publicKey.trim() : "";
        this.webhookSecret = webhookSecret != null ? webhookSecret.trim() : "";
        this.notificationUrl = notificationUrl != null ? notificationUrl.trim() : "";
        this.allowSimulatedConfirmation = allowSimulatedConfirmation;
        this.restClient = RestClient.builder().baseUrl(MP_BASE_URL).build();
        if (!this.accessToken.isBlank() && this.webhookSecret.isBlank()) {
            log.warn("[SEGURANÇA] MERCADOPAGO_ACCESS_TOKEN está ativo sem MERCADOPAGO_WEBHOOK_SECRET configurado. "
                    + "Configure o segredo de webhook para validação HMAC-SHA256 das notificações.");
        }
    }

    public boolean isAtivo() {
        return !accessToken.isBlank();
    }

    public boolean isConfirmacaoSimuladaPermitida() {
        return !isAtivo() && allowSimulatedConfirmation;
    }

    public PagamentoConfigResponse obterConfigPublica() {
        boolean ativo = isAtivo();
        return new PagamentoConfigResponse(
                ativo ? "MERCADO_PAGO" : "SIMULADO",
                ativo ? publicKey : "",
                ativo,
                isConfirmacaoSimuladaPermitida()
        );
    }

    /**
     * Cria a cobrança real no Mercado Pago (PIX, Cartão de Crédito tokenizado ou Boleto)
     * e preenche os campos de retorno no Pedido.
     */
    public void processarCobranca(
            Pedido pedido,
            Usuario usuario,
            PagamentoRequest pagamento,
            BigDecimal totalFinal
    ) {
        if (!isAtivo()) {
            throw new RegraNegocioException("Gateway Mercado Pago não configurado");
        }

        FormaPagamento forma = pedido.getFormaPagamento();
        String cpf = resolverCpfPagador(pagamento, usuario);
        String[] nomePartes = separarNome(usuario.getNome());

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("transaction_amount", totalFinal.setScale(2, RoundingMode.HALF_UP));
        body.put("description", "GuinaCar Autopeças - Pedido " + pedido.getCodigoTransacao());
        body.put("external_reference", String.valueOf(pedido.getId()));

        if (!notificationUrl.isBlank()) {
            body.put("notification_url", notificationUrl);
        }

        Map<String, Object> payer = new LinkedHashMap<>();
        payer.put("email", usuario.getEmail());
        payer.put("first_name", nomePartes[0]);
        payer.put("last_name", nomePartes[1]);
        if (cpf.length() == 11) {
            payer.put("identification", Map.of("type", "CPF", "number", cpf));
        } else if (cpf.length() == 14) {
            payer.put("identification", Map.of("type", "CNPJ", "number", cpf));
        }

        switch (forma) {
            case PIX -> {
                body.put("payment_method_id", "pix");
                OffsetDateTime expiraOffset = OffsetDateTime.now(ZoneOffset.ofHours(-3)).plusMinutes(30);
                body.put("date_of_expiration", expiraOffset.format(MP_ISO_OFFSET));
                body.put("payer", payer);
                pedido.setParcelas(1);
                pedido.setPagamentoExpiraEm(LocalDateTime.now().plusMinutes(30));
            }
            case CARTAO_CREDITO -> {
                if (pagamento == null || isBlank(pagamento.getCardToken())) {
                    throw new RegraNegocioException(
                            "Token do cartão ausente. Atualize a página e tente novamente com um cartão válido.");
                }
                int parcelas = pagamento.getParcelas() != null ? pagamento.getParcelas() : 1;
                if (parcelas < 1 || parcelas > 12) {
                    throw new RegraNegocioException("Número de parcelas inválido (1 a 12x)");
                }
                body.put("token", pagamento.getCardToken().trim());
                body.put("installments", parcelas);
                if (!isBlank(pagamento.getPaymentMethodId())) {
                    body.put("payment_method_id", pagamento.getPaymentMethodId().trim());
                }
                if (!isBlank(pagamento.getIssuerId())) {
                    try {
                        body.put("issuer_id", Long.parseLong(pagamento.getIssuerId().trim()));
                    } catch (NumberFormatException ignored) {
                        body.put("issuer_id", pagamento.getIssuerId().trim());
                    }
                }
                body.put("payer", payer);
                pedido.setParcelas(parcelas);
            }
            case BOLETO -> {
                if (cpf.length() != 11 && cpf.length() != 14) {
                    throw new RegraNegocioException("Informe um CPF ou CNPJ válido para emissão do boleto registrado");
                }
                body.put("payment_method_id", "bolbradesco");
                OffsetDateTime expiraOffset = OffsetDateTime.now(ZoneOffset.ofHours(-3)).plusDays(3);
                body.put("date_of_expiration", expiraOffset.format(MP_ISO_OFFSET));

                Map<String, Object> address = new LinkedHashMap<>();
                address.put("zip_code", pedido.getCep() != null ? pedido.getCep() : "06417010");
                address.put("street_name", !isBlank(pedido.getLogradouro()) ? pedido.getLogradouro() : "Rua Principal");
                address.put("street_number", !isBlank(pedido.getNumero()) ? pedido.getNumero() : "S/N");
                address.put("neighborhood", !isBlank(pedido.getBairro()) ? pedido.getBairro() : "Centro");
                address.put("city", !isBlank(pedido.getCidade()) ? pedido.getCidade() : "Barueri");
                address.put("federal_unit", !isBlank(pedido.getEstado()) ? pedido.getEstado() : "SP");
                payer.put("address", address);
                body.put("payer", payer);

                pedido.setParcelas(1);
                pedido.setPagamentoExpiraEm(LocalDateTime.now().plusDays(3));
            }
            default -> throw new RegraNegocioException("Esta forma de pagamento é exclusiva para vendas presenciais no balcão.");
        }

        Map<String, Object> mpResponse = criarPagamentoApi(body, "gc-" + pedido.getId() + "-" + pedido.getCodigoTransacao());
        aplicarRespostaMercadoPago(pedido, mpResponse, forma);
    }

    private Map<String, Object> criarPagamentoApi(Map<String, Object> body, String idempotencyKey) {
        try {
            Map<String, Object> resp = restClient.post()
                    .uri("/v1/payments")
                    .header("Authorization", "Bearer " + accessToken)
                    .header("X-Idempotency-Key", idempotencyKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .accept(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {});

            if (resp == null || resp.get("id") == null) {
                throw new RegraNegocioException("Resposta inesperada do Mercado Pago. Tente novamente.");
            }
            return resp;
        } catch (RestClientResponseException ex) {
            log.error("Erro HTTP {} ao criar pagamento no Mercado Pago: {}", ex.getStatusCode(), ex.getResponseBodyAsString());
            throw new RegraNegocioException(
                    "Não foi possível processar o pagamento no Mercado Pago. Verifique os dados informados e tente novamente.");
        } catch (RegraNegocioException ex) {
            throw ex;
        } catch (Exception ex) {
            log.error("Falha de comunicação com o Mercado Pago: {}", ex.getMessage());
            throw new RegraNegocioException("Instabilidade ao conectar com o Mercado Pago. Tente novamente em instantes.");
        }
    }

    private void aplicarRespostaMercadoPago(Pedido pedido, Map<String, Object> resp, FormaPagamento forma) {
        String paymentId = String.valueOf(resp.get("id"));
        String status = resp.get("status") != null ? String.valueOf(resp.get("status")).toLowerCase() : "pending";
        String statusDetail = resp.get("status_detail") != null ? String.valueOf(resp.get("status_detail")) : "";

        pedido.setGatewayPagamento("MERCADO_PAGO");
        pedido.setGatewayPaymentId(paymentId);

        if (forma == FormaPagamento.CARTAO_CREDITO) {
            if ("rejected".equals(status) || "cancelled".equals(status)) {
                throw new RegraNegocioException(traduzirMotivoRecusa(statusDetail));
            }

            if (resp.get("payment_method_id") != null) {
                pedido.setBandeiraCartao(formatarBandeira(String.valueOf(resp.get("payment_method_id"))));
            }
            Object cardObj = resp.get("card");
            if (cardObj instanceof Map<?, ?> card && card.get("last_four_digits") != null) {
                pedido.setUltimosDigitosCartao(String.valueOf(card.get("last_four_digits")));
            }

            if ("approved".equals(status)) {
                pedido.setStatusPagamento(StatusPagamento.APROVADO);
                pedido.setStatus(StatusPedido.CONFIRMADO);
                pedido.setPagoEm(LocalDateTime.now());
            } else {
                pedido.setStatusPagamento(StatusPagamento.PENDENTE);
                pedido.setStatus(StatusPedido.AGUARDANDO_PAGAMENTO);
            }
            return;
        }

        if (forma == FormaPagamento.PIX) {
            pedido.setStatusPagamento(StatusPagamento.PENDENTE);
            pedido.setStatus(StatusPedido.AGUARDANDO_PAGAMENTO);

            Object poiObj = resp.get("point_of_interaction");
            if (poiObj instanceof Map<?, ?> poi && poi.get("transaction_data") instanceof Map<?, ?> txData) {
                if (txData.get("qr_code") != null) {
                    pedido.setCodigoPix(String.valueOf(txData.get("qr_code")));
                }
                if (txData.get("qr_code_base64") != null) {
                    pedido.setPixQrCodeBase64(String.valueOf(txData.get("qr_code_base64")));
                }
            }
            return;
        }

        if (forma == FormaPagamento.BOLETO) {
            pedido.setStatusPagamento(StatusPagamento.PENDENTE);
            pedido.setStatus(StatusPedido.AGUARDANDO_PAGAMENTO);

            Object barcodeObj = resp.get("barcode");
            if (barcodeObj instanceof Map<?, ?> barcode && barcode.get("content") != null) {
                pedido.setLinhaDigitavelBoleto(String.valueOf(barcode.get("content")));
            }
            Object txDetailsObj = resp.get("transaction_details");
            if (txDetailsObj instanceof Map<?, ?> txDetails && txDetails.get("external_resource_url") != null) {
                pedido.setBoletoUrl(String.valueOf(txDetails.get("external_resource_url")));
            }
        }
    }

    /**
     * Recebe notificação webhook do Mercado Pago, valida assinatura HMAC-SHA256 (quando configurada),
     * consulta o status oficial do pagamento na API do MP e atualiza o pedido.
     */
    @Transactional
    public void processarWebhook(String xSignature, String xRequestId, String dataId) {
        if (!isAtivo()) {
            log.info("Webhook Mercado Pago ignorado: access-token não configurado");
            return;
        }
        if (isBlank(dataId) || !dataId.trim().matches("^[a-zA-Z0-9_-]{1,64}$")) {
            return;
        }

        if (!webhookSecret.isBlank()) {
            if (!validarAssinaturaMercadoPago(xSignature, xRequestId, dataId, webhookSecret)) {
                throw new RegraNegocioException("Assinatura de webhook Mercado Pago inválida");
            }
        }

        Map<String, Object> payment;
        try {
            payment = restClient.get()
                    .uri("/v1/payments/{id}", dataId.trim())
                    .header("Authorization", "Bearer " + accessToken)
                    .accept(MediaType.APPLICATION_JSON)
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {});
        } catch (Exception ex) {
            log.warn("Falha ao consultar pagamento {} no Mercado Pago via webhook: {}", dataId, ex.getMessage());
            return;
        }

        if (payment == null) return;

        String paymentId = String.valueOf(payment.getOrDefault("id", dataId));
        String status = payment.get("status") != null ? String.valueOf(payment.get("status")).toLowerCase() : "";
        String externalRef = payment.get("external_reference") != null ? String.valueOf(payment.get("external_reference")) : null;

        Optional<Pedido> pedidoOpt = pedidoRepository.findByGatewayPaymentId(paymentId);
        if (pedidoOpt.isEmpty() && !isBlank(externalRef)) {
            try {
                pedidoOpt = pedidoRepository.findWithDetailsById(Long.parseLong(externalRef.trim()));
            } catch (NumberFormatException ignored) {
                // external_reference não numérico
            }
        }

        if (pedidoOpt.isEmpty()) {
            log.info("Webhook Mercado Pago paymentId={} sem pedido correspondente", paymentId);
            return;
        }

        Pedido pedido = pedidoOpt.get();
        pedido.setGatewayPagamento("MERCADO_PAGO");
        pedido.setGatewayPaymentId(paymentId);

        if ("approved".equals(status)) {
            boolean recemAprovado = pedido.getStatusPagamento() != StatusPagamento.APROVADO;
            if (recemAprovado) {
                pedido.setStatusPagamento(StatusPagamento.APROVADO);
                pedido.setPagoEm(LocalDateTime.now());
            }
            if (pedido.getStatus() == StatusPedido.AGUARDANDO_PAGAMENTO) {
                pedido.setStatus(StatusPedido.CONFIRMADO);
            }
            Pedido salvo = pedidoRepository.save(pedido);
            if (recemAprovado) {
                emailService.enviarEmailPagamentoAprovado(salvo);
                String numPedido = String.format("#%04d", salvo.getId());
                pedidoEventoService.registrar(salvo, StatusPedido.CONFIRMADO, "Pagamento aprovado",
                        "Pagamento confirmado automaticamente via Mercado Pago.");
                notificacaoService.notificarStatusPedido(salvo, "Pagamento aprovado — Pedido " + numPedido,
                        "Confirmamos seu pagamento! Seu pedido já entrou na fila de preparação.");
            }
            log.info("Pedido #{} aprovado automaticamente via webhook Mercado Pago (paymentId={})", pedido.getId(), paymentId);
        } else if ("rejected".equals(status) || "cancelled".equals(status)
                || "refunded".equals(status) || "charged_back".equals(status)) {
            boolean jaCancelado = pedido.getStatus() == StatusPedido.CANCELADO;
            pedido.setStatusPagamento(
                    ("refunded".equals(status) || "charged_back".equals(status))
                            ? StatusPagamento.ESTORNADO
                            : StatusPagamento.RECUSADO
            );
            if (!jaCancelado && pedido.getStatus() != StatusPedido.ENVIADO && pedido.getStatus() != StatusPedido.ENTREGUE) {
                pedido.setStatus(StatusPedido.CANCELADO);
                pedido.setCanceladoPor("SISTEMA");
                pedido.setCanceladoEm(LocalDateTime.now());
                pedido.setMotivoCancelamento("Pagamento " + ("refunded".equals(status) ? "estornado" : "recusado/cancelado") + " pelo Mercado Pago");
                estornarEstoqueECupom(pedido);
            }
            Pedido salvo = pedidoRepository.save(pedido);
            if (!jaCancelado && salvo.getStatus() == StatusPedido.CANCELADO) {
                String numPedido = String.format("#%04d", salvo.getId());
                pedidoEventoService.registrar(salvo, StatusPedido.CANCELADO, "Pedido cancelado",
                        salvo.getMotivoCancelamento());
                notificacaoService.notificarStatusPedido(salvo, "Pedido " + numPedido + " cancelado",
                        salvo.getMotivoCancelamento());
            }
            log.info("Pedido #{} atualizado para statusPagamento={} via webhook Mercado Pago",
                    pedido.getId(), pedido.getStatusPagamento());
        }
    }

    /**
     * Solicita estorno total no Mercado Pago ao cancelar um pedido já aprovado.
     */
    public void estornarPagamento(String gatewayPaymentId) {
        if (!isAtivo() || isBlank(gatewayPaymentId)) {
            return;
        }
        try {
            restClient.post()
                    .uri("/v1/payments/{id}/refunds", gatewayPaymentId.trim())
                    .header("Authorization", "Bearer " + accessToken)
                    .header("X-Idempotency-Key", "refund-" + gatewayPaymentId.trim())
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of())
                    .retrieve()
                    .toBodilessEntity();
            log.info("Estorno solicitado com sucesso no Mercado Pago para paymentId={}", gatewayPaymentId);
        } catch (Exception ex) {
            log.warn("Não foi possível solicitar estorno automático no Mercado Pago para paymentId={}: {}",
                    gatewayPaymentId, ex.getMessage());
        }
    }

    /**
     * Gera um QR Code PIX dinâmico para recebimento presencial no PDV de Balcão.
     * Se o Mercado Pago não estiver configurado, devolve payload simulado claro para ambiente de teste.
     */
    public Map<String, Object> gerarPixPdv(BigDecimal valor, String descricao, String cpfRaw, String emailRaw) {
        if (valor == null || valor.compareTo(BigDecimal.ZERO) <= 0) {
            throw new RegraNegocioException("Valor do PIX deve ser maior que zero.");
        }
        BigDecimal valorFinal = valor.setScale(2, RoundingMode.HALF_UP);
        String txRef = "PDV-PIX-" + java.util.UUID.randomUUID().toString().substring(0, 8).toUpperCase();

        if (!isAtivo()) {
            String valorStr = valorFinal.toPlainString();
            String payload = "00020126580014BR.GOV.BCB.PIX0136guinacar-autopecas@pix.guinacar.com.br"
                    + "52040000530398654" + String.format("%02d", valorStr.length()) + valorStr
                    + "5802BR5918GUINACAR AUTOPECAS6009SAO PAULO62150511" + txRef + "6304A1B2";
            Map<String, Object> sim = new LinkedHashMap<>();
            sim.put("paymentId", txRef);
            sim.put("status", "pending");
            sim.put("qrCode", payload);
            sim.put("qrCodeBase64", null);
            sim.put("simulado", true);
            return sim;
        }

        String cpf = cpfRaw != null ? cpfRaw.replaceAll("\\D", "") : "";
        String email = !isBlank(emailRaw) && emailRaw.contains("@") ? emailRaw.trim() : "balcao@guinacar.com.br";

        Map<String, Object> payer = new LinkedHashMap<>();
        payer.put("email", email);
        payer.put("first_name", "Cliente");
        payer.put("last_name", "Balcao");
        if (cpf.length() == 11 || cpf.length() == 14) {
            payer.put("identification", Map.of(
                    "type", cpf.length() == 14 ? "CNPJ" : "CPF",
                    "number", cpf
            ));
        }

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("transaction_amount", valorFinal);
        body.put("description", !isBlank(descricao) ? descricao : "Venda Balcão GuinaCar Autopeças");
        body.put("payment_method_id", "pix");
        body.put("external_reference", txRef);
        body.put("date_of_expiration", OffsetDateTime.now(ZoneOffset.ofHours(-3)).plusMinutes(15).format(MP_ISO_OFFSET));
        body.put("payer", payer);

        Map<String, Object> resp = criarPagamentoApi(body, "gc-" + txRef);
        String paymentId = String.valueOf(resp.get("id"));
        String status = resp.get("status") != null ? String.valueOf(resp.get("status")).toLowerCase() : "pending";
        String qrCode = null;
        String qrBase64 = null;
        Object poiObj = resp.get("point_of_interaction");
        if (poiObj instanceof Map<?, ?> poi && poi.get("transaction_data") instanceof Map<?, ?> txData) {
            if (txData.get("qr_code") != null) qrCode = String.valueOf(txData.get("qr_code"));
            if (txData.get("qr_code_base64") != null) qrBase64 = String.valueOf(txData.get("qr_code_base64"));
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("paymentId", paymentId);
        out.put("status", status);
        out.put("qrCode", qrCode);
        out.put("qrCodeBase64", qrBase64);
        out.put("simulado", false);
        return out;
    }

    /**
     * Consulta em tempo real o status de um pagamento PIX gerado no PDV (anti-golpe).
     */
    public Map<String, Object> consultarStatusPagamentoPdv(String paymentId) {
        if (isBlank(paymentId) || !paymentId.trim().matches("^[a-zA-Z0-9_-]{1,64}$")) {
            return Map.of("paymentId", "", "status", "unknown", "approved", false);
        }
        if (!isAtivo() || paymentId.startsWith("PDV-PIX-")) {
            return Map.of("paymentId", paymentId, "status", "pending", "approved", false, "simulado", true);
        }
        try {
            Map<String, Object> payment = restClient.get()
                    .uri("/v1/payments/{id}", paymentId.trim())
                    .header("Authorization", "Bearer " + accessToken)
                    .accept(MediaType.APPLICATION_JSON)
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {});
            String status = payment != null && payment.get("status") != null
                    ? String.valueOf(payment.get("status")).toLowerCase()
                    : "pending";
            return Map.of(
                    "paymentId", paymentId,
                    "status", status,
                    "approved", "approved".equals(status),
                    "simulado", false
            );
        } catch (Exception ex) {
            log.warn("Erro ao consultar status do PIX PDV {}: {}", paymentId, ex.getMessage());
            return Map.of("paymentId", paymentId, "status", "pending", "approved", false, "simulado", false);
        }
    }

    private void estornarEstoqueECupom(Pedido pedido) {
        if (pedido.getCupomCodigo() != null) {
            cupomService.estornarUsoSeAplicavel(pedido.getCupomCodigo());
        }
        if (pedido.getItens() == null) return;
        for (ItemPedido item : pedido.getItens()) {
            if (isBlank(item.getProdutoSlug()) || item.getQuantidade() == null || item.getQuantidade() <= 0) {
                continue;
            }
            produtoRepository.findBySlug(item.getProdutoSlug()).ifPresent(produto -> {
                int atual = produto.getStock() != null ? produto.getStock() : 0;
                produto.setStock(atual + item.getQuantidade());
                produtoRepository.save(produto);
            });
        }
    }

    private boolean validarAssinaturaMercadoPago(String xSignature, String xRequestId, String dataId, String secret) {
        if (isBlank(xSignature)) {
            return false;
        }
        String ts = null;
        String v1 = null;
        for (String part : xSignature.split(",")) {
            String[] kv = part.trim().split("=", 2);
            if (kv.length == 2) {
                if ("ts".equals(kv[0].trim())) ts = kv[1].trim();
                if ("v1".equals(kv[0].trim())) v1 = kv[1].trim();
            }
        }
        if (isBlank(ts) || isBlank(v1)) {
            return false;
        }

        StringBuilder manifest = new StringBuilder();
        if (!isBlank(dataId)) manifest.append("id:").append(dataId.trim().toLowerCase()).append(";");
        if (!isBlank(xRequestId)) manifest.append("request-id:").append(xRequestId.trim()).append(";");
        manifest.append("ts:").append(ts).append(";");

        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] digest = mac.doFinal(manifest.toString().getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder();
            for (byte b : digest) {
                hex.append(String.format("%02x", b));
            }
            byte[] expected = hex.toString().getBytes(StandardCharsets.UTF_8);
            byte[] provided = v1.toLowerCase().getBytes(StandardCharsets.UTF_8);
            return MessageDigest.isEqual(expected, provided);
        } catch (Exception e) {
            return false;
        }
    }

    private String resolverCpfPagador(PagamentoRequest pagamento, Usuario usuario) {
        String raw = pagamento != null && !isBlank(pagamento.getPayerCpf())
                ? pagamento.getPayerCpf()
                : usuario.getCpf();
        return raw != null ? raw.replaceAll("\\D", "") : "";
    }

    private String[] separarNome(String nomeCompleto) {
        if (isBlank(nomeCompleto)) {
            return new String[]{"Cliente", "GuinaCar"};
        }
        String[] partes = nomeCompleto.trim().split("\\s+", 2);
        if (partes.length == 1) {
            return new String[]{partes[0], "Cliente"};
        }
        return partes;
    }

    private String formatarBandeira(String paymentMethodId) {
        return switch (paymentMethodId.toLowerCase()) {
            case "visa" -> "Visa";
            case "master" -> "Mastercard";
            case "amex" -> "Amex";
            case "elo" -> "Elo";
            case "hipercard" -> "Hipercard";
            default -> paymentMethodId.toUpperCase();
        };
    }

    private String traduzirMotivoRecusa(String detail) {
        return switch (detail) {
            case "cc_rejected_insufficient_amount" -> "Saldo ou limite insuficiente no cartão informado.";
            case "cc_rejected_bad_filled_security_code" -> "Código de segurança (CVV) inválido.";
            case "cc_rejected_bad_filled_date" -> "Data de validade do cartão inválida.";
            case "cc_rejected_bad_filled_card_number" -> "Número do cartão inválido.";
            case "cc_rejected_call_for_authorize" -> "Pagamento não autorizado pelo emissor. Entre em contato com seu banco.";
            case "cc_rejected_high_risk" -> "Pagamento recusado por segurança. Tente pagar via PIX ou outro cartão.";
            default -> "Pagamento recusado pela operadora do cartão. Verifique os dados ou tente outro meio de pagamento.";
        };
    }

    private boolean isBlank(String value) {
        return value == null || value.trim().isEmpty();
    }
}
