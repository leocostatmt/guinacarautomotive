package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.dto.common.PageResponse;
import guinacar.guinacarautomotive.dto.fiscal.FiscalDTOs.AuditoriaCatalogoFiscalResponse;
import guinacar.guinacarautomotive.dto.fiscal.FiscalDTOs.CorrigirDestinatarioRequest;
import guinacar.guinacarautomotive.dto.fiscal.FiscalDTOs.CorrigirProdutoFiscalRequest;
import guinacar.guinacarautomotive.dto.fiscal.FiscalDTOs.DiagnosticoRejeicaoDTO;
import guinacar.guinacarautomotive.dto.fiscal.FiscalDTOs.FiscalPreValidacaoResponse;
import guinacar.guinacarautomotive.dto.fiscal.FiscalDTOs.InutilizarNumeracaoRequest;
import guinacar.guinacarautomotive.dto.fiscal.FiscalDTOs.MonitorFiscalResponse;
import guinacar.guinacarautomotive.dto.fiscal.FiscalDTOs.NotaFiscalEventoDTO;
import guinacar.guinacarautomotive.dto.fiscal.FiscalDTOs.NotaFiscalInutilizacaoDTO;
import guinacar.guinacarautomotive.dto.fiscal.FiscalDTOs.ProdutoAuditoriaFiscalDTO;
import guinacar.guinacarautomotive.dto.fiscal.FiscalDTOs.ResumoMonitorFiscalDTO;
import guinacar.guinacarautomotive.dto.fiscal.FiscalDTOs.SugestaoFiscalProdutoDTO;
import guinacar.guinacarautomotive.dto.fiscal.FiscalDTOs.ValidacaoIssueDTO;
import guinacar.guinacarautomotive.dto.fiscal.FiscalDTOs.VendaPendenteNotaDTO;
import guinacar.guinacarautomotive.dto.fiscal.NotaFiscalDTO;
import guinacar.guinacarautomotive.exception.RecursoNaoEncontradoException;
import guinacar.guinacarautomotive.exception.RegraNegocioException;
import guinacar.guinacarautomotive.model.CanalVenda;
import guinacar.guinacarautomotive.model.FormaPagamento;
import guinacar.guinacarautomotive.model.ItemPedido;
import guinacar.guinacarautomotive.model.NotaFiscal;
import guinacar.guinacarautomotive.model.NotaFiscalEvento;
import guinacar.guinacarautomotive.model.NotaFiscalInutilizacao;
import guinacar.guinacarautomotive.model.Pedido;
import guinacar.guinacarautomotive.model.Produto;
import guinacar.guinacarautomotive.model.StatusPagamento;
import guinacar.guinacarautomotive.model.StatusPedido;
import guinacar.guinacarautomotive.model.Usuario;
import guinacar.guinacarautomotive.repository.NotaFiscalEventoRepository;
import guinacar.guinacarautomotive.repository.NotaFiscalInutilizacaoRepository;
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

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

@Service
public class NotaFiscalService {

    private static final Logger log = LoggerFactory.getLogger(NotaFiscalService.class);
    private static final String CONSUMIDOR_FINAL_EMAIL = "consumidor.final@guinacar.com.br";
    private static final LocalTime FIM_DIA_SEGURO = LocalTime.of(23, 59, 59, 999_000_000);
    private static final ParameterizedTypeReference<Map<String, Object>> MAP_TYPE =
            new ParameterizedTypeReference<>() {};

    @Value("${app.fiscal.provider:SIMULADO}")
    private String provider = "SIMULADO";

    @Value("${app.fiscal.focusnfe.token:}")
    private String focusToken = "";

    @Value("${app.fiscal.focusnfe.ambiente:homologacao}")
    private String focusAmbiente = "homologacao";

    @Value("${app.fiscal.emitente.cnpj:24642205000139}")
    private String emitenteCnpj = "24642205000139";

    @Value("${app.fiscal.emitente.uf:SP}")
    private String emitenteUf = "SP";

    @Value("${app.fiscal.emitente.crt:1}")
    private String emitenteCrt = "1";

    private final NotaFiscalRepository notaFiscalRepository;
    private final NotaFiscalEventoRepository notaFiscalEventoRepository;
    private final NotaFiscalInutilizacaoRepository notaFiscalInutilizacaoRepository;
    private final PedidoRepository pedidoRepository;
    private final ProdutoRepository produtoRepository;
    private final UsuarioRepository usuarioRepository;
    private final FiscalValidationService fiscalValidationService;
    private final RestClient restClient = RestClient.create();

    public NotaFiscalService(NotaFiscalRepository notaFiscalRepository,
                             NotaFiscalEventoRepository notaFiscalEventoRepository,
                             NotaFiscalInutilizacaoRepository notaFiscalInutilizacaoRepository,
                             PedidoRepository pedidoRepository,
                             ProdutoRepository produtoRepository,
                             UsuarioRepository usuarioRepository,
                             FiscalValidationService fiscalValidationService) {
        this.notaFiscalRepository = notaFiscalRepository;
        this.notaFiscalEventoRepository = notaFiscalEventoRepository;
        this.notaFiscalInutilizacaoRepository = notaFiscalInutilizacaoRepository;
        this.pedidoRepository = pedidoRepository;
        this.produtoRepository = produtoRepository;
        this.usuarioRepository = usuarioRepository;
        this.fiscalValidationService = fiscalValidationService;
    }

    public record XmlDownloadFile(String filename, String contentType, byte[] bytes) {}

    // ==================== STATUS DA INTEGRAÇÃO & MONITOR EM TEMPO REAL ====================

    public Map<String, Object> obterStatusIntegracao() {
        boolean focusAtivo = isFocusNfeConfigurado();
        Map<String, Object> info = new LinkedHashMap<>();
        info.put("provider", focusAtivo ? "FOCUS_NFE" : "SIMULADO");
        info.put("focusConfigurado", focusAtivo);
        info.put("ambiente", focusAtivo ? focusAmbiente.toUpperCase(Locale.ROOT) : "SIMULADO");
        info.put("emitenteCnpj", emitenteCnpj);
        info.put("emitenteUf", emitenteUf);
        info.put("crt", emitenteCrt);
        info.put("xmlNoPostgres", true);
        info.put("preValidacaoAtiva", true);
        return info;
    }

    @Transactional(readOnly = true)
    public MonitorFiscalResponse obterMonitorFiscal() {
        LocalDate hoje = LocalDate.now();
        LocalDateTime iniHoje = hoje.atStartOfDay();
        LocalDateTime fimHoje = hoje.atTime(FIM_DIA_SEGURO);

        long totalNotas = notaFiscalRepository.count();
        long autorizadas = notaFiscalRepository.countByStatus("AUTORIZADA");
        long processando = notaFiscalRepository.countByStatus("PROCESSANDO");
        long rejeitadas = notaFiscalRepository.countByStatus("REJEITADA");
        long canceladas = notaFiscalRepository.countByStatus("CANCELADA");
        long inutilizadas = notaFiscalInutilizacaoRepository.count();
        long notasHoje = notaFiscalRepository.countByCriadoEmBetween(iniHoje, fimHoje);
        BigDecimal valorAutorizadoHoje = notaFiscalRepository.somarValorAutorizadoNoPeriodo(iniHoje, fimHoje);
        if (valorAutorizadoHoje == null) valorAutorizadoHoje = BigDecimal.ZERO;

        long vendasSemNota = contarVendasPendentesDeNota();

        // Saúde Fiscal do Catálogo
        List<Produto> produtosAtivos = produtoRepository.findAll().stream()
                .filter(Produto::isActive)
                .toList();
        int totalAtivos = produtosAtivos.size();
        int comPendencia = 0;
        for (Produto p : produtosAtivos) {
            if (!fiscalValidationService.auditarProduto(p).apto()) {
                comPendencia++;
            }
        }
        double saudePct = totalAtivos == 0
                ? 100.0
                : Math.round(((double) (totalAtivos - comPendencia) / totalAtivos) * 1000.0) / 10.0;

        ResumoMonitorFiscalDTO resumo = new ResumoMonitorFiscalDTO(
                totalNotas,
                autorizadas,
                processando,
                rejeitadas,
                canceladas,
                inutilizadas,
                vendasSemNota,
                notasHoje,
                valorAutorizadoHoje.setScale(2, RoundingMode.HALF_UP),
                totalAtivos,
                comPendencia,
                saudePct
        );

        List<NotaFiscalDTO> rejeitadasRecentes = notaFiscalRepository.findTop25ByStatusOrderByCriadoEmDesc("REJEITADA")
                .stream()
                .map(this::toDTO)
                .toList();

        List<NotaFiscalEventoDTO> eventosRecentes = notaFiscalEventoRepository.findTop40ByOrderByCriadoEmDesc()
                .stream()
                .map(this::toEventoDTO)
                .toList();

        return new MonitorFiscalResponse(
                obterStatusIntegracao(),
                resumo,
                rejeitadasRecentes,
                eventosRecentes,
                LocalDateTime.now()
        );
    }

    // ==================== LISTAGENS & CONSULTAS ====================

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

    @Transactional(readOnly = true)
    public List<NotaFiscalEventoDTO> listarEventosNota(Long notaId) {
        return notaFiscalEventoRepository.findByNotaFiscalIdOrderByCriadoEmDesc(notaId)
                .stream()
                .map(this::toEventoDTO)
                .toList();
    }

    // ==================== PRÉ-VALIDAÇÃO & FILA DE VENDAS SEM NOTA ====================

    @Transactional(readOnly = true)
    public FiscalPreValidacaoResponse preValidarPedido(Long pedidoId, String modeloRaw) {
        Pedido pedido = pedidoRepository.findWithDetailsById(pedidoId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Pedido/Venda não encontrada."));
        Map<String, Produto> produtosMap = carregarProdutosDoPedido(pedido);
        return fiscalValidationService.validarPedidoParaEmissao(pedido, modeloRaw, produtosMap);
    }

    @Transactional(readOnly = true)
    public List<VendaPendenteNotaDTO> listarVendasPendentesDeNota(String canalFiltroRaw) {
        String canalFiltro = canalFiltroRaw != null ? canalFiltroRaw.trim().toUpperCase(Locale.ROOT) : "TODOS";
        Set<Long> pedidosComNotaAtiva = new HashSet<>(notaFiscalRepository.findPedidoIdsComNotaAtiva());
        List<Pedido> recentes = pedidoRepository.findTop100ByStatusNotInOrderByCriadoEmDesc(
                List.of(StatusPedido.CANCELADO, StatusPedido.DEVOLVIDO)
        );

        List<VendaPendenteNotaDTO> pendentes = new ArrayList<>();
        for (Pedido p : recentes) {
            if (pedidosComNotaAtiva.contains(p.getId())) continue;
            if (p.getCanalVenda() != CanalVenda.BALCAO && p.getStatusPagamento() != StatusPagamento.APROVADO) continue;
            String canalNome = p.getCanalVenda() != null ? p.getCanalVenda().name() : "ONLINE";
            if ("BALCAO".equals(canalFiltro) && !"BALCAO".equals(canalNome)) continue;
            if ("ONLINE".equals(canalFiltro) && "BALCAO".equals(canalNome)) continue;

            String modeloSugerido = "BALCAO".equals(canalNome) ? "NFCE" : "NFE";
            FiscalPreValidacaoResponse valid = fiscalValidationService.validarPedidoParaEmissao(
                    p, modeloSugerido, carregarProdutosDoPedido(p));

            String cliNome = resolverClienteNome(p);
            List<String> resumoErros = valid.erros().stream().map(ValidacaoIssueDTO::mensagem).limit(4).toList();
            pendentes.add(new VendaPendenteNotaDTO(
                    p.getId(),
                    canalNome,
                    p.getNumeroCupomFiscal(),
                    cliNome,
                    p.getCpfNota(),
                    p.getTotal(),
                    p.getStatus() != null ? p.getStatus().name() : "—",
                    p.getCriadoEm(),
                    modeloSugerido,
                    valid.aptoParaEmissao(),
                    valid.quantidadeErros(),
                    resumoErros
            ));
        }
        return pendentes;
    }

    private long contarVendasPendentesDeNota() {
        Set<Long> pedidosComNotaAtiva = new HashSet<>(notaFiscalRepository.findPedidoIdsComNotaAtiva());
        List<Pedido> recentes = pedidoRepository.findTop100ByStatusNotInOrderByCriadoEmDesc(
                List.of(StatusPedido.CANCELADO, StatusPedido.DEVOLVIDO)
        );
        return recentes.stream()
                .filter(p -> !pedidosComNotaAtiva.contains(p.getId()))
                .filter(p -> p.getCanalVenda() == CanalVenda.BALCAO || p.getStatusPagamento() == StatusPagamento.APROVADO)
                .count();
    }

    // ==================== EMISSÃO, REEMISSÃO & SINCRONIZAÇÃO ====================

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
                ? modeloRaw.trim().toUpperCase(Locale.ROOT)
                : (pedido.getCanalVenda() == CanalVenda.BALCAO ? "NFCE" : "NFE");
        if (!"NFCE".equals(modelo) && !"NFE".equals(modelo)) {
            throw new RegraNegocioException("Modelo fiscal inválido. Use NFCE (Modelo 65) ou NFE (Modelo 55).");
        }

        Usuario operador = operadorId != null ? usuarioRepository.findById(operadorId).orElse(null) : null;
        String operadorNome = operador != null ? operador.getNome() : "Sistema GuinaCar";

        // PRÉ-VALIDAÇÃO ANTIFALHAS ANTES DE TRANSMITIR À SEFAZ
        Map<String, Produto> produtosMap = carregarProdutosDoPedido(pedido);
        FiscalPreValidacaoResponse preValid = fiscalValidationService.validarPedidoParaEmissao(pedido, modelo, produtosMap);
        if (!preValid.aptoParaEmissao()) {
            String primeiroErro = preValid.erros().get(0).mensagem();
            String resumo = preValid.quantidadeErros() == 1
                    ? primeiroErro
                    : primeiroErro + " (+ " + (preValid.quantidadeErros() - 1) + " pendência(s) — corrija no Painel Fiscal).";
            registrarEvento(null, pedido.getId(), modelo, "PRE_VALIDACAO_FALHA", "PRE",
                    "Emissão bloqueada preventivamente antes da SEFAZ: " + resumo, operadorNome);
            throw new RegraNegocioException("Pré-validação fiscal impediu rejeição na SEFAZ: " + resumo);
        }

        String referencia = gerarReferenciaUnica(modelo, pedido.getId());

        NotaFiscal nf = new NotaFiscal();
        nf.setPedido(pedido);
        nf.setModelo(modelo);
        nf.setReferencia(referencia);
        nf.setValorTotal(pedido.getTotal());
        nf.setValorTributosAprox(calcularTributosAprox(pedido.getTotal()));
        nf.setEmitidaPor(operadorNome);
        nf.setTentativasEmissao(1);

        transmitirNota(nf, pedido, modelo, produtosMap);

        NotaFiscal salva = notaFiscalRepository.save(nf);
        registrarEvento(salva.getId(), pedido.getId(), modelo, salva.getStatus(), salva.getCodigoSefaz(),
                "Nota " + modelo + " #" + safeStr(salva.getNumero()) + " (" + salva.getAmbiente() + "): " + safeStr(salva.getMensagemRetorno()),
                operadorNome);
        if (salva.getXmlAutorizado() != null && !salva.getXmlAutorizado().isBlank()) {
            registrarEvento(salva.getId(), pedido.getId(), modelo, "XML_SALVO", salva.getCodigoSefaz(),
                    "XML oficial persistido com segurança no PostgreSQL (" + salva.getXmlAutorizado().length() + " bytes).",
                    operadorNome);
        }
        return toDTO(salva);
    }

    @Transactional
    public NotaFiscalDTO reemitirNota(Long notaId, Long operadorId) {
        NotaFiscal nf = notaFiscalRepository.findById(notaId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Nota fiscal não encontrada."));

        if ("AUTORIZADA".equals(nf.getStatus())) {
            throw new RegraNegocioException("Esta nota fiscal já está AUTORIZADA (#" + nf.getNumero() + ").");
        }
        if ("CANCELADA".equals(nf.getStatus())) {
            throw new RegraNegocioException("Nota cancelada não pode ser reemitida no mesmo registro. Emita uma nova nota para o pedido.");
        }

        Pedido pedido = pedidoRepository.findWithDetailsById(nf.getPedido().getId())
                .orElseThrow(() -> new RecursoNaoEncontradoException("Pedido/Venda não encontrada."));

        Usuario operador = operadorId != null ? usuarioRepository.findById(operadorId).orElse(null) : null;
        String operadorNome = operador != null ? operador.getNome() : "Sistema GuinaCar";

        Map<String, Produto> produtosMap = carregarProdutosDoPedido(pedido);
        FiscalPreValidacaoResponse preValid = fiscalValidationService.validarPedidoParaEmissao(pedido, nf.getModelo(), produtosMap);
        if (!preValid.aptoParaEmissao()) {
            String primeiroErro = preValid.erros().get(0).mensagem();
            registrarEvento(nf.getId(), pedido.getId(), nf.getModelo(), "PRE_VALIDACAO_FALHA", "PRE",
                    "Reemissão bloqueada pela pré-validação: " + primeiroErro, operadorNome);
            throw new RegraNegocioException("Ainda há pendência fiscal a corrigir antes de reemitir: " + primeiroErro);
        }

        // Gera nova referência única para evitar rejeição de duplicidade (cStat 204/539)
        nf.setReferencia(gerarReferenciaUnica(nf.getModelo(), pedido.getId()));
        nf.setTentativasEmissao(nf.getTentativasEmissao() + 1);
        nf.setEmitidaPor(operadorNome);
        nf.setValorTotal(pedido.getTotal());
        nf.setValorTributosAprox(calcularTributosAprox(pedido.getTotal()));

        transmitirNota(nf, pedido, nf.getModelo(), produtosMap);
        NotaFiscal salva = notaFiscalRepository.save(nf);

        registrarEvento(salva.getId(), pedido.getId(), salva.getModelo(), "REEMISSAO", salva.getCodigoSefaz(),
                "Tentativa #" + salva.getTentativasEmissao() + " → Status " + salva.getStatus() + ": " + safeStr(salva.getMensagemRetorno()),
                operadorNome);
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
        String statusAntes = nf.getStatus();
        try {
            Map<String, Object> json = restClient.get()
                    .uri(getFocusBaseUrl() + "/v2/" + endpoint + "/" + nf.getReferencia())
                    .header("Authorization", buildBasicAuth())
                    .retrieve()
                    .body(MAP_TYPE);
            if (json != null) {
                aplicarRetornoFocus(nf, json);
                tentarPersistirXmlFocusNoPostgres(nf);
                nf = notaFiscalRepository.save(nf);
                if (!statusAntes.equals(nf.getStatus())) {
                    registrarEvento(nf.getId(), nf.getPedido().getId(), nf.getModelo(), nf.getStatus(), nf.getCodigoSefaz(),
                            "Sincronização SEFAZ alterou status de " + statusAntes + " para " + nf.getStatus() + ": " + safeStr(nf.getMensagemRetorno()),
                            "Monitor SEFAZ");
                }
            }
        } catch (Exception e) {
            log.warn("Erro ao consultar Focus NFe {}: {}", nf.getReferencia(), e.getMessage());
        }
        return toDTO(nf);
    }

    @Transactional
    public Map<String, Object> sincronizarNotasProcessando(Long operadorId) {
        List<NotaFiscal> emProcessamento = notaFiscalRepository.findByStatusOrderByCriadoEmDesc("PROCESSANDO");
        int consultadas = 0;
        int autorizadas = 0;
        int rejeitadas = 0;
        for (NotaFiscal nf : emProcessamento) {
            NotaFiscalDTO atualizada = consultarNota(nf.getId());
            consultadas++;
            if ("AUTORIZADA".equals(atualizada.status())) autorizadas++;
            else if ("REJEITADA".equals(atualizada.status())) rejeitadas++;
        }
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("consultadas", consultadas);
        res.put("autorizadas", autorizadas);
        res.put("rejeitadas", rejeitadas);
        res.put("aindaProcessando", Math.max(0, consultadas - autorizadas - rejeitadas));
        return res;
    }

    // ==================== CORREÇÃO RÁPIDA DE PRODUTO & DESTINATÁRIO PELO PAINEL ====================

    @Transactional
    public ProdutoAuditoriaFiscalDTO corrigirDadosFiscaisProduto(Long produtoId,
                                                                 CorrigirProdutoFiscalRequest req,
                                                                 Long operadorId) {
        if (req == null) {
            throw new RegraNegocioException("Informe os dados fiscais para atualização.");
        }
        Produto prod = produtoRepository.findById(produtoId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Produto não encontrado."));

        prod.setNcm(req.ncm() != null ? req.ncm().trim() : prod.getNcm());
        prod.setCest(req.cest() != null ? req.cest().trim() : null);
        prod.setCfop(req.cfop() != null ? req.cfop().trim() : prod.getCfop());
        prod.setCsosn(req.csosn() != null ? req.csosn().trim() : prod.getCsosn());
        prod.setOrigem(req.origem() != null ? req.origem().trim() : prod.getOrigem());
        prod.setUnidadeComercial(req.unidadeComercial() != null ? req.unidadeComercial().trim() : prod.getUnidadeComercial());

        String catSlug = prod.getCategory() != null ? prod.getCategory().getSlug() : "";
        fiscalValidationService.sanitizarEValidarProdutoParaCadastro(prod, catSlug);
        Produto salvo = produtoRepository.save(prod);

        Usuario op = operadorId != null ? usuarioRepository.findById(operadorId).orElse(null) : null;
        registrarEvento(null, null, null, "CORRECAO_CADASTRO", null,
                "Cadastro fiscal corrigido no produto #" + salvo.getId() + " (" + salvo.getName() + "): NCM "
                        + salvo.getNcm() + " · CFOP " + salvo.getCfop() + " · CSOSN " + salvo.getCsosn()
                        + (salvo.getCest() != null ? " · CEST " + salvo.getCest() : ""),
                op != null ? op.getNome() : "Painel Fiscal");

        return fiscalValidationService.auditarProduto(salvo);
    }

    @Transactional
    public FiscalPreValidacaoResponse corrigirDestinatarioPedido(Long pedidoId,
                                                                 CorrigirDestinatarioRequest req,
                                                                 Long operadorId) {
        if (req == null) {
            throw new RegraNegocioException("Informe os dados do destinatário para atualização.");
        }
        Pedido pedido = pedidoRepository.findWithDetailsById(pedidoId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Pedido/Venda não encontrada."));

        if (req.cpfCnpj() != null && !req.cpfCnpj().isBlank()) {
            String doc = req.cpfCnpj().replaceAll("\\D", "");
            if (!fiscalValidationService.isCpfOuCnpjValido(doc)) {
                throw new RegraNegocioException("CPF ou CNPJ informado é inválido. Verifique os dígitos.");
            }
            pedido.setCpfNota(doc);
        } else if (req.cpfCnpj() != null) {
            pedido.setCpfNota(null);
        }

        if (req.nome() != null && !req.nome().isBlank()) {
            pedido.setClienteNomeAvulso(req.nome().trim());
        }
        if (req.cep() != null && !req.cep().isBlank()) {
            String cep = req.cep().replaceAll("\\D", "");
            if (!fiscalValidationService.isCepValido(cep)) {
                throw new RegraNegocioException("CEP inválido. Informe exatamente 8 dígitos numéricos.");
            }
            pedido.setCep(cep);
        }
        if (req.logradouro() != null) pedido.setLogradouro(req.logradouro().trim());
        if (req.numero() != null) pedido.setNumero(req.numero().trim());
        if (req.bairro() != null) pedido.setBairro(req.bairro().trim());
        if (req.cidade() != null) pedido.setCidade(req.cidade().trim());
        if (req.estado() != null && !req.estado().isBlank()) {
            String uf = req.estado().trim().toUpperCase(Locale.ROOT);
            if (!fiscalValidationService.isUfValida(uf)) {
                throw new RegraNegocioException("UF inválida ('" + req.estado() + "'). Use sigla oficial (ex.: SP, RJ, MG).");
            }
            pedido.setEstado(uf);
        }

        pedidoRepository.save(pedido);

        Usuario op = operadorId != null ? usuarioRepository.findById(operadorId).orElse(null) : null;
        registrarEvento(null, pedido.getId(), pedido.getCanalVenda() == CanalVenda.BALCAO ? "NFCE" : "NFE",
                "CORRECAO_CADASTRO", null,
                "Dados fiscais do destinatário atualizados na venda #" + pedido.getId()
                        + " (" + resolverClienteNome(pedido) + ").",
                op != null ? op.getNome() : "Painel Fiscal");

        String modelo = pedido.getCanalVenda() == CanalVenda.BALCAO ? "NFCE" : "NFE";
        return fiscalValidationService.validarPedidoParaEmissao(pedido, modelo, carregarProdutosDoPedido(pedido));
    }

    // ==================== AUDITORIA & CORREÇÃO EM LOTE DO CATÁLOGO ====================

    @Transactional(readOnly = true)
    public AuditoriaCatalogoFiscalResponse auditarCatalogoFiscal(boolean somenteComPendencia) {
        List<Produto> ativos = produtoRepository.findAll().stream()
                .filter(Produto::isActive)
                .toList();

        List<ProdutoAuditoriaFiscalDTO> todos = ativos.stream()
                .map(fiscalValidationService::auditarProduto)
                .sorted(Comparator.comparing(ProdutoAuditoriaFiscalDTO::apto)
                        .thenComparing(ProdutoAuditoriaFiscalDTO::name, String.CASE_INSENSITIVE_ORDER))
                .toList();

        int prontos = (int) todos.stream().filter(ProdutoAuditoriaFiscalDTO::apto).count();
        int comPendencia = todos.size() - prontos;
        double pct = todos.isEmpty() ? 100.0 : Math.round(((double) prontos / todos.size()) * 1000.0) / 10.0;

        List<ProdutoAuditoriaFiscalDTO> filtrados = somenteComPendencia
                ? todos.stream().filter(p -> !p.apto()).toList()
                : todos;

        return new AuditoriaCatalogoFiscalResponse(todos.size(), prontos, comPendencia, pct, filtrados);
    }

    @Transactional
    public Map<String, Object> corrigirCatalogoFiscalEmLote(Long operadorId) {
        List<Produto> ativos = produtoRepository.findAll().stream()
                .filter(Produto::isActive)
                .toList();

        int corrigidos = 0;
        for (Produto p : ativos) {
            ProdutoAuditoriaFiscalDTO aud = fiscalValidationService.auditarProduto(p);
            if (aud.apto()) continue;

            SugestaoFiscalProdutoDTO sug = aud.sugestao();
            if (!fiscalValidationService.isNcmValido(p.getNcm())) {
                p.setNcm(sug.ncm());
            }
            if (!fiscalValidationService.isCfopValido(p.getCfop())) {
                p.setCfop(sug.cfop());
            }
            if (!fiscalValidationService.isCsosnValido(p.getCsosn())) {
                p.setCsosn(sug.csosn());
            }
            if (!fiscalValidationService.isOrigemValida(p.getOrigem())) {
                p.setOrigem("0");
            }
            if (!fiscalValidationService.isUnidadeValida(p.getUnidadeComercial())) {
                p.setUnidadeComercial(sug.unidadeComercial());
            }
            boolean exigeSt = "500".equals(digitsOnly(p.getCsosn())) || "5405".equals(digitsOnly(p.getCfop()));
            if (exigeSt && !fiscalValidationService.isCestValido(p.getCest())) {
                if (sug.cest() != null && fiscalValidationService.isCestValido(sug.cest())) {
                    p.setCest(sug.cest());
                } else {
                    // Se não há CEST de autopeça ST aplicável, ajusta coerentemente para tributação normal Simples (102/5102)
                    p.setCsosn("102");
                    p.setCfop("5102");
                    p.setCest(null);
                }
            } else if (p.getCest() != null && !p.getCest().isBlank() && !fiscalValidationService.isCestValido(p.getCest())) {
                p.setCest(null);
            }

            produtoRepository.save(p);
            corrigidos++;
        }

        Usuario op = operadorId != null ? usuarioRepository.findById(operadorId).orElse(null) : null;
        if (corrigidos > 0) {
            registrarEvento(null, null, null, "CORRECAO_CADASTRO", null,
                    "Saneamento automático do catálogo corrigiu dados fiscais de " + corrigidos + " produto(s).",
                    op != null ? op.getNome() : "Admin");
        }

        AuditoriaCatalogoFiscalResponse apos = auditarCatalogoFiscal(false);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("corrigidos", corrigidos);
        out.put("saudeCatalogoPct", apos.percentualSaude());
        out.put("produtosComPendencia", apos.produtosComPendencia());
        return out;
    }

    // ==================== CANCELAMENTO & INUTILIZAÇÃO DE NUMERAÇÃO ====================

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

        Usuario operador = operadorId != null ? usuarioRepository.findById(operadorId).orElse(null) : null;
        String operadorNome = operador != null ? operador.getNome() : "Admin";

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
                String codSefaz = resp != null && resp.get("status_sefaz") != null
                        ? String.valueOf(resp.get("status_sefaz"))
                        : "135";
                nf.setCodigoSefaz(codSefaz);
                nf.setMensagemRetorno(msgSefaz);
            } catch (RestClientResponseException ex) {
                throw new RegraNegocioException("Erro ao cancelar nota na Focus NFe: " + ex.getResponseBodyAsString());
            } catch (Exception e) {
                throw new RegraNegocioException("Falha ao comunicar cancelamento com a Focus NFe: " + e.getMessage());
            }
        } else {
            nf.setCodigoSefaz("135");
            nf.setMensagemRetorno("Evento de cancelamento registrado (modo simulado — XML salvo no PostgreSQL).");
        }

        nf.setStatus("CANCELADA");
        nf.setMotivoCancelamento(motivo.length() > 250 ? motivo.substring(0, 250) : motivo);
        nf.setCanceladaEm(LocalDateTime.now());
        nf.setXmlCancelamento(gerarXmlEventoCancelamento(nf, motivo));

        NotaFiscal salva = notaFiscalRepository.save(nf);
        registrarEvento(salva.getId(), salva.getPedido().getId(), salva.getModelo(), "CANCELAMENTO", salva.getCodigoSefaz(),
                "Nota #" + safeStr(salva.getNumero()) + " cancelada. Motivo: " + motivo, operadorNome);
        return toDTO(salva);
    }

    @Transactional(readOnly = true)
    public List<NotaFiscalInutilizacaoDTO> listarInutilizacoes() {
        return notaFiscalInutilizacaoRepository.findAllByOrderByCriadoEmDesc()
                .stream()
                .map(this::toInutilizacaoDTO)
                .toList();
    }

    @Transactional
    public NotaFiscalInutilizacaoDTO inutilizarNumeracao(InutilizarNumeracaoRequest req, Long operadorId) {
        if (req == null) {
            throw new RegraNegocioException("Informe os dados para inutilização de numeração.");
        }
        String modelo = req.modelo() != null ? req.modelo().trim().toUpperCase(Locale.ROOT) : "";
        if (!"NFCE".equals(modelo) && !"NFE".equals(modelo)) {
            throw new RegraNegocioException("Modelo inválido para inutilização. Escolha NFCE (65) ou NFE (55).");
        }
        String serie = (req.serie() != null && !req.serie().isBlank()) ? req.serie().replaceAll("\\D", "") : "1";
        if (serie.isEmpty()) serie = "1";
        int ano = req.ano() != null ? req.ano() : LocalDate.now().getYear();
        if (req.numeroInicial() == null || req.numeroFinal() == null
                || req.numeroInicial() <= 0 || req.numeroFinal() < req.numeroInicial()) {
            throw new RegraNegocioException("Informe uma faixa numérica válida (Número Inicial > 0 e Número Final >= Número Inicial).");
        }
        if ((req.numeroFinal() - req.numeroInicial()) > 100) {
            throw new RegraNegocioException("Por segurança, inutilize no máximo 100 números por solicitação.");
        }
        String justificativa = req.justificativa() != null ? req.justificativa().trim() : "";
        if (justificativa.length() < 15) {
            throw new RegraNegocioException("A justificativa de inutilização deve ter no mínimo 15 caracteres (exigência SEFAZ).");
        }

        // Verifica sobreposição com faixa já inutilizada
        List<NotaFiscalInutilizacao> existentes = notaFiscalInutilizacaoRepository
                .findByModeloAndSerieAndAnoOrderByNumeroInicialAsc(modelo, serie, ano);
        for (NotaFiscalInutilizacao ex : existentes) {
            if ("HOMOLOGADA".equals(ex.getStatus())
                    && req.numeroInicial() <= ex.getNumeroFinal()
                    && req.numeroFinal() >= ex.getNumeroInicial()) {
                throw new RegraNegocioException(
                        "A faixa " + req.numeroInicial() + "–" + req.numeroFinal() + " sobrepõe uma inutilização já homologada ("
                                + ex.getNumeroInicial() + "–" + ex.getNumeroFinal() + ").");
            }
        }

        Usuario op = operadorId != null ? usuarioRepository.findById(operadorId).orElse(null) : null;
        String operadorNome = op != null ? op.getNome() : "Admin";

        NotaFiscalInutilizacao inut = new NotaFiscalInutilizacao();
        inut.setModelo(modelo);
        inut.setSerie(serie);
        inut.setAno(ano);
        inut.setNumeroInicial(req.numeroInicial());
        inut.setNumeroFinal(req.numeroFinal());
        inut.setJustificativa(justificativa.length() > 250 ? justificativa.substring(0, 250) : justificativa);
        inut.setOperadorNome(operadorNome);

        if (isFocusNfeConfigurado()) {
            String endpoint = "NFCE".equals(modelo) ? "nfce" : "nfe";
            inut.setAmbiente("producao".equalsIgnoreCase(focusAmbiente) ? "PRODUCAO" : "HOMOLOGACAO");
            Map<String, Object> body = new LinkedHashMap<>();
            body.put("cnpj", digitsOnly(emitenteCnpj));
            body.put("serie", serie);
            body.put("numero_inicial", req.numeroInicial());
            body.put("numero_final", req.numeroFinal());
            body.put("justificativa", justificativa);
            try {
                Map<String, Object> resp = restClient.post()
                        .uri(getFocusBaseUrl() + "/v2/" + endpoint + "/inutilizacao")
                        .header("Authorization", buildBasicAuth())
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(body)
                        .retrieve()
                        .body(MAP_TYPE);
                String stFocus = resp != null ? str(resp.get("status")) : "";
                inut.setStatus("autorizado".equalsIgnoreCase(stFocus) ? "HOMOLOGADA" : "REJEITADA");
                inut.setProtocolo(resp != null && resp.get("protocolo_sefaz") != null ? str(resp.get("protocolo_sefaz")) : null);
                inut.setCodigoSefaz(resp != null && resp.get("status_sefaz") != null ? str(resp.get("status_sefaz")) : "102");
                inut.setMensagemRetorno(resp != null && resp.get("mensagem_sefaz") != null
                        ? str(resp.get("mensagem_sefaz")) : "Inutilização transmitida à SEFAZ");
            } catch (RestClientResponseException ex) {
                throw new RegraNegocioException("SEFAZ/Focus NFe recusou a inutilização: " + ex.getResponseBodyAsString());
            } catch (Exception e) {
                throw new RegraNegocioException("Falha ao comunicar inutilização com Focus NFe: " + e.getMessage());
            }
        } else {
            inut.setAmbiente("SIMULADO");
            inut.setStatus("HOMOLOGADA");
            inut.setCodigoSefaz("102");
            inut.setProtocolo("135" + String.valueOf(ano).substring(2) + String.format("%010d", System.currentTimeMillis() % 10000000000L));
            inut.setMensagemRetorno("Inutilização de número homologada (modo simulado — XML salvo no PostgreSQL).");
        }

        inut.setXmlInutilizacao(gerarXmlInutilizacao(inut));
        NotaFiscalInutilizacao salva = notaFiscalInutilizacaoRepository.save(inut);

        registrarEvento(null, null, modelo, "INUTILIZACAO", salva.getCodigoSefaz(),
                "Faixa " + modelo + " Série " + serie + " nº " + salva.getNumeroInicial() + " a " + salva.getNumeroFinal()
                        + " — " + salva.getStatus() + ". Motivo: " + justificativa,
                operadorNome);

        return toInutilizacaoDTO(salva);
    }

    // ==================== DOWNLOAD DE XML & LOTE CONTÁBIL (.ZIP) ====================

    @Transactional(readOnly = true)
    public XmlDownloadFile baixarXmlNota(Long notaId) {
        NotaFiscal nf = notaFiscalRepository.findById(notaId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Nota fiscal não encontrada."));
        String xml = nf.getXmlAutorizado();
        if (xml == null || xml.isBlank()) {
            // Gera XML de respaldo a partir dos dados salvos para notas emitidas antes desta versão
            Pedido pedido = pedidoRepository.findWithDetailsById(nf.getPedido().getId()).orElse(nf.getPedido());
            xml = gerarXmlSefaz400(nf, pedido, carregarProdutosDoPedido(pedido));
        }
        String nomeArq = (nf.getChaveAcesso() != null && !nf.getChaveAcesso().isBlank()
                ? nf.getChaveAcesso()
                : nf.getReferencia()) + "-" + nf.getModelo().toLowerCase(Locale.ROOT) + ".xml";
        return new XmlDownloadFile(nomeArq, "application/xml; charset=UTF-8", xml.getBytes(StandardCharsets.UTF_8));
    }

    @Transactional(readOnly = true)
    public XmlDownloadFile exportarLoteXmlZip(LocalDate inicioRaw, LocalDate fimRaw, String modeloRaw) {
        LocalDate fim = fimRaw != null ? fimRaw : LocalDate.now();
        LocalDate ini = inicioRaw != null ? inicioRaw : fim.withDayOfMonth(1);
        if (fim.isBefore(ini)) {
            LocalDate tmp = ini;
            ini = fim;
            fim = tmp;
        }
        String modeloFiltro = blankToNull(modeloRaw);

        List<NotaFiscal> notas = notaFiscalRepository
                .findByCriadoEmBetweenOrderByCriadoEmDesc(ini.atStartOfDay(), fim.atTime(FIM_DIA_SEGURO))
                .stream()
                .filter(n -> modeloFiltro == null || modeloFiltro.equalsIgnoreCase(n.getModelo()))
                .filter(n -> "AUTORIZADA".equals(n.getStatus()) || "CANCELADA".equals(n.getStatus()))
                .toList();

        List<NotaFiscalInutilizacao> inuts = notaFiscalInutilizacaoRepository
                .findByCriadoEmBetweenOrderByCriadoEmDesc(ini.atStartOfDay(), fim.atTime(FIM_DIA_SEGURO))
                .stream()
                .filter(i -> modeloFiltro == null || modeloFiltro.equalsIgnoreCase(i.getModelo()))
                .toList();

        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        try (ZipOutputStream zos = new ZipOutputStream(baos, StandardCharsets.UTF_8)) {
            int count = 0;
            for (NotaFiscal nf : notas) {
                String xml = nf.getXmlAutorizado();
                if (xml == null || xml.isBlank()) {
                    Pedido pedido = pedidoRepository.findWithDetailsById(nf.getPedido().getId()).orElse(nf.getPedido());
                    xml = gerarXmlSefaz400(nf, pedido, carregarProdutosDoPedido(pedido));
                }
                String base = (nf.getChaveAcesso() != null && !nf.getChaveAcesso().isBlank())
                        ? nf.getChaveAcesso()
                        : nf.getReferencia();
                String pasta = "CANCELADA".equals(nf.getStatus()) ? "canceladas/" : "autorizadas/";
                zos.putNextEntry(new ZipEntry(pasta + base + "-procNFe.xml"));
                zos.write(xml.getBytes(StandardCharsets.UTF_8));
                zos.closeEntry();
                count++;

                if ("CANCELADA".equals(nf.getStatus()) && nf.getXmlCancelamento() != null && !nf.getXmlCancelamento().isBlank()) {
                    zos.putNextEntry(new ZipEntry("canceladas/" + base + "-procEventoCanc.xml"));
                    zos.write(nf.getXmlCancelamento().getBytes(StandardCharsets.UTF_8));
                    zos.closeEntry();
                }
            }
            for (NotaFiscalInutilizacao inut : inuts) {
                if (inut.getXmlInutilizacao() != null && !inut.getXmlInutilizacao().isBlank()) {
                    String fn = "inutilizadas/" + inut.getModelo() + "-S" + inut.getSerie() + "-"
                            + inut.getNumeroInicial() + "-a-" + inut.getNumeroFinal() + "-procInut.xml";
                    zos.putNextEntry(new ZipEntry(fn));
                    zos.write(inut.getXmlInutilizacao().getBytes(StandardCharsets.UTF_8));
                    zos.closeEntry();
                    count++;
                }
            }
            // Inclui resumo README para a contabilidade
            String resumoTxt = "GUINACAR AUTOMOTIVE — LOTE DE XMLs FISCAIS (POSTGRESQL)\n"
                    + "Periodo: " + ini + " ate " + fim + "\n"
                    + "Emitente CNPJ: " + emitenteCnpj + " (" + emitenteUf + ")\n"
                    + "Notas no lote: " + notas.size() + "\n"
                    + "Inutilizacoes no lote: " + inuts.size() + "\n"
                    + "Total de arquivos XML: " + count + "\n"
                    + "Gerado em: " + LocalDateTime.now() + "\n";
            zos.putNextEntry(new ZipEntry("RESUMO-CONTABILIDADE.txt"));
            zos.write(resumoTxt.getBytes(StandardCharsets.UTF_8));
            zos.closeEntry();
        } catch (IOException e) {
            throw new RegraNegocioException("Erro ao compactar lote de XMLs: " + e.getMessage());
        }

        String filename = "guinacar-xmls-" + ini + "-a-" + fim + ".zip";
        return new XmlDownloadFile(filename, "application/zip", baos.toByteArray());
    }

    // ==================== TRANSMISSÃO (FOCUS NFE / SIMULADO) & GERAÇÃO XML 4.00 ====================

    private void transmitirNota(NotaFiscal nf, Pedido pedido, String modelo, Map<String, Produto> produtosMap) {
        if (isFocusNfeConfigurado()) {
            emitirViaFocusNfe(nf, pedido, modelo, produtosMap);
        } else {
            emitirSimulada(nf, pedido, modelo, produtosMap);
        }
    }

    private void emitirSimulada(NotaFiscal nf, Pedido pedido, String modelo, Map<String, Produto> produtosMap) {
        LocalDateTime agora = LocalDateTime.now();
        String numero = String.format("%06d", ((pedido.getId() * 17 + nf.getTentativasEmissao()) % 999999) + 1);
        String cnpj = digitsOnly(emitenteCnpj);
        if (cnpj.length() != 14) cnpj = "24642205000139";
        String modCod = "NFCE".equals(modelo) ? "65" : "55";
        String aamm = agora.format(DateTimeFormatter.ofPattern("yyMM"));
        String chaveSemDv = "35" + aamm + cnpj + modCod + "001" + String.format("%09d", Long.parseLong(numero)) + "1"
                + String.format("%08d", Math.abs(nf.getReferencia().hashCode()) % 100000000);
        if (chaveSemDv.length() > 43) chaveSemDv = chaveSemDv.substring(0, 43);
        while (chaveSemDv.length() < 43) chaveSemDv = chaveSemDv + "0";
        String chave = chaveSemDv + calcularDvChaveNfe(chaveSemDv);

        nf.setStatus("AUTORIZADA");
        nf.setAmbiente("SIMULADO");
        nf.setNumero(numero);
        nf.setSerie("1");
        nf.setChaveAcesso(chave);
        nf.setProtocolo("135" + aamm + String.format("%08d", pedido.getId()));
        nf.setCodigoSefaz("100");
        nf.setQrcodeUrl("https://www.nfce.fazenda.sp.gov.br/NFCeConsultaPublica/Paginas/ConsultaQRCode.aspx?p=" + chave + "|2|2|1");
        nf.setEmitidaEm(agora);
        nf.setMensagemRetorno("Autorizado o uso da " + modelo + " (Modo Simulado · Pré-validação SEFAZ 100% aprovada · XML salvo no PostgreSQL).");
        nf.setXmlAutorizado(gerarXmlSefaz400(nf, pedido, produtosMap));
    }

    private void emitirViaFocusNfe(NotaFiscal nf, Pedido pedido, String modelo, Map<String, Produto> produtosMap) {
        String endpoint = "NFCE".equals(modelo) ? "nfce" : "nfe";
        nf.setAmbiente("producao".equalsIgnoreCase(focusAmbiente) ? "PRODUCAO" : "HOMOLOGACAO");

        try {
            Map<String, Object> payload = montarPayloadFocus(pedido, modelo, produtosMap);
            Map<String, Object> json = restClient.post()
                    .uri(getFocusBaseUrl() + "/v2/" + endpoint + "?ref=" + nf.getReferencia())
                    .header("Authorization", buildBasicAuth())
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .body(MAP_TYPE);

            if (json != null) {
                aplicarRetornoFocus(nf, json);
                tentarPersistirXmlFocusNoPostgres(nf);
            }
        } catch (RestClientResponseException ex) {
            // Registra como REJEITADA no banco para tratamento imediato no Painel Fiscal (sem perder histórico!)
            String body = ex.getResponseBodyAsString();
            nf.setStatus("REJEITADA");
            nf.setCodigoSefaz(fiscalValidationService.extrairCodigoSefaz(null, body));
            nf.setMensagemRetorno(truncar("Focus NFe / SEFAZ (" + ex.getStatusCode().value() + "): " + body, 490));
            log.warn("Rejeição Focus NFe {} pedido #{}: {}", modelo, pedido.getId(), body);
        } catch (Exception e) {
            nf.setStatus("REJEITADA");
            nf.setCodigoSefaz("999");
            nf.setMensagemRetorno(truncar("Falha de comunicação com SEFAZ / Focus NFe: " + e.getMessage(), 490));
            log.error("Erro ao transmitir {} via Focus NFe para pedido #{}", modelo, pedido.getId(), e);
        }
    }

    private void aplicarRetornoFocus(NotaFiscal nf, Map<String, Object> json) {
        String statusFocus = str(json.get("status"));
        switch (statusFocus.toLowerCase(Locale.ROOT)) {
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
        if (json.get("status_sefaz") != null) nf.setCodigoSefaz(String.valueOf(json.get("status_sefaz")));
        if (json.get("mensagem_sefaz") != null) {
            String msg = String.valueOf(json.get("mensagem_sefaz"));
            nf.setMensagemRetorno(truncar(msg, 490));
            if (nf.getCodigoSefaz() == null) {
                nf.setCodigoSefaz(fiscalValidationService.extrairCodigoSefaz(null, msg));
            }
        }
        if ("AUTORIZADA".equals(nf.getStatus()) && nf.getEmitidaEm() == null) {
            nf.setEmitidaEm(LocalDateTime.now());
        }
    }

    private void tentarPersistirXmlFocusNoPostgres(NotaFiscal nf) {
        if (!"AUTORIZADA".equals(nf.getStatus()) || nf.getXmlUrl() == null || nf.getXmlUrl().isBlank()) {
            return;
        }
        if (nf.getXmlAutorizado() != null && !nf.getXmlAutorizado().isBlank()) {
            return;
        }
        try {
            String xmlBody = restClient.get()
                    .uri(nf.getXmlUrl())
                    .header("Authorization", buildBasicAuth())
                    .retrieve()
                    .body(String.class);
            if (xmlBody != null && xmlBody.contains("<")) {
                nf.setXmlAutorizado(xmlBody);
            }
        } catch (Exception e) {
            log.warn("Não foi possível baixar o XML oficial da Focus NFe ({}): {}", nf.getReferencia(), e.getMessage());
        }
    }

    private Map<String, Object> montarPayloadFocus(Pedido pedido, String modelo, Map<String, Produto> produtosMap) {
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
        payload.put("cnpj_emitente", digitsOnly(emitenteCnpj));

        String docCliente = resolverDocCliente(pedido);
        if (docCliente.length() == 11) {
            payload.put("cpf_destinatario", docCliente);
        } else if (docCliente.length() == 14) {
            payload.put("cnpj_destinatario", docCliente);
        }

        String nomeCliente = resolverClienteNome(pedido);
        if (!"NFCE".equals(modelo) || !docCliente.isEmpty()) {
            payload.put("nome_destinatario", nomeCliente);
        }

        if ("NFE".equals(modelo) && pedido.getCep() != null && !pedido.getCep().isBlank()) {
            payload.put("logradouro_destinatario", pedido.getLogradouro());
            payload.put("numero_destinatario", pedido.getNumero() != null && !pedido.getNumero().isBlank() ? pedido.getNumero() : "S/N");
            payload.put("bairro_destinatario", pedido.getBairro() != null && !pedido.getBairro().isBlank() ? pedido.getBairro() : "Centro");
            payload.put("municipio_destinatario", pedido.getCidade());
            payload.put("uf_destinatario", pedido.getEstado());
            payload.put("cep_destinatario", digitsOnly(pedido.getCep()));
        }

        payload.put("valor_frete", pedido.getFrete() != null ? pedido.getFrete() : BigDecimal.ZERO);
        payload.put("valor_desconto", pedido.getDesconto() != null ? pedido.getDesconto() : BigDecimal.ZERO);
        payload.put("valor_produtos", pedido.getSubtotal());
        payload.put("valor_total", pedido.getTotal());

        List<Map<String, Object>> itens = new ArrayList<>();
        int idx = 1;
        for (ItemPedido it : pedido.getItens()) {
            Produto prod = produtosMap.get(it.getProdutoSlug());
            String ncm = prod != null && fiscalValidationService.isNcmValido(prod.getNcm())
                    ? digitsOnly(prod.getNcm()) : "87089990";
            String cfopBase = prod != null && prod.getCfop() != null && !prod.getCfop().isBlank() ? prod.getCfop() : "5102";
            String cfop = fiscalValidationService.resolverCfopOperacao(cfopBase, modelo, pedido.getEstado());
            String csosn = prod != null && fiscalValidationService.isCsosnValido(prod.getCsosn()) ? digitsOnly(prod.getCsosn()) : "102";
            String origem = prod != null && fiscalValidationService.isOrigemValida(prod.getOrigem()) ? prod.getOrigem().trim() : "0";
            String un = prod != null && fiscalValidationService.isUnidadeValida(prod.getUnidadeComercial())
                    ? prod.getUnidadeComercial().trim().toUpperCase(Locale.ROOT) : "UN";
            BigDecimal bruto = it.getPrecoUnitario().multiply(BigDecimal.valueOf(it.getQuantidade())).setScale(2, RoundingMode.HALF_UP);

            Map<String, Object> itemMap = new LinkedHashMap<>();
            itemMap.put("numero_item", idx++);
            itemMap.put("codigo_produto", prod != null && prod.getSku() != null ? prod.getSku() : it.getProdutoSlug());
            itemMap.put("descricao", it.getNome());
            itemMap.put("codigo_ncm", ncm);
            if (prod != null && fiscalValidationService.isCestValido(prod.getCest())) {
                itemMap.put("cest", digitsOnly(prod.getCest()));
            }
            itemMap.put("cfop", cfop);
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

        String formaFocus = mapearFormaPagamentoSefaz(pedido.getFormaPagamento());
        payload.put("formas_pagamento", List.of(Map.of(
                "forma_pagamento", formaFocus,
                "valor_pagamento", pedido.getTotal()
        )));

        return payload;
    }

    /**
     * Gera XML estruturado no padrão SEFAZ 4.00 (nfeProc) para guarda definitiva no PostgreSQL.
     */
    private String gerarXmlSefaz400(NotaFiscal nf, Pedido pedido, Map<String, Produto> produtosMap) {
        String modCod = "NFCE".equals(nf.getModelo()) ? "65" : "55";
        String tpAmb = "PRODUCAO".equals(nf.getAmbiente()) ? "1" : "2";
        String dhEmi = OffsetDateTime.now(ZoneOffset.ofHours(-3)).format(DateTimeFormatter.ISO_OFFSET_DATE_TIME);
        String chave = nf.getChaveAcesso() != null ? nf.getChaveAcesso() : "";
        String cnpjEmit = digitsOnly(emitenteCnpj);
        String docCli = resolverDocCliente(pedido);
        String nomeCli = resolverClienteNome(pedido);

        StringBuilder sb = new StringBuilder(2048);
        sb.append("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n");
        sb.append("<nfeProc versao=\"4.00\" xmlns=\"http://www.portalfiscal.inf.br/nfe\">\n");
        sb.append("  <NFe>\n");
        sb.append("    <infNFe versao=\"4.00\" Id=\"NFe").append(xmlEsc(chave)).append("\">\n");
        sb.append("      <ide>\n");
        sb.append("        <cUF>35</cUF>\n");
        sb.append("        <natOp>VENDA DE MERCADORIA ADQUIRIDA OU RECEBIDA DE TERCEIROS</natOp>\n");
        sb.append("        <mod>").append(modCod).append("</mod>\n");
        sb.append("        <serie>").append(xmlEsc(nf.getSerie() != null ? nf.getSerie() : "1")).append("</serie>\n");
        sb.append("        <nNF>").append(xmlEsc(nf.getNumero() != null ? nf.getNumero() : "1")).append("</nNF>\n");
        sb.append("        <dhEmi>").append(dhEmi).append("</dhEmi>\n");
        sb.append("        <tpNF>1</tpNF>\n");
        sb.append("        <tpAmb>").append(tpAmb).append("</tpAmb>\n");
        sb.append("        <finNFe>1</finNFe>\n");
        sb.append("        <indFinal>1</indFinal>\n");
        sb.append("        <indPres>").append("NFCE".equals(nf.getModelo()) ? "1" : "2").append("</indPres>\n");
        sb.append("      </ide>\n");
        sb.append("      <emit>\n");
        sb.append("        <CNPJ>").append(xmlEsc(cnpjEmit)).append("</CNPJ>\n");
        sb.append("        <xNome>GUINACAR AUTOMOTIVE AUTOPECAS LTDA</xNome>\n");
        sb.append("        <enderEmit><UF>").append(xmlEsc(emitenteUf)).append("</UF><xMun>BARUERI</xMun></enderEmit>\n");
        sb.append("        <CRT>").append(xmlEsc(emitenteCrt)).append("</CRT>\n");
        sb.append("      </emit>\n");
        if (!docCli.isEmpty() || "NFE".equals(nf.getModelo())) {
            sb.append("      <dest>\n");
            if (docCli.length() == 11) {
                sb.append("        <CPF>").append(docCli).append("</CPF>\n");
            } else if (docCli.length() == 14) {
                sb.append("        <CNPJ>").append(docCli).append("</CNPJ>\n");
            }
            sb.append("        <xNome>").append(xmlEsc(nomeCli)).append("</xNome>\n");
            if ("NFE".equals(nf.getModelo()) && pedido.getCep() != null) {
                sb.append("        <enderDest>")
                        .append("<xLgr>").append(xmlEsc(pedido.getLogradouro())).append("</xLgr>")
                        .append("<nro>").append(xmlEsc(pedido.getNumero() != null ? pedido.getNumero() : "S/N")).append("</nro>")
                        .append("<xBairro>").append(xmlEsc(pedido.getBairro())).append("</xBairro>")
                        .append("<xMun>").append(xmlEsc(pedido.getCidade())).append("</xMun>")
                        .append("<UF>").append(xmlEsc(pedido.getEstado())).append("</UF>")
                        .append("<CEP>").append(digitsOnly(pedido.getCep())).append("</CEP>")
                        .append("</enderDest>\n");
            }
            sb.append("      </dest>\n");
        }

        int nItem = 1;
        if (pedido.getItens() != null) {
            for (ItemPedido it : pedido.getItens()) {
                Produto prod = produtosMap.get(it.getProdutoSlug());
                String ncm = prod != null && fiscalValidationService.isNcmValido(prod.getNcm()) ? digitsOnly(prod.getNcm()) : "87089990";
                String cest = prod != null && fiscalValidationService.isCestValido(prod.getCest()) ? digitsOnly(prod.getCest()) : null;
                String cfop = fiscalValidationService.resolverCfopOperacao(prod != null ? prod.getCfop() : "5102", nf.getModelo(), pedido.getEstado());
                String csosn = prod != null && fiscalValidationService.isCsosnValido(prod.getCsosn()) ? digitsOnly(prod.getCsosn()) : "102";
                String origem = prod != null && fiscalValidationService.isOrigemValida(prod.getOrigem()) ? prod.getOrigem().trim() : "0";
                String un = prod != null && fiscalValidationService.isUnidadeValida(prod.getUnidadeComercial()) ? prod.getUnidadeComercial().trim() : "UN";
                BigDecimal vProd = it.getPrecoUnitario().multiply(BigDecimal.valueOf(it.getQuantidade())).setScale(2, RoundingMode.HALF_UP);

                sb.append("      <det nItem=\"").append(nItem++).append("\">\n");
                sb.append("        <prod>\n");
                sb.append("          <cProd>").append(xmlEsc(prod != null && prod.getSku() != null ? prod.getSku() : it.getProdutoSlug())).append("</cProd>\n");
                sb.append("          <xProd>").append(xmlEsc(it.getNome())).append("</xProd>\n");
                sb.append("          <NCM>").append(ncm).append("</NCM>\n");
                if (cest != null) sb.append("          <CEST>").append(cest).append("</CEST>\n");
                sb.append("          <CFOP>").append(cfop).append("</CFOP>\n");
                sb.append("          <uCom>").append(xmlEsc(un)).append("</uCom>\n");
                sb.append("          <qCom>").append(it.getQuantidade()).append("</qCom>\n");
                sb.append("          <vUnCom>").append(it.getPrecoUnitario().setScale(2, RoundingMode.HALF_UP)).append("</vUnCom>\n");
                sb.append("          <vProd>").append(vProd).append("</vProd>\n");
                sb.append("        </prod>\n");
                sb.append("        <imposto><ICMS><ICMSSN").append(csosn).append(">")
                        .append("<orig>").append(origem).append("</orig>")
                        .append("<CSOSN>").append(csosn).append("</CSOSN>")
                        .append("</ICMSSN").append(csosn).append("></ICMS></imposto>\n");
                sb.append("      </det>\n");
            }
        }

        sb.append("      <total><ICMSTot>")
                .append("<vProd>").append(fmtDec(pedido.getSubtotal())).append("</vProd>")
                .append("<vFrete>").append(fmtDec(pedido.getFrete())).append("</vFrete>")
                .append("<vDesc>").append(fmtDec(pedido.getDesconto())).append("</vDesc>")
                .append("<vNF>").append(fmtDec(pedido.getTotal())).append("</vNF>")
                .append("<vTotTrib>").append(fmtDec(nf.getValorTributosAprox())).append("</vTotTrib>")
                .append("</ICMSTot></total>\n");
        sb.append("      <pag><detPag><tPag>").append(mapearFormaPagamentoSefaz(pedido.getFormaPagamento()))
                .append("</tPag><vPag>").append(fmtDec(pedido.getTotal())).append("</vPag></detPag></pag>\n");
        sb.append("    </infNFe>\n");
        sb.append("  </NFe>\n");
        sb.append("  <protNFe versao=\"4.00\"><infProt>")
                .append("<tpAmb>").append(tpAmb).append("</tpAmb>")
                .append("<chNFe>").append(xmlEsc(chave)).append("</chNFe>")
                .append("<dhRecbto>").append(dhEmi).append("</dhRecbto>")
                .append("<nProt>").append(xmlEsc(nf.getProtocolo())).append("</nProt>")
                .append("<cStat>").append(xmlEsc(nf.getCodigoSefaz() != null ? nf.getCodigoSefaz() : "100")).append("</cStat>")
                .append("<xMotivo>").append(xmlEsc(nf.getMensagemRetorno())).append("</xMotivo>")
                .append("</infProt></protNFe>\n");
        sb.append("</nfeProc>\n");
        return sb.toString();
    }

    private String gerarXmlEventoCancelamento(NotaFiscal nf, String motivo) {
        String dh = OffsetDateTime.now(ZoneOffset.ofHours(-3)).format(DateTimeFormatter.ISO_OFFSET_DATE_TIME);
        return "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n"
                + "<procEventoNFe versao=\"1.00\" xmlns=\"http://www.portalfiscal.inf.br/nfe\">\n"
                + "  <evento versao=\"1.00\"><infEvento>"
                + "<chNFe>" + xmlEsc(nf.getChaveAcesso()) + "</chNFe>"
                + "<dhEvento>" + dh + "</dhEvento>"
                + "<tpEvento>110111</tpEvento>"
                + "<detEvento><descEvento>Cancelamento</descEvento><nProt>" + xmlEsc(nf.getProtocolo()) + "</nProt>"
                + "<xJust>" + xmlEsc(motivo) + "</xJust></detEvento>"
                + "</infEvento></evento>\n"
                + "  <retEvento versao=\"1.00\"><infEvento>"
                + "<cStat>" + xmlEsc(nf.getCodigoSefaz() != null ? nf.getCodigoSefaz() : "135") + "</cStat>"
                + "<xMotivo>" + xmlEsc(nf.getMensagemRetorno()) + "</xMotivo>"
                + "</infEvento></retEvento>\n"
                + "</procEventoNFe>\n";
    }

    private String gerarXmlInutilizacao(NotaFiscalInutilizacao inut) {
        String modCod = "NFCE".equals(inut.getModelo()) ? "65" : "55";
        String dh = OffsetDateTime.now(ZoneOffset.ofHours(-3)).format(DateTimeFormatter.ISO_OFFSET_DATE_TIME);
        return "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n"
                + "<procInutNFe versao=\"4.00\" xmlns=\"http://www.portalfiscal.inf.br/nfe\">\n"
                + "  <inutNFe versao=\"4.00\"><infInut>"
                + "<cUF>35</cUF><ano>" + String.valueOf(inut.getAno()).substring(2) + "</ano>"
                + "<CNPJ>" + digitsOnly(emitenteCnpj) + "</CNPJ>"
                + "<mod>" + modCod + "</mod><serie>" + xmlEsc(inut.getSerie()) + "</serie>"
                + "<nNFIni>" + inut.getNumeroInicial() + "</nNFIni><nNFFin>" + inut.getNumeroFinal() + "</nNFFin>"
                + "<xJust>" + xmlEsc(inut.getJustificativa()) + "</xJust>"
                + "</infInut></inutNFe>\n"
                + "  <retInutNFe versao=\"4.00\"><infInut>"
                + "<cStat>" + xmlEsc(inut.getCodigoSefaz()) + "</cStat>"
                + "<xMotivo>" + xmlEsc(inut.getMensagemRetorno()) + "</xMotivo>"
                + "<dhRecbto>" + dh + "</dhRecbto>"
                + "<nProt>" + xmlEsc(inut.getProtocolo()) + "</nProt>"
                + "</infInut></retInutNFe>\n"
                + "</procInutNFe>\n";
    }

    // ==================== HELPERS ====================

    private void registrarEvento(Long notaId, Long pedidoId, String modelo, String tipoEvento,
                                 String codigoSefaz, String mensagem, String operadorNome) {
        NotaFiscalEvento ev = new NotaFiscalEvento();
        ev.setNotaFiscalId(notaId);
        ev.setPedidoId(pedidoId);
        ev.setModelo(modelo);
        ev.setTipoEvento(tipoEvento != null ? tipoEvento : "EVENTO");
        ev.setCodigoSefaz(codigoSefaz);
        ev.setMensagem(truncar(mensagem, 580));
        ev.setOperadorNome(operadorNome != null ? operadorNome : "Sistema");
        notaFiscalEventoRepository.save(ev);
    }

    private Map<String, Produto> carregarProdutosDoPedido(Pedido pedido) {
        Map<String, Produto> map = new HashMap<>();
        if (pedido == null || pedido.getItens() == null) return map;
        for (ItemPedido it : pedido.getItens()) {
            if (it.getProdutoSlug() != null && !map.containsKey(it.getProdutoSlug())) {
                produtoRepository.findBySlug(it.getProdutoSlug()).ifPresent(p -> map.put(it.getProdutoSlug(), p));
            }
        }
        return map;
    }

    private String gerarReferenciaUnica(String modelo, Long pedidoId) {
        return "GC-" + modelo + "-" + pedidoId + "-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase(Locale.ROOT);
    }

    private int calcularDvChaveNfe(String chave43) {
        int peso = 2;
        int soma = 0;
        for (int i = chave43.length() - 1; i >= 0; i--) {
            soma += (chave43.charAt(i) - '0') * peso;
            peso = (peso == 9) ? 2 : peso + 1;
        }
        int resto = soma % 11;
        return (resto == 0 || resto == 1) ? 0 : 11 - resto;
    }

    private String mapearFormaPagamentoSefaz(FormaPagamento fp) {
        return switch (fp != null ? fp : FormaPagamento.DINHEIRO) {
            case DINHEIRO -> "01";
            case CARTAO_CREDITO -> "03";
            case CARTAO_DEBITO -> "04";
            case BOLETO -> "15";
            case PIX -> "17";
            default -> "99";
        };
    }

    private String resolverClienteNome(Pedido p) {
        if (p.getClienteNomeAvulso() != null && !p.getClienteNomeAvulso().isBlank()) {
            return p.getClienteNomeAvulso().trim();
        }
        return p.getUsuario() != null ? p.getUsuario().getNome() : "Consumidor Final";
    }

    private String resolverDocCliente(Pedido pedido) {
        if (pedido.getCpfNota() != null && !pedido.getCpfNota().isBlank()) {
            return digitsOnly(pedido.getCpfNota());
        }
        if (pedido.getUsuario() != null
                && !CONSUMIDOR_FINAL_EMAIL.equalsIgnoreCase(pedido.getUsuario().getEmail())
                && pedido.getUsuario().getDocumentoPrincipal() != null) {
            return digitsOnly(pedido.getUsuario().getDocumentoPrincipal());
        }
        return "";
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

    private String safeStr(String s) {
        return s != null && !s.isBlank() ? s : "—";
    }

    private String digitsOnly(String s) {
        return s != null ? s.replaceAll("\\D", "") : "";
    }

    private String fmtDec(BigDecimal v) {
        return (v != null ? v : BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP).toPlainString();
    }

    private String truncar(String s, int max) {
        if (s == null) return "";
        return s.length() > max ? s.substring(0, max) : s;
    }

    private String xmlEsc(String s) {
        if (s == null) return "";
        return s.replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&apos;");
    }

    private String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim().toUpperCase(Locale.ROOT);
    }

    private NotaFiscalDTO toDTO(NotaFiscal n) {
        Pedido p = n.getPedido();
        String cliNome = resolverClienteNome(p);
        DiagnosticoRejeicaoDTO diag = "REJEITADA".equals(n.getStatus())
                ? fiscalValidationService.diagnosticarRejeicao(n.getCodigoSefaz(), n.getMensagemRetorno())
                : null;
        return new NotaFiscalDTO(
                n.getId(),
                p.getId(),
                p.getCanalVenda() != null ? p.getCanalVenda().name() : "ONLINE",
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
                n.getCodigoSefaz(),
                n.getMensagemRetorno(),
                n.getMotivoCancelamento(),
                n.getEmitidaPor(),
                n.getTentativasEmissao(),
                n.getXmlAutorizado() != null && !n.getXmlAutorizado().isBlank(),
                diag,
                n.getEmitidaEm(),
                n.getCanceladaEm(),
                n.getCriadoEm(),
                n.getAtualizadoEm()
        );
    }

    private NotaFiscalEventoDTO toEventoDTO(NotaFiscalEvento e) {
        return new NotaFiscalEventoDTO(
                e.getId(),
                e.getNotaFiscalId(),
                e.getPedidoId(),
                e.getModelo(),
                e.getTipoEvento(),
                e.getCodigoSefaz(),
                e.getMensagem(),
                e.getOperadorNome(),
                e.getCriadoEm()
        );
    }

    private NotaFiscalInutilizacaoDTO toInutilizacaoDTO(NotaFiscalInutilizacao i) {
        return new NotaFiscalInutilizacaoDTO(
                i.getId(),
                i.getModelo(),
                i.getSerie(),
                i.getAno(),
                i.getNumeroInicial(),
                i.getNumeroFinal(),
                i.getJustificativa(),
                i.getStatus(),
                i.getProtocolo(),
                i.getCodigoSefaz(),
                i.getMensagemRetorno(),
                i.getAmbiente(),
                i.getXmlInutilizacao() != null && !i.getXmlInutilizacao().isBlank(),
                i.getOperadorNome(),
                i.getCriadoEm()
        );
    }
}
