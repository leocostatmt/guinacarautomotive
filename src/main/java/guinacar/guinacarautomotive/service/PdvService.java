package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.dto.common.PageResponse;
import guinacar.guinacarautomotive.dto.pdv.CaixaSessaoResponse;
import guinacar.guinacarautomotive.dto.pdv.OrcamentoPdvResponse;
import guinacar.guinacarautomotive.dto.pdv.PdvAuditLogResponse;
import guinacar.guinacarautomotive.dto.pdv.PdvClienteResponse;
import guinacar.guinacarautomotive.dto.pdv.PdvEstoqueDetalheResponse;
import guinacar.guinacarautomotive.dto.pdv.PdvProdutoResponse;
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
import guinacar.guinacarautomotive.model.OrcamentoPdv;
import guinacar.guinacarautomotive.model.PdvAuditLog;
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
import guinacar.guinacarautomotive.repository.OrcamentoPdvRepository;
import guinacar.guinacarautomotive.repository.PdvAuditLogRepository;
import guinacar.guinacarautomotive.repository.PedidoRepository;
import guinacar.guinacarautomotive.repository.ProdutoRepository;
import guinacar.guinacarautomotive.repository.UsuarioRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.NumberFormat;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@Service
public class PdvService {

    private static final String CONSUMIDOR_FINAL_EMAIL = "consumidor.final@guinacar.com.br";
    private static final BigDecimal MAX_DESCONTO_FUNCIONARIO_PCT = new BigDecimal("5.00");
    private static final BigDecimal MAX_DESCONTO_ADMIN_PCT = new BigDecimal("90.00");
    private static final BigDecimal CEM = new BigDecimal("100");
    private static final Locale PT_BR = Locale.forLanguageTag("pt-BR");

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
    private final OrcamentoPdvRepository orcamentoPdvRepository;
    private final MercadoPagoService mercadoPagoService;
    private final EmailService emailService;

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
                      OrcamentoPdvRepository orcamentoPdvRepository,
                      MercadoPagoService mercadoPagoService,
                      EmailService emailService) {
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
        this.orcamentoPdvRepository = orcamentoPdvRepository;
        this.mercadoPagoService = mercadoPagoService;
        this.emailService = emailService;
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
        Optional<CaixaSessao> jaAberto = caixaSessaoRepository
                .findFirstByOperadorIdAndStatusOrderByAbertoEmDesc(operadorId, StatusCaixa.ABERTO);
        if (jaAberto.isPresent()) {
            throw new RegraNegocioException("Você já possui o caixa #" + jaAberto.get().getId() + " aberto.");
        }

        BigDecimal saldoInicial = request != null && request.saldoInicial() != null
                ? request.saldoInicial().setScale(2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        if (saldoInicial.compareTo(BigDecimal.ZERO) < 0) {
            throw new RegraNegocioException("O fundo de troco inicial não pode ser negativo.");
        }

        CaixaSessao sessao = new CaixaSessao();
        sessao.setOperador(operador);
        sessao.setStatus(StatusCaixa.ABERTO);
        sessao.setSaldoInicial(saldoInicial);
        sessao.setObservacaoAbertura(limpar(request != null ? request.observacao() : null, 300));
        sessao.recalcularSaldoEsperadoDinheiro();

        CaixaSessao salva = caixaSessaoRepository.save(sessao);
        registrarLog(salva.getId(), null, operador, "ABERTURA_CAIXA", saldoInicial,
                "Caixa #" + salva.getId() + " aberto com fundo de troco de " + fmtBrl(saldoInicial)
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

        BigDecimal diferenca = informado.subtract(sessao.getSaldoEsperadoDinheiro()).setScale(2, RoundingMode.HALF_UP);
        sessao.setSaldoInformadoFechamento(informado);
        sessao.setDiferencaFechamento(diferenca);
        sessao.setObservacaoFechamento(limpar(request.observacao(), 400));
        sessao.setStatus(StatusCaixa.FECHADO);
        sessao.setFechadoEm(LocalDateTime.now());
        sessao.setFechadoPor(operador);

        CaixaSessao fechada = caixaSessaoRepository.save(sessao);
        String resumoDif = diferenca.compareTo(BigDecimal.ZERO) == 0
                ? "Caixa bateu exato"
                : (diferenca.compareTo(BigDecimal.ZERO) > 0
                ? "Sobra de " + fmtBrl(diferenca)
                : "Falta de " + fmtBrl(diferenca.abs()));

        registrarLog(fechada.getId(), null, operador, "FECHAMENTO_CAIXA", fechada.getTotalVendidoBruto(),
                "Caixa #" + fechada.getId() + " fechado · Vendido: " + fmtBrl(fechada.getTotalVendidoBruto())
                        + " · Gaveta esperada: " + fmtBrl(fechada.getSaldoEsperadoDinheiro())
                        + " · Conferida: " + fmtBrl(informado) + " (" + resumoDif + ")");

        return toCaixaResponse(fechada);
    }

    @Transactional(readOnly = true)
    public List<CaixaSessaoResponse> listarHistoricoCaixas(Long operadorId, boolean isAdmin) {
        List<CaixaSessao> lista = isAdmin
                ? caixaSessaoRepository.findTop30ByOrderByAbertoEmDesc()
                : caixaSessaoRepository.findTop20ByOperadorIdOrderByAbertoEmDesc(operadorId);
        return lista.stream().map(this::toCaixaResponse).toList();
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
        return usuarioRepository.buscarClientesPdv(termo, PageRequest.of(0, 15))
                .stream()
                .map(u -> new PdvClienteResponse(u.getId(), u.getNome(), u.getEmail(), u.getCpf(), u.getTelefone()))
                .toList();
    }

    @Transactional
    public PdvClienteResponse cadastrarClienteRapido(Long operadorId, ClienteRapidoRequest request) {
        if (request == null || isBlank(request.nome()) || request.nome().trim().length() < 3) {
            throw new RegraNegocioException("Informe o nome completo do cliente.");
        }
        String cpfLimpo = request.cpf() != null ? request.cpf().replaceAll("\\D", "") : "";
        cpfValidator.validarOuLancar(cpfLimpo);
        if (usuarioRepository.existsByCpf(cpfLimpo)) {
            throw new RegraNegocioException("Já existe um cliente cadastrado com este CPF. Use a busca para selecioná-lo.");
        }

        String email = !isBlank(request.email())
                ? request.email().trim().toLowerCase()
                : "cliente." + cpfLimpo + "@balcao.guinacar.com.br";
        if (usuarioRepository.existsByEmailIgnoreCase(email)) {
            throw new RegraNegocioException("Já existe um cadastro com o e-mail informado.");
        }

        String telefone = request.telefone() != null ? request.telefone().replaceAll("\\D", "") : "11999999999";
        if (telefone.length() < 10) {
            telefone = "11999999999";
        }

        Usuario novo = new Usuario();
        novo.setNome(request.nome().trim());
        novo.setCpf(cpfLimpo);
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

        registrarLog(sessao != null ? sessao.getId() : null, null, operador, "CLIENTE_CADASTRADO", null,
                "Cadastro rápido no balcão: " + salvo.getNome() + " (CPF " + formatarCpf(cpfLimpo) + ")");

        return new PdvClienteResponse(salvo.getId(), salvo.getNome(), salvo.getEmail(), salvo.getCpf(), salvo.getTelefone());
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
                : (!CONSUMIDOR_FINAL_EMAIL.equalsIgnoreCase(clienteVinculado.getEmail()) ? clienteVinculado.getCpf() : null);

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
    public PdvVendaResponse obterVendaDetalhe(Long pedidoId) {
        Pedido pedido = pedidoRepository.findWithDetailsById(pedidoId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Venda não encontrada."));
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
    public List<PdvVendaResponse> listarVendasPorSessao(Long sessaoId) {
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
        int paginaSegura = Math.max(page, 0);
        int tamanhoSeguro = Math.min(Math.max(size, 1), 100);
        Pageable pageable = PageRequest.of(paginaSegura, tamanhoSeguro);
        Page<PdvAuditLog> res = pdvAuditLogRepository.buscarLogs(
                isBlank(acao) ? null : acao.trim().toUpperCase(),
                sessaoId,
                isBlank(busca) ? null : busca.trim(),
                pageable
        );
        List<PdvAuditLogResponse> content = res.getContent().stream()
                .map(l -> new PdvAuditLogResponse(
                        l.getId(),
                        l.getSessaoCaixaId(),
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
        PdvAuditLog log = new PdvAuditLog();
        log.setSessaoCaixaId(sessaoId);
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
        Usuario admin = usuarioRepository.findByEmail(emailRaw.trim().toLowerCase())
                .orElseThrow(() -> new RegraNegocioException("Credenciais de gerente inválidas."));
        if (!admin.isAtivo() || admin.getRole() != Role.ADMIN) {
            throw new RegraNegocioException("Apenas usuários com perfil ADMIN podem autorizar esta operação.");
        }
        if (!passwordEncoder.matches(senhaRaw, admin.getSenha())) {
            throw new RegraNegocioException("Senha do administrador incorreta.");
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
}
