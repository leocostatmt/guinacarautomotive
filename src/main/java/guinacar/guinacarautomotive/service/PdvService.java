package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.dto.common.PageResponse;
import guinacar.guinacarautomotive.dto.pdv.CaixaSessaoResponse;
import guinacar.guinacarautomotive.dto.pdv.OrcamentoPdvResponse;
import guinacar.guinacarautomotive.dto.pdv.PdvAuditLogResponse;
import guinacar.guinacarautomotive.dto.pdv.PdvClienteResponse;
import guinacar.guinacarautomotive.dto.pdv.PdvEstoqueDetalheResponse;
import guinacar.guinacarautomotive.dto.pdv.PdvProdutoResponse;
import guinacar.guinacarautomotive.dto.pdv.PdvResumoDiarioResponse;
import guinacar.guinacarautomotive.dto.pdv.PdvRotinaDTOs.ConsistenciaItem;
import guinacar.guinacarautomotive.dto.pdv.PdvRotinaDTOs.DiaOperacionalResponse;
import guinacar.guinacarautomotive.dto.pdv.PdvRotinaDTOs.PdvConsistenciaDiaResponse;
import guinacar.guinacarautomotive.dto.pdv.PdvRotinaDTOs.TerminalStatusResponse;
import guinacar.guinacarautomotive.dto.pdv.PdvRotinaDTOs.TurnoOperadorDia;
import guinacar.guinacarautomotive.dto.pdv.PdvRequests.AbrirCaixaRequest;
import guinacar.guinacarautomotive.dto.pdv.PdvRequests.AjustarEstoquePdvRequest;
import guinacar.guinacarautomotive.dto.pdv.PdvRequests.ClienteRapidoRequest;
import guinacar.guinacarautomotive.dto.pdv.PdvRequests.CriarOrcamentoPdvRequest;
import guinacar.guinacarautomotive.dto.pdv.PdvRequests.DevolucaoPdvRequest;
import guinacar.guinacarautomotive.dto.pdv.PdvRequests.FecharCaixaRequest;
import guinacar.guinacarautomotive.dto.pdv.PdvRequests.FinalizarVendaPdvRequest;
import guinacar.guinacarautomotive.dto.pdv.PdvRequests.GerarPixPdvRequest;
import guinacar.guinacarautomotive.dto.pdv.PdvRequests.ItemDevolucaoPdvRequest;
import guinacar.guinacarautomotive.dto.pdv.PdvRequests.ItemVendaPdvRequest;
import guinacar.guinacarautomotive.dto.pdv.PdvRequests.MovimentacaoCaixaRequest;
import guinacar.guinacarautomotive.dto.pdv.PdvRequests.PagamentoPdvRequest;
import guinacar.guinacarautomotive.dto.pdv.PdvRequests.ValidarGerenteRequest;
import guinacar.guinacarautomotive.dto.pdv.PdvVendaResponse;
import guinacar.guinacarautomotive.dto.pdv.RetiradaOnlineResponse;
import guinacar.guinacarautomotive.dto.pedido.ItemPedidoResponse;
import guinacar.guinacarautomotive.dto.produto.CompatibilidadeDTO;
import guinacar.guinacarautomotive.dto.produto.ProdutoSpecDTO;
import guinacar.guinacarautomotive.exception.RecursoNaoEncontradoException;
import guinacar.guinacarautomotive.exception.RegraNegocioException;
import guinacar.guinacarautomotive.model.CaixaMovimentacao;
import guinacar.guinacarautomotive.model.CaixaSessao;
import guinacar.guinacarautomotive.model.CanalVenda;
import guinacar.guinacarautomotive.model.FormaPagamento;
import guinacar.guinacarautomotive.model.ItemOrcamentoPdv;
import guinacar.guinacarautomotive.model.ItemPedido;
import guinacar.guinacarautomotive.model.NotaFiscal;
import guinacar.guinacarautomotive.model.OrcamentoPdv;
import guinacar.guinacarautomotive.model.PdvAuditLog;
import guinacar.guinacarautomotive.model.PdvDiaOperacional;
import guinacar.guinacarautomotive.model.Pedido;
import guinacar.guinacarautomotive.model.Produto;
import guinacar.guinacarautomotive.model.Role;
import guinacar.guinacarautomotive.model.StatusCaixa;
import guinacar.guinacarautomotive.model.StatusPagamento;
import guinacar.guinacarautomotive.model.StatusPedido;
import guinacar.guinacarautomotive.model.TipoEntrega;
import guinacar.guinacarautomotive.model.TipoMovimentacaoCaixa;
import guinacar.guinacarautomotive.model.Usuario;
import guinacar.guinacarautomotive.repository.CaixaMovimentacaoRepository;
import guinacar.guinacarautomotive.repository.CaixaSessaoRepository;
import guinacar.guinacarautomotive.repository.NotaFiscalRepository;
import guinacar.guinacarautomotive.repository.OrcamentoPdvRepository;
import guinacar.guinacarautomotive.repository.PdvAuditLogRepository;
import guinacar.guinacarautomotive.repository.PdvDiaOperacionalRepository;
import guinacar.guinacarautomotive.repository.PedidoRepository;
import guinacar.guinacarautomotive.repository.ProdutoRepository;
import guinacar.guinacarautomotive.repository.UsuarioRepository;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.NumberFormat;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class PdvService {

    private static final String CONSUMIDOR_FINAL_EMAIL = "consumidor.final@guinacar.com.br";
    private static final BigDecimal MAX_DESCONTO_FUNCIONARIO_PCT = new BigDecimal("5.00");
    private static final BigDecimal MAX_DESCONTO_ADMIN_PCT = new BigDecimal("90.00");
    private static final BigDecimal CEM = new BigDecimal("100");
    private static final Locale PT_BR = Locale.forLanguageTag("pt-BR");
    // Microssegundo-seguro para PostgreSQL timestamp(6): evita arredondamento de LocalTime.MAX para 00:00 do dia seguinte
    private static final LocalTime FIM_DIA_SEGURO = LocalTime.of(23, 59, 59, 999_000_000);

    private final CaixaSessaoRepository caixaSessaoRepository;
    private final CaixaMovimentacaoRepository caixaMovimentacaoRepository;
    private final PdvAuditLogRepository pdvAuditLogRepository;
    private final ProdutoRepository produtoRepository;
    private final PedidoRepository pedidoRepository;
    private final UsuarioRepository usuarioRepository;
    private final PromocaoService promocaoService;
    private final PedidoEventoService pedidoEventoService;
    private final NotificacaoService notificacaoService;
    private final PasswordEncoder passwordEncoder;
    private final CpfValidator cpfValidator;
    private final CnpjValidator cnpjValidator;
    private final OrcamentoPdvRepository orcamentoPdvRepository;
    private final MercadoPagoService mercadoPagoService;
    private final EmailService emailService;
    private final NotaFiscalRepository notaFiscalRepository;
    private final PdvDiaOperacionalRepository pdvDiaOperacionalRepository;

    public PdvService(CaixaSessaoRepository caixaSessaoRepository,
                      CaixaMovimentacaoRepository caixaMovimentacaoRepository,
                      PdvAuditLogRepository pdvAuditLogRepository,
                      ProdutoRepository produtoRepository,
                      PedidoRepository pedidoRepository,
                      UsuarioRepository usuarioRepository,
                      PromocaoService promocaoService,
                      PedidoEventoService pedidoEventoService,
                      NotificacaoService notificacaoService,
                      PasswordEncoder passwordEncoder,
                      CpfValidator cpfValidator,
                      CnpjValidator cnpjValidator,
                      OrcamentoPdvRepository orcamentoPdvRepository,
                      MercadoPagoService mercadoPagoService,
                      EmailService emailService,
                      NotaFiscalRepository notaFiscalRepository,
                      PdvDiaOperacionalRepository pdvDiaOperacionalRepository) {
        this.caixaSessaoRepository = caixaSessaoRepository;
        this.caixaMovimentacaoRepository = caixaMovimentacaoRepository;
        this.pdvAuditLogRepository = pdvAuditLogRepository;
        this.produtoRepository = produtoRepository;
        this.pedidoRepository = pedidoRepository;
        this.usuarioRepository = usuarioRepository;
        this.promocaoService = promocaoService;
        this.pedidoEventoService = pedidoEventoService;
        this.notificacaoService = notificacaoService;
        this.passwordEncoder = passwordEncoder;
        this.cpfValidator = cpfValidator;
        this.cnpjValidator = cnpjValidator;
        this.orcamentoPdvRepository = orcamentoPdvRepository;
        this.mercadoPagoService = mercadoPagoService;
        this.emailService = emailService;
        this.notaFiscalRepository = notaFiscalRepository;
        this.pdvDiaOperacionalRepository = pdvDiaOperacionalRepository;
    }

    private static final List<String> TERMINAIS_DISPONIVEIS = List.of("PDV-01", "PDV-02");

    private String normalizarTerminal(String raw) {
        if (raw == null || raw.trim().isEmpty()) return "PDV-01";
        String u = raw.trim().toUpperCase(Locale.ROOT).replace(" ", "-");
        if (u.equals("2") || u.equals("PDV2") || u.equals("PDV-2") || u.equals("PDV-02") || u.equals("CAIXA-2") || u.equals("CAIXA-02")) {
            return "PDV-02";
        }
        return "PDV-01";
    }

    private String normalizarTerminalFiltro(String raw) {
        if (raw == null || raw.trim().isEmpty() || "TODOS".equalsIgnoreCase(raw.trim())) {
            return "TODOS";
        }
        return normalizarTerminal(raw);
    }

    private String nomeTerminal(String codigo) {
        return "PDV-02".equals(normalizarTerminal(codigo)) ? "PDV 2" : "PDV 1";
    }

    // ==================== GESTÃO DE CAIXA ====================

    @Transactional(readOnly = true)
    public CaixaSessaoResponse obterCaixaAberto(Long operadorId) {
        return caixaSessaoRepository
                .findFirstByOperadorIdAndStatusOrderByAbertoEmDesc(operadorId, StatusCaixa.ABERTO)
                .map(this::toCaixaResponse)
                .orElse(null);
    }

    @Transactional
    public CaixaSessaoResponse abrirCaixa(Long operadorId, AbrirCaixaRequest request) {
        Usuario operador = buscarUsuario(operadorId);
        String terminal = normalizarTerminal(request != null ? request.terminalCodigo() : null);
        String terminalLabel = nomeTerminal(terminal);

        // Rotina oficial PDV por terminal: exige Abertura do Dia naquele terminal e impede abrir após Redução Z
        LocalDate hoje = LocalDate.now();
        PdvDiaOperacional diaHoje = pdvDiaOperacionalRepository
                .findByDataOperacionalAndTerminalCodigo(hoje, terminal)
                .orElse(null);
        if (diaHoje == null) {
            throw new RegraNegocioException(
                    "O Dia Operacional do " + terminalLabel + " (" + hoje.format(DateTimeFormatter.ofPattern("dd/MM/yyyy"))
                            + ") ainda não foi aberto. Execute primeiro a Etapa 1: Abertura do Dia do " + terminalLabel + ".");
        }
        if ("REDUZIDO".equalsIgnoreCase(diaHoje.getStatus())) {
            throw new RegraNegocioException(
                    "O Dia Operacional de hoje do " + terminalLabel + " já foi encerrado e reduzido (Redução Z "
                            + (diaHoje.getCodigoReducao() != null ? diaHoje.getCodigoReducao() : "") + ").");
        }

        Optional<CaixaSessao> jaAbertoOperador = caixaSessaoRepository
                .findFirstByOperadorIdAndStatusOrderByAbertoEmDesc(operadorId, StatusCaixa.ABERTO);
        if (jaAbertoOperador.isPresent()) {
            CaixaSessao cx = jaAbertoOperador.get();
            throw new RegraNegocioException(
                    "Você já possui o caixa #" + cx.getId() + " aberto no " + nomeTerminal(cx.getTerminalCodigo()) + ".");
        }

        // Exclusividade do terminal físico: apenas 1 operador ativo por terminal (outro operador deve aguardar Troca de Turno)
        Optional<CaixaSessao> terminalOcupado = caixaSessaoRepository
                .findFirstByTerminalCodigoAndStatusOrderByAbertoEmDesc(terminal, StatusCaixa.ABERTO);
        if (terminalOcupado.isPresent()) {
            CaixaSessao ocup = terminalOcupado.get();
            String nomeOcup = ocup.getOperador() != null ? ocup.getOperador().getNome() : "outro operador";
            throw new RegraNegocioException(
                    "O " + terminalLabel + " já está em operação por " + nomeOcup + " (Caixa #" + ocup.getId()
                            + "). Realize a Saída de Operador / Troca de Turno neste terminal ou selecione outro PDV.");
        }

        BigDecimal saldoInicial = request != null && request.saldoInicial() != null
                ? request.saldoInicial().setScale(2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        if (saldoInicial.compareTo(BigDecimal.ZERO) < 0) {
            throw new RegraNegocioException("O fundo de troco inicial não pode ser negativo.");
        }

        CaixaSessao sessao = new CaixaSessao();
        sessao.setTerminalCodigo(terminal);
        sessao.setOperador(operador);
        sessao.setStatus(StatusCaixa.ABERTO);
        sessao.setSaldoInicial(saldoInicial);
        sessao.setObservacaoAbertura(limpar(request != null ? request.observacao() : null, 300));
        sessao.recalcularSaldoEsperadoDinheiro();

        CaixaSessao salva = caixaSessaoRepository.save(sessao);
        registrarLog(salva.getId(), terminal, null, operador, "ENTRADA_OPERADOR", saldoInicial,
                "[" + terminalLabel + "] Entrada do operador " + operador.getNome() + " no Caixa #" + salva.getId()
                        + " · Fundo inicial: " + fmtBrl(saldoInicial));
        registrarLog(salva.getId(), terminal, null, operador, "ABERTURA_CAIXA", saldoInicial,
                "[" + terminalLabel + "] Caixa #" + salva.getId() + " aberto com fundo de troco de " + fmtBrl(saldoInicial)
                        + (salva.getObservacaoAbertura() != null ? " · Obs: " + salva.getObservacaoAbertura() : ""));
        return toCaixaResponse(salva);
    }

    @Transactional
    public CaixaSessaoResponse registrarMovimentacao(Long operadorId, MovimentacaoCaixaRequest request) {
        if (request == null || isBlank(request.tipo()) || request.valor() == null) {
            throw new RegraNegocioException("Informe tipo, valor e motivo da movimentação.");
        }
        TipoMovimentacaoCaixa tipo;
        try {
            tipo = TipoMovimentacaoCaixa.valueOf(request.tipo().trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new RegraNegocioException("Tipo de movimentação inválido. Use SANGRIA ou SUPRIMENTO.");
        }

        BigDecimal valor = request.valor().setScale(2, RoundingMode.HALF_UP);
        if (valor.compareTo(BigDecimal.ZERO) <= 0) {
            throw new RegraNegocioException("O valor da movimentação deve ser maior que zero.");
        }
        String motivo = limpar(request.motivo(), 300);
        if (motivo == null || motivo.length() < 3) {
            throw new RegraNegocioException("Informe o motivo da " + (tipo == TipoMovimentacaoCaixa.SANGRIA ? "sangria" : "suprimento") + ".");
        }

        Usuario operador = buscarUsuario(operadorId);
        CaixaSessao sessao = exigirCaixaAberto(operadorId);

        if (tipo == TipoMovimentacaoCaixa.SANGRIA) {
            sessao.recalcularSaldoEsperadoDinheiro();
            if (valor.compareTo(sessao.getSaldoEsperadoDinheiro()) > 0) {
                throw new RegraNegocioException(
                        "Sangria (" + fmtBrl(valor) + ") excede o saldo atual em dinheiro na gaveta ("
                                + fmtBrl(sessao.getSaldoEsperadoDinheiro()) + ").");
            }
            sessao.setTotalSangrias(sessao.getTotalSangrias().add(valor));
        } else {
            sessao.setTotalSuprimentos(sessao.getTotalSuprimentos().add(valor));
        }
        sessao.recalcularSaldoEsperadoDinheiro();
        caixaSessaoRepository.save(sessao);

        CaixaMovimentacao mov = new CaixaMovimentacao();
        mov.setSessaoCaixa(sessao);
        mov.setTipo(tipo);
        mov.setValor(valor);
        mov.setMotivo(motivo);
        mov.setOperador(operador);
        caixaMovimentacaoRepository.save(mov);

        registrarLog(sessao.getId(), null, operador, tipo.name(), valor,
                (tipo == TipoMovimentacaoCaixa.SANGRIA ? "Sangria" : "Suprimento") + " de " + fmtBrl(valor) + " · Motivo: " + motivo);

        return toCaixaResponse(sessao);
    }

    @Transactional
    public CaixaSessaoResponse fecharCaixa(Long operadorId, FecharCaixaRequest request) {
        if (request == null || request.saldoInformado() == null) {
            throw new RegraNegocioException("Informe o saldo em dinheiro conferido na gaveta para fechar o caixa.");
        }
        BigDecimal informado = request.saldoInformado().setScale(2, RoundingMode.HALF_UP);
        if (informado.compareTo(BigDecimal.ZERO) < 0) {
            throw new RegraNegocioException("O saldo conferido não pode ser negativo.");
        }

        Usuario operador = buscarUsuario(operadorId);
        CaixaSessao sessao = exigirCaixaAberto(operadorId);
        sessao.recalcularSaldoEsperadoDinheiro();

        boolean isTrocaTurno = Boolean.TRUE.equals(request.trocaTurno());
        String terminal = normalizarTerminal(sessao.getTerminalCodigo());
        String terminalLabel = nomeTerminal(terminal);

        BigDecimal diferenca = informado.subtract(sessao.getSaldoEsperadoDinheiro()).setScale(2, RoundingMode.HALF_UP);
        sessao.setSaldoInformadoFechamento(informado);
        sessao.setDiferencaFechamento(diferenca);
        sessao.setObservacaoFechamento(limpar(request.observacao(), 400));
        sessao.setMotivoFechamento(isTrocaTurno ? "TROCA_TURNO" : "ENCERRAMENTO_TURNO");
        sessao.setStatus(StatusCaixa.FECHADO);
        sessao.setFechadoEm(LocalDateTime.now());
        sessao.setFechadoPor(operador);

        CaixaSessao fechada = caixaSessaoRepository.save(sessao);
        String resumoDif = diferenca.compareTo(BigDecimal.ZERO) == 0
                ? "Caixa bateu exato"
                : (diferenca.compareTo(BigDecimal.ZERO) > 0
                ? "Sobra de " + fmtBrl(diferenca)
                : "Falta de " + fmtBrl(diferenca.abs()));

        registrarLog(fechada.getId(), terminal, null, operador, "FECHAMENTO_CAIXA", fechada.getTotalVendidoBruto(),
                "[" + terminalLabel + "] Caixa #" + fechada.getId() + " fechado · Vendido: " + fmtBrl(fechada.getTotalVendidoBruto())
                        + " · Gaveta esperada: " + fmtBrl(fechada.getSaldoEsperadoDinheiro())
                        + " · Conferida: " + fmtBrl(informado) + " (" + resumoDif + ")");
        registrarLog(fechada.getId(), terminal, null, operador, "SAIDA_OPERADOR", informado,
                "[" + terminalLabel + "] Saída do operador " + operador.getNome() + " do Caixa #" + fechada.getId()
                        + (isTrocaTurno ? " · Motivo: Troca de Turno" : " · Motivo: Encerramento de Turno")
                        + " (" + resumoDif + ")");
        if (isTrocaTurno) {
            registrarLog(fechada.getId(), terminal, null, operador, "TROCA_TURNO", informado,
                    "[" + terminalLabel + "] Troca de turno iniciada por " + operador.getNome()
                            + " · Terminal liberado (Dia permanece ABERTO) para entrada do próximo operador.");
        }

        return toCaixaResponse(fechada);
    }

    @Transactional(readOnly = true)
    public List<CaixaSessaoResponse> listarHistoricoCaixas(Long operadorId, boolean isAdmin) {
        return listarHistoricoCaixas(operadorId, isAdmin, "TODOS", null, null, null);
    }

    @Transactional(readOnly = true)
    public List<CaixaSessaoResponse> listarHistoricoCaixas(Long operadorId,
                                                           boolean isAdmin,
                                                           String terminalRaw,
                                                           LocalDate dataInicio,
                                                           LocalDate dataFim,
                                                           String statusRaw) {
        String terminalFiltro = normalizarTerminalFiltro(terminalRaw);
        boolean filtrarTerminal = !"TODOS".equals(terminalFiltro);
        StatusCaixa statusFiltro = null;
        if (!isBlank(statusRaw) && !"TODOS".equalsIgnoreCase(statusRaw.trim())) {
            try {
                statusFiltro = StatusCaixa.valueOf(statusRaw.trim().toUpperCase(Locale.ROOT));
            } catch (IllegalArgumentException ignored) {
                statusFiltro = null;
            }
        }

        List<CaixaSessao> base;
        if (dataInicio != null || dataFim != null) {
            LocalDate ini = dataInicio != null ? dataInicio : dataFim;
            LocalDate fim = dataFim != null ? dataFim : dataInicio;
            if (fim.isBefore(ini)) {
                LocalDate tmp = ini;
                ini = fim;
                fim = tmp;
            }
            base = caixaSessaoRepository.findByAbertoEmBetweenOrderByAbertoEmDesc(
                    ini.atStartOfDay(),
                    fim.atTime(FIM_DIA_SEGURO)
            );
        } else {
            base = isAdmin
                    ? caixaSessaoRepository.findTop100ByOrderByAbertoEmDesc()
                    : caixaSessaoRepository.findTop20ByOperadorIdOrderByAbertoEmDesc(operadorId);
        }

        final StatusCaixa stFinal = statusFiltro;
        return base.stream()
                .filter(c -> isAdmin || (c.getOperador() != null && operadorId.equals(c.getOperador().getId())))
                .filter(c -> !filtrarTerminal || terminalFiltro.equals(normalizarTerminal(c.getTerminalCodigo())))
                .filter(c -> stFinal == null || c.getStatus() == stFinal)
                .limit(dataInicio == null && dataFim == null ? 50 : 200)
                .map(this::toCaixaResponse)
                .toList();
    }

    // ==================== BUSCA RÁPIDA DE PRODUTOS (EAN / SKU / TEXTO) ====================

    @Transactional(readOnly = true)
    public List<PdvProdutoResponse> buscarProdutos(String query) {
        String termo = query != null ? query.trim() : "";
        Map<Long, PromocaoService.PromocaoAplicada> promos = promocaoService.resolverPromocoesAtivas();

        if (!termo.isEmpty()) {
            Optional<Produto> porBarras = produtoRepository.findFirstByCodigoBarrasIgnoreCaseAndActiveTrue(termo);
            if (porBarras.isPresent()) {
                return List.of(toPdvProduto(porBarras.get(), promos, true));
            }
            Optional<Produto> porSku = produtoRepository.findFirstBySkuIgnoreCaseAndActiveTrue(termo);
            if (porSku.isPresent()) {
                return List.of(toPdvProduto(porSku.get(), promos, true));
            }
        }

        List<Produto> encontrados = produtoRepository.buscarPdv(termo, PageRequest.of(0, 20));
        return encontrados.stream()
                .map(p -> toPdvProduto(p, promos, false))
                .toList();
    }

    // ==================== CONSULTA DETALHADA E GESTÃO DE ESTOQUE NO PDV ====================

    @Transactional(readOnly = true)
    public PdvEstoqueDetalheResponse obterDetalheProduto(Long produtoId) {
        Produto produto = produtoRepository.findById(produtoId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Produto não encontrado."));
        return toEstoqueDetalhe(produto, promocaoService.resolverPromocoesAtivas());
    }

    @Transactional(readOnly = true)
    public List<PdvEstoqueDetalheResponse> consultarProdutosScanner(String query) {
        String termo = query != null ? query.trim() : "";
        Map<Long, PromocaoService.PromocaoAplicada> promos = promocaoService.resolverPromocoesAtivas();

        if (!termo.isEmpty()) {
            Optional<Produto> porBarras = produtoRepository.findFirstByCodigoBarrasIgnoreCase(termo);
            if (porBarras.isPresent()) {
                return List.of(toEstoqueDetalhe(porBarras.get(), promos));
            }
            Optional<Produto> porSku = produtoRepository.findFirstBySkuIgnoreCase(termo);
            if (porSku.isPresent()) {
                return List.of(toEstoqueDetalhe(porSku.get(), promos));
            }
        }

        List<Produto> encontrados = produtoRepository.buscarConsultaScannerPdv(termo, PageRequest.of(0, 15));
        return encontrados.stream()
                .map(p -> toEstoqueDetalhe(p, promos))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<PdvEstoqueDetalheResponse> consultarEstoque(String query, String filtroRaw) {
        String termo = query != null ? query.trim() : "";
        String filtro = !isBlank(filtroRaw) ? filtroRaw.trim().toUpperCase() : "TODOS";
        Map<Long, PromocaoService.PromocaoAplicada> promos = promocaoService.resolverPromocoesAtivas();

        List<Produto> lista = produtoRepository.buscarEstoquePdv(termo, filtro, PageRequest.of(0, 40));
        return lista.stream()
                .map(p -> toEstoqueDetalhe(p, promos))
                .toList();
    }

    @Transactional
    public PdvEstoqueDetalheResponse ajustarEstoque(Long operadorId, Long produtoId, AjustarEstoquePdvRequest request) {
        if (request == null || isBlank(request.tipo()) || request.quantidade() == null) {
            throw new RegraNegocioException("Informe o tipo de ajuste (ENTRADA, SAIDA ou DEFINIR) e a quantidade.");
        }
        String tipo = request.tipo().trim().toUpperCase();
        int qtd = request.quantidade();
        if (("ENTRADA".equals(tipo) || "SAIDA".equals(tipo)) && qtd <= 0) {
            throw new RegraNegocioException("A quantidade de entrada/saída deve ser maior que zero.");
        }
        if ("DEFINIR".equals(tipo) && qtd < 0) {
            throw new RegraNegocioException("O estoque não pode ser negativo.");
        }
        String motivo = limpar(request.motivo(), 200);
        if (motivo == null || motivo.length() < 3) {
            throw new RegraNegocioException("Informe o motivo do ajuste de estoque (ex.: Chegada de mercadoria, Conferência).");
        }

        Produto produto = produtoRepository.findById(produtoId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Produto não encontrado."));
        int anterior = produto.getStock() != null ? produto.getStock() : 0;
        int novo = switch (tipo) {
            case "ENTRADA" -> anterior + qtd;
            case "SAIDA" -> {
                if (anterior < qtd) {
                    throw new RegraNegocioException("Saída (" + qtd + ") maior que o estoque atual (" + anterior + ").");
                }
                yield anterior - qtd;
            }
            case "DEFINIR" -> qtd;
            default -> throw new RegraNegocioException("Tipo de ajuste inválido. Use ENTRADA, SAIDA ou DEFINIR.");
        };

        produto.setStock(novo);
        Produto salvo = produtoRepository.save(produto);

        Usuario operador = buscarUsuario(operadorId);
        CaixaSessao sessaoAberta = caixaSessaoRepository
                .findFirstByOperadorIdAndStatusOrderByAbertoEmDesc(operadorId, StatusCaixa.ABERTO)
                .orElse(null);

        registrarLog(sessaoAberta != null ? sessaoAberta.getId() : null, null, operador, "AJUSTE_ESTOQUE", null,
                "Produto '" + salvo.getName() + "' (" + tipo + "): " + anterior + " un. -> " + novo + " un. · Motivo: " + motivo);

        return toEstoqueDetalhe(salvo, promocaoService.resolverPromocoesAtivas());
    }

    @Transactional
    public PdvEstoqueDetalheResponse alterarStatusProduto(Long operadorId, Long produtoId, boolean ativo) {
        Produto produto = produtoRepository.findById(produtoId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Produto não encontrado."));
        produto.setActive(ativo);
        Produto salvo = produtoRepository.save(produto);

        Usuario operador = buscarUsuario(operadorId);
        CaixaSessao sessaoAberta = caixaSessaoRepository
                .findFirstByOperadorIdAndStatusOrderByAbertoEmDesc(operadorId, StatusCaixa.ABERTO)
                .orElse(null);

        registrarLog(sessaoAberta != null ? sessaoAberta.getId() : null, null, operador, "PRODUTO_STATUS", null,
                "Produto '" + salvo.getName() + "' marcado como " + (ativo ? "ATIVO" : "INATIVO") + " pelo PDV.");

        return toEstoqueDetalhe(salvo, promocaoService.resolverPromocoesAtivas());
    }

    private PdvEstoqueDetalheResponse toEstoqueDetalhe(Produto p, Map<Long, PromocaoService.PromocaoAplicada> promos) {
        PromocaoService.PromocaoAplicada promo = promos != null ? promos.get(p.getId()) : null;
        BigDecimal precoFinal = promo != null ? promo.precoFinal() : p.getPrice();
        BigDecimal precoOrig = promo != null ? promo.precoOriginal() : p.getPrice();
        int stock = p.getStock() != null ? p.getStock() : 0;
        String disponibilidade = !p.isActive()
                ? "INATIVO"
                : stock <= 0
                ? "ESGOTADO"
                : stock <= 5
                ? "ESTOQUE_BAIXO"
                : "DISPONIVEL";

        List<ProdutoSpecDTO> specsDTO = p.getSpecs() != null
                ? p.getSpecs().stream()
                .filter(s -> s != null)
                .map(s -> new ProdutoSpecDTO(s.getLabel(), s.getValue()))
                .toList()
                : List.of();

        List<CompatibilidadeDTO> compatDTO = p.getCompatibilidades() != null
                ? p.getCompatibilidades().stream()
                .filter(c -> c != null && c.getModelo() != null && c.getModelo().getMontadora() != null)
                .map(c -> new CompatibilidadeDTO(
                        c.getModelo().getId(),
                        c.getModelo().getMontadora().getName(),
                        c.getModelo().getNome(),
                        c.getAnoInicio(),
                        c.getAnoFim(),
                        c.getMotorizacao(),
                        c.getVersao(),
                        c.getObservacoesTecnicas()))
                .toList()
                : List.of();

        List<String> galeriaLimpa = p.getImages() != null
                ? p.getImages().stream().filter(u -> u != null && !u.isBlank()).toList()
                : List.of();
        List<String> imagesDTO = !galeriaLimpa.isEmpty()
                ? galeriaLimpa
                : (p.getImage() != null && !p.getImage().isBlank() ? List.of(p.getImage()) : List.of());

        BigDecimal precoCusto = p.getPrecoCusto();
        BigDecimal lucroUnitario = null;
        BigDecimal margemLucroPercentual = null;
        BigDecimal markupPercentual = null;
        if (precoCusto != null && precoCusto.compareTo(BigDecimal.ZERO) > 0 && precoFinal != null) {
            lucroUnitario = precoFinal.subtract(precoCusto).setScale(2, RoundingMode.HALF_UP);
            if (precoFinal.compareTo(BigDecimal.ZERO) > 0) {
                margemLucroPercentual = lucroUnitario.multiply(CEM).divide(precoFinal, 2, RoundingMode.HALF_UP);
            }
            markupPercentual = lucroUnitario.multiply(CEM).divide(precoCusto, 2, RoundingMode.HALF_UP);
        }

        return new PdvEstoqueDetalheResponse(
                p.getId(),
                p.getSlug(),
                p.getSku(),
                p.getCodigoBarras(),
                p.getNcm(),
                p.getCest(),
                p.getCfop() != null ? p.getCfop() : "5102",
                p.getCsosn() != null ? p.getCsosn() : "102",
                p.getOrigem() != null ? p.getOrigem() : "0",
                p.getUnidadeComercial() != null ? p.getUnidadeComercial() : "UN",
                p.getName(),
                p.getManufacturer(),
                p.getCategory() != null ? p.getCategory().getName() : "Autopeças",
                p.getFornecedor() != null ? p.getFornecedor().getNomeExibicao() : null,
                precoFinal,
                precoOrig,
                promo != null ? promo.descontoPercentual() : null,
                promo != null ? promo.badge() : null,
                precoCusto,
                p.getLocalizacaoEstoque(),
                p.getDescription(),
                stock,
                p.isActive(),
                disponibilidade,
                p.getImage(),
                imagesDTO,
                p.getPesoKg() != null ? p.getPesoKg() : new BigDecimal("1.000"),
                p.getAlturaCm() != null ? p.getAlturaCm() : 15,
                p.getLarguraCm() != null ? p.getLarguraCm() : 20,
                p.getComprimentoCm() != null ? p.getComprimentoCm() : 25,
                lucroUnitario,
                margemLucroPercentual,
                markupPercentual,
                specsDTO,
                compatDTO,
                p.getAtualizadoEm()
        );
    }

    // ==================== CONSULTA E CADASTRO RÁPIDO DE CLIENTES ====================

    @Transactional(readOnly = true)
    public List<PdvClienteResponse> buscarClientes(String query) {
        String termo = query != null ? query.trim() : "";
        String termoDigitos = termo.replaceAll("\\D", "");
        return usuarioRepository.buscarClientesPdv(termo, termoDigitos, PageRequest.of(0, 15))
                .stream()
                .map(this::toPdvClienteResponse)
                .toList();
    }

    @Transactional
    public PdvClienteResponse cadastrarClienteRapido(Long operadorId, ClienteRapidoRequest request) {
        if (request == null || isBlank(request.nome()) || request.nome().trim().length() < 2) {
            throw new RegraNegocioException("Informe o nome ou nome fantasia do cliente.");
        }

        String cpfLimpo = request.cpf() != null ? request.cpf().replaceAll("\\D", "") : "";
        String cnpjLimpo = request.cnpj() != null ? request.cnpj().replaceAll("\\D", "") : "";
        if (cnpjLimpo.isEmpty() && cpfLimpo.length() == 14) {
            cnpjLimpo = cpfLimpo;
            cpfLimpo = "";
        }

        boolean ehPj = "PJ".equalsIgnoreCase(request.tipoPessoa() != null ? request.tipoPessoa().trim() : "")
                || !cnpjLimpo.isEmpty();

        if (ehPj) {
            if (cnpjLimpo.isEmpty()) {
                throw new RegraNegocioException("Informe o CNPJ (14 dígitos) para cliente Pessoa Jurídica.");
            }
            cnpjValidator.validarOuLancar(cnpjLimpo);
            if (usuarioRepository.existsByCnpj(cnpjLimpo)) {
                throw new RegraNegocioException("Já existe um cliente cadastrado com este CNPJ. Use a busca para selecioná-lo.");
            }
            cpfLimpo = "";
        } else if (!cpfLimpo.isEmpty()) {
            cpfValidator.validarOuLancar(cpfLimpo);
            if (usuarioRepository.existsByCpf(cpfLimpo)) {
                throw new RegraNegocioException("Já existe um cliente cadastrado com este CPF. Use a busca para selecioná-lo.");
            }
        }

        String email = !isBlank(request.email())
                ? request.email().trim().toLowerCase(Locale.ROOT)
                : null;
        if (email != null) {
            if (!email.contains("@") || !email.contains(".")) {
                throw new RegraNegocioException("Informe um e-mail válido ou deixe em branco.");
            }
            if (usuarioRepository.existsByEmailIgnoreCase(email)) {
                throw new RegraNegocioException("Já existe um cadastro com o e-mail informado.");
            }
        }

        String telDigitos = request.telefone() != null ? request.telefone().replaceAll("\\D", "") : "";
        if (!telDigitos.isEmpty() && (telDigitos.length() < 10 || telDigitos.length() > 11)) {
            throw new RegraNegocioException("Informe um telefone válido com DDD ou deixe em branco.");
        }
        String telefone = telDigitos.isEmpty() ? null : telDigitos;

        Usuario novo = new Usuario();
        novo.setNome(request.nome().trim());
        novo.setTipoPessoa(ehPj ? "PJ" : "PF");
        novo.setCpf(cpfLimpo.isEmpty() ? null : cpfLimpo);
        novo.setCnpj(cnpjLimpo.isEmpty() ? null : cnpjLimpo);
        novo.setRazaoSocial(ehPj && !isBlank(request.razaoSocial()) ? request.razaoSocial().trim() : null);
        novo.setInscricaoEstadual(ehPj && !isBlank(request.inscricaoEstadual()) ? request.inscricaoEstadual().trim() : null);
        novo.setEmail(email);
        novo.setTelefone(telefone);
        novo.setRole(Role.USER);
        novo.setAtivo(true);
        novo.setSenha(passwordEncoder.encode("GcPdv@" + UUID.randomUUID().toString().substring(0, 10)));
        Usuario salvo = usuarioRepository.save(novo);

        Usuario operador = buscarUsuario(operadorId);
        CaixaSessao sessao = caixaSessaoRepository
                .findFirstByOperadorIdAndStatusOrderByAbertoEmDesc(operadorId, StatusCaixa.ABERTO)
                .orElse(null);

        String docLabel = ehPj
                ? "CNPJ " + cnpjLimpo
                : (!cpfLimpo.isEmpty() ? "CPF " + formatarCpf(cpfLimpo) : "Sem CPF");
        registrarLog(sessao != null ? sessao.getId() : null, null, operador, "CLIENTE_CADASTRADO", null,
                "Cadastro rápido no balcão: " + salvo.getNome() + " (" + docLabel + ")");

        return toPdvClienteResponse(salvo);
    }

    private PdvClienteResponse toPdvClienteResponse(Usuario u) {
        return new PdvClienteResponse(
                u.getId(),
                u.getNome(),
                u.getEmail(),
                u.getCpf(),
                u.getTelefone(),
                u.getTipoPessoa(),
                u.getCnpj(),
                u.getRazaoSocial(),
                u.getInscricaoEstadual()
        );
    }

    // ==================== FINALIZAR VENDA DE BALCÃO ====================

    @Transactional
    public PdvVendaResponse finalizarVenda(Long operadorId, FinalizarVendaPdvRequest request) {
        if (request == null || request.itens() == null || request.itens().isEmpty()) {
            throw new RegraNegocioException("Adicione ao menos uma peça para finalizar a venda.");
        }
        if (request.pagamentos() == null || request.pagamentos().isEmpty()) {
            throw new RegraNegocioException("Informe ao menos uma forma de pagamento.");
        }

        Usuario operador = buscarUsuario(operadorId);
        CaixaSessao sessao = exigirCaixaAberto(operadorId);
        boolean isAdmin = operador.getRole() == Role.ADMIN;

        // Consolida quantidades e descontos por produto
        Map<String, ItemPdvConsolidado> consolidados = consolidarItensPdv(request.itens(), "Quantidade inválida nos itens da venda.");

        Map<Long, PromocaoService.PromocaoAplicada> promosAtivas = promocaoService.resolverPromocoesAtivas();
        BigDecimal subtotal = BigDecimal.ZERO;
        BigDecimal descontoItens = BigDecimal.ZERO;
        boolean algumItemAcima5Pct = false;
        Pedido pedido = new Pedido();
        pedido.setCanalVenda(CanalVenda.BALCAO);
        pedido.setVendedor(operador);
        pedido.setSessaoCaixa(sessao);

        for (ItemPdvConsolidado itemCons : consolidados.values()) {
            Produto produto = produtoRepository.findBySlug(itemCons.slug())
                    .orElseThrow(() -> new RecursoNaoEncontradoException("Produto não encontrado: " + itemCons.slug()));
            int qtd = itemCons.quantidade();

            if (!produto.isActive()) {
                throw new RegraNegocioException("O produto '" + produto.getName() + "' está inativo.");
            }
            int estoqueAtual = produto.getStock() != null ? produto.getStock() : 0;
            if (estoqueAtual < qtd) {
                throw new RegraNegocioException(
                        "Estoque insuficiente para '" + produto.getName() + "'. Disponível: " + estoqueAtual + " un.");
            }

            PromocaoService.PromocaoAplicada promo = promosAtivas.get(produto.getId());
            BigDecimal precoUnit = (promo != null ? promo.precoFinal() : produto.getPrice())
                    .setScale(2, RoundingMode.HALF_UP);

            // Baixa atômica no mesmo estoque do e-commerce (protegida por @Version)
            produto.setStock(estoqueAtual - qtd);
            produtoRepository.save(produto);

            BigDecimal valorBrutoItem = precoUnit.multiply(BigDecimal.valueOf(qtd)).setScale(2, RoundingMode.HALF_UP);
            BigDecimal descItem = calcularDescontoItem(valorBrutoItem, itemCons.descontoValor(), itemCons.descontoPercentual());
            if (descItem.compareTo(BigDecimal.ZERO) > 0 && valorBrutoItem.compareTo(BigDecimal.ZERO) > 0) {
                BigDecimal pctItem = descItem.multiply(CEM).divide(valorBrutoItem, 2, RoundingMode.HALF_UP);
                if (pctItem.compareTo(MAX_DESCONTO_FUNCIONARIO_PCT) > 0) {
                    algumItemAcima5Pct = true;
                }
            }

            subtotal = subtotal.add(valorBrutoItem);
            descontoItens = descontoItens.add(descItem);

            ItemPedido item = new ItemPedido();
            item.setProdutoSlug(produto.getSlug());
            item.setNome(produto.getName());
            item.setImagem(produto.getImage());
            item.setQuantidade(qtd);
            item.setPrecoUnitario(precoUnit);
            item.setDescontoItem(descItem);
            pedido.adicionarItem(item);
        }

        subtotal = subtotal.setScale(2, RoundingMode.HALF_UP);
        descontoItens = descontoItens.setScale(2, RoundingMode.HALF_UP);
        BigDecimal subtotalAposItens = subtotal.subtract(descontoItens).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);

        // Cálculo do desconto no cupom sobre o restante após descontos por item
        BigDecimal descontoCupom = BigDecimal.ZERO;
        if (request.descontoValor() != null && request.descontoValor().compareTo(BigDecimal.ZERO) > 0) {
            descontoCupom = request.descontoValor().setScale(2, RoundingMode.HALF_UP);
        } else if (request.descontoPercentual() != null && request.descontoPercentual().compareTo(BigDecimal.ZERO) > 0) {
            descontoCupom = subtotalAposItens.multiply(request.descontoPercentual())
                    .divide(CEM, 2, RoundingMode.HALF_UP);
        }
        if (descontoCupom.compareTo(subtotalAposItens) > 0) {
            descontoCupom = subtotalAposItens;
        }

        BigDecimal desconto = descontoItens.add(descontoCupom).setScale(2, RoundingMode.HALF_UP);
        if (desconto.compareTo(subtotal) > 0) {
            desconto = subtotal;
        }

        Usuario gerenteAutorizador = null;
        if (desconto.compareTo(BigDecimal.ZERO) > 0 && subtotal.compareTo(BigDecimal.ZERO) > 0) {
            BigDecimal pctReal = desconto.multiply(CEM).divide(subtotal, 2, RoundingMode.HALF_UP);
            if (!isAdmin && (pctReal.compareTo(MAX_DESCONTO_FUNCIONARIO_PCT) > 0 || algumItemAcima5Pct)) {
                if (!isBlank(request.gerenteEmail()) && !isBlank(request.gerenteSenha())) {
                    gerenteAutorizador = validarCredenciaisGerente(request.gerenteEmail(), request.gerenteSenha());
                } else {
                    throw new RegraNegocioException(
                            "Funcionários podem conceder até 5% de desconto no balcão (por item ou total). Solicite a autorização de um ADMIN.");
                }
            }
            if (pctReal.compareTo(MAX_DESCONTO_ADMIN_PCT) > 0) {
                throw new RegraNegocioException("O desconto máximo permitido é de 90%.");
            }
        }

        BigDecimal totalFinal = subtotal.subtract(desconto).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);

        // Valida pagamentos (simples ou misto)
        BigDecimal somaDinheiro = BigDecimal.ZERO;
        BigDecimal somaPix = BigDecimal.ZERO;
        BigDecimal somaDebito = BigDecimal.ZERO;
        BigDecimal somaCredito = BigDecimal.ZERO;
        BigDecimal somaTotalPagamentos = BigDecimal.ZERO;
        int parcelasCartao = 1;
        List<String> formasUsadas = new ArrayList<>();
        List<String> detalhesPartes = new ArrayList<>();

        for (PagamentoPdvRequest pag : request.pagamentos()) {
            if (pag == null || isBlank(pag.forma()) || pag.valor() == null || pag.valor().compareTo(BigDecimal.ZERO) <= 0) {
                continue;
            }
            BigDecimal val = pag.valor().setScale(2, RoundingMode.HALF_UP);
            FormaPagamento fp = parseFormaPdv(pag.forma());
            somaTotalPagamentos = somaTotalPagamentos.add(val);
            if (!formasUsadas.contains(fp.name())) {
                formasUsadas.add(fp.name());
            }

            switch (fp) {
                case DINHEIRO -> {
                    somaDinheiro = somaDinheiro.add(val);
                    detalhesPartes.add("Dinheiro: " + fmtBrl(val));
                }
                case PIX -> {
                    somaPix = somaPix.add(val);
                    detalhesPartes.add("PIX: " + fmtBrl(val));
                }
                case CARTAO_DEBITO -> {
                    somaDebito = somaDebito.add(val);
                    detalhesPartes.add("Débito: " + fmtBrl(val) + (!isBlank(pag.nsu()) ? " (NSU " + pag.nsu().trim() + ")" : ""));
                }
                case CARTAO_CREDITO -> {
                    somaCredito = somaCredito.add(val);
                    int parc = pag.parcelas() != null && pag.parcelas() >= 1 && pag.parcelas() <= 12 ? pag.parcelas() : 1;
                    parcelasCartao = Math.max(parcelasCartao, parc);
                    detalhesPartes.add("Crédito " + parc + "x: " + fmtBrl(val) + (!isBlank(pag.nsu()) ? " (NSU " + pag.nsu().trim() + ")" : ""));
                }
                default -> throw new RegraNegocioException("Forma de pagamento não permitida no PDV: " + pag.forma());
            }
        }

        if (formasUsadas.isEmpty()) {
            throw new RegraNegocioException("Informe o valor do pagamento.");
        }
        if (somaTotalPagamentos.add(new BigDecimal("0.02")).compareTo(totalFinal) < 0) {
            throw new RegraNegocioException(
                    "Valor pago (" + fmtBrl(somaTotalPagamentos) + ") é menor que o total da venda (" + fmtBrl(totalFinal) + ").");
        }

        BigDecimal valorRecebido = request.valorRecebidoDinheiro() != null
                && request.valorRecebidoDinheiro().compareTo(somaTotalPagamentos) > 0
                ? request.valorRecebidoDinheiro().setScale(2, RoundingMode.HALF_UP)
                : somaTotalPagamentos;
        BigDecimal troco = valorRecebido.subtract(totalFinal).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
        if (troco.compareTo(BigDecimal.ZERO) > 0 && somaDinheiro.compareTo(BigDecimal.ZERO) == 0) {
            throw new RegraNegocioException("Só é possível gerar troco quando houver pagamento em Dinheiro.");
        }

        // Dinheiro líquido que efetivamente entra na gaveta
        BigDecimal dinheiroLiquidoGaveta = somaDinheiro.subtract(troco).max(BigDecimal.ZERO);

        // Cliente vinculado ou Consumidor Final
        Usuario clienteVinculado = resolverClienteVenda(request.clienteId());
        String nomeClienteFinal = !isBlank(request.clienteNomeAvulso())
                ? request.clienteNomeAvulso().trim()
                : clienteVinculado.getNome();
        String cpfNota = !isBlank(request.cpfNota())
                ? request.cpfNota().replaceAll("\\D", "")
                : (!CONSUMIDOR_FINAL_EMAIL.equalsIgnoreCase(clienteVinculado.getEmail()) ? clienteVinculado.getDocumentoPrincipal() : null);

        FormaPagamento formaPrincipal = formasUsadas.size() > 1
                ? FormaPagamento.MISTO
                : FormaPagamento.valueOf(formasUsadas.get(0));

        LocalDateTime agora = LocalDateTime.now();
        pedido.setUsuario(clienteVinculado);
        pedido.setClienteNomeAvulso(limpar(nomeClienteFinal, 150));
        pedido.setCpfNota(limpar(cpfNota, 18));
        pedido.setDestinatario(limpar(nomeClienteFinal, 150));
        pedido.setTipoEntrega(TipoEntrega.RETIRADA);
        pedido.setPrazoEntrega("Retirada imediata no balcão");
        pedido.setSubtotal(subtotal);
        pedido.setFrete(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
        pedido.setDesconto(desconto);
        pedido.setDescontoCupom(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
        pedido.setTotal(totalFinal);
        pedido.setFormaPagamento(formaPrincipal);
        pedido.setParcelas(parcelasCartao);
        pedido.setStatusPagamento(StatusPagamento.APROVADO);
        pedido.setStatus(StatusPedido.ENTREGUE);
        pedido.setGatewayPagamento("PDV_BALCAO");
        pedido.setCodigoTransacao("PDV-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        pedido.setPagoEm(agora);
        pedido.setEntregueEm(agora);
        pedido.setValorRecebido(valorRecebido);
        pedido.setTroco(troco);
        pedido.setDetalhesPagamentoPdv(limpar(String.join(" | ", detalhesPartes), 400));
        pedido.setObservacaoPdv(limpar(request.observacao(), 400));

        Pedido salvo = pedidoRepository.saveAndFlush(pedido);
        String numeroCupom = String.format("PDV-%d-%05d", LocalDate.now().getYear(), salvo.getId());
        salvo.setNumeroCupomFiscal(numeroCupom);
        salvo = pedidoRepository.save(salvo);

        // Atualiza totais da sessão de caixa
        sessao.setTotalVendasDinheiro(sessao.getTotalVendasDinheiro().add(dinheiroLiquidoGaveta));
        sessao.setTotalVendasPix(sessao.getTotalVendasPix().add(somaPix));
        sessao.setTotalVendasDebito(sessao.getTotalVendasDebito().add(somaDebito));
        sessao.setTotalVendasCredito(sessao.getTotalVendasCredito().add(somaCredito));
        sessao.setQuantidadeVendas(sessao.getQuantidadeVendas() + 1);
        sessao.recalcularSaldoEsperadoDinheiro();
        caixaSessaoRepository.save(sessao);

        // Eventos + Logs de auditoria + Notificação (se cliente real vinculado)
        pedidoEventoService.registrar(salvo, StatusPedido.ENTREGUE, "Venda de balcão concluída",
                "Cupom " + numeroCupom + " · Atendido por " + operador.getNome() + " · " + salvo.getDetalhesPagamentoPdv());

        registrarLog(sessao.getId(), salvo.getId(), operador, "VENDA_FINALIZADA", totalFinal,
                "Cupom " + numeroCupom + " · Cliente: " + nomeClienteFinal
                        + " · " + salvo.getItens().size() + " item(ns) · " + salvo.getDetalhesPagamentoPdv()
                        + (desconto.compareTo(BigDecimal.ZERO) > 0 ? " · Desconto: " + fmtBrl(desconto) : ""));

        if (desconto.compareTo(BigDecimal.ZERO) > 0) {
            String obsGerente = gerenteAutorizador != null
                    ? " · Autorizado pelo gerente " + gerenteAutorizador.getNome()
                    : "";
            String quebraDesc = descontoItens.compareTo(BigDecimal.ZERO) > 0
                    ? " (Itens: " + fmtBrl(descontoItens) + " · Cupom: " + fmtBrl(descontoCupom) + ")"
                    : "";
            String motivoDesc = limpar(request.motivoDesconto(), 200);
            String txtMotivoDesc = motivoDesc != null ? " · Motivo: " + motivoDesc : "";
            registrarLog(sessao.getId(), salvo.getId(), operador, "DESCONTO_APLICADO", desconto,
                    "Desconto de " + fmtBrl(desconto) + quebraDesc + " concedido na venda #" + salvo.getId()
                            + " (Subtotal " + fmtBrl(subtotal) + " → Total " + fmtBrl(totalFinal) + ")"
                            + txtMotivoDesc + obsGerente);
        }

        if (request.orcamentoId() != null) {
            final Long vendaId = salvo.getId();
            orcamentoPdvRepository.findById(request.orcamentoId()).ifPresent(orc -> {
                if ("ABERTO".equals(orc.getStatus())) {
                    orc.setStatus("CONVERTIDO");
                    orc.setPedidoConvertidoId(vendaId);
                    orcamentoPdvRepository.save(orc);
                    registrarLog(sessao.getId(), vendaId, operador, "ORCAMENTO_CONVERTIDO", totalFinal,
                            "Orçamento " + orc.getCodigo() + " convertido na venda " + numeroCupom);
                }
            });
        }

        if (!CONSUMIDOR_FINAL_EMAIL.equalsIgnoreCase(clienteVinculado.getEmail())) {
            notificacaoService.notificarStatusPedido(
                    salvo,
                    "Compra no balcão registrada — Cupom " + numeroCupom,
                    "Obrigado pela visita na GuinaCar! Total: " + fmtBrl(totalFinal) + " (" + salvo.getDetalhesPagamentoPdv() + ")."
            );
        }

        return toVendaResponse(salvo);
    }

    // ==================== LISTAR VENDAS DO TURNO / CANCELAR / TROCA-DEVOLUÇÃO ====================

    @Transactional(readOnly = true)
    public PdvVendaResponse obterVendaDetalhe(Long operadorId, boolean isAdmin, Long pedidoId) {
        Pedido pedido = pedidoRepository.findWithDetailsById(pedidoId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Venda não encontrada."));
        if (!isAdmin) {
            boolean ehBalcao = pedido.getCanalVenda() == CanalVenda.BALCAO;
            boolean mesmoOperador = (pedido.getVendedor() != null && operadorId.equals(pedido.getVendedor().getId()))
                    || (pedido.getSessaoCaixa() != null
                        && pedido.getSessaoCaixa().getOperador() != null
                        && operadorId.equals(pedido.getSessaoCaixa().getOperador().getId()));
            if (!ehBalcao || !mesmoOperador) {
                throw new org.springframework.security.access.AccessDeniedException(
                        "Você não tem permissão para consultar esta venda.");
            }
        }
        return toVendaResponse(pedido);
    }

    @Transactional(readOnly = true)
    public List<PdvVendaResponse> listarVendasSessaoAtual(Long operadorId) {
        Optional<CaixaSessao> aberta = caixaSessaoRepository
                .findFirstByOperadorIdAndStatusOrderByAbertoEmDesc(operadorId, StatusCaixa.ABERTO);
        if (aberta.isEmpty()) {
            return List.of();
        }
        return pedidoRepository.findBySessaoCaixaIdOrderByCriadoEmDesc(aberta.get().getId())
                .stream()
                .map(this::toVendaResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<PdvVendaResponse> listarVendasPorSessao(Long operadorId, boolean isAdmin, Long sessaoId) {
        if (!isAdmin) {
            CaixaSessao sessao = caixaSessaoRepository.findById(sessaoId)
                    .orElseThrow(() -> new RecursoNaoEncontradoException("Sessão de caixa não encontrada."));
            if (sessao.getOperador() == null || !operadorId.equals(sessao.getOperador().getId())) {
                throw new org.springframework.security.access.AccessDeniedException(
                        "Você só pode visualizar vendas das suas próprias sessões de caixa.");
            }
        }
        return pedidoRepository.findBySessaoCaixaIdOrderByCriadoEmDesc(sessaoId)
                .stream()
                .map(this::toVendaResponse)
                .toList();
    }

    @Transactional
    public PdvVendaResponse cancelarVendaPdv(Long operadorId, Long pedidoId, String motivoRaw) {
        String motivo = limpar(motivoRaw, 160);
        if (motivo == null || motivo.length() < 3) {
            throw new RegraNegocioException("Informe o motivo do cancelamento da venda.");
        }

        Usuario operador = buscarUsuario(operadorId);
        Pedido pedido = pedidoRepository.findWithDetailsById(pedidoId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Venda não encontrada."));

        if (pedido.getCanalVenda() != CanalVenda.BALCAO) {
            throw new RegraNegocioException("Esta venda não pertence ao PDV de Balcão. Gerencie em Admin > Pedidos.");
        }
        if (pedido.getStatus() == StatusPedido.CANCELADO || pedido.getStatus() == StatusPedido.DEVOLVIDO) {
            throw new RegraNegocioException("Esta venda já está cancelada ou devolvida.");
        }

        pedido.setStatus(StatusPedido.CANCELADO);
        pedido.setStatusPagamento(StatusPagamento.ESTORNADO);
        pedido.setMotivoCancelamento(motivo);
        pedido.setCanceladoPor(operador.getRole() == Role.ADMIN ? "ADMIN_PDV" : "OPERADOR_PDV");
        pedido.setCanceladoEm(LocalDateTime.now());

        // Repõe estoque dos itens
        for (ItemPedido item : pedido.getItens()) {
            produtoRepository.findBySlug(item.getProdutoSlug()).ifPresent(prod -> {
                prod.setStock((prod.getStock() != null ? prod.getStock() : 0) + item.getQuantidade());
                produtoRepository.save(prod);
            });
        }

        // Atualiza caixa caso pertença a uma sessão aberta
        CaixaSessao sessao = pedido.getSessaoCaixa();
        if (sessao != null) {
            CaixaSessao s = caixaSessaoRepository.findById(sessao.getId()).orElse(null);
            if (s != null) {
                s.setQuantidadeCancelamentos(s.getQuantidadeCancelamentos() + 1);
                if (s.getStatus() == StatusCaixa.ABERTO && pedido.getFormaPagamento() == FormaPagamento.DINHEIRO) {
                    s.setTotalEstornosDinheiro(s.getTotalEstornosDinheiro().add(pedido.getTotal()));
                    s.recalcularSaldoEsperadoDinheiro();
                }
                caixaSessaoRepository.save(s);
            }
        }

        Pedido salvo = pedidoRepository.save(pedido);
        pedidoEventoService.registrar(salvo, StatusPedido.CANCELADO, "Venda de balcão cancelada",
                "Cancelado por " + operador.getNome() + " · Motivo: " + motivo);
        registrarLog(sessao != null ? sessao.getId() : null, salvo.getId(), operador, "VENDA_CANCELADA", salvo.getTotal(),
                "Cancelamento da venda #" + salvo.getId() + " (" + salvo.getNumeroCupomFiscal() + ") · Estoque estornado · Motivo: " + motivo);

        return toVendaResponse(salvo);
    }

    @Transactional
    public PdvVendaResponse registrarDevolucaoOuTroca(Long operadorId, Long pedidoId, DevolucaoPdvRequest request) {
        if (request == null || isBlank(request.motivo())) {
            throw new RegraNegocioException("Informe o motivo da devolução ou troca.");
        }
        String motivo = limpar(request.motivo(), 160);
        Usuario operador = buscarUsuario(operadorId);
        Pedido pedido = pedidoRepository.findWithDetailsById(pedidoId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Venda não encontrada."));

        if (pedido.getCanalVenda() != CanalVenda.BALCAO) {
            throw new RegraNegocioException("Esta venda não pertence ao PDV de Balcão. Gerencie em Admin > Pedidos.");
        }
        if (pedido.getStatus() == StatusPedido.CANCELADO || pedido.getStatus() == StatusPedido.DEVOLVIDO) {
            throw new RegraNegocioException("Esta venda já foi cancelada ou totalmente devolvida.");
        }

        // Calcula itens devolvidos (se lista vazia, devolução total de todos os itens)
        Map<String, Integer> devolverMap = new LinkedHashMap<>();
        if (request.itens() == null || request.itens().isEmpty()) {
            for (ItemPedido it : pedido.getItens()) {
                devolverMap.put(it.getProdutoSlug(), it.getQuantidade());
            }
        } else {
            for (ItemDevolucaoPdvRequest ir : request.itens()) {
                if (ir != null && !isBlank(ir.produtoSlug()) && ir.quantidade() != null && ir.quantidade() > 0) {
                    devolverMap.merge(ir.produtoSlug().trim(), ir.quantidade(), Integer::sum);
                }
            }
        }

        if (devolverMap.isEmpty()) {
            throw new RegraNegocioException("Selecione ao menos um item para devolução/troca.");
        }

        BigDecimal valorEstornado = BigDecimal.ZERO;
        boolean devolucaoTotal = true;
        List<String> resumoItens = new ArrayList<>();

        for (ItemPedido item : pedido.getItens()) {
            int qtdDev = devolverMap.getOrDefault(item.getProdutoSlug(), 0);
            if (qtdDev > item.getQuantidade()) {
                throw new RegraNegocioException("Quantidade devolvida de '" + item.getNome() + "' excede a comprada.");
            }
            if (qtdDev < item.getQuantidade()) {
                devolucaoTotal = false;
            }
            if (qtdDev > 0) {
                BigDecimal descLinha = item.getDescontoItem() != null ? item.getDescontoItem() : BigDecimal.ZERO;
                BigDecimal valorLiquidoLinha = item.getPrecoUnitario()
                        .multiply(BigDecimal.valueOf(item.getQuantidade()))
                        .subtract(descLinha)
                        .max(BigDecimal.ZERO);
                BigDecimal sub = item.getQuantidade() > 0
                        ? valorLiquidoLinha.multiply(BigDecimal.valueOf(qtdDev))
                                .divide(BigDecimal.valueOf(item.getQuantidade()), 2, RoundingMode.HALF_UP)
                        : BigDecimal.ZERO;
                valorEstornado = valorEstornado.add(sub);
                resumoItens.add(qtdDev + "x " + item.getNome());
                produtoRepository.findBySlug(item.getProdutoSlug()).ifPresent(prod -> {
                    prod.setStock((prod.getStock() != null ? prod.getStock() : 0) + qtdDev);
                    produtoRepository.save(prod);
                });
            }
        }

        valorEstornado = valorEstornado.min(pedido.getTotal()).setScale(2, RoundingMode.HALF_UP);

        if (devolucaoTotal) {
            pedido.setStatus(StatusPedido.DEVOLVIDO);
            pedido.setStatusPagamento(StatusPagamento.ESTORNADO);
        }
        pedido.setMotivoCancelamento("Devolução/Troca Balcão: " + motivo);
        pedido.setCanceladoPor(operador.getNome());
        pedido.setCanceladoEm(LocalDateTime.now());
        pedido.setRespostaDevolucao("Itens devolvidos: " + String.join(", ", resumoItens) + " (" + fmtBrl(valorEstornado) + ")");
        Pedido salvo = pedidoRepository.save(pedido);

        // Registra saída em dinheiro no caixa aberto do operador se o estorno for em espécie
        CaixaSessao sessaoAberta = caixaSessaoRepository
                .findFirstByOperadorIdAndStatusOrderByAbertoEmDesc(operadorId, StatusCaixa.ABERTO)
                .orElse(null);
        if (request.estornarEmDinheiro() && sessaoAberta != null && valorEstornado.compareTo(BigDecimal.ZERO) > 0) {
            sessaoAberta.setTotalEstornosDinheiro(sessaoAberta.getTotalEstornosDinheiro().add(valorEstornado));
            sessaoAberta.recalcularSaldoEsperadoDinheiro();
            caixaSessaoRepository.save(sessaoAberta);
        }

        String desc = (devolucaoTotal ? "Devolução total" : "Devolução/Troca parcial")
                + " de " + String.join(", ", resumoItens) + " (" + fmtBrl(valorEstornado) + ")"
                + (request.estornarEmDinheiro() ? " · Estornado em dinheiro no caixa" : " · Crédito/Estorno externo")
                + " · Motivo: " + motivo;

        pedidoEventoService.registrar(salvo, salvo.getStatus(), "Troca / Devolução no balcão", desc);
        registrarLog(sessaoAberta != null ? sessaoAberta.getId() : null, salvo.getId(), operador, "TROCA_DEVOLUCAO", valorEstornado, desc);

        return toVendaResponse(salvo);
    }

    @Transactional
    public void registrarReimpressaoCupom(Long operadorId, Long pedidoId) {
        Usuario operador = buscarUsuario(operadorId);
        CaixaSessao sessaoAberta = caixaSessaoRepository
                .findFirstByOperadorIdAndStatusOrderByAbertoEmDesc(operadorId, StatusCaixa.ABERTO)
                .orElse(null);
        registrarLog(sessaoAberta != null ? sessaoAberta.getId() : null, pedidoId, operador, "REIMPRESSAO_CUPOM", null,
                "Reimpressão de comprovante da venda #" + String.format("%04d", pedidoId));
    }

    @Transactional(readOnly = true)
    public PageResponse<PdvAuditLogResponse> listarLogsAuditoria(String acao, Long sessaoId, String busca, int page, int size) {
        return listarLogsAuditoria(acao, sessaoId, "TODOS", null, null, busca, page, size);
    }

    @Transactional(readOnly = true)
    public PageResponse<PdvAuditLogResponse> listarLogsAuditoria(String acao,
                                                                 Long sessaoId,
                                                                 String terminalRaw,
                                                                 LocalDate dataInicio,
                                                                 LocalDate dataFim,
                                                                 String busca,
                                                                 int page,
                                                                 int size) {
        int paginaSegura = Math.max(page, 0);
        int tamanhoSeguro = Math.min(Math.max(size, 1), 100);
        Pageable pageable = PageRequest.of(paginaSegura, tamanhoSeguro, Sort.by(Sort.Direction.DESC, "criadoEm", "id"));

        String terminalFiltro = normalizarTerminalFiltro(terminalRaw);
        LocalDate iniNorm = dataInicio;
        LocalDate fimNorm = dataFim;
        if (iniNorm != null && fimNorm != null && fimNorm.isBefore(iniNorm)) {
            LocalDate tmp = iniNorm;
            iniNorm = fimNorm;
            fimNorm = tmp;
        }
        final LocalDateTime dtIni = iniNorm != null ? iniNorm.atStartOfDay() : null;
        final LocalDateTime dtFim = fimNorm != null ? fimNorm.atTime(FIM_DIA_SEGURO) : null;
        final String acaoNorm = isBlank(acao) ? null : acao.trim().toUpperCase(Locale.ROOT);
        final String buscaNorm = isBlank(busca) ? null : busca.trim();

        Specification<PdvAuditLog> spec = (root, query, cb) -> {
            List<Predicate> preds = new ArrayList<>();
            if (acaoNorm != null) {
                preds.add(cb.equal(root.get("acao"), acaoNorm));
            }
            if (sessaoId != null) {
                preds.add(cb.equal(root.get("sessaoCaixaId"), sessaoId));
            }
            if (!"TODOS".equals(terminalFiltro)) {
                if ("PDV-01".equals(terminalFiltro)) {
                    preds.add(cb.or(
                            cb.equal(root.get("terminalCodigo"), "PDV-01"),
                            cb.isNull(root.get("terminalCodigo")),
                            cb.equal(root.get("terminalCodigo"), "")
                    ));
                } else {
                    preds.add(cb.equal(root.get("terminalCodigo"), terminalFiltro));
                }
            }
            if (dtIni != null) {
                preds.add(cb.greaterThanOrEqualTo(root.get("criadoEm"), dtIni));
            }
            if (dtFim != null) {
                preds.add(cb.lessThanOrEqualTo(root.get("criadoEm"), dtFim));
            }
            if (buscaNorm != null) {
                String like = "%" + buscaNorm.toLowerCase(Locale.ROOT) + "%";
                List<Predicate> orPreds = new ArrayList<>();
                orPreds.add(cb.like(cb.lower(cb.coalesce(root.get("operadorNome"), "")), like));
                orPreds.add(cb.like(cb.lower(cb.coalesce(root.get("detalhes"), "")), like));
                orPreds.add(cb.like(cb.lower(cb.coalesce(root.get("acao"), "")), like));
                String digits = buscaNorm.replaceAll("[^0-9]", "");
                if (!digits.isEmpty() && digits.length() <= 15) {
                    try {
                        long num = Long.parseLong(digits);
                        orPreds.add(cb.equal(root.get("pedidoId"), num));
                        orPreds.add(cb.equal(root.get("sessaoCaixaId"), num));
                    } catch (NumberFormatException ignored) {}
                }
                preds.add(cb.or(orPreds.toArray(new Predicate[0])));
            }
            return cb.and(preds.toArray(new Predicate[0]));
        };

        Page<PdvAuditLog> res = pdvAuditLogRepository.findAll(spec, pageable);
        List<PdvAuditLogResponse> content = res.getContent().stream()
                .map(l -> new PdvAuditLogResponse(
                        l.getId(),
                        l.getSessaoCaixaId(),
                        normalizarTerminal(l.getTerminalCodigo()),
                        l.getPedidoId(),
                        l.getOperadorNome(),
                        l.getOperadorRole(),
                        l.getAcao(),
                        l.getValor(),
                        l.getDetalhes(),
                        l.getCriadoEm()
                ))
                .toList();
        return new PageResponse<>(content, res.getNumber(), res.getSize(), res.getTotalElements(), res.getTotalPages());
    }

    // ==================== HELPERS ====================

    private Usuario buscarUsuario(Long id) {
        return usuarioRepository.findById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Operador não encontrado."));
    }

    private CaixaSessao exigirCaixaAberto(Long operadorId) {
        return caixaSessaoRepository
                .findFirstByOperadorIdAndStatusOrderByAbertoEmDesc(operadorId, StatusCaixa.ABERTO)
                .orElseThrow(() -> new RegraNegocioException("Nenhum caixa aberto para o seu usuário. Abra o caixa antes de operar."));
    }

    private Usuario resolverClienteVenda(Long clienteId) {
        if (clienteId != null) {
            return usuarioRepository.findById(clienteId)
                    .orElseThrow(() -> new RecursoNaoEncontradoException("Cliente selecionado não encontrado."));
        }
        return usuarioRepository.findByEmail(CONSUMIDOR_FINAL_EMAIL)
                .orElseGet(() -> {
                    Usuario consumidor = new Usuario();
                    consumidor.setNome("Consumidor Final (Balcão)");
                    consumidor.setEmail(CONSUMIDOR_FINAL_EMAIL);
                    consumidor.setSenha(passwordEncoder.encode("Pdv@ConsumidorFinal#2026!Locked"));
                    consumidor.setCpf("00000000000");
                    consumidor.setTelefone("11998158461");
                    consumidor.setRole(Role.USER);
                    consumidor.setAtivo(false);
                    return usuarioRepository.save(consumidor);
                });
    }

    private Produto resolverProdutoItem(ItemVendaPdvRequest itemReq) {
        if (itemReq.produtoId() != null) {
            return produtoRepository.findById(itemReq.produtoId())
                    .orElseThrow(() -> new RecursoNaoEncontradoException("Produto não encontrado: id " + itemReq.produtoId()));
        }
        if (!isBlank(itemReq.produtoSlug())) {
            return produtoRepository.findBySlug(itemReq.produtoSlug().trim())
                    .orElseThrow(() -> new RecursoNaoEncontradoException("Produto não encontrado: " + itemReq.produtoSlug()));
        }
        throw new RegraNegocioException("Item sem identificador de produto.");
    }

    private FormaPagamento parseFormaPdv(String raw) {
        try {
            return FormaPagamento.valueOf(raw.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new RegraNegocioException("Forma de pagamento inválida: " + raw);
        }
    }

    private void registrarLog(Long sessaoId, Long pedidoId, Usuario operador, String acao, BigDecimal valor, String detalhes) {
        String terminal = "PDV-01";
        if (sessaoId != null) {
            terminal = caixaSessaoRepository.findById(sessaoId)
                    .map(c -> normalizarTerminal(c.getTerminalCodigo()))
                    .orElse("PDV-01");
        }
        registrarLog(sessaoId, terminal, pedidoId, operador, acao, valor, detalhes);
    }

    private void registrarLog(Long sessaoId, String terminalCodigo, Long pedidoId, Usuario operador, String acao, BigDecimal valor, String detalhes) {
        PdvAuditLog log = new PdvAuditLog();
        log.setSessaoCaixaId(sessaoId);
        log.setTerminalCodigo(normalizarTerminal(terminalCodigo));
        log.setPedidoId(pedidoId);
        log.setOperador(operador);
        log.setOperadorNome(operador != null ? operador.getNome() : "Sistema");
        log.setOperadorRole(operador != null && operador.getRole() != null ? operador.getRole().name() : "SISTEMA");
        log.setAcao(acao);
        log.setValor(valor);
        log.setDetalhes(limpar(detalhes, 600));
        pdvAuditLogRepository.save(log);
    }

    private CaixaSessaoResponse toCaixaResponse(CaixaSessao s) {
        s.recalcularSaldoEsperadoDinheiro();
        List<CaixaSessaoResponse.CaixaMovimentacaoResponse> movs = caixaMovimentacaoRepository
                .findBySessaoCaixaIdOrderByCriadoEmDesc(s.getId())
                .stream()
                .map(m -> new CaixaSessaoResponse.CaixaMovimentacaoResponse(
                        m.getId(),
                        m.getTipo().name(),
                        m.getValor(),
                        m.getMotivo(),
                        m.getOperador() != null ? m.getOperador().getNome() : "—",
                        m.getCriadoEm()
                ))
                .toList();

        return new CaixaSessaoResponse(
                s.getId(),
                normalizarTerminal(s.getTerminalCodigo()),
                s.getOperador() != null ? s.getOperador().getId() : null,
                s.getOperador() != null ? s.getOperador().getNome() : "Operador",
                s.getStatus().name(),
                s.getSaldoInicial(),
                s.getTotalVendasDinheiro(),
                s.getTotalVendasPix(),
                s.getTotalVendasDebito(),
                s.getTotalVendasCredito(),
                s.getTotalVendidoBruto(),
                s.getTotalSuprimentos(),
                s.getTotalSangrias(),
                s.getTotalEstornosDinheiro(),
                s.getSaldoEsperadoDinheiro(),
                s.getSaldoInformadoFechamento(),
                s.getDiferencaFechamento(),
                s.getQuantidadeVendas(),
                s.getQuantidadeCancelamentos(),
                s.getObservacaoAbertura(),
                s.getObservacaoFechamento(),
                s.getMotivoFechamento(),
                s.getAbertoEm(),
                s.getFechadoEm(),
                s.getFechadoPor() != null ? s.getFechadoPor().getNome() : null,
                movs
        );
    }

    private PdvProdutoResponse toPdvProduto(Produto p, Map<Long, PromocaoService.PromocaoAplicada> promos, boolean exactMatch) {
        PromocaoService.PromocaoAplicada promo = promos != null ? promos.get(p.getId()) : null;
        BigDecimal precoFinal = promo != null ? promo.precoFinal() : p.getPrice();
        BigDecimal precoOrig = promo != null ? promo.precoOriginal() : p.getPrice();
        return new PdvProdutoResponse(
                p.getId(),
                p.getSlug(),
                p.getSku(),
                p.getCodigoBarras(),
                p.getNcm(),
                p.getCest(),
                p.getCfop() != null ? p.getCfop() : "5102",
                p.getCsosn() != null ? p.getCsosn() : "102",
                p.getOrigem() != null ? p.getOrigem() : "0",
                p.getUnidadeComercial() != null ? p.getUnidadeComercial() : "UN",
                p.getName(),
                p.getManufacturer(),
                p.getCategory() != null ? p.getCategory().getName() : "Autopeças",
                p.getFornecedor() != null ? p.getFornecedor().getNomeExibicao() : null,
                precoFinal,
                precoOrig,
                promo != null ? promo.descontoPercentual() : null,
                promo != null ? promo.badge() : null,
                p.getStock(),
                p.getImage(),
                p.getPrecoCusto(),
                p.getLocalizacaoEstoque(),
                exactMatch
        );
    }

    private PdvVendaResponse toVendaResponse(Pedido p) {
        List<ItemPedidoResponse> itens = p.getItens().stream()
                .map(i -> new ItemPedidoResponse(
                        i.getId(), i.getProdutoSlug(), i.getNome(), i.getImagem(), i.getQuantidade(), i.getPrecoUnitario(), i.getDescontoItem()))
                .toList();

        boolean isAvulso = p.getUsuario() != null && CONSUMIDOR_FINAL_EMAIL.equalsIgnoreCase(p.getUsuario().getEmail());
        String nomeCli = !isBlank(p.getClienteNomeAvulso())
                ? p.getClienteNomeAvulso()
                : (p.getUsuario() != null ? p.getUsuario().getNome() : "Consumidor Final");

        return new PdvVendaResponse(
                p.getId(),
                p.getNumeroCupomFiscal() != null ? p.getNumeroCupomFiscal() : String.format("PDV-%04d", p.getId()),
                p.getStatus().name(),
                p.getCanalVenda().name(),
                p.getSessaoCaixa() != null ? p.getSessaoCaixa().getId() : null,
                p.getVendedor() != null ? p.getVendedor().getNome() : "Balcão GuinaCar",
                isAvulso ? null : (p.getUsuario() != null ? p.getUsuario().getId() : null),
                nomeCli,
                p.getCpfNota(),
                p.getFormaPagamento() != null ? p.getFormaPagamento().name() : null,
                p.getDetalhesPagamentoPdv(),
                p.getSubtotal(),
                p.getDesconto() != null ? p.getDesconto() : BigDecimal.ZERO,
                p.getTotal(),
                p.getValorRecebido(),
                p.getTroco(),
                p.getObservacaoPdv(),
                p.getMotivoCancelamento(),
                p.getCriadoEm(),
                p.getCanceladoEm(),
                itens
        );
    }

    // ==================== AUTORIZAÇÃO DE GERENTE (OVERRIDE) ====================

    @Transactional(readOnly = true)
    public Map<String, Object> validarGerente(ValidarGerenteRequest req) {
        if (req == null || isBlank(req.email()) || isBlank(req.senha())) {
            throw new RegraNegocioException("Informe o e-mail e a senha do administrador.");
        }
        Usuario admin = validarCredenciaisGerente(req.email(), req.senha());
        return Map.of("autorizado", true, "gerenteNome", admin.getNome());
    }

    private Usuario validarCredenciaisGerente(String emailRaw, String senhaRaw) {
        String email = emailRaw != null ? emailRaw.trim().toLowerCase() : "";
        Usuario admin = usuarioRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new RegraNegocioException("Credenciais de administrador inválidas."));
        if (!admin.isAtivo() || admin.getRole() != Role.ADMIN || !passwordEncoder.matches(senhaRaw, admin.getSenha())) {
            throw new RegraNegocioException("Credenciais de administrador inválidas.");
        }
        return admin;
    }

    // ==================== ORÇAMENTOS / PRÉ-VENDA ====================

    @Transactional
    public OrcamentoPdvResponse criarOrcamento(Long operadorId, CriarOrcamentoPdvRequest request) {
        if (request == null || request.itens() == null || request.itens().isEmpty()) {
            throw new RegraNegocioException("Adicione ao menos uma peça para gerar o orçamento.");
        }

        Usuario operador = buscarUsuario(operadorId);
        Map<String, ItemPdvConsolidado> consolidados = consolidarItensPdv(request.itens(), "Quantidade inválida nos itens do orçamento.");

        Map<Long, PromocaoService.PromocaoAplicada> promos = promocaoService.resolverPromocoesAtivas();
        BigDecimal subtotal = BigDecimal.ZERO;
        BigDecimal descontoItens = BigDecimal.ZERO;
        OrcamentoPdv orc = new OrcamentoPdv();
        orc.setOperador(operador);

        for (ItemPdvConsolidado itemCons : consolidados.values()) {
            Produto p = produtoRepository.findBySlug(itemCons.slug())
                    .orElseThrow(() -> new RecursoNaoEncontradoException("Produto não encontrado: " + itemCons.slug()));
            int qtd = itemCons.quantidade();
            PromocaoService.PromocaoAplicada promo = promos.get(p.getId());
            BigDecimal precoUnit = (promo != null ? promo.precoFinal() : p.getPrice()).setScale(2, RoundingMode.HALF_UP);
            BigDecimal valorBrutoItem = precoUnit.multiply(BigDecimal.valueOf(qtd)).setScale(2, RoundingMode.HALF_UP);
            BigDecimal descItem = calcularDescontoItem(valorBrutoItem, itemCons.descontoValor(), itemCons.descontoPercentual());

            subtotal = subtotal.add(valorBrutoItem);
            descontoItens = descontoItens.add(descItem);

            ItemOrcamentoPdv item = new ItemOrcamentoPdv();
            item.setProdutoId(p.getId());
            item.setProdutoSlug(p.getSlug());
            item.setNome(p.getName());
            item.setImagem(p.getImage());
            item.setQuantidade(qtd);
            item.setPrecoUnitario(precoUnit);
            item.setDescontoItem(descItem);
            orc.adicionarItem(item);
        }

        subtotal = subtotal.setScale(2, RoundingMode.HALF_UP);
        descontoItens = descontoItens.setScale(2, RoundingMode.HALF_UP);
        BigDecimal subtotalAposItens = subtotal.subtract(descontoItens).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);

        BigDecimal descontoCupom = BigDecimal.ZERO;
        if (request.descontoValor() != null && request.descontoValor().compareTo(BigDecimal.ZERO) > 0) {
            descontoCupom = request.descontoValor().setScale(2, RoundingMode.HALF_UP);
        } else if (request.descontoPercentual() != null && request.descontoPercentual().compareTo(BigDecimal.ZERO) > 0) {
            descontoCupom = subtotalAposItens.multiply(request.descontoPercentual()).divide(CEM, 2, RoundingMode.HALF_UP);
        }
        if (descontoCupom.compareTo(subtotalAposItens) > 0) {
            descontoCupom = subtotalAposItens;
        }
        BigDecimal desconto = descontoItens.add(descontoCupom).min(subtotal).setScale(2, RoundingMode.HALF_UP);
        BigDecimal total = subtotal.subtract(desconto).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);

        String clienteNome = !isBlank(request.clienteNome()) ? request.clienteNome().trim() : "Cliente Balcão";
        String clienteTel = limpar(request.clienteTelefone(), 30);
        String cpfNota = !isBlank(request.cpfNota()) ? request.cpfNota().replaceAll("\\D", "") : null;

        if (request.clienteId() != null) {
            Usuario cli = usuarioRepository.findById(request.clienteId()).orElse(null);
            if (cli != null) {
                orc.setClienteId(cli.getId());
                if (isBlank(request.clienteNome())) clienteNome = cli.getNome();
                if (isBlank(clienteTel)) clienteTel = cli.getTelefone();
                if (isBlank(cpfNota)) cpfNota = cli.getCpf();
            }
        }

        orc.setClienteNome(limpar(clienteNome, 150));
        orc.setClienteTelefone(limpar(clienteTel, 30));
        orc.setCpfNota(limpar(cpfNota, 18));
        orc.setSubtotal(subtotal);
        orc.setDesconto(desconto);
        orc.setTotal(total);
        orc.setObservacao(limpar(request.observacao(), 400));

        OrcamentoPdv salvo = orcamentoPdvRepository.saveAndFlush(orc);
        salvo.setCodigo(String.format("ORC-%d-%05d", LocalDate.now().getYear(), salvo.getId()));
        salvo = orcamentoPdvRepository.save(salvo);

        CaixaSessao sessao = caixaSessaoRepository
                .findFirstByOperadorIdAndStatusOrderByAbertoEmDesc(operadorId, StatusCaixa.ABERTO)
                .orElse(null);
        registrarLog(sessao != null ? sessao.getId() : null, null, operador, "ORCAMENTO_CRIADO", total,
                "Orçamento " + salvo.getCodigo() + " gerado para " + salvo.getClienteNome() + " (" + salvo.getItens().size() + " item(ns))");

        return toOrcamentoResponse(salvo);
    }

    @Transactional(readOnly = true)
    public List<OrcamentoPdvResponse> listarOrcamentos(String status, String busca) {
        return orcamentoPdvRepository.buscar(status, busca != null ? busca.trim() : null)
                .stream()
                .map(this::toOrcamentoResponse)
                .toList();
    }

    @Transactional
    public OrcamentoPdvResponse cancelarOrcamento(Long operadorId, Long orcamentoId) {
        OrcamentoPdv orc = orcamentoPdvRepository.findWithDetailsById(orcamentoId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Orçamento não encontrado."));
        if (!"ABERTO".equals(orc.getStatus())) {
            throw new RegraNegocioException("Apenas orçamentos em aberto podem ser cancelados.");
        }
        orc.setStatus("CANCELADO");
        OrcamentoPdv salvo = orcamentoPdvRepository.save(orc);

        Usuario operador = buscarUsuario(operadorId);
        CaixaSessao sessao = caixaSessaoRepository
                .findFirstByOperadorIdAndStatusOrderByAbertoEmDesc(operadorId, StatusCaixa.ABERTO)
                .orElse(null);
        registrarLog(sessao != null ? sessao.getId() : null, null, operador, "ORCAMENTO_CANCELADO", salvo.getTotal(),
                "Orçamento " + salvo.getCodigo() + " cancelado.");

        return toOrcamentoResponse(salvo);
    }

    // ==================== RETIRADAS ONLINE NO BALCÃO ====================

    @Transactional(readOnly = true)
    public List<RetiradaOnlineResponse> listarRetiradasOnline(String busca) {
        return pedidoRepository.buscarRetiradasOnlinePendentes(busca != null ? busca.trim() : null)
                .stream()
                .map(p -> new RetiradaOnlineResponse(
                        p.getId(),
                        p.getStatus().name(),
                        p.getUsuario().getNome(),
                        p.getUsuario().getEmail(),
                        p.getUsuario().getCpf(),
                        p.getUsuario().getTelefone(),
                        p.getTotal(),
                        p.getFormaPagamento() != null ? p.getFormaPagamento().name() : null,
                        p.getCriadoEm(),
                        p.getItens().stream().map(i -> new ItemPedidoResponse(
                                i.getId(), i.getProdutoSlug(), i.getNome(), i.getImagem(), i.getQuantidade(), i.getPrecoUnitario(), i.getDescontoItem()
                        )).toList()
                ))
                .toList();
    }

    @Transactional
    public void confirmarRetiradaOnline(Long operadorId, Long pedidoId, String recebedorNome) {
        Pedido pedido = pedidoRepository.findWithDetailsById(pedidoId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Pedido não encontrado."));
        if (pedido.getTipoEntrega() != TipoEntrega.RETIRADA) {
            throw new RegraNegocioException("Este pedido não é da modalidade Retirada na Loja.");
        }
        if (pedido.getStatus() != StatusPedido.CONFIRMADO
                && pedido.getStatus() != StatusPedido.EM_SEPARACAO
                && pedido.getStatus() != StatusPedido.ENVIADO) {
            throw new RegraNegocioException("Este pedido não está disponível para retirada no momento (status: " + pedido.getStatus() + ").");
        }

        Usuario operador = buscarUsuario(operadorId);
        pedido.setStatus(StatusPedido.ENTREGUE);
        if (pedido.getEnviadoEm() == null) pedido.setEnviadoEm(LocalDateTime.now());
        pedido.setEntregueEm(LocalDateTime.now());
        Pedido salvo = pedidoRepository.save(pedido);

        String recebedor = !isBlank(recebedorNome) ? " para " + recebedorNome.trim() : "";
        String desc = "Pedido #" + String.format("%04d", salvo.getId())
                + " retirado na loja física · Entregue por " + operador.getNome() + recebedor + ".";

        pedidoEventoService.registrar(salvo, StatusPedido.ENTREGUE, "Pedido retirado na loja física", desc);
        notificacaoService.notificarStatusPedido(salvo,
                "Pedido #" + String.format("%04d", salvo.getId()) + " retirado!", desc);
        emailService.enviarEmailPedidoEntregue(salvo);

        CaixaSessao sessao = caixaSessaoRepository
                .findFirstByOperadorIdAndStatusOrderByAbertoEmDesc(operadorId, StatusCaixa.ABERTO)
                .orElse(null);
        registrarLog(sessao != null ? sessao.getId() : null, salvo.getId(), operador, "RETIRADA_ONLINE_ENTREGUE", salvo.getTotal(), desc);
    }

    // ==================== PIX DINÂMICO MERCADO PAGO NO PDV ====================

    public Map<String, Object> gerarPixPdv(GerarPixPdvRequest request) {
        if (request == null || request.valor() == null) {
            throw new RegraNegocioException("Informe o valor do PIX.");
        }
        return mercadoPagoService.gerarPixPdv(request.valor(), request.descricao(), request.cpf(), request.email());
    }

    public Map<String, Object> consultarStatusPixPdv(String paymentId) {
        return mercadoPagoService.consultarStatusPagamentoPdv(paymentId);
    }

    private OrcamentoPdvResponse toOrcamentoResponse(OrcamentoPdv o) {
        List<OrcamentoPdvResponse.ItemOrcamentoDTO> itens = o.getItens().stream()
                .map(i -> new OrcamentoPdvResponse.ItemOrcamentoDTO(
                        i.getId(), i.getProdutoId(), i.getProdutoSlug(), i.getNome(), i.getImagem(), i.getQuantidade(), i.getPrecoUnitario(), i.getDescontoItem()
                ))
                .toList();
        return new OrcamentoPdvResponse(
                o.getId(),
                o.getCodigo(),
                o.getStatus(),
                o.getOperador() != null ? o.getOperador().getNome() : "Operador",
                o.getClienteId(),
                o.getClienteNome(),
                o.getClienteTelefone(),
                o.getCpfNota(),
                o.getSubtotal(),
                o.getDesconto(),
                o.getTotal(),
                o.getObservacao(),
                o.getPedidoConvertidoId(),
                o.getValidoAte(),
                o.getCriadoEm(),
                itens
        );
    }

    private record ItemPdvConsolidado(
            String slug,
            int quantidade,
            BigDecimal descontoValor,
            BigDecimal descontoPercentual
    ) {}

    private Map<String, ItemPdvConsolidado> consolidarItensPdv(List<ItemVendaPdvRequest> itens, String erroQtd) {
        Map<String, ItemPdvConsolidado> consolidados = new LinkedHashMap<>();
        for (ItemVendaPdvRequest itemReq : itens) {
            if (itemReq == null || itemReq.quantidade() == null || itemReq.quantidade() <= 0) {
                throw new RegraNegocioException(erroQtd);
            }
            Produto prod = resolverProdutoItem(itemReq);
            ItemPdvConsolidado atual = consolidados.get(prod.getSlug());
            int novaQtd = (atual != null ? atual.quantidade() : 0) + itemReq.quantidade();
            BigDecimal novoDescVal = somarOpcional(atual != null ? atual.descontoValor() : null, itemReq.descontoValor());
            BigDecimal novoDescPct = itemReq.descontoPercentual() != null && itemReq.descontoPercentual().compareTo(BigDecimal.ZERO) > 0
                    ? itemReq.descontoPercentual()
                    : (atual != null ? atual.descontoPercentual() : null);
            consolidados.put(prod.getSlug(), new ItemPdvConsolidado(prod.getSlug(), novaQtd, novoDescVal, novoDescPct));
        }
        return consolidados;
    }

    private BigDecimal somarOpcional(BigDecimal a, BigDecimal b) {
        BigDecimal va = a != null && a.compareTo(BigDecimal.ZERO) > 0 ? a : BigDecimal.ZERO;
        BigDecimal vb = b != null && b.compareTo(BigDecimal.ZERO) > 0 ? b : BigDecimal.ZERO;
        BigDecimal soma = va.add(vb);
        return soma.compareTo(BigDecimal.ZERO) > 0 ? soma : null;
    }

    private BigDecimal calcularDescontoItem(BigDecimal valorBrutoItem, BigDecimal descontoValor, BigDecimal descontoPercentual) {
        BigDecimal desc = BigDecimal.ZERO;
        if (descontoValor != null && descontoValor.compareTo(BigDecimal.ZERO) > 0) {
            desc = descontoValor.setScale(2, RoundingMode.HALF_UP);
        } else if (descontoPercentual != null && descontoPercentual.compareTo(BigDecimal.ZERO) > 0) {
            desc = valorBrutoItem.multiply(descontoPercentual).divide(CEM, 2, RoundingMode.HALF_UP);
        }
        if (desc.compareTo(valorBrutoItem) > 0) {
            desc = valorBrutoItem;
        }
        return desc.max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
    }

    private String fmtBrl(BigDecimal v) {
        return NumberFormat.getCurrencyInstance(PT_BR).format(v != null ? v : BigDecimal.ZERO);
    }

    private String formatarCpf(String d) {
        if (d == null || d.length() != 11) return d;
        return d.substring(0, 3) + "." + d.substring(3, 6) + "." + d.substring(6, 9) + "-" + d.substring(9);
    }

    private boolean isBlank(String s) {
        return s == null || s.trim().isEmpty();
    }

    private String limpar(String s, int max) {
        if (s == null || s.trim().isEmpty()) return null;
        String t = s.trim();
        return t.length() > max ? t.substring(0, max) : t;
    }

    // ==================== RESUMO DIÁRIO & RELATÓRIOS CONSOLIDADOS PDV (ADMIN) ====================

    @Transactional(readOnly = true)
    public PdvResumoDiarioResponse obterResumoDiarioPdv(LocalDate dataInicio,
                                                        LocalDate dataFim,
                                                        Long operadorId,
                                                        String busca) {
        return obterResumoDiarioPdv(dataInicio, dataFim, operadorId, busca, "TODOS");
    }

    @Transactional(readOnly = true)
    public PdvResumoDiarioResponse obterResumoDiarioPdv(LocalDate dataInicio,
                                                        LocalDate dataFim,
                                                        Long operadorId,
                                                        String busca,
                                                        String terminalFiltroRaw) {
        String terminalFiltro = normalizarTerminalFiltro(terminalFiltroRaw);
        boolean filtrarTerminal = !"TODOS".equals(terminalFiltro);
        LocalDate ini = dataInicio != null ? dataInicio : LocalDate.now();
        LocalDate fim = dataFim != null ? dataFim : ini;
        if (fim.isBefore(ini)) {
            LocalDate tmp = ini;
            ini = fim;
            fim = tmp;
        }
        LocalDateTime dtInicio = ini.atStartOfDay();
        LocalDateTime dtFim = fim.atTime(FIM_DIA_SEGURO);

        List<Pedido> vendasPeriodo = pedidoRepository.findVendasBalcaoNoPeriodo(dtInicio, dtFim);
        List<CaixaSessao> todosCaixasPeriodo = caixaSessaoRepository.findByAbertoEmBetweenOrderByAbertoEmDesc(dtInicio, dtFim);
        List<CaixaSessao> caixasPeriodo = filtrarTerminal
                ? todosCaixasPeriodo.stream().filter(c -> terminalFiltro.equals(normalizarTerminal(c.getTerminalCodigo()))).toList()
                : todosCaixasPeriodo;

        // Lista de operadores disponíveis para filtro (todos funcionários/admins ativos + operadores presentes no período)
        Map<Long, PdvResumoDiarioResponse.OperadorOpcao> operadoresMap = new LinkedHashMap<>();
        List<Usuario> equipe = usuarioRepository.buscarAdminTodos(
                List.of(Role.ADMIN, Role.FUNCIONARIO), "", "", PageRequest.of(0, 100)
        ).getContent();
        for (Usuario u : equipe) {
            operadoresMap.put(u.getId(), new PdvResumoDiarioResponse.OperadorOpcao(u.getId(), u.getNome(), u.getRole().name()));
        }
        for (CaixaSessao cx : caixasPeriodo) {
            if (cx.getOperador() != null) {
                operadoresMap.putIfAbsent(cx.getOperador().getId(),
                        new PdvResumoDiarioResponse.OperadorOpcao(cx.getOperador().getId(), cx.getOperador().getNome(), cx.getOperador().getRole().name()));
            }
        }

        // Busca notas fiscais vinculadas às vendas PDV do período (em 1 consulta só)
        List<Long> pedidoIds = vendasPeriodo.stream().map(Pedido::getId).toList();
        Map<Long, NotaFiscal> notaPorPedido = new HashMap<>();
        if (!pedidoIds.isEmpty()) {
            List<NotaFiscal> notas = notaFiscalRepository.findByPedidoIdInOrderByCriadoEmDesc(pedidoIds);
            for (NotaFiscal nf : notas) {
                if (nf.getPedido() != null) {
                    notaPorPedido.putIfAbsent(nf.getPedido().getId(), nf);
                }
            }
        }

        // Filtra caixas por operador se solicitado
        List<CaixaSessao> caixasFiltrados = caixasPeriodo.stream()
                .filter(cx -> operadorId == null || (cx.getOperador() != null && operadorId.equals(cx.getOperador().getId())))
                .toList();

        // Filtra vendas por terminal, operador e termo de busca (cupom, número da nota, cliente, operador)
        String q = busca != null ? busca.trim().toLowerCase(Locale.ROOT) : "";
        List<Pedido> vendasFiltradas = vendasPeriodo.stream()
                .filter(p -> {
                    if (filtrarTerminal) {
                        String termPedido = p.getSessaoCaixa() != null
                                ? normalizarTerminal(p.getSessaoCaixa().getTerminalCodigo())
                                : "PDV-01";
                        if (!terminalFiltro.equals(termPedido)) return false;
                    }
                    Long opId = resolverOperadorId(p);
                    if (operadorId != null && !operadorId.equals(opId)) return false;
                    if (q.isEmpty()) return true;
                    NotaFiscal nf = notaPorPedido.get(p.getId());
                    String cupom = p.getNumeroCupomFiscal() != null ? p.getNumeroCupomFiscal().toLowerCase(Locale.ROOT) : "";
                    String cliente = resolverClienteNome(p).toLowerCase(Locale.ROOT);
                    String opNome = resolverOperadorNome(p).toLowerCase(Locale.ROOT);
                    String nfNum = nf != null && nf.getNumero() != null ? nf.getNumero().toLowerCase(Locale.ROOT) : "";
                    String nfChave = nf != null && nf.getChaveAcesso() != null ? nf.getChaveAcesso().toLowerCase(Locale.ROOT) : "";
                    String pag = p.getDetalhesPagamentoPdv() != null ? p.getDetalhesPagamentoPdv().toLowerCase(Locale.ROOT) : "";
                    return cupom.contains(q)
                            || String.valueOf(p.getId()).contains(q)
                            || cliente.contains(q)
                            || opNome.contains(q)
                            || nfNum.contains(q)
                            || nfChave.contains(q)
                            || pag.contains(q);
                })
                .toList();

        // Contagem de sessões por operador
        Map<Long, Set<Long>> sessoesPorOperador = new HashMap<>();
        for (CaixaSessao cx : caixasFiltrados) {
            if (cx.getOperador() != null) {
                sessoesPorOperador.computeIfAbsent(cx.getOperador().getId(), k -> new HashSet<>()).add(cx.getId());
            }
        }

        // Acumuladores gerais, por operador, por hora e por forma de pagamento
        long qtdVendas = 0;
        long qtdCancelamentos = 0;
        long qtdDevolucoes = 0;
        BigDecimal totalBruto = BigDecimal.ZERO;
        BigDecimal totalDescontos = BigDecimal.ZERO;
        BigDecimal totalLiquido = BigDecimal.ZERO;
        BigDecimal totalCancelado = BigDecimal.ZERO;
        BigDecimal totalDevolvido = BigDecimal.ZERO;
        BigDecimal totalDinheiro = BigDecimal.ZERO;
        BigDecimal totalPix = BigDecimal.ZERO;
        BigDecimal totalDebito = BigDecimal.ZERO;
        BigDecimal totalCredito = BigDecimal.ZERO;
        long totalNotasEmitidas = 0;

        class OpAcc {
            Long id;
            String nome;
            String email;
            String role;
            long qtdVendas;
            long qtdCancelamentos;
            long qtdDevolucoes;
            BigDecimal bruto = BigDecimal.ZERO;
            BigDecimal descontos = BigDecimal.ZERO;
            BigDecimal liquido = BigDecimal.ZERO;
            BigDecimal dinheiro = BigDecimal.ZERO;
            BigDecimal pix = BigDecimal.ZERO;
            BigDecimal debito = BigDecimal.ZERO;
            BigDecimal credito = BigDecimal.ZERO;
            long notasEmitidas;
            LocalDateTime primeiraVenda;
            LocalDateTime ultimaVenda;
        }
        Map<Long, OpAcc> opAccMap = new LinkedHashMap<>();

        // Garante que operadores que abriram caixa no período apareçam no relatório mesmo se 0 vendas
        for (CaixaSessao cx : caixasFiltrados) {
            if (cx.getOperador() != null) {
                Usuario op = cx.getOperador();
                opAccMap.computeIfAbsent(op.getId(), k -> {
                    OpAcc a = new OpAcc();
                    a.id = op.getId();
                    a.nome = op.getNome();
                    a.email = op.getEmail();
                    a.role = op.getRole().name();
                    return a;
                });
            }
        }

        Map<Integer, long[]> horaQtdMap = new HashMap<>();
        Map<Integer, BigDecimal> horaValMap = new HashMap<>();
        Map<String, long[]> formaQtdMap = new LinkedHashMap<>();
        Map<String, BigDecimal> formaValMap = new LinkedHashMap<>();
        DateTimeFormatter horaFmt = DateTimeFormatter.ofPattern("HH:mm");

        List<PdvResumoDiarioResponse.VendaDetalheLinha> vendasLinhas = new ArrayList<>();

        for (Pedido p : vendasFiltradas) {
            NotaFiscal nf = notaPorPedido.get(p.getId());
            boolean notaValida = nf != null && ("AUTORIZADA".equalsIgnoreCase(nf.getStatus()) || "PROCESSANDO".equalsIgnoreCase(nf.getStatus()));
            if (notaValida) totalNotasEmitidas++;

            Usuario opObj = p.getVendedor() != null ? p.getVendedor()
                    : (p.getSessaoCaixa() != null ? p.getSessaoCaixa().getOperador() : null);
            Long opId = opObj != null ? opObj.getId() : 0L;
            String opNome = opObj != null ? opObj.getNome() : "Operador Balcão";
            String opEmail = opObj != null ? opObj.getEmail() : "";
            String opRole = opObj != null && opObj.getRole() != null ? opObj.getRole().name() : "FUNCIONARIO";

            OpAcc opAcc = opAccMap.computeIfAbsent(opId, k -> {
                OpAcc a = new OpAcc();
                a.id = opId;
                a.nome = opNome;
                a.email = opEmail;
                a.role = opRole;
                return a;
            });
            if (notaValida) opAcc.notasEmitidas++;

            BigDecimal pSub = p.getSubtotal() != null ? p.getSubtotal() : BigDecimal.ZERO;
            BigDecimal pDesc = p.getDesconto() != null ? p.getDesconto() : BigDecimal.ZERO;
            BigDecimal pTot = p.getTotal() != null ? p.getTotal() : BigDecimal.ZERO;

            if (p.getStatus() == StatusPedido.CANCELADO) {
                qtdCancelamentos++;
                totalCancelado = totalCancelado.add(pTot);
                opAcc.qtdCancelamentos++;
            } else if (p.getStatus() == StatusPedido.DEVOLVIDO) {
                qtdDevolucoes++;
                totalDevolvido = totalDevolvido.add(pTot);
                opAcc.qtdDevolucoes++;
            } else {
                qtdVendas++;
                totalBruto = totalBruto.add(pSub);
                totalDescontos = totalDescontos.add(pDesc);
                totalLiquido = totalLiquido.add(pTot);

                opAcc.qtdVendas++;
                opAcc.bruto = opAcc.bruto.add(pSub);
                opAcc.descontos = opAcc.descontos.add(pDesc);
                opAcc.liquido = opAcc.liquido.add(pTot);

                if (p.getCriadoEm() != null) {
                    if (opAcc.primeiraVenda == null || p.getCriadoEm().isBefore(opAcc.primeiraVenda)) {
                        opAcc.primeiraVenda = p.getCriadoEm();
                    }
                    if (opAcc.ultimaVenda == null || p.getCriadoEm().isAfter(opAcc.ultimaVenda)) {
                        opAcc.ultimaVenda = p.getCriadoEm();
                    }
                    int h = p.getCriadoEm().getHour();
                    horaQtdMap.computeIfAbsent(h, k -> new long[1])[0]++;
                    horaValMap.merge(h, pTot, BigDecimal::add);
                }

                // Distribuição por forma de pagamento (suporta pagamento simples e misto)
                Map<String, BigDecimal> partesPag = extrairPagamentosVenda(p);
                for (Map.Entry<String, BigDecimal> entry : partesPag.entrySet()) {
                    String kForma = entry.getKey();
                    BigDecimal vForma = entry.getValue();
                    formaQtdMap.computeIfAbsent(kForma, k -> new long[1])[0]++;
                    formaValMap.merge(kForma, vForma, BigDecimal::add);
                    switch (kForma) {
                        case "DINHEIRO" -> {
                            totalDinheiro = totalDinheiro.add(vForma);
                            opAcc.dinheiro = opAcc.dinheiro.add(vForma);
                        }
                        case "PIX" -> {
                            totalPix = totalPix.add(vForma);
                            opAcc.pix = opAcc.pix.add(vForma);
                        }
                        case "CARTAO_DEBITO" -> {
                            totalDebito = totalDebito.add(vForma);
                            opAcc.debito = opAcc.debito.add(vForma);
                        }
                        case "CARTAO_CREDITO" -> {
                            totalCredito = totalCredito.add(vForma);
                            opAcc.credito = opAcc.credito.add(vForma);
                        }
                        default -> {}
                    }
                }
            }

            String termPedido = p.getSessaoCaixa() != null
                    ? normalizarTerminal(p.getSessaoCaixa().getTerminalCodigo())
                    : "PDV-01";

            List<PdvResumoDiarioResponse.ItemVendaDetalhe> itensDet = new ArrayList<>();
            int qtdItens = 0;
            if (p.getItens() != null) {
                for (ItemPedido item : p.getItens()) {
                    int qItem = item.getQuantidade() != null ? item.getQuantidade() : 0;
                    qtdItens += qItem;
                    BigDecimal precoUn = item.getPrecoUnitario() != null ? item.getPrecoUnitario().setScale(2, RoundingMode.HALF_UP) : BigDecimal.ZERO;
                    BigDecimal descItem = item.getDescontoItem() != null ? item.getDescontoItem().setScale(2, RoundingMode.HALF_UP) : BigDecimal.ZERO;
                    BigDecimal subItem = precoUn.multiply(BigDecimal.valueOf(qItem)).subtract(descItem).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
                    itensDet.add(new PdvResumoDiarioResponse.ItemVendaDetalhe(
                            item.getNome(),
                            item.getProdutoSlug(),
                            qItem,
                            precoUn,
                            descItem,
                            subItem
                    ));
                }
            }

            String clienteCpf = !isBlank(p.getCpfNota()) ? p.getCpfNota()
                    : (p.getUsuario() != null && !CONSUMIDOR_FINAL_EMAIL.equalsIgnoreCase(p.getUsuario().getEmail()) ? p.getUsuario().getDocumentoPrincipal() : null);

            vendasLinhas.add(new PdvResumoDiarioResponse.VendaDetalheLinha(
                    p.getId(),
                    p.getCriadoEm(),
                    p.getCriadoEm() != null ? p.getCriadoEm().format(horaFmt) : "—",
                    p.getSessaoCaixa() != null ? p.getSessaoCaixa().getId() : null,
                    termPedido,
                    p.getNumeroCupomFiscal() != null ? p.getNumeroCupomFiscal() : String.format("#%04d", p.getId()),
                    nf != null ? nf.getId() : null,
                    nf != null ? nf.getModelo() : null,
                    nf != null ? nf.getNumero() : null,
                    nf != null ? nf.getSerie() : null,
                    nf != null ? nf.getStatus() : null,
                    nf != null ? nf.getChaveAcesso() : null,
                    nf != null ? nf.getDanfeUrl() : null,
                    opId,
                    opNome,
                    resolverClienteNome(p),
                    clienteCpf,
                    p.getObservacaoPdv(),
                    qtdItens,
                    itensDet,
                    p.getFormaPagamento() != null ? p.getFormaPagamento().name() : "—",
                    p.getDetalhesPagamentoPdv() != null ? p.getDetalhesPagamentoPdv()
                            : (p.getFormaPagamento() != null ? p.getFormaPagamento().name() : "—"),
                    pSub.setScale(2, RoundingMode.HALF_UP),
                    pDesc.setScale(2, RoundingMode.HALF_UP),
                    pTot.setScale(2, RoundingMode.HALF_UP),
                    p.getStatus() != null ? p.getStatus().name() : "—"
            ));
        }

        // Totais separados por Terminal (PDV 1 e PDV 2) no período selecionado
        List<PdvResumoDiarioResponse.ResumoPorTerminal> porTerminal = new ArrayList<>();
        for (String termCod : TERMINAIS_DISPONIVEIS) {
            List<CaixaSessao> caixasTerm = todosCaixasPeriodo.stream()
                    .filter(c -> termCod.equals(normalizarTerminal(c.getTerminalCodigo())))
                    .filter(c -> operadorId == null || (c.getOperador() != null && operadorId.equals(c.getOperador().getId())))
                    .toList();
            long tTurnos = caixasTerm.size();
            long tAbertos = caixasTerm.stream().filter(c -> c.getStatus() == StatusCaixa.ABERTO).count();

            long tVendas = 0;
            long tItens = 0;
            long tCanc = 0;
            long tDev = 0;
            long tNotas = 0;
            BigDecimal tBruto = BigDecimal.ZERO;
            BigDecimal tDesc = BigDecimal.ZERO;
            BigDecimal tLiq = BigDecimal.ZERO;
            BigDecimal tDin = BigDecimal.ZERO;
            BigDecimal tPix = BigDecimal.ZERO;
            BigDecimal tDeb = BigDecimal.ZERO;
            BigDecimal tCred = BigDecimal.ZERO;

            for (Pedido p : vendasPeriodo) {
                String pTerm = p.getSessaoCaixa() != null ? normalizarTerminal(p.getSessaoCaixa().getTerminalCodigo()) : "PDV-01";
                if (!termCod.equals(pTerm)) continue;
                if (operadorId != null && !operadorId.equals(resolverOperadorId(p))) continue;

                NotaFiscal nf = notaPorPedido.get(p.getId());
                if (nf != null && ("AUTORIZADA".equalsIgnoreCase(nf.getStatus()) || "PROCESSANDO".equalsIgnoreCase(nf.getStatus()))) {
                    tNotas++;
                }

                if (p.getStatus() == StatusPedido.CANCELADO) {
                    tCanc++;
                } else if (p.getStatus() == StatusPedido.DEVOLVIDO) {
                    tDev++;
                } else {
                    tVendas++;
                    if (p.getItens() != null) {
                        tItens += p.getItens().stream().mapToInt(i -> i.getQuantidade() != null ? i.getQuantidade() : 0).sum();
                    }
                    tBruto = tBruto.add(p.getSubtotal() != null ? p.getSubtotal() : BigDecimal.ZERO);
                    tDesc = tDesc.add(p.getDesconto() != null ? p.getDesconto() : BigDecimal.ZERO);
                    tLiq = tLiq.add(p.getTotal() != null ? p.getTotal() : BigDecimal.ZERO);

                    Map<String, BigDecimal> partesPag = extrairPagamentosVenda(p);
                    for (Map.Entry<String, BigDecimal> entry : partesPag.entrySet()) {
                        switch (entry.getKey()) {
                            case "DINHEIRO" -> tDin = tDin.add(entry.getValue());
                            case "PIX" -> tPix = tPix.add(entry.getValue());
                            case "CARTAO_DEBITO" -> tDeb = tDeb.add(entry.getValue());
                            case "CARTAO_CREDITO" -> tCred = tCred.add(entry.getValue());
                            default -> {}
                        }
                    }
                }
            }
            BigDecimal tTicket = tVendas > 0 ? tLiq.divide(BigDecimal.valueOf(tVendas), 2, RoundingMode.HALF_UP) : BigDecimal.ZERO;
            porTerminal.add(new PdvResumoDiarioResponse.ResumoPorTerminal(
                    termCod,
                    nomeTerminal(termCod),
                    tTurnos,
                    tAbertos,
                    tVendas,
                    tItens,
                    tCanc,
                    tDev,
                    tBruto.setScale(2, RoundingMode.HALF_UP),
                    tDesc.setScale(2, RoundingMode.HALF_UP),
                    tLiq.setScale(2, RoundingMode.HALF_UP),
                    tTicket,
                    tDin.setScale(2, RoundingMode.HALF_UP),
                    tPix.setScale(2, RoundingMode.HALF_UP),
                    tDeb.setScale(2, RoundingMode.HALF_UP),
                    tCred.setScale(2, RoundingMode.HALF_UP),
                    tNotas
            ));
        }

        BigDecimal totalSangrias = caixasFiltrados.stream()
                .map(c -> c.getTotalSangrias() != null ? c.getTotalSangrias() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalSuprimentos = caixasFiltrados.stream()
                .map(c -> c.getTotalSuprimentos() != null ? c.getTotalSuprimentos() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        long caixasAbertos = caixasFiltrados.stream().filter(c -> c.getStatus() == StatusCaixa.ABERTO).count();
        long caixasFechados = caixasFiltrados.stream().filter(c -> c.getStatus() == StatusCaixa.FECHADO).count();

        BigDecimal ticketMedio = qtdVendas > 0
                ? totalLiquido.divide(BigDecimal.valueOf(qtdVendas), 2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;

        PdvResumoDiarioResponse.ResumoGeral resumoGeral = new PdvResumoDiarioResponse.ResumoGeral(
                qtdVendas,
                qtdCancelamentos,
                qtdDevolucoes,
                totalBruto.setScale(2, RoundingMode.HALF_UP),
                totalDescontos.setScale(2, RoundingMode.HALF_UP),
                totalLiquido.setScale(2, RoundingMode.HALF_UP),
                totalCancelado.setScale(2, RoundingMode.HALF_UP),
                totalDevolvido.setScale(2, RoundingMode.HALF_UP),
                ticketMedio,
                totalDinheiro.setScale(2, RoundingMode.HALF_UP),
                totalPix.setScale(2, RoundingMode.HALF_UP),
                totalDebito.setScale(2, RoundingMode.HALF_UP),
                totalCredito.setScale(2, RoundingMode.HALF_UP),
                totalSangrias.setScale(2, RoundingMode.HALF_UP),
                totalSuprimentos.setScale(2, RoundingMode.HALF_UP),
                caixasAbertos,
                caixasFechados,
                caixasFiltrados.size(),
                totalNotasEmitidas
        );

        List<PdvResumoDiarioResponse.RelatorioOperador> porOperador = opAccMap.values().stream()
                .map(a -> {
                    BigDecimal tm = a.qtdVendas > 0
                            ? a.liquido.divide(BigDecimal.valueOf(a.qtdVendas), 2, RoundingMode.HALF_UP)
                            : BigDecimal.ZERO;
                    int sessoes = sessoesPorOperador.getOrDefault(a.id, Set.of()).size();
                    return new PdvResumoDiarioResponse.RelatorioOperador(
                            a.id,
                            a.nome,
                            a.email,
                            a.role,
                            sessoes,
                            a.qtdVendas,
                            a.qtdCancelamentos,
                            a.qtdDevolucoes,
                            a.bruto.setScale(2, RoundingMode.HALF_UP),
                            a.descontos.setScale(2, RoundingMode.HALF_UP),
                            a.liquido.setScale(2, RoundingMode.HALF_UP),
                            tm,
                            a.dinheiro.setScale(2, RoundingMode.HALF_UP),
                            a.pix.setScale(2, RoundingMode.HALF_UP),
                            a.debito.setScale(2, RoundingMode.HALF_UP),
                            a.credito.setScale(2, RoundingMode.HALF_UP),
                            a.notasEmitidas,
                            a.primeiraVenda,
                            a.ultimaVenda
                    );
                })
                .sorted(Comparator.comparing(PdvResumoDiarioResponse.RelatorioOperador::totalLiquido).reversed())
                .toList();

        final BigDecimal totalLiquidoFinal = totalLiquido;

        List<PdvResumoDiarioResponse.FaixaHoraria> porHora = horaQtdMap.keySet().stream()
                .sorted()
                .map(h -> {
                    long qh = horaQtdMap.get(h)[0];
                    BigDecimal vh = horaValMap.getOrDefault(h, BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
                    BigDecimal tmh = qh > 0 ? vh.divide(BigDecimal.valueOf(qh), 2, RoundingMode.HALF_UP) : BigDecimal.ZERO;
                    BigDecimal pct = totalLiquidoFinal.compareTo(BigDecimal.ZERO) > 0
                            ? vh.multiply(CEM).divide(totalLiquidoFinal, 1, RoundingMode.HALF_UP)
                            : BigDecimal.ZERO;
                    return new PdvResumoDiarioResponse.FaixaHoraria(
                            String.format("%02d:00 - %02d:59", h, h),
                            h,
                            qh,
                            vh,
                            tmh,
                            pct
                    );
                })
                .toList();

        List<PdvResumoDiarioResponse.FormaPagamentoResumo> porForma = formaQtdMap.keySet().stream()
                .map(f -> {
                    long qf = formaQtdMap.get(f)[0];
                    BigDecimal vf = formaValMap.getOrDefault(f, BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
                    BigDecimal pct = totalLiquidoFinal.compareTo(BigDecimal.ZERO) > 0
                            ? vf.multiply(CEM).divide(totalLiquidoFinal, 1, RoundingMode.HALF_UP)
                            : BigDecimal.ZERO;
                    return new PdvResumoDiarioResponse.FormaPagamentoResumo(f, qf, vf, pct);
                })
                .sorted(Comparator.comparing(PdvResumoDiarioResponse.FormaPagamentoResumo::totalVendido).reversed())
                .toList();

        List<CaixaSessaoResponse> caixasResp = caixasFiltrados.stream()
                .map(this::toCaixaResponse)
                .toList();

        return new PdvResumoDiarioResponse(
                ini,
                fim,
                terminalFiltro,
                resumoGeral,
                porTerminal,
                new ArrayList<>(operadoresMap.values()),
                porOperador,
                vendasLinhas,
                caixasResp,
                porHora,
                porForma
        );
    }

    private Long resolverOperadorId(Pedido p) {
        if (p.getVendedor() != null) return p.getVendedor().getId();
        if (p.getSessaoCaixa() != null && p.getSessaoCaixa().getOperador() != null) {
            return p.getSessaoCaixa().getOperador().getId();
        }
        return null;
    }

    private String resolverOperadorNome(Pedido p) {
        if (p.getVendedor() != null) return p.getVendedor().getNome();
        if (p.getSessaoCaixa() != null && p.getSessaoCaixa().getOperador() != null) {
            return p.getSessaoCaixa().getOperador().getNome();
        }
        return "Operador Balcão";
    }

    private String resolverClienteNome(Pedido p) {
        if (!isBlank(p.getClienteNomeAvulso())) return p.getClienteNomeAvulso();
        if (p.getUsuario() != null && !CONSUMIDOR_FINAL_EMAIL.equalsIgnoreCase(p.getUsuario().getEmail())) {
            return p.getUsuario().getNome();
        }
        return "Consumidor Final";
    }

    private static final Pattern PAG_PARTE_PATTERN = Pattern.compile("(DINHEIRO|PIX|CARTAO_DEBITO|CARTAO_CREDITO|DEBITO|CREDITO)[^R]*R\\$\\s*([0-9.,]+)");

    private Map<String, BigDecimal> extrairPagamentosVenda(Pedido p) {
        Map<String, BigDecimal> res = new LinkedHashMap<>();
        BigDecimal total = p.getTotal() != null ? p.getTotal() : BigDecimal.ZERO;
        String det = p.getDetalhesPagamentoPdv();
        if (det != null && det.contains("+")) {
            Matcher m = PAG_PARTE_PATTERN.matcher(det.toUpperCase(Locale.ROOT));
            BigDecimal soma = BigDecimal.ZERO;
            while (m.find()) {
                String rawForma = m.group(1);
                String forma = switch (rawForma) {
                    case "DEBITO" -> "CARTAO_DEBITO";
                    case "CREDITO" -> "CARTAO_CREDITO";
                    default -> rawForma;
                };
                String numStr = m.group(2).replace(".", "").replace(",", ".");
                try {
                    BigDecimal v = new BigDecimal(numStr);
                    res.merge(forma, v, BigDecimal::add);
                    soma = soma.add(v);
                } catch (NumberFormatException ignored) {}
            }
            if (!res.isEmpty()) {
                // Ajusta eventual troco em dinheiro para não inflar total recebido
                if (soma.compareTo(total) > 0 && res.containsKey("DINHEIRO")) {
                    BigDecimal excesso = soma.subtract(total);
                    BigDecimal novoDin = res.get("DINHEIRO").subtract(excesso).max(BigDecimal.ZERO);
                    res.put("DINHEIRO", novoDin);
                }
                return res;
            }
        }
        String forma = p.getFormaPagamento() != null ? p.getFormaPagamento().name() : "DINHEIRO";
        res.put(forma, total);
        return res;
    }

    // ==================== ROTINA OFICIAL DIÁRIA DE PDV POR TERMINAL (PDV 1 / PDV 2) ====================

    @Transactional(readOnly = true)
    public List<TerminalStatusResponse> listarStatusTerminais(LocalDate dataAlvo) {
        LocalDate data = dataAlvo != null ? dataAlvo : LocalDate.now();
        List<TerminalStatusResponse> lista = new ArrayList<>();
        for (String term : TERMINAIS_DISPONIVEIS) {
            lista.add(montarTerminalStatus(data, term));
        }
        return lista;
    }

    private TerminalStatusResponse montarTerminalStatus(LocalDate data, String terminalCodigo) {
        String term = normalizarTerminal(terminalCodigo);
        LocalDateTime dtInicio = data.atStartOfDay();
        LocalDateTime dtFim = data.atTime(FIM_DIA_SEGURO);

        PdvDiaOperacional dia = pdvDiaOperacionalRepository
                .findByDataOperacionalAndTerminalCodigo(data, term)
                .orElse(null);
        List<CaixaSessao> caixasDoDia = caixaSessaoRepository
                .findByAbertoEmBetweenOrderByAbertoEmDesc(dtInicio, dtFim)
                .stream()
                .filter(c -> term.equals(normalizarTerminal(c.getTerminalCodigo())))
                .toList();

        // Verifica também se há algum caixa aberto atualmente nesse terminal (mesmo de data anterior)
        CaixaSessao abertoAtual = data.equals(LocalDate.now())
                ? caixaSessaoRepository.findFirstByTerminalCodigoAndStatusOrderByAbertoEmDesc(term, StatusCaixa.ABERTO).orElse(null)
                : caixasDoDia.stream().filter(c -> c.getStatus() == StatusCaixa.ABERTO).findFirst().orElse(null);

        PdvResumoDiarioResponse.ResumoGeral r = obterResumoDiarioPdv(data, data, null, null, term).resumo();

        List<LocalDate> pendentes = pdvDiaOperacionalRepository
                .findByTerminalCodigoAndStatusOrderByDataOperacionalAsc(term, "ABERTO")
                .stream()
                .map(PdvDiaOperacional::getDataOperacional)
                .filter(d -> d.isBefore(LocalDate.now()))
                .toList();

        String statusDia = dia == null ? "NAO_ABERTO" : dia.getStatus();
        return new TerminalStatusResponse(
                term,
                nomeTerminal(term),
                data,
                statusDia,
                dia != null && dia.getAbertoPor() != null ? dia.getAbertoPor().getNome() : null,
                dia != null ? dia.getAbertoEm() : null,
                dia != null ? dia.getCodigoReducao() : null,
                abertoAtual != null,
                abertoAtual != null ? abertoAtual.getId() : null,
                abertoAtual != null && abertoAtual.getOperador() != null ? abertoAtual.getOperador().getId() : null,
                abertoAtual != null && abertoAtual.getOperador() != null ? abertoAtual.getOperador().getNome() : null,
                abertoAtual != null ? abertoAtual.getAbertoEm() : null,
                caixasDoDia.size(),
                (int) r.quantidadeVendas(),
                r.totalVendasLiquido(),
                pendentes
        );
    }

    @Transactional(readOnly = true)
    public DiaOperacionalResponse obterEstadoDiaAtual(String terminalCodigo) {
        return montarDiaOperacionalResponse(LocalDate.now(), normalizarTerminal(terminalCodigo));
    }

    @Transactional
    public DiaOperacionalResponse abrirDiaPdv(Long operadorId, String terminalCodigo, String observacao) {
        Usuario operador = buscarUsuario(operadorId);
        String terminal = normalizarTerminal(terminalCodigo);
        String terminalLabel = nomeTerminal(terminal);
        LocalDate hoje = LocalDate.now();
        Optional<PdvDiaOperacional> existente = pdvDiaOperacionalRepository
                .findByDataOperacionalAndTerminalCodigo(hoje, terminal);
        if (existente.isPresent()) {
            PdvDiaOperacional dia = existente.get();
            if ("REDUZIDO".equalsIgnoreCase(dia.getStatus())) {
                throw new RegraNegocioException(
                        "O dia operacional de hoje do " + terminalLabel + " já foi encerrado com Redução Z (" + dia.getCodigoReducao() + ").");
            }
            return montarDiaOperacionalResponse(hoje, terminal);
        }

        PdvDiaOperacional novo = new PdvDiaOperacional();
        novo.setDataOperacional(hoje);
        novo.setTerminalCodigo(terminal);
        novo.setStatus("ABERTO");
        novo.setAbertoPor(operador);
        novo.setAbertoEm(LocalDateTime.now());
        novo.setObservacaoAbertura(limpar(observacao, 400));
        pdvDiaOperacionalRepository.save(novo);

        String dataBr = hoje.format(DateTimeFormatter.ofPattern("dd/MM/yyyy"));
        registrarLog(null, terminal, null, operador, "ABERTURA_DIA_PDV", BigDecimal.ZERO,
                "[" + terminalLabel + "] Abertura oficial do Dia Operacional (" + dataBr + ") por " + operador.getNome()
                        + (novo.getObservacaoAbertura() != null ? " · Obs: " + novo.getObservacaoAbertura() : ""));

        return montarDiaOperacionalResponse(hoje, terminal);
    }

    @Transactional
    public DiaOperacionalResponse executarReducaoDia(Long operadorId, LocalDate dataAlvo, String terminalCodigo, String observacao) {
        Usuario operador = buscarUsuario(operadorId);
        String terminal = normalizarTerminal(terminalCodigo);
        String terminalLabel = nomeTerminal(terminal);
        LocalDate data = dataAlvo != null ? dataAlvo : LocalDate.now();
        LocalDateTime dtInicio = data.atStartOfDay();
        LocalDateTime dtFim = data.atTime(FIM_DIA_SEGURO);

        PdvDiaOperacional dia = pdvDiaOperacionalRepository
                .findByDataOperacionalAndTerminalCodigo(data, terminal)
                .orElse(null);
        List<CaixaSessao> caixasDoDia = caixaSessaoRepository
                .findByAbertoEmBetweenOrderByAbertoEmDesc(dtInicio, dtFim)
                .stream()
                .filter(c -> terminal.equals(normalizarTerminal(c.getTerminalCodigo())))
                .toList();

        if (dia == null && caixasDoDia.isEmpty()) {
            throw new RegraNegocioException("Não há abertura ou movimentações registradas para o " + terminalLabel + " na data "
                    + data.format(DateTimeFormatter.ofPattern("dd/MM/yyyy")) + ".");
        }
        if (dia != null && "REDUZIDO".equalsIgnoreCase(dia.getStatus())) {
            throw new RegraNegocioException("A Redução Z do " + terminalLabel + " neste dia já foi executada (" + dia.getCodigoReducao() + ").");
        }

        // Impede Redução Z enquanto existir qualquer caixa/operador aberto naquele terminal na data
        List<CaixaSessao> abertos = caixasDoDia.stream()
                .filter(c -> c.getStatus() == StatusCaixa.ABERTO)
                .toList();
        if (!abertos.isEmpty()) {
            String nomes = abertos.stream()
                    .map(c -> "Caixa #" + c.getId() + " (" + (c.getOperador() != null ? c.getOperador().getNome() : "Operador") + ")")
                    .reduce((a, b) -> a + ", " + b)
                    .orElse("");
            throw new RegraNegocioException(
                    "Não é possível executar a Redução Z do " + terminalLabel + " enquanto houver caixa aberto: " + nomes
                            + ". Registre primeiro o Fechamento e Saída do operador.");
        }

        PdvResumoDiarioResponse resumoDia = obterResumoDiarioPdv(data, data, null, null, terminal);
        PdvResumoDiarioResponse.ResumoGeral r = resumoDia.resumo();

        BigDecimal somaDiferencas = caixasDoDia.stream()
                .map(c -> c.getDiferencaFechamento() != null ? c.getDiferencaFechamento() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        if (dia == null) {
            dia = new PdvDiaOperacional();
            dia.setDataOperacional(data);
            dia.setTerminalCodigo(terminal);
            dia.setAbertoPor(operador);
            dia.setAbertoEm(caixasDoDia.stream()
                    .map(CaixaSessao::getAbertoEm)
                    .min(LocalDateTime::compareTo)
                    .orElse(LocalDateTime.now()));
        }

        String codigoRz = String.format("RZ-%s-%s-%02d",
                data.format(DateTimeFormatter.BASIC_ISO_DATE),
                terminal.replace("-", ""),
                Math.max(1, caixasDoDia.size()));

        dia.setStatus("REDUZIDO");
        dia.setReduzidoPor(operador);
        dia.setReduzidoEm(LocalDateTime.now());
        dia.setCodigoReducao(codigoRz);
        dia.setObservacaoReducao(limpar(observacao, 500));
        dia.setQuantidadeVendas((int) r.quantidadeVendas());
        dia.setQuantidadeCancelamentos((int) r.quantidadeCancelamentos());
        dia.setQuantidadeDevolucoes((int) r.quantidadeDevolucoes());
        dia.setQuantidadeNotasEmitidas((int) r.totalNotasEmitidas());
        dia.setQuantidadeSessoesCaixa(caixasDoDia.size());
        dia.setTotalVendasBruto(r.totalVendasBruto());
        dia.setTotalDescontos(r.totalDescontos());
        dia.setTotalLiquido(r.totalVendasLiquido());
        dia.setTotalDinheiro(r.totalDinheiro());
        dia.setTotalPix(r.totalPix());
        dia.setTotalDebito(r.totalDebito());
        dia.setTotalCredito(r.totalCredito());
        dia.setTotalSangrias(r.totalSangrias());
        dia.setTotalSuprimentos(r.totalSuprimentos());
        dia.setTotalDiferencaCaixas(somaDiferencas);
        pdvDiaOperacionalRepository.save(dia);

        registrarLog(null, terminal, null, operador, "REDUCAO_DIA_PDV", r.totalVendasLiquido(),
                "[" + terminalLabel + "] Redução Z " + codigoRz + " executada para " + data.format(DateTimeFormatter.ofPattern("dd/MM/yyyy"))
                        + " · " + r.quantidadeVendas() + " venda(s) · Líquido: " + fmtBrl(r.totalVendasLiquido())
                        + " · Turnos: " + caixasDoDia.size() + " · Dif. gavetas: " + fmtBrl(somaDiferencas));

        return montarDiaOperacionalResponse(data, terminal);
    }

    @Transactional(readOnly = true)
    public PdvConsistenciaDiaResponse obterLogEConsistenciaDia(LocalDate dataAlvo, String terminalFiltroRaw) {
        LocalDate data = dataAlvo != null ? dataAlvo : LocalDate.now();
        String terminalFiltro = normalizarTerminalFiltro(terminalFiltroRaw);
        boolean filtrarTerminal = !"TODOS".equals(terminalFiltro);
        LocalDateTime dtInicio = data.atStartOfDay();
        LocalDateTime dtFim = data.atTime(FIM_DIA_SEGURO);

        List<TerminalStatusResponse> terminaisResumo = listarStatusTerminais(data);
        DiaOperacionalResponse diaResp = montarDiaOperacionalResponse(data, terminalFiltro);
        PdvResumoDiarioResponse resumoDia = obterResumoDiarioPdv(data, data, null, null, terminalFiltro);
        PdvResumoDiarioResponse.ResumoGeral r = resumoDia.resumo();

        List<CaixaSessao> todosCaixasDia = caixaSessaoRepository.findByAbertoEmBetweenOrderByAbertoEmDesc(dtInicio, dtFim);
        List<CaixaSessao> caixasDoDia = filtrarTerminal
                ? todosCaixasDia.stream().filter(c -> terminalFiltro.equals(normalizarTerminal(c.getTerminalCodigo()))).toList()
                : todosCaixasDia;
        List<PdvAuditLog> todosLogsDia = pdvAuditLogRepository.findByCriadoEmBetweenOrderByCriadoEmAsc(dtInicio, dtFim);
        List<PdvAuditLog> logs = filtrarTerminal
                ? todosLogsDia.stream().filter(l -> terminalFiltro.equals(normalizarTerminal(l.getTerminalCodigo()))).toList()
                : todosLogsDia;

        List<TurnoOperadorDia> turnos = caixasDoDia.stream()
                .map(c -> new TurnoOperadorDia(
                        c.getId(),
                        normalizarTerminal(c.getTerminalCodigo()),
                        c.getOperador() != null ? c.getOperador().getId() : null,
                        c.getOperador() != null ? c.getOperador().getNome() : "Operador",
                        c.getOperador() != null && c.getOperador().getRole() != null ? c.getOperador().getRole().name() : "FUNCIONARIO",
                        c.getAbertoEm(),
                        c.getFechadoEm(),
                        c.getStatus().name(),
                        c.getMotivoFechamento(),
                        c.getQuantidadeVendas() != null ? c.getQuantidadeVendas() : 0,
                        c.getQuantidadeCancelamentos() != null ? c.getQuantidadeCancelamentos() : 0,
                        c.getTotalVendidoBruto().setScale(2, RoundingMode.HALF_UP),
                        c.getSaldoInicial().setScale(2, RoundingMode.HALF_UP),
                        c.getSaldoEsperadoDinheiro().setScale(2, RoundingMode.HALF_UP),
                        c.getSaldoInformadoFechamento(),
                        c.getDiferencaFechamento()
                ))
                .toList();

        // ---- 7 VERIFICAÇÕES AUTOMÁTICAS DE CONSISTÊNCIA DO PDV ----
        List<ConsistenciaItem> consistencias = new ArrayList<>();

        // 1. Vendas Concluídas (Pedidos PDV) vs Total Registrado nos Caixas
        BigDecimal totalVendasPedidos = r.totalVendasLiquido();
        BigDecimal totalRegistradoCaixas = caixasDoDia.stream()
                .map(CaixaSessao::getTotalVendidoBruto)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal difVendasCaixas = totalRegistradoCaixas.subtract(totalVendasPedidos).setScale(2, RoundingMode.HALF_UP);
        String stVendasCaixas = difVendasCaixas.abs().compareTo(new BigDecimal("0.05")) <= 0 ? "OK" : "DIVERGENCIA";
        consistencias.add(new ConsistenciaItem(
                "VENDAS_VS_CAIXAS",
                "Consistência Vendas PDV × Sessões de Caixa",
                stVendasCaixas,
                fmtBrl(totalVendasPedidos),
                fmtBrl(totalRegistradoCaixas),
                fmtBrl(difVendasCaixas),
                "OK".equals(stVendasCaixas)
                        ? "Soma de todos os cupons concluídos bate exatamente com os totalizadores das sessões de caixa."
                        : "Há diferença entre o total dos pedidos PDV e o acumulado nos caixas (verifique devoluções/estornos)."
        ));

        // 2. Conferência de Gavetas em Dinheiro (Esperado vs Conferido no Fechamento)
        List<CaixaSessao> caixasFechados = caixasDoDia.stream()
                .filter(c -> c.getStatus() == StatusCaixa.FECHADO)
                .toList();
        BigDecimal esperadoDin = caixasFechados.stream()
                .map(c -> c.getSaldoEsperadoDinheiro() != null ? c.getSaldoEsperadoDinheiro() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add).setScale(2, RoundingMode.HALF_UP);
        BigDecimal conferidoDin = caixasFechados.stream()
                .map(c -> c.getSaldoInformadoFechamento() != null ? c.getSaldoInformadoFechamento() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add).setScale(2, RoundingMode.HALF_UP);
        BigDecimal difGaveta = conferidoDin.subtract(esperadoDin).setScale(2, RoundingMode.HALF_UP);
        String stGaveta = caixasDoDia.isEmpty() ? "OK"
                : (caixasFechados.isEmpty() ? "ATENCAO"
                : (difGaveta.abs().compareTo(new BigDecimal("0.05")) <= 0 ? "OK" : "DIVERGENCIA"));
        consistencias.add(new ConsistenciaItem(
                "GAVETA_DINHEIRO",
                "Conferência de Gavetas (Dinheiro Esperado × Conferido)",
                stGaveta,
                fmtBrl(esperadoDin),
                caixasFechados.isEmpty() && !caixasDoDia.isEmpty() ? "Aguardando fechamento" : fmtBrl(conferidoDin),
                fmtBrl(difGaveta),
                caixasFechados.isEmpty() && !caixasDoDia.isEmpty()
                        ? "Ainda há turno(s) em aberto aguardando conferência de fechamento."
                        : (difGaveta.compareTo(BigDecimal.ZERO) == 0
                        ? "Todas as gavetas fechadas bateram exato (sem sobra nem falta)."
                        : (difGaveta.compareTo(BigDecimal.ZERO) > 0
                        ? "Sobra acumulada em dinheiro de " + fmtBrl(difGaveta) + " nos turnos fechados."
                        : "Falta acumulada em dinheiro de " + fmtBrl(difGaveta.abs()) + " nos turnos fechados."))
        ));

        // 3. Integridade Matemática: Bruto - Descontos = Líquido
        BigDecimal calcLiquido = r.totalVendasBruto().subtract(r.totalDescontos()).setScale(2, RoundingMode.HALF_UP);
        BigDecimal difMat = r.totalVendasLiquido().subtract(calcLiquido).setScale(2, RoundingMode.HALF_UP);
        String stMat = difMat.abs().compareTo(new BigDecimal("0.05")) <= 0 ? "OK" : "DIVERGENCIA";
        consistencias.add(new ConsistenciaItem(
                "INTEGRIDADE_CUPONS",
                "Integridade de Cupons (Bruto − Descontos = Líquido)",
                stMat,
                fmtBrl(calcLiquido),
                fmtBrl(r.totalVendasLiquido()),
                fmtBrl(difMat),
                "Bruto: " + fmtBrl(r.totalVendasBruto()) + " · Descontos: " + fmtBrl(r.totalDescontos()) + " · Líquido: " + fmtBrl(r.totalVendasLiquido())
        ));

        // 4. Cobertura Fiscal (Cupons Concluídos vs Notas Fiscais Emitidas)
        long semNota = Math.max(0, r.quantidadeVendas() - r.totalNotasEmitidas());
        String stFiscal = r.quantidadeVendas() == 0 || semNota == 0 ? "OK" : "ATENCAO";
        consistencias.add(new ConsistenciaItem(
                "COBERTURA_FISCAL",
                "Cobertura Fiscal (Vendas Concluídas × NFC-e / NF-e)",
                stFiscal,
                r.quantidadeVendas() + " cupom(ns)",
                r.totalNotasEmitidas() + " nota(s)",
                semNota + " pendente(s)",
                semNota == 0
                        ? "Todas as vendas concluídas do dia possuem documento fiscal vinculado."
                        : semNota + " venda(s) concluída(s) sem NFC-e/NF-e emitida nesta data."
        ));

        // 5. Turnos de Operadores (Entrada vs Saída / Trocas de Turno)
        long abertosQtd = caixasDoDia.stream().filter(c -> c.getStatus() == StatusCaixa.ABERTO).count();
        long trocasTurnoQtd = caixasDoDia.stream().filter(c -> "TROCA_TURNO".equalsIgnoreCase(c.getMotivoFechamento())).count();
        String stTurnos = abertosQtd == 0 ? "OK" : "ATENCAO";
        consistencias.add(new ConsistenciaItem(
                "TURNOS_OPERADORES",
                "Rotina de Operadores (Entradas × Saídas / Trocas de Turno)",
                stTurnos,
                caixasDoDia.size() + " entrada(s)",
                caixasFechados.size() + " saída(s)" + (trocasTurnoQtd > 0 ? " (" + trocasTurnoQtd + " troca)" : ""),
                abertosQtd + " aberto(s)",
                abertosQtd == 0
                        ? "Todos os turnos de operadores do dia foram encerrados corretamente."
                        : abertosQtd + " operador(es) ainda com caixa aberto nesta data."
        ));

        // 6. Cancelamentos & Devoluções
        long totalCancDev = r.quantidadeCancelamentos() + r.quantidadeDevolucoes();
        String stCanc = totalCancDev == 0 ? "OK" : "ATENCAO";
        consistencias.add(new ConsistenciaItem(
                "CANCELAMENTOS_DEVOLUCOES",
                "Cancelamentos, Estornos & Trocas/Devoluções",
                stCanc,
                "0 ocorrência",
                totalCancDev + " ocorrência(s)",
                fmtBrl(r.totalCancelado().add(r.totalDevolvido())),
                r.quantidadeCancelamentos() + " cancelamento(s) (" + fmtBrl(r.totalCancelado())
                        + ") · " + r.quantidadeDevolucoes() + " devolução(ões) (" + fmtBrl(r.totalDevolvido()) + ")"
        ));

        // 7. Rotina Oficial do Dia (Abertura & Redução Z)
        String stRotina = "REDUZIDO".equals(diaResp.status()) ? "OK"
                : ("NAO_ABERTO".equals(diaResp.status()) && caixasDoDia.isEmpty() ? "OK" : "ATENCAO");
        consistencias.add(new ConsistenciaItem(
                "ROTINA_REDUCAO_Z",
                "Rotina Oficial (Abertura do Dia → Redução Z)",
                stRotina,
                "REDUZIDO",
                diaResp.status(),
                diaResp.codigoReducao() != null ? diaResp.codigoReducao() : "Pendente",
                "REDUZIDO".equals(diaResp.status())
                        ? "Dia encerrado com Redução Z " + (diaResp.codigoReducao() != null ? diaResp.codigoReducao() : "")
                        : ("ABERTO".equals(diaResp.status())
                        ? "Terminal(is) com dia aberto aguardando fechamento dos turnos e Redução Z ao fim do expediente."
                        : "Nenhuma abertura de dia operacional registrada nesta data.")
        ));

        int totalOk = (int) consistencias.stream().filter(c -> "OK".equals(c.status())).count();
        int totalAlertas = (int) consistencias.stream().filter(c -> "ATENCAO".equals(c.status())).count();
        int totalDivs = (int) consistencias.stream().filter(c -> "DIVERGENCIA".equals(c.status())).count();
        String statusGeral = totalDivs > 0 ? "DIVERGENCIA" : (totalAlertas > 0 ? "ATENCAO" : "CONSISTENTE");

        List<PdvAuditLogResponse> logsResp = logs.stream()
                .map(l -> new PdvAuditLogResponse(
                        l.getId(),
                        l.getSessaoCaixaId(),
                        normalizarTerminal(l.getTerminalCodigo()),
                        l.getPedidoId(),
                        l.getOperadorNome(),
                        l.getOperadorRole(),
                        l.getAcao(),
                        l.getValor(),
                        l.getDetalhes(),
                        l.getCriadoEm()
                ))
                .toList();

        List<PdvDiaOperacional> histRaw = filtrarTerminal
                ? pdvDiaOperacionalRepository.findTop60ByTerminalCodigoOrderByDataOperacionalDesc(terminalFiltro)
                : pdvDiaOperacionalRepository.findTop60ByOrderByDataOperacionalDescTerminalCodigoAsc();
        List<DiaOperacionalResponse> historico = histRaw.stream()
                .map(d -> montarDiaOperacionalResponse(d.getDataOperacional(), normalizarTerminal(d.getTerminalCodigo())))
                .toList();

        return new PdvConsistenciaDiaResponse(
                data,
                terminalFiltro,
                terminaisResumo,
                diaResp,
                statusGeral,
                totalOk,
                totalAlertas,
                totalDivs,
                consistencias,
                turnos,
                logsResp,
                historico
        );
    }

    private DiaOperacionalResponse montarDiaOperacionalResponse(LocalDate data, String terminalOuTodos) {
        LocalDateTime dtInicio = data.atStartOfDay();
        LocalDateTime dtFim = data.atTime(FIM_DIA_SEGURO);
        boolean todos = "TODOS".equalsIgnoreCase(terminalOuTodos);
        String term = todos ? "TODOS" : normalizarTerminal(terminalOuTodos);

        List<CaixaSessao> todosCaixasDia = caixaSessaoRepository.findByAbertoEmBetweenOrderByAbertoEmDesc(dtInicio, dtFim);
        List<CaixaSessao> caixasDoDia = todos
                ? todosCaixasDia
                : todosCaixasDia.stream().filter(c -> term.equals(normalizarTerminal(c.getTerminalCodigo()))).toList();
        int abertos = (int) caixasDoDia.stream().filter(c -> c.getStatus() == StatusCaixa.ABERTO).count();
        int fechados = (int) caixasDoDia.stream().filter(c -> c.getStatus() == StatusCaixa.FECHADO).count();

        List<LocalDate> pendentesAnteriores = (todos
                ? pdvDiaOperacionalRepository.findByStatusOrderByDataOperacionalAsc("ABERTO")
                : pdvDiaOperacionalRepository.findByTerminalCodigoAndStatusOrderByDataOperacionalAsc(term, "ABERTO"))
                .stream()
                .map(PdvDiaOperacional::getDataOperacional)
                .filter(d -> d.isBefore(LocalDate.now()))
                .distinct()
                .toList();

        if (todos) {
            List<PdvDiaOperacional> diasNaData = pdvDiaOperacionalRepository.findByDataOperacionalOrderByTerminalCodigoAsc(data);
            PdvResumoDiarioResponse.ResumoGeral r = obterResumoDiarioPdv(data, data, null, null, "TODOS").resumo();
            BigDecimal somaDif = caixasDoDia.stream()
                    .map(c -> c.getDiferencaFechamento() != null ? c.getDiferencaFechamento() : BigDecimal.ZERO)
                    .reduce(BigDecimal.ZERO, BigDecimal::add).setScale(2, RoundingMode.HALF_UP);
            String statusConsolidado;
            if (diasNaData.isEmpty()) {
                statusConsolidado = "NAO_ABERTO";
            } else if (diasNaData.stream().allMatch(d -> "REDUZIDO".equalsIgnoreCase(d.getStatus()))) {
                statusConsolidado = "REDUZIDO";
            } else {
                statusConsolidado = "ABERTO";
            }
            String codsRz = diasNaData.stream()
                    .map(PdvDiaOperacional::getCodigoReducao)
                    .filter(s -> s != null && !s.isBlank())
                    .reduce((a, b) -> a + " / " + b)
                    .orElse(null);
            PdvDiaOperacional primeiro = diasNaData.isEmpty() ? null : diasNaData.get(0);
            return new DiaOperacionalResponse(
                    null, "TODOS", data, statusConsolidado,
                    primeiro != null && primeiro.getAbertoPor() != null ? primeiro.getAbertoPor().getNome() : null,
                    primeiro != null ? primeiro.getAbertoEm() : null,
                    null,
                    "REDUZIDO".equals(statusConsolidado) && primeiro != null && primeiro.getReduzidoPor() != null ? primeiro.getReduzidoPor().getNome() : null,
                    "REDUZIDO".equals(statusConsolidado) && primeiro != null ? primeiro.getReduzidoEm() : null,
                    codsRz,
                    null,
                    abertos, fechados,
                    (int) r.quantidadeVendas(), (int) r.quantidadeCancelamentos(), (int) r.quantidadeDevolucoes(),
                    (int) r.totalNotasEmitidas(),
                    r.totalVendasBruto(), r.totalDescontos(), r.totalVendasLiquido(),
                    r.totalDinheiro(), r.totalPix(), r.totalDebito(), r.totalCredito(),
                    r.totalSangrias(), r.totalSuprimentos(), somaDif,
                    pendentesAnteriores
            );
        }

        PdvDiaOperacional dia = pdvDiaOperacionalRepository
                .findByDataOperacionalAndTerminalCodigo(data, term)
                .orElse(null);

        if (dia == null) {
            PdvResumoDiarioResponse.ResumoGeral r = obterResumoDiarioPdv(data, data, null, null, term).resumo();
            return new DiaOperacionalResponse(
                    null, term, data, "NAO_ABERTO",
                    null, null, null,
                    null, null, null, null,
                    abertos, fechados,
                    (int) r.quantidadeVendas(), (int) r.quantidadeCancelamentos(), (int) r.quantidadeDevolucoes(),
                    (int) r.totalNotasEmitidas(),
                    r.totalVendasBruto(), r.totalDescontos(), r.totalVendasLiquido(),
                    r.totalDinheiro(), r.totalPix(), r.totalDebito(), r.totalCredito(),
                    r.totalSangrias(), r.totalSuprimentos(), BigDecimal.ZERO,
                    pendentesAnteriores
            );
        }

        if ("REDUZIDO".equalsIgnoreCase(dia.getStatus())) {
            return new DiaOperacionalResponse(
                    dia.getId(), term, dia.getDataOperacional(), "REDUZIDO",
                    dia.getAbertoPor() != null ? dia.getAbertoPor().getNome() : null,
                    dia.getAbertoEm(), dia.getObservacaoAbertura(),
                    dia.getReduzidoPor() != null ? dia.getReduzidoPor().getNome() : null,
                    dia.getReduzidoEm(), dia.getCodigoReducao(), dia.getObservacaoReducao(),
                    abertos, fechados,
                    dia.getQuantidadeVendas() != null ? dia.getQuantidadeVendas() : 0,
                    dia.getQuantidadeCancelamentos() != null ? dia.getQuantidadeCancelamentos() : 0,
                    dia.getQuantidadeDevolucoes() != null ? dia.getQuantidadeDevolucoes() : 0,
                    dia.getQuantidadeNotasEmitidas() != null ? dia.getQuantidadeNotasEmitidas() : 0,
                    dia.getTotalVendasBruto(), dia.getTotalDescontos(), dia.getTotalLiquido(),
                    dia.getTotalDinheiro(), dia.getTotalPix(), dia.getTotalDebito(), dia.getTotalCredito(),
                    dia.getTotalSangrias(), dia.getTotalSuprimentos(), dia.getTotalDiferencaCaixas(),
                    pendentesAnteriores
            );
        }

        // Dia ABERTO -> números ao vivo do terminal
        PdvResumoDiarioResponse.ResumoGeral r = obterResumoDiarioPdv(data, data, null, null, term).resumo();
        BigDecimal somaDif = caixasDoDia.stream()
                .map(c -> c.getDiferencaFechamento() != null ? c.getDiferencaFechamento() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add).setScale(2, RoundingMode.HALF_UP);

        return new DiaOperacionalResponse(
                dia.getId(), term, dia.getDataOperacional(), "ABERTO",
                dia.getAbertoPor() != null ? dia.getAbertoPor().getNome() : null,
                dia.getAbertoEm(), dia.getObservacaoAbertura(),
                null, null, null, null,
                abertos, fechados,
                (int) r.quantidadeVendas(), (int) r.quantidadeCancelamentos(), (int) r.quantidadeDevolucoes(),
                (int) r.totalNotasEmitidas(),
                r.totalVendasBruto(), r.totalDescontos(), r.totalVendasLiquido(),
                r.totalDinheiro(), r.totalPix(), r.totalDebito(), r.totalCredito(),
                r.totalSangrias(), r.totalSuprimentos(), somaDif,
                pendentesAnteriores
        );
    }
}
