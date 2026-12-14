package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.dto.common.PageResponse;
import guinacar.guinacarautomotive.dto.fiscal.NotaFiscalDTO;
import guinacar.guinacarautomotive.exception.RecursoNaoEncontradoException;
import guinacar.guinacarautomotive.exception.RegraNegocioException;
import guinacar.guinacarautomotive.model.CanalVenda;
import guinacar.guinacarautomotive.model.FormaPagamento;
import guinacar.guinacarautomotive.model.ItemPedido;
import guinacar.guinacarautomotive.model.NotaFiscal;
import guinacar.guinacarautomotive.model.Pedido;
import guinacar.guinacarautomotive.model.Produto;
import guinacar.guinacarautomotive.model.StatusPagamento;
import guinacar.guinacarautomotive.model.StatusPedido;
import guinacar.guinacarautomotive.model.Usuario;
import guinacar.guinacarautomotive.repository.NotaFiscalRepository;
import guinacar.guinacarautomotive.repository.PedidoRepository;
import guinacar.guinacarautomotive.repository.ProdutoRepository;
import guinacar.guinacarautomotive.repository.UsuarioRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class NotaFiscalService {

    private static final Logger log = LoggerFactory.getLogger(NotaFiscalService.class);
    private static final String CONSUMIDOR_FINAL_EMAIL = "consumidor.final@guinacar.com.br";
    private static final ParameterizedTypeReference<Map<String, Object>> MAP_TYPE =
            new ParameterizedTypeReference<>() {};

    @Value("${app.fiscal.provider:SIMULADO}")
    private String provider;

    @Value("${app.fiscal.focusnfe.token:}")
    private String focusToken;

    @Value("${app.fiscal.focusnfe.ambiente:homologacao}")
    private String focusAmbiente;

    @Value("${app.fiscal.emitente.cnpj:24642205000139}")
    private String emitenteCnpj;

    @Value("${app.fiscal.emitente.uf:SP}")
    private String emitenteUf;

    @Value("${app.fiscal.emitente.crt:1}")
    private String emitenteCrt;

    private final NotaFiscalRepository notaFiscalRepository;
    private final PedidoRepository pedidoRepository;
    private final ProdutoRepository produtoRepository;
    private final UsuarioRepository usuarioRepository;
    private final RestClient restClient = RestClient.create();

    public NotaFiscalService(NotaFiscalRepository notaFiscalRepository,
                             PedidoRepository pedidoRepository,
                             ProdutoRepository produtoRepository,
                             UsuarioRepository usuarioRepository) {
        this.notaFiscalRepository = notaFiscalRepository;
        this.pedidoRepository = pedidoRepository;
        this.produtoRepository = produtoRepository;
        this.usuarioRepository = usuarioRepository;
    }

    public Map<String, Object> obterStatusIntegracao() {
        boolean focusAtivo = isFocusNfeConfigurado();
        Map<String, Object> info = new LinkedHashMap<>();
        info.put("provider", focusAtivo ? "FOCUS_NFE" : "SIMULADO");
        info.put("focusConfigurado", focusAtivo);
        info.put("ambiente", focusAtivo ? focusAmbiente.toUpperCase() : "SIMULADO");
        info.put("emitenteCnpj", emitenteCnpj);
        info.put("emitenteUf", emitenteUf);
        info.put("crt", emitenteCrt);
        return info;
    }

    @Transactional(readOnly = true)
    public PageResponse<NotaFiscalDTO> listarAdmin(String modelo, String status, String busca, int page, int size) {
        int pg = Math.max(page, 0);
        int sz = Math.min(Math.max(size, 1), 100);
        Page<NotaFiscal> res = notaFiscalRepository.buscarAdmin(
                blankToNull(modelo),
                blankToNull(status),
                blankToNull(busca),
                PageRequest.of(pg, sz)
        );
        return new PageResponse<>(
                res.getContent().stream().map(this::toDTO).toList(),
                res.getNumber(),
                res.getSize(),
                res.getTotalElements(),
                res.getTotalPages()
        );
    }

    @Transactional(readOnly = true)
    public List<NotaFiscalDTO> listarPorPedido(Long pedidoId) {
        return notaFiscalRepository.findByPedidoIdOrderByCriadoEmDesc(pedidoId)
                .stream()
                .map(this::toDTO)
                .toList();
    }

    @Transactional
    public NotaFiscalDTO emitirNota(Long pedidoId, String modeloRaw, Long operadorId) {
        Pedido pedido = pedidoRepository.findWithDetailsById(pedidoId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Pedido/Venda não encontrada."));

        if (pedido.getStatus() == StatusPedido.CANCELADO || pedido.getStatus() == StatusPedido.DEVOLVIDO) {
            throw new RegraNegocioException("Não é possível emitir nota fiscal para venda cancelada ou devolvida.");
        }
        if (pedido.getStatusPagamento() != StatusPagamento.APROVADO && pedido.getCanalVenda() != CanalVenda.BALCAO) {
            throw new RegraNegocioException("Aguarde a aprovação do pagamento antes de emitir a NF-e.");
        }

        List<NotaFiscal> existentes = notaFiscalRepository.findByPedidoIdOrderByCriadoEmDesc(pedidoId);
        for (NotaFiscal nf : existentes) {
            if ("AUTORIZADA".equals(nf.getStatus()) || "PROCESSANDO".equals(nf.getStatus())) {
                throw new RegraNegocioException(
                        "Este pedido já possui uma " + nf.getModelo() + " (" + nf.getStatus() + ") emitida: #" + nf.getNumero());
            }
        }

        String modelo = (modeloRaw != null && !modeloRaw.isBlank())
                ? modeloRaw.trim().toUpperCase()
                : (pedido.getCanalVenda() == CanalVenda.BALCAO ? "NFCE" : "NFE");
        if (!"NFCE".equals(modelo) && !"NFE".equals(modelo)) {
            throw new RegraNegocioException("Modelo fiscal inválido. Use NFCE (Modelo 65) ou NFE (Modelo 55).");
        }

        Usuario operador = operadorId != null ? usuarioRepository.findById(operadorId).orElse(null) : null;
        String referencia = "GC-" + modelo + "-" + pedido.getId() + "-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();

        NotaFiscal nf = new NotaFiscal();
        nf.setPedido(pedido);
        nf.setModelo(modelo);
        nf.setReferencia(referencia);
        nf.setValorTotal(pedido.getTotal());
        nf.setValorTributosAprox(calcularTributosAprox(pedido.getTotal()));
        nf.setEmitidaPor(operador != null ? operador.getNome() : "Sistema GuinaCar");

        if (isFocusNfeConfigurado()) {
            emitirViaFocusNfe(nf, pedido, modelo);
        } else {
            emitirSimulada(nf, pedido, modelo);
        }

        NotaFiscal salva = notaFiscalRepository.save(nf);
        return toDTO(salva);
    }

    @Transactional
    public NotaFiscalDTO consultarNota(Long notaId) {
        NotaFiscal nf = notaFiscalRepository.findById(notaId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Nota fiscal não encontrada."));

        if ("SIMULADO".equals(nf.getAmbiente()) || !isFocusNfeConfigurado()) {
            return toDTO(nf);
        }

        String endpoint = "NFCE".equals(nf.getModelo()) ? "nfce" : "nfe";
        try {
            Map<String, Object> json = restClient.get()
                    .uri(getFocusBaseUrl() + "/v2/" + endpoint + "/" + nf.getReferencia())
                    .header("Authorization", buildBasicAuth())
                    .retrieve()
                    .body(MAP_TYPE);
            if (json != null) {
                aplicarRetornoFocus(nf, json);
                nf = notaFiscalRepository.save(nf);
            }
        } catch (Exception e) {
            log.warn("Erro ao consultar Focus NFe {}: {}", nf.getReferencia(), e.getMessage());
        }
        return toDTO(nf);
    }

    @Transactional
    public NotaFiscalDTO cancelarNota(Long notaId, String motivoRaw, Long operadorId) {
        String motivo = motivoRaw != null ? motivoRaw.trim() : "";
        if (motivo.length() < 15) {
            throw new RegraNegocioException("A justificativa de cancelamento fiscal deve ter pelo menos 15 caracteres (exigência SEFAZ).");
        }

        NotaFiscal nf = notaFiscalRepository.findById(notaId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Nota fiscal não encontrada."));

        if (!"AUTORIZADA".equals(nf.getStatus())) {
            throw new RegraNegocioException("Apenas notas fiscais AUTORIZADAS podem ser canceladas.");
        }

        if (!"SIMULADO".equals(nf.getAmbiente()) && "NFCE".equals(nf.getModelo()) && nf.getEmitidaEm() != null) {
            if (nf.getEmitidaEm().plusMinutes(30).isBefore(LocalDateTime.now())) {
                throw new RegraNegocioException(
                        "Prazo de 30 minutos para cancelamento da NFC-e na SEFAZ-SP expirado. Emita uma NF-e de Devolução (CFOP 1202/1411).");
            }
        }

        if (isFocusNfeConfigurado() && !"SIMULADO".equals(nf.getAmbiente())) {
            String endpoint = "NFCE".equals(nf.getModelo()) ? "nfce" : "nfe";
            try {
                Map<String, Object> resp = restClient.method(HttpMethod.DELETE)
                        .uri(getFocusBaseUrl() + "/v2/" + endpoint + "/" + nf.getReferencia())
                        .header("Authorization", buildBasicAuth())
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(Map.of("justificativa", motivo))
                        .retrieve()
                        .body(MAP_TYPE);
                String msgSefaz = resp != null && resp.get("mensagem_sefaz") != null
                        ? String.valueOf(resp.get("mensagem_sefaz"))
                        : "Nota fiscal cancelada na SEFAZ";
                nf.setMensagemRetorno(msgSefaz);
            } catch (RestClientResponseException ex) {
                throw new RegraNegocioException("Erro ao cancelar nota na Focus NFe: " + ex.getResponseBodyAsString());
            } catch (Exception e) {
                throw new RegraNegocioException("Falha ao comunicar cancelamento com a Focus NFe: " + e.getMessage());
            }
        } else {
            nf.setMensagemRetorno("Cancelamento registrado em modo simulado (sem envio à SEFAZ).");
        }

        nf.setStatus("CANCELADA");
        nf.setMotivoCancelamento(motivo.length() > 250 ? motivo.substring(0, 250) : motivo);
        nf.setCanceladaEm(LocalDateTime.now());
        return toDTO(notaFiscalRepository.save(nf));
    }

    private void emitirSimulada(NotaFiscal nf, Pedido pedido, String modelo) {
        LocalDateTime agora = LocalDateTime.now();
        String numero = String.format("%06d", (pedido.getId() * 17) % 999999 + 1);
        String cnpj = emitenteCnpj != null ? emitenteCnpj.replaceAll("\\D", "") : "24642205000139";
        if (cnpj.length() != 14) cnpj = "24642205000139";
        String modCod = "NFCE".equals(modelo) ? "65" : "55";
        String aamm = agora.format(DateTimeFormatter.ofPattern("yyMM"));
        String chave = "35" + aamm + cnpj + modCod + "001" + String.format("%09d", Long.parseLong(numero)) + "1"
                + String.format("%08d", Math.abs(nf.getReferencia().hashCode()) % 100000000);
        if (chave.length() > 44) chave = chave.substring(0, 44);
        while (chave.length() < 44) chave = chave + "0";

        nf.setStatus("AUTORIZADA");
        nf.setAmbiente("SIMULADO");
        nf.setNumero(numero);
        nf.setSerie("1");
        nf.setChaveAcesso(chave);
        nf.setProtocolo("135" + aamm + String.format("%08d", pedido.getId()));
        nf.setQrcodeUrl("https://www.nfce.fazenda.sp.gov.br/NFCeConsultaPublica/Paginas/ConsultaQRCode.aspx?p=" + chave + "|2|2|1");
        nf.setEmitidaEm(agora);
        nf.setMensagemRetorno("Simulação fiscal local pronta. Configure FOCUS_NFE_TOKEN no servidor para transmitir à SEFAZ-SP.");
    }

    private void emitirViaFocusNfe(NotaFiscal nf, Pedido pedido, String modelo) {
        String endpoint = "NFCE".equals(modelo) ? "nfce" : "nfe";
        nf.setAmbiente("producao".equalsIgnoreCase(focusAmbiente) ? "PRODUCAO" : "HOMOLOGACAO");

        try {
            Map<String, Object> payload = montarPayloadFocus(pedido, modelo);
            Map<String, Object> json = restClient.post()
                    .uri(getFocusBaseUrl() + "/v2/" + endpoint + "?ref=" + nf.getReferencia())
                    .header("Authorization", buildBasicAuth())
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .body(MAP_TYPE);

            if (json != null) {
                aplicarRetornoFocus(nf, json);
            }
        } catch (RestClientResponseException ex) {
            throw new RegraNegocioException("Erro na API Focus NFe: " + ex.getResponseBodyAsString());
        } catch (Exception e) {
            log.error("Erro ao transmitir {} via Focus NFe para pedido #{}", modelo, pedido.getId(), e);
            throw new RegraNegocioException("Falha na comunicação com a Focus NFe: " + e.getMessage());
        }
    }

    private void aplicarRetornoFocus(NotaFiscal nf, Map<String, Object> json) {
        String statusFocus = str(json.get("status"));
        switch (statusFocus.toLowerCase()) {
            case "autorizado" -> nf.setStatus("AUTORIZADA");
            case "processando_autorizacao" -> nf.setStatus("PROCESSANDO");
            case "cancelado" -> nf.setStatus("CANCELADA");
            case "erro_autorizacao" -> nf.setStatus("REJEITADA");
            default -> {
                if (nf.getStatus() == null) nf.setStatus("PROCESSANDO");
            }
        }
        if (json.get("numero") != null) nf.setNumero(String.valueOf(json.get("numero")));
        if (json.get("serie") != null) nf.setSerie(String.valueOf(json.get("serie")));
        if (json.get("chave_nfe") != null) nf.setChaveAcesso(String.valueOf(json.get("chave_nfe")));
        if (json.get("protocolo") != null) nf.setProtocolo(String.valueOf(json.get("protocolo")));
        if (json.get("qrcode_url") != null) nf.setQrcodeUrl(String.valueOf(json.get("qrcode_url")));
        if (json.get("caminho_danfe") != null) nf.setDanfeUrl(getFocusBaseUrl() + json.get("caminho_danfe"));
        if (json.get("caminho_xml_nota_fiscal") != null) nf.setXmlUrl(getFocusBaseUrl() + json.get("caminho_xml_nota_fiscal"));
        if (json.get("mensagem_sefaz") != null) nf.setMensagemRetorno(String.valueOf(json.get("mensagem_sefaz")));
        if ("AUTORIZADA".equals(nf.getStatus()) && nf.getEmitidaEm() == null) {
            nf.setEmitidaEm(LocalDateTime.now());
        }
    }

    private Map<String, Object> montarPayloadFocus(Pedido pedido, String modelo) {
        Map<String, Object> payload = new LinkedHashMap<>();
        String dataEmissao = OffsetDateTime.now(ZoneOffset.ofHours(-3)).format(DateTimeFormatter.ISO_OFFSET_DATE_TIME);
        boolean isPresencial = pedido.getCanalVenda() == CanalVenda.BALCAO || "NFCE".equals(modelo);
        boolean interestadual = !"NFCE".equals(modelo)
                && pedido.getEstado() != null && !pedido.getEstado().isBlank()
                && !pedido.getEstado().equalsIgnoreCase(emitenteUf);

        payload.put("natureza_operacao", "Venda de mercadoria adquirida ou recebida de terceiros");
        payload.put("data_emissao", dataEmissao);
        payload.put("tipo_documento", 1);
        payload.put("finalidade_emissao", 1);
        payload.put("local_destino", interestadual ? 2 : 1);
        payload.put("presenca_comprador", isPresencial ? 1 : 2);
        payload.put("consumidor_final", 1);
        payload.put("cnpj_emitente", emitenteCnpj.replaceAll("\\D", ""));

        String docCliente = pedido.getCpfNota() != null && !pedido.getCpfNota().isBlank()
                ? pedido.getCpfNota().replaceAll("\\D", "")
                : (pedido.getUsuario() != null && !CONSUMIDOR_FINAL_EMAIL.equalsIgnoreCase(pedido.getUsuario().getEmail())
                ? pedido.getUsuario().getCpf().replaceAll("\\D", "")
                : "");

        if (docCliente.length() == 11) {
            payload.put("cpf_destinatario", docCliente);
        } else if (docCliente.length() == 14) {
            payload.put("cnpj_destinatario", docCliente);
        }

        String nomeCliente = pedido.getClienteNomeAvulso() != null && !pedido.getClienteNomeAvulso().isBlank()
                ? pedido.getClienteNomeAvulso()
                : (pedido.getUsuario() != null ? pedido.getUsuario().getNome() : "Consumidor Final");
        if (!"NFCE".equals(modelo) || !docCliente.isEmpty()) {
            payload.put("nome_destinatario", nomeCliente);
        }

        if ("NFE".equals(modelo) && pedido.getCep() != null && !pedido.getCep().isBlank()) {
            payload.put("logradouro_destinatario", pedido.getLogradouro());
            payload.put("numero_destinatario", pedido.getNumero() != null ? pedido.getNumero() : "S/N");
            payload.put("bairro_destinatario", pedido.getBairro() != null ? pedido.getBairro() : "Centro");
            payload.put("municipio_destinatario", pedido.getCidade());
            payload.put("uf_destinatario", pedido.getEstado());
            payload.put("cep_destinatario", pedido.getCep().replaceAll("\\D", ""));
        }

        payload.put("valor_frete", pedido.getFrete() != null ? pedido.getFrete() : BigDecimal.ZERO);
        payload.put("valor_desconto", pedido.getDesconto() != null ? pedido.getDesconto() : BigDecimal.ZERO);
        payload.put("valor_produtos", pedido.getSubtotal());
        payload.put("valor_total", pedido.getTotal());

        List<Map<String, Object>> itens = new ArrayList<>();
        int idx = 1;
        for (ItemPedido it : pedido.getItens()) {
            Produto prod = produtoRepository.findBySlug(it.getProdutoSlug()).orElse(null);
            String ncm = prod != null && prod.getNcm() != null ? prod.getNcm().replaceAll("\\D", "") : "87089990";
            if (ncm.length() != 8) ncm = "87089990";
            String cfopBase = prod != null && prod.getCfop() != null && !prod.getCfop().isBlank() ? prod.getCfop() : "5102";
            if (interestadual && cfopBase.startsWith("5")) {
                cfopBase = "6" + cfopBase.substring(1);
            }
            String csosn = prod != null && prod.getCsosn() != null && !prod.getCsosn().isBlank() ? prod.getCsosn() : "102";
            String origem = prod != null && prod.getOrigem() != null && !prod.getOrigem().isBlank() ? prod.getOrigem() : "0";
            String un = prod != null && prod.getUnidadeComercial() != null && !prod.getUnidadeComercial().isBlank() ? prod.getUnidadeComercial() : "UN";
            BigDecimal bruto = it.getPrecoUnitario().multiply(BigDecimal.valueOf(it.getQuantidade())).setScale(2, RoundingMode.HALF_UP);

            Map<String, Object> itemMap = new LinkedHashMap<>();
            itemMap.put("numero_item", idx++);
            itemMap.put("codigo_produto", prod != null && prod.getSku() != null ? prod.getSku() : it.getProdutoSlug());
            itemMap.put("descricao", it.getNome());
            itemMap.put("codigo_ncm", ncm);
            if (prod != null && prod.getCest() != null && !prod.getCest().isBlank()) {
                itemMap.put("cest", prod.getCest().replaceAll("\\D", ""));
            }
            itemMap.put("cfop", cfopBase);
            itemMap.put("unidade_comercial", un);
            itemMap.put("quantidade_comercial", it.getQuantidade());
            itemMap.put("valor_unitario_comercial", it.getPrecoUnitario());
            itemMap.put("unidade_tributavel", un);
            itemMap.put("quantidade_tributavel", it.getQuantidade());
            itemMap.put("valor_unitario_tributavel", it.getPrecoUnitario());
            itemMap.put("valor_bruto", bruto);
            if (it.getDescontoItem() != null && it.getDescontoItem().compareTo(BigDecimal.ZERO) > 0) {
                itemMap.put("valor_desconto", it.getDescontoItem());
            }
            itemMap.put("icms_origem", Integer.parseInt(origem));
            itemMap.put("icms_situacao_tributaria", csosn);
            itens.add(itemMap);
        }
        payload.put("itens", itens);

        String formaFocus = switch (pedido.getFormaPagamento() != null ? pedido.getFormaPagamento() : FormaPagamento.DINHEIRO) {
            case DINHEIRO -> "01";
            case CARTAO_CREDITO -> "03";
            case CARTAO_DEBITO -> "04";
            case BOLETO -> "15";
            case PIX -> "17";
            default -> "99";
        };
        payload.put("formas_pagamento", List.of(Map.of(
                "forma_pagamento", formaFocus,
                "valor_pagamento", pedido.getTotal()
        )));

        return payload;
    }

    private BigDecimal calcularTributosAprox(BigDecimal total) {
        if (total == null) return BigDecimal.ZERO;
        return total.multiply(new BigDecimal("0.1845")).setScale(2, RoundingMode.HALF_UP);
    }

    private boolean isFocusNfeConfigurado() {
        return "FOCUS_NFE".equalsIgnoreCase(provider) && focusToken != null && !focusToken.isBlank();
    }

    private String getFocusBaseUrl() {
        return "producao".equalsIgnoreCase(focusAmbiente)
                ? "https://api.focusnfe.com.br"
                : "https://homologacao.focusnfe.com.br";
    }

    private String buildBasicAuth() {
        String encoded = Base64.getEncoder().encodeToString((focusToken + ":").getBytes(StandardCharsets.UTF_8));
        return "Basic " + encoded;
    }

    private String str(Object o) {
        return o != null ? String.valueOf(o) : "";
    }

    private String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim().toUpperCase();
    }

    private NotaFiscalDTO toDTO(NotaFiscal n) {
        Pedido p = n.getPedido();
        String cliNome = p.getClienteNomeAvulso() != null && !p.getClienteNomeAvulso().isBlank()
                ? p.getClienteNomeAvulso()
                : (p.getUsuario() != null ? p.getUsuario().getNome() : "Consumidor Final");
        return new NotaFiscalDTO(
                n.getId(),
                p.getId(),
                p.getCanalVenda().name(),
                p.getNumeroCupomFiscal(),
                cliNome,
                p.getCpfNota(),
                n.getModelo(),
                n.getStatus(),
                n.getReferencia(),
                n.getNumero(),
                n.getSerie(),
                n.getChaveAcesso(),
                n.getProtocolo(),
                n.getQrcodeUrl(),
                n.getDanfeUrl(),
                n.getXmlUrl(),
                n.getValorTotal(),
                n.getValorTributosAprox(),
                n.getAmbiente(),
                n.getMensagemRetorno(),
                n.getMotivoCancelamento(),
                n.getEmitidaPor(),
                n.getEmitidaEm(),
                n.getCanceladaEm(),
                n.getCriadoEm()
        );
    }
}
