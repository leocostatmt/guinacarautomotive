package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.dto.pdv.CaixaSessaoResponse;
import guinacar.guinacarautomotive.dto.pdv.PdvResumoDiarioResponse;
import guinacar.guinacarautomotive.exception.RegraNegocioException;
import guinacar.guinacarautomotive.model.CaixaSessao;
import guinacar.guinacarautomotive.model.CanalVenda;
import guinacar.guinacarautomotive.model.Cupom;
import guinacar.guinacarautomotive.model.Fornecedor;
import guinacar.guinacarautomotive.model.NotaFiscal;
import guinacar.guinacarautomotive.model.ItemOrcamentoPdv;
import guinacar.guinacarautomotive.model.ItemPedido;
import guinacar.guinacarautomotive.model.OrcamentoPdv;
import guinacar.guinacarautomotive.model.PdvAuditLog;
import guinacar.guinacarautomotive.model.Pedido;
import guinacar.guinacarautomotive.model.Produto;
import guinacar.guinacarautomotive.model.Promocao;
import guinacar.guinacarautomotive.model.Role;
import guinacar.guinacarautomotive.model.StatusPedido;
import guinacar.guinacarautomotive.model.Usuario;
import guinacar.guinacarautomotive.repository.CaixaSessaoRepository;
import guinacar.guinacarautomotive.repository.CupomRepository;
import guinacar.guinacarautomotive.repository.FornecedorRepository;
import guinacar.guinacarautomotive.repository.NotaFiscalRepository;
import guinacar.guinacarautomotive.repository.OrcamentoPdvRepository;
import guinacar.guinacarautomotive.repository.PdvAuditLogRepository;
import guinacar.guinacarautomotive.repository.PedidoRepository;
import guinacar.guinacarautomotive.repository.ProdutoRepository;
import guinacar.guinacarautomotive.repository.PromocaoRepository;
import guinacar.guinacarautomotive.repository.UsuarioRepository;
import guinacar.guinacarautomotive.util.SpreadsheetExporter;
import guinacar.guinacarautomotive.util.SpreadsheetExporter.Cell;
import guinacar.guinacarautomotive.util.SpreadsheetExporter.SheetData;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class AdminExportService {

    private static final String CONSUMIDOR_FINAL_EMAIL = "consumidor.final@guinacar.com.br";
    private static final DateTimeFormatter DT_FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");
    private static final BigDecimal CEM = new BigDecimal("100");

    public record ExportFile(String filename, String contentType, byte[] bytes) {}

    private final PedidoRepository pedidoRepository;
    private final ProdutoRepository produtoRepository;
    private final PromocaoRepository promocaoRepository;
    private final CupomRepository cupomRepository;
    private final UsuarioRepository usuarioRepository;
    private final CaixaSessaoRepository caixaSessaoRepository;
    private final PdvAuditLogRepository pdvAuditLogRepository;
    private final OrcamentoPdvRepository orcamentoPdvRepository;
    private final FornecedorRepository fornecedorRepository;
    private final NotaFiscalRepository notaFiscalRepository;
    private final PromocaoService promocaoService;
    private final PdvService pdvService;

    public AdminExportService(PedidoRepository pedidoRepository,
                              ProdutoRepository produtoRepository,
                              PromocaoRepository promocaoRepository,
                              CupomRepository cupomRepository,
                              UsuarioRepository usuarioRepository,
                              CaixaSessaoRepository caixaSessaoRepository,
                              PdvAuditLogRepository pdvAuditLogRepository,
                              OrcamentoPdvRepository orcamentoPdvRepository,
                              FornecedorRepository fornecedorRepository,
                              NotaFiscalRepository notaFiscalRepository,
                              PromocaoService promocaoService,
                              PdvService pdvService) {
        this.pedidoRepository = pedidoRepository;
        this.produtoRepository = produtoRepository;
        this.promocaoRepository = promocaoRepository;
        this.cupomRepository = cupomRepository;
        this.usuarioRepository = usuarioRepository;
        this.caixaSessaoRepository = caixaSessaoRepository;
        this.pdvAuditLogRepository = pdvAuditLogRepository;
        this.orcamentoPdvRepository = orcamentoPdvRepository;
        this.fornecedorRepository = fornecedorRepository;
        this.notaFiscalRepository = notaFiscalRepository;
        this.promocaoService = promocaoService;
        this.pdvService = pdvService;
    }

    @Transactional(readOnly = true)
    public ExportFile exportar(String moduloRaw, String formatoRaw, LocalDate inicio, LocalDate fim, String canal) {
        return exportar(moduloRaw, formatoRaw, inicio, fim, canal, "TODOS");
    }

    @Transactional(readOnly = true)
    public ExportFile exportar(String moduloRaw, String formatoRaw, LocalDate inicio, LocalDate fim, String canal, String terminalRaw) {
        String modulo = moduloRaw != null ? moduloRaw.trim().toLowerCase(Locale.ROOT) : "";
        boolean isCsv = "csv".equalsIgnoreCase(formatoRaw);
        String stamp = LocalDate.now().toString();
        String terminalNorm = normalizarTerminalFiltroExport(terminalRaw);

        List<SheetData> sheets;
        String baseName;

        switch (modulo) {
            case "completo" -> {
                isCsv = false;
                baseName = "guinacar-completo-" + stamp;
                List<Pedido> todosPedidos = filtrarPedidos(inicio, fim, "TODOS");
                List<Pedido> ecommerce = todosPedidos.stream().filter(p -> p.getCanalVenda() != CanalVenda.BALCAO).toList();
                List<Pedido> balcao = todosPedidos.stream().filter(p -> p.getCanalVenda() == CanalVenda.BALCAO).toList();
                sheets = List.of(
                        sheetVendas("Vendas E-commerce", ecommerce),
                        sheetVendas("Vendas Balcao PDV", balcao),
                        sheetItensVendidos("Itens Vendidos", todosPedidos),
                        sheetProdutos(),
                        sheetFornecedores(),
                        sheetPromocoes(),
                        sheetCupons(),
                        sheetClientes(),
                        sheetFuncionarios(),
                        sheetCaixas(),
                        sheetAuditoria(),
                        sheetOrcamentos(),
                        sheetNotasFiscais()
                );
            }
            case "vendas" -> {
                String canalNorm = canal != null ? canal.trim().toUpperCase(Locale.ROOT) : "TODOS";
                List<Pedido> pedidos = filtrarPedidos(inicio, fim, canalNorm, terminalNorm);
                String termSlug = (!"TODOS".equals(terminalNorm) && "BALCAO".equals(canalNorm))
                        ? "-" + terminalNorm.toLowerCase(Locale.ROOT)
                        : "";
                baseName = "guinacar-vendas-" + canalNorm.toLowerCase(Locale.ROOT) + termSlug + "-" + stamp;
                sheets = isCsv
                        ? List.of(sheetVendas("Vendas", pedidos))
                        : List.of(sheetVendas("Vendas", pedidos), sheetItensVendidos("Itens Vendidos", pedidos));
            }
            case "produtos" -> {
                baseName = "guinacar-produtos-" + stamp;
                sheets = List.of(sheetProdutos());
            }
            case "promocoes" -> {
                baseName = "guinacar-promocoes-" + stamp;
                sheets = isCsv
                        ? List.of(sheetPromocoes())
                        : List.of(sheetPromocoes(), sheetCupons());
            }
            case "cupons" -> {
                baseName = "guinacar-cupons-" + stamp;
                sheets = List.of(sheetCupons());
            }
            case "clientes" -> {
                baseName = "guinacar-clientes-" + stamp;
                sheets = List.of(sheetClientes());
            }
            case "funcionarios" -> {
                baseName = "guinacar-funcionarios-" + stamp;
                sheets = List.of(sheetFuncionarios());
            }
            case "caixas" -> {
                baseName = "guinacar-caixas-pdv-" + stamp;
                sheets = List.of(sheetCaixas());
            }
            case "auditoria" -> {
                baseName = "guinacar-auditoria-pdv-" + stamp;
                sheets = List.of(sheetAuditoria());
            }
            case "orcamentos" -> {
                baseName = "guinacar-orcamentos-pdv-" + stamp;
                sheets = List.of(sheetOrcamentos());
            }
            case "fornecedores" -> {
                baseName = "guinacar-fornecedores-" + stamp;
                sheets = List.of(sheetFornecedores());
            }
            case "notas" -> {
                baseName = "guinacar-notas-fiscais-" + stamp;
                sheets = List.of(sheetNotasFiscais());
            }
            case "resumo-pdv" -> {
                PdvResumoDiarioResponse rel = pdvService.obterResumoDiarioPdv(inicio, fim, null, null, terminalNorm);
                String termSlug = !"TODOS".equals(terminalNorm) ? "-" + terminalNorm.toLowerCase(Locale.ROOT) : "";
                baseName = "guinacar-resumo-pdv" + termSlug + "-" + rel.dataInicio() + "-a-" + rel.dataFim();
                sheets = isCsv
                        ? List.of(sheetResumoPdvVendas(rel))
                        : List.of(
                                sheetResumoPdvVendas(rel),
                                sheetResumoPdvOperadores(rel),
                                sheetResumoPdvCaixas(rel),
                                sheetResumoPdvHorarios(rel)
                        );
            }
            default -> throw new RegraNegocioException("Módulo de exportação desconhecido: " + moduloRaw);
        }

        if (isCsv) {
            return new ExportFile(
                    baseName + ".csv",
                    "text/csv; charset=UTF-8",
                    SpreadsheetExporter.toCsv(sheets.get(0))
            );
        }

        return new ExportFile(
                baseName + ".xlsx",
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                SpreadsheetExporter.toXlsx(sheets)
        );
    }

    private String normalizarTerminalFiltroExport(String raw) {
        if (raw == null || raw.isBlank() || "TODOS".equalsIgnoreCase(raw.trim())) {
            return "TODOS";
        }
        String u = raw.trim().toUpperCase(Locale.ROOT).replace(" ", "-");
        if (u.equals("2") || u.equals("PDV2") || u.equals("PDV-2") || u.equals("PDV-02")) {
            return "PDV-02";
        }
        return "PDV-01";
    }

    private List<Pedido> filtrarPedidos(LocalDate inicio, LocalDate fim, String canal) {
        return filtrarPedidos(inicio, fim, canal, "TODOS");
    }

    private List<Pedido> filtrarPedidos(LocalDate inicio, LocalDate fim, String canal, String terminalFiltro) {
        List<Pedido> todos = pedidoRepository.findAll(Sort.by(Sort.Direction.DESC, "criadoEm"));
        LocalDate iniNorm = inicio;
        LocalDate fimNorm = fim;
        if (iniNorm != null && fimNorm != null && fimNorm.isBefore(iniNorm)) {
            LocalDate tmp = iniNorm;
            iniNorm = fimNorm;
            fimNorm = tmp;
        }
        LocalDateTime iniDt = iniNorm != null ? iniNorm.atStartOfDay() : null;
        LocalDateTime fimDt = fimNorm != null ? fimNorm.atTime(23, 59, 59, 999_000_000) : null;
        boolean filtrarTerminal = "BALCAO".equals(canal) && terminalFiltro != null && !"TODOS".equals(terminalFiltro);

        return todos.stream()
                .filter(p -> {
                    if ("BALCAO".equals(canal) && p.getCanalVenda() != CanalVenda.BALCAO) return false;
                    if ("ONLINE".equals(canal) && p.getCanalVenda() == CanalVenda.BALCAO) return false;
                    if (filtrarTerminal) {
                        String term = p.getSessaoCaixa() != null && p.getSessaoCaixa().getTerminalCodigo() != null && !p.getSessaoCaixa().getTerminalCodigo().isBlank()
                                ? normalizarTerminalFiltroExport(p.getSessaoCaixa().getTerminalCodigo())
                                : "PDV-01";
                        if (!terminalFiltro.equals(term)) return false;
                    }
                    if (iniDt != null && (p.getCriadoEm() == null || p.getCriadoEm().isBefore(iniDt))) return false;
                    if (fimDt != null && (p.getCriadoEm() == null || p.getCriadoEm().isAfter(fimDt))) return false;
                    return true;
                })
                .toList();
    }

    private SheetData sheetVendas(String sheetName, List<Pedido> pedidos) {
        List<String> headers = List.of(
                "Pedido ID", "Canal", "Cupom Fiscal", "Data / Hora", "Status Pedido",
                "Status Pgto", "Cliente", "CPF/CNPJ Nota", "E-mail Cliente", "Telefone",
                "Operador / Vendedor", "Caixa ID", "Forma Pgto", "Detalhes Pgto",
                "Subtotal (R$)", "Frete (R$)", "Desconto (R$)", "Cupom Promo", "Total (R$)",
                "Valor Recebido (R$)", "Troco (R$)", "Qtd Itens", "Observação / Cancelamento"
        );

        List<List<Cell>> rows = new ArrayList<>(pedidos.size());
        for (Pedido p : pedidos) {
            String clienteNome = p.getClienteNomeAvulso() != null && !p.getClienteNomeAvulso().isBlank()
                    ? p.getClienteNomeAvulso()
                    : (p.getUsuario() != null ? p.getUsuario().getNome() : "—");
            String cpf = p.getCpfNota() != null && !p.getCpfNota().isBlank()
                    ? p.getCpfNota()
                    : (p.getUsuario() != null ? p.getUsuario().getDocumentoPrincipal() : "");
            String email = p.getUsuario() != null && !CONSUMIDOR_FINAL_EMAIL.equalsIgnoreCase(p.getUsuario().getEmail())
                    ? safe(p.getUsuario().getEmail())
                    : "Avulso";
            String fone = p.getUsuario() != null ? safe(p.getUsuario().getTelefone()) : "";
            String canalTxt = p.getCanalVenda() == CanalVenda.BALCAO ? "BALCAO" : "ONLINE";
            int qtdItens = p.getItens() != null ? p.getItens().stream().mapToInt(ItemPedido::getQuantidade).sum() : 0;
            String obs = p.getMotivoCancelamento() != null && !p.getMotivoCancelamento().isBlank()
                    ? "Cancel/Dev: " + p.getMotivoCancelamento()
                    : safe(p.getObservacaoPdv());

            rows.add(List.of(
                    Cell.integer(p.getId()),
                    Cell.text(canalTxt),
                    Cell.text(safe(p.getNumeroCupomFiscal())),
                    Cell.text(fmtDate(p.getCriadoEm())),
                    Cell.text(p.getStatus() != null ? p.getStatus().name() : ""),
                    Cell.text(p.getStatusPagamento() != null ? p.getStatusPagamento().name() : ""),
                    Cell.text(clienteNome),
                    Cell.text(safe(cpf)),
                    Cell.text(email),
                    Cell.text(fone),
                    Cell.text(p.getVendedor() != null ? p.getVendedor().getNome() : "E-commerce"),
                    p.getSessaoCaixa() != null ? Cell.integer(p.getSessaoCaixa().getId()) : Cell.text(""),
                    Cell.text(p.getFormaPagamento() != null ? p.getFormaPagamento().name() : ""),
                    Cell.text(safe(p.getDetalhesPagamentoPdv())),
                    Cell.currency(p.getSubtotal()),
                    Cell.currency(p.getFrete()),
                    Cell.currency(p.getDesconto()),
                    Cell.text(safe(p.getCupomCodigo())),
                    Cell.currency(p.getTotal()),
                    Cell.currency(p.getValorRecebido()),
                    Cell.currency(p.getTroco()),
                    Cell.integer(qtdItens),
                    Cell.text(obs)
            ));
        }
        return new SheetData(sheetName, headers, rows);
    }

    private SheetData sheetItensVendidos(String sheetName, List<Pedido> pedidos) {
        List<String> headers = List.of(
                "Pedido ID", "Canal", "Cupom Fiscal", "Data / Hora", "Status Pedido",
                "Cliente", "Produto", "Slug / Cód.", "Quantidade",
                "Preço Unit. (R$)", "Desconto Item (R$)", "Total Líquido Item (R$)"
        );

        List<List<Cell>> rows = new ArrayList<>();
        for (Pedido p : pedidos) {
            if (p.getItens() == null) continue;
            String canalTxt = p.getCanalVenda() == CanalVenda.BALCAO ? "BALCAO" : "ONLINE";
            String clienteNome = p.getClienteNomeAvulso() != null && !p.getClienteNomeAvulso().isBlank()
                    ? p.getClienteNomeAvulso()
                    : (p.getUsuario() != null ? p.getUsuario().getNome() : "—");
            for (ItemPedido it : p.getItens()) {
                BigDecimal descItem = it.getDescontoItem() != null ? it.getDescontoItem() : BigDecimal.ZERO;
                BigDecimal bruto = it.getPrecoUnitario().multiply(BigDecimal.valueOf(it.getQuantidade()));
                BigDecimal liquido = bruto.subtract(descItem).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
                rows.add(List.of(
                        Cell.integer(p.getId()),
                        Cell.text(canalTxt),
                        Cell.text(safe(p.getNumeroCupomFiscal())),
                        Cell.text(fmtDate(p.getCriadoEm())),
                        Cell.text(p.getStatus() != null ? p.getStatus().name() : ""),
                        Cell.text(clienteNome),
                        Cell.text(safe(it.getNome())),
                        Cell.text(safe(it.getProdutoSlug())),
                        Cell.integer(it.getQuantidade()),
                        Cell.currency(it.getPrecoUnitario()),
                        Cell.currency(descItem),
                        Cell.currency(liquido)
                ));
            }
        }
        return new SheetData(sheetName, headers, rows);
    }

    private SheetData sheetProdutos() {
        List<Produto> produtos = produtoRepository.findAll(Sort.by(Sort.Direction.ASC, "name"));
        Map<Long, PromocaoService.PromocaoAplicada> promos = promocaoService.resolverPromocoesAtivas();

        List<String> headers = List.of(
                "ID", "Nome da Peça", "Fabricante", "Categoria", "Fornecedor", "SKU", "EAN / Cód. Barras",
                "NCM", "CEST", "CFOP", "CSOSN", "Origem", "Unidade",
                "Localização Estoque", "Preço Compra (R$)", "Preço Venda Atual (R$)",
                "Preço Original (R$)", "Promoção %", "Lucro Unit. (R$)", "Margem Lucro (%)",
                "Estoque (un.)", "Status", "Aplicações Veiculares", "Peso (kg)", "Dimensões (cm)", "Criado Em"
        );

        List<List<Cell>> rows = new ArrayList<>(produtos.size());
        for (Produto p : produtos) {
            PromocaoService.PromocaoAplicada promo = promos.get(p.getId());
            BigDecimal vendaAtual = promo != null ? promo.precoFinal() : p.getPrice();
            BigDecimal custo = p.getPrecoCusto();
            BigDecimal lucro = null;
            BigDecimal margem = null;
            if (custo != null && custo.compareTo(BigDecimal.ZERO) > 0 && vendaAtual != null) {
                lucro = vendaAtual.subtract(custo).setScale(2, RoundingMode.HALF_UP);
                if (vendaAtual.compareTo(BigDecimal.ZERO) > 0) {
                    margem = lucro.multiply(CEM).divide(vendaAtual, 2, RoundingMode.HALF_UP);
                }
            }
            String apps = p.getCompatibilidades() != null && !p.getCompatibilidades().isEmpty()
                    ? p.getCompatibilidades().stream()
                    .map(c -> c.getModelo().getMontadora().getName() + " " + c.getModelo().getNome()
                            + " (" + c.getAnoInicio() + (c.getAnoFim() != null ? "-" + c.getAnoFim() : "+") + ")")
                    .collect(Collectors.joining(" | "))
                    : "Universal";
            String dims = (p.getAlturaCm() != null ? p.getAlturaCm() : 15) + "x"
                    + (p.getLarguraCm() != null ? p.getLarguraCm() : 20) + "x"
                    + (p.getComprimentoCm() != null ? p.getComprimentoCm() : 25);

            rows.add(List.of(
                    Cell.integer(p.getId()),
                    Cell.text(p.getName()),
                    Cell.text(p.getManufacturer()),
                    Cell.text(p.getCategory() != null ? p.getCategory().getName() : ""),
                    Cell.text(p.getFornecedor() != null ? p.getFornecedor().getNomeExibicao() : ""),
                    Cell.text(safe(p.getSku())),
                    Cell.text(safe(p.getCodigoBarras())),
                    Cell.text(safe(p.getNcm())),
                    Cell.text(safe(p.getCest())),
                    Cell.text(p.getCfop() != null ? p.getCfop() : "5102"),
                    Cell.text(p.getCsosn() != null ? p.getCsosn() : "102"),
                    Cell.text(p.getOrigem() != null ? p.getOrigem() : "0"),
                    Cell.text(p.getUnidadeComercial() != null ? p.getUnidadeComercial() : "UN"),
                    Cell.text(safe(p.getLocalizacaoEstoque())),
                    Cell.currency(custo),
                    Cell.currency(vendaAtual),
                    Cell.currency(p.getPrice()),
                    promo != null ? Cell.integer(promo.descontoPercentual()) : Cell.text(""),
                    Cell.currency(lucro),
                    Cell.decimal(margem),
                    Cell.integer(p.getStock()),
                    Cell.text(p.isActive() ? "Ativo" : "Inativo"),
                    Cell.text(apps),
                    Cell.decimal(p.getPesoKg()),
                    Cell.text(dims),
                    Cell.text(fmtDate(p.getCriadoEm()))
            ));
        }
        return new SheetData("Produtos e Estoque", headers, rows);
    }

    private SheetData sheetPromocoes() {
        List<Promocao> promos = promocaoRepository.findAllByOrderByCriadoEmDesc();
        LocalDateTime agora = LocalDateTime.now();

        List<String> headers = List.of(
                "ID", "Nome", "Selo / Badge", "Tipo Desconto", "Valor Desconto",
                "Início", "Término", "Ativa", "Status Vigência", "Qtd Produtos", "Produtos Vinculados"
        );

        List<List<Cell>> rows = new ArrayList<>(promos.size());
        for (Promocao pr : promos) {
            String vigencia = !pr.isAtiva()
                    ? "INATIVA"
                    : pr.getDataInicio() != null && agora.isBefore(pr.getDataInicio())
                    ? "AGENDADA"
                    : pr.getDataFim() != null && agora.isAfter(pr.getDataFim())
                    ? "EXPIRADA"
                    : "ATIVA";
            String prods = pr.getProdutos() != null
                    ? pr.getProdutos().stream().map(Produto::getName).collect(Collectors.joining(", "))
                    : "";
            rows.add(List.of(
                    Cell.integer(pr.getId()),
                    Cell.text(pr.getNome()),
                    Cell.text(safe(pr.getBadge())),
                    Cell.text(pr.getTipoDesconto() != null ? pr.getTipoDesconto().name() : ""),
                    Cell.decimal(pr.getValorDesconto()),
                    Cell.text(fmtDate(pr.getDataInicio())),
                    Cell.text(fmtDate(pr.getDataFim())),
                    Cell.text(pr.isAtiva() ? "Sim" : "Não"),
                    Cell.text(vigencia),
                    Cell.integer(pr.getProdutos() != null ? pr.getProdutos().size() : 0),
                    Cell.text(prods)
            ));
        }
        return new SheetData("Promocoes", headers, rows);
    }

    private SheetData sheetCupons() {
        List<Cupom> cupons = cupomRepository.findAllByOrderByCriadoEmDesc();
        LocalDateTime agora = LocalDateTime.now();

        List<String> headers = List.of(
                "ID", "Código", "Descrição", "Tipo Desconto", "Valor",
                "Pedido Mínimo (R$)", "Desconto Máx. (R$)", "Usos Atuais", "Limite Uso",
                "Início", "Término", "Status", "Criado Em"
        );

        List<List<Cell>> rows = new ArrayList<>(cupons.size());
        for (Cupom c : cupons) {
            String vigencia = !c.isAtivo()
                    ? "INATIVO"
                    : c.getLimiteUso() != null && c.getUsosAtuais() >= c.getLimiteUso()
                    ? "ESGOTADO"
                    : c.getDataInicio() != null && agora.isBefore(c.getDataInicio())
                    ? "AGENDADO"
                    : c.getDataFim() != null && agora.isAfter(c.getDataFim())
                    ? "EXPIRADO"
                    : "ATIVO";
            rows.add(List.of(
                    Cell.integer(c.getId()),
                    Cell.text(c.getCodigo()),
                    Cell.text(safe(c.getDescricao())),
                    Cell.text(c.getTipoDesconto() != null ? c.getTipoDesconto().name() : ""),
                    Cell.decimal(c.getValorDesconto()),
                    Cell.currency(c.getValorMinimoPedido()),
                    Cell.currency(c.getDescontoMaximo()),
                    Cell.integer(c.getUsosAtuais()),
                    c.getLimiteUso() != null ? Cell.integer(c.getLimiteUso()) : Cell.text("Ilimitado"),
                    Cell.text(fmtDate(c.getDataInicio())),
                    Cell.text(fmtDate(c.getDataFim())),
                    Cell.text(vigencia),
                    Cell.text(fmtDate(c.getCriadoEm()))
            ));
        }
        return new SheetData("Cupons", headers, rows);
    }

    private SheetData sheetClientes() {
        List<Usuario> usuarios = usuarioRepository.findAll(Sort.by(Sort.Direction.ASC, "nome"));
        List<Pedido> todosPedidos = pedidoRepository.findAll();

        Map<Long, Integer> qtdPorCli = new HashMap<>();
        Map<Long, BigDecimal> totalPorCli = new HashMap<>();
        for (Pedido p : todosPedidos) {
            if (p.getUsuario() == null) continue;
            if (p.getStatus() == StatusPedido.CANCELADO || p.getStatus() == StatusPedido.DEVOLVIDO) continue;
            Long uid = p.getUsuario().getId();
            qtdPorCli.merge(uid, 1, Integer::sum);
            totalPorCli.merge(uid, p.getTotal() != null ? p.getTotal() : BigDecimal.ZERO, BigDecimal::add);
        }

        List<String> headers = List.of(
                "ID", "Tipo", "Nome / Fantasia", "Razão Social", "CPF / CNPJ", "Inscrição Estadual",
                "E-mail", "Telefone", "Status", "Qtd Compras", "Total Comprado (R$)", "Cadastrado Em"
        );

        List<List<Cell>> rows = new ArrayList<>();
        for (Usuario u : usuarios) {
            if (u.getRole() != Role.USER) continue;
            if (CONSUMIDOR_FINAL_EMAIL.equalsIgnoreCase(u.getEmail())) continue;
            rows.add(List.of(
                    Cell.integer(u.getId()),
                    Cell.text(u.getTipoPessoa()),
                    Cell.text(u.getNome()),
                    Cell.text(safe(u.getRazaoSocial())),
                    Cell.text(safe(u.getDocumentoPrincipal())),
                    Cell.text(safe(u.getInscricaoEstadual())),
                    Cell.text(safe(u.getEmail())),
                    Cell.text(safe(u.getTelefone())),
                    Cell.text(u.isAtivo() ? "Ativo" : "Bloqueado"),
                    Cell.integer(qtdPorCli.getOrDefault(u.getId(), 0)),
                    Cell.currency(totalPorCli.getOrDefault(u.getId(), BigDecimal.ZERO)),
                    Cell.text(fmtDate(u.getCriadoEm()))
            ));
        }
        return new SheetData("Clientes", headers, rows);
    }

    private SheetData sheetFuncionarios() {
        List<Usuario> usuarios = usuarioRepository.findAll(Sort.by(Sort.Direction.ASC, "nome"));

        List<String> headers = List.of(
                "ID", "Nome", "E-mail", "CPF", "Telefone", "Perfil",
                "Cargo", "Departamento", "Status", "Cadastrado Em"
        );

        List<List<Cell>> rows = new ArrayList<>();
        for (Usuario u : usuarios) {
            if (u.getRole() != Role.ADMIN && u.getRole() != Role.FUNCIONARIO) continue;
            rows.add(List.of(
                    Cell.integer(u.getId()),
                    Cell.text(u.getNome()),
                    Cell.text(u.getEmail()),
                    Cell.text(safe(u.getCpf())),
                    Cell.text(safe(u.getTelefone())),
                    Cell.text(u.getRole().name()),
                    Cell.text(safe(u.getCargo())),
                    Cell.text(safe(u.getDepartamento())),
                    Cell.text(u.isAtivo() ? "Ativo" : "Bloqueado"),
                    Cell.text(fmtDate(u.getCriadoEm()))
            ));
        }
        return new SheetData("Funcionarios", headers, rows);
    }

    private SheetData sheetCaixas() {
        List<CaixaSessao> caixas = caixaSessaoRepository.findAll(Sort.by(Sort.Direction.DESC, "abertoEm"));

        List<String> headers = List.of(
                "Caixa ID", "Status", "Operador", "Aberto Em", "Fechado Em", "Fechado Por",
                "Qtd Vendas", "Qtd Canc.", "Fundo Inicial (R$)", "Dinheiro (R$)", "PIX (R$)",
                "Débito (R$)", "Crédito (R$)", "Total Vendido (R$)", "Suprimentos (R$)",
                "Sangrias (R$)", "Estornos Dinheiro (R$)", "Esperado Gaveta (R$)",
                "Conferido Gaveta (R$)", "Diferença (R$)", "Obs Abertura", "Obs Fechamento"
        );

        List<List<Cell>> rows = new ArrayList<>(caixas.size());
        for (CaixaSessao s : caixas) {
            s.recalcularSaldoEsperadoDinheiro();
            rows.add(List.of(
                    Cell.integer(s.getId()),
                    Cell.text(s.getStatus().name()),
                    Cell.text(s.getOperador() != null ? s.getOperador().getNome() : ""),
                    Cell.text(fmtDate(s.getAbertoEm())),
                    Cell.text(fmtDate(s.getFechadoEm())),
                    Cell.text(s.getFechadoPor() != null ? s.getFechadoPor().getNome() : ""),
                    Cell.integer(s.getQuantidadeVendas()),
                    Cell.integer(s.getQuantidadeCancelamentos()),
                    Cell.currency(s.getSaldoInicial()),
                    Cell.currency(s.getTotalVendasDinheiro()),
                    Cell.currency(s.getTotalVendasPix()),
                    Cell.currency(s.getTotalVendasDebito()),
                    Cell.currency(s.getTotalVendasCredito()),
                    Cell.currency(s.getTotalVendidoBruto()),
                    Cell.currency(s.getTotalSuprimentos()),
                    Cell.currency(s.getTotalSangrias()),
                    Cell.currency(s.getTotalEstornosDinheiro()),
                    Cell.currency(s.getSaldoEsperadoDinheiro()),
                    Cell.currency(s.getSaldoInformadoFechamento()),
                    Cell.currency(s.getDiferencaFechamento()),
                    Cell.text(safe(s.getObservacaoAbertura())),
                    Cell.text(safe(s.getObservacaoFechamento()))
            ));
        }
        return new SheetData("Caixas PDV", headers, rows);
    }

    private SheetData sheetAuditoria() {
        List<PdvAuditLog> logs = pdvAuditLogRepository.findAll(Sort.by(Sort.Direction.DESC, "criadoEm"));

        List<String> headers = List.of(
                "Log ID", "Data / Hora", "Ação", "Operador", "Perfil",
                "Caixa ID", "Venda ID", "Valor (R$)", "Detalhes"
        );

        List<List<Cell>> rows = new ArrayList<>(logs.size());
        for (PdvAuditLog l : logs) {
            rows.add(List.of(
                    Cell.integer(l.getId()),
                    Cell.text(fmtDate(l.getCriadoEm())),
                    Cell.text(l.getAcao()),
                    Cell.text(l.getOperadorNome()),
                    Cell.text(l.getOperadorRole()),
                    l.getSessaoCaixaId() != null ? Cell.integer(l.getSessaoCaixaId()) : Cell.text(""),
                    l.getPedidoId() != null ? Cell.integer(l.getPedidoId()) : Cell.text(""),
                    Cell.currency(l.getValor()),
                    Cell.text(safe(l.getDetalhes()))
            ));
        }
        return new SheetData("Auditoria PDV", headers, rows);
    }

    private SheetData sheetOrcamentos() {
        List<OrcamentoPdv> orcs = orcamentoPdvRepository.buscar("TODOS", null);

        List<String> headers = List.of(
                "ID", "Código", "Status", "Criado Em", "Válido Até", "Atendente",
                "Cliente", "Telefone", "CPF/CNPJ", "Qtd Itens",
                "Subtotal (R$)", "Desconto (R$)", "Total (R$)", "Pedido Convertido", "Itens"
        );

        List<List<Cell>> rows = new ArrayList<>(orcs.size());
        for (OrcamentoPdv o : orcs) {
            String itensStr = o.getItens() != null
                    ? o.getItens().stream()
                    .map(ItemOrcamentoPdv::getNome)
                    .collect(Collectors.joining(", "))
                    : "";
            rows.add(List.of(
                    Cell.integer(o.getId()),
                    Cell.text(safe(o.getCodigo())),
                    Cell.text(o.getStatus()),
                    Cell.text(fmtDate(o.getCriadoEm())),
                    Cell.text(fmtDate(o.getValidoAte())),
                    Cell.text(o.getOperador() != null ? o.getOperador().getNome() : ""),
                    Cell.text(o.getClienteNome()),
                    Cell.text(safe(o.getClienteTelefone())),
                    Cell.text(safe(o.getCpfNota())),
                    Cell.integer(o.getItens() != null ? o.getItens().size() : 0),
                    Cell.currency(o.getSubtotal()),
                    Cell.currency(o.getDesconto()),
                    Cell.currency(o.getTotal()),
                    o.getPedidoConvertidoId() != null ? Cell.integer(o.getPedidoConvertidoId()) : Cell.text(""),
                    Cell.text(itensStr)
            ));
        }
        return new SheetData("Orcamentos PDV", headers, rows);
    }

    private SheetData sheetFornecedores() {
        List<Fornecedor> fornecedores = fornecedorRepository.findAll(Sort.by(Sort.Direction.ASC, "razaoSocial"));
        List<String> headers = List.of(
                "ID", "Razão Social", "Nome Fantasia", "CNPJ/CPF", "Inscrição Estadual",
                "Contato / Representante", "Telefone", "WhatsApp", "E-mail", "Site",
                "Cidade", "UF", "Endereço", "Prazo Entrega (dias)", "Condição Pagamento",
                "Qtd Produtos", "Status", "Observações", "Cadastrado Em"
        );

        List<List<Cell>> rows = new ArrayList<>(fornecedores.size());
        for (Fornecedor f : fornecedores) {
            rows.add(List.of(
                    Cell.integer(f.getId()),
                    Cell.text(f.getRazaoSocial()),
                    Cell.text(safe(f.getNomeFantasia())),
                    Cell.text(safe(f.getCnpj())),
                    Cell.text(safe(f.getInscricaoEstadual())),
                    Cell.text(safe(f.getContatoNome())),
                    Cell.text(safe(f.getTelefone())),
                    Cell.text(safe(f.getWhatsapp())),
                    Cell.text(safe(f.getEmail())),
                    Cell.text(safe(f.getSite())),
                    Cell.text(safe(f.getCidade())),
                    Cell.text(safe(f.getEstado())),
                    Cell.text(safe(f.getEndereco())),
                    f.getPrazoEntregaDias() != null ? Cell.integer(f.getPrazoEntregaDias()) : Cell.text(""),
                    Cell.text(safe(f.getCondicaoPagamento())),
                    Cell.integer(produtoRepository.countByFornecedorId(f.getId())),
                    Cell.text(f.isAtivo() ? "Ativo" : "Inativo"),
                    Cell.text(safe(f.getObservacoes())),
                    Cell.text(fmtDate(f.getCriadoEm()))
            ));
        }
        return new SheetData("Fornecedores", headers, rows);
    }

    private SheetData sheetNotasFiscais() {
        List<NotaFiscal> notas = notaFiscalRepository.findAll(Sort.by(Sort.Direction.DESC, "criadoEm"));
        List<String> headers = List.of(
                "ID", "Modelo", "Status", "Ambiente", "Número", "Série", "Chave de Acesso",
                "Protocolo", "Pedido ID", "Canal", "Cliente", "CPF/CNPJ Nota",
                "Valor Total (R$)", "Tributos Aprox. (R$)", "Emitida Por", "Emitida Em", "Mensagem / Motivo"
        );

        List<List<Cell>> rows = new ArrayList<>(notas.size());
        for (NotaFiscal n : notas) {
            Pedido p = n.getPedido();
            String cli = p != null
                    ? (p.getClienteNomeAvulso() != null && !p.getClienteNomeAvulso().isBlank()
                    ? p.getClienteNomeAvulso()
                    : (p.getUsuario() != null ? p.getUsuario().getNome() : ""))
                    : "";
            rows.add(List.of(
                    Cell.integer(n.getId()),
                    Cell.text(n.getModelo()),
                    Cell.text(n.getStatus()),
                    Cell.text(n.getAmbiente()),
                    Cell.text(safe(n.getNumero())),
                    Cell.text(safe(n.getSerie())),
                    Cell.text(safe(n.getChaveAcesso())),
                    Cell.text(safe(n.getProtocolo())),
                    p != null ? Cell.integer(p.getId()) : Cell.text(""),
                    p != null ? Cell.text(p.getCanalVenda().name()) : Cell.text(""),
                    Cell.text(cli),
                    Cell.text(p != null ? safe(p.getCpfNota()) : ""),
                    Cell.currency(n.getValorTotal()),
                    Cell.currency(n.getValorTributosAprox()),
                    Cell.text(safe(n.getEmitidaPor())),
                    Cell.text(fmtDate(n.getEmitidaEm())),
                    Cell.text(n.getMotivoCancelamento() != null ? n.getMotivoCancelamento() : safe(n.getMensagemRetorno()))
            ));
        }
        return new SheetData("Notas Fiscais", headers, rows);
    }

    private SheetData sheetResumoPdvVendas(PdvResumoDiarioResponse rel) {
        List<String> headers = List.of(
                "Data/Hora", "Hora", "Caixa PDV", "Nº Cupom", "Modelo NF", "Nº Nota Fiscal",
                "Status NF", "Chave NF", "Operador", "Cliente", "Qtd Itens",
                "Pagamento", "Subtotal (R$)", "Desconto (R$)", "Total (R$)", "Status Venda"
        );
        List<List<Cell>> rows = new ArrayList<>();
        for (PdvResumoDiarioResponse.VendaDetalheLinha v : rel.vendas()) {
            rows.add(List.of(
                    Cell.text(fmtDate(v.dataHora())),
                    Cell.text(safe(v.hora())),
                    v.sessaoCaixaId() != null ? Cell.text("Caixa #" + v.sessaoCaixaId()) : Cell.text("—"),
                    Cell.text(safe(v.numeroCupom())),
                    Cell.text(safe(v.notaModelo())),
                    Cell.text(v.notaNumero() != null ? (v.notaNumero() + (v.notaSerie() != null ? " / S" + v.notaSerie() : "")) : "Sem NF"),
                    Cell.text(safe(v.notaStatus())),
                    Cell.text(safe(v.notaChaveAcesso())),
                    Cell.text(safe(v.operadorNome())),
                    Cell.text(safe(v.clienteNome())),
                    Cell.integer(v.quantidadeItens()),
                    Cell.text(safe(v.detalhesPagamento())),
                    Cell.currency(v.subtotal()),
                    Cell.currency(v.desconto()),
                    Cell.currency(v.total()),
                    Cell.text(safe(v.status()))
            ));
        }
        return new SheetData("Vendas Cupons e Notas", headers, rows);
    }

    private SheetData sheetResumoPdvOperadores(PdvResumoDiarioResponse rel) {
        List<String> headers = List.of(
                "Operador", "Perfil", "Sessões de Caixa", "Qtd Vendas", "Cancelamentos", "Devoluções",
                "Notas Emitidas", "Bruto (R$)", "Descontos (R$)", "Líquido (R$)", "Ticket Médio (R$)",
                "Dinheiro (R$)", "PIX (R$)", "Débito (R$)", "Crédito (R$)", "1ª Venda", "Última Venda"
        );
        List<List<Cell>> rows = new ArrayList<>();
        for (PdvResumoDiarioResponse.RelatorioOperador op : rel.porOperador()) {
            rows.add(List.of(
                    Cell.text(safe(op.operadorNome())),
                    Cell.text(safe(op.operadorRole())),
                    Cell.integer(op.sessoesCaixa()),
                    Cell.integer(op.quantidadeVendas()),
                    Cell.integer(op.quantidadeCancelamentos()),
                    Cell.integer(op.quantidadeDevolucoes()),
                    Cell.integer(op.totalNotasEmitidas()),
                    Cell.currency(op.totalBruto()),
                    Cell.currency(op.totalDescontos()),
                    Cell.currency(op.totalLiquido()),
                    Cell.currency(op.ticketMedio()),
                    Cell.currency(op.totalDinheiro()),
                    Cell.currency(op.totalPix()),
                    Cell.currency(op.totalDebito()),
                    Cell.currency(op.totalCredito()),
                    Cell.text(fmtDate(op.primeiraVendaEm())),
                    Cell.text(fmtDate(op.ultimaVendaEm()))
            ));
        }
        return new SheetData("Relatorio Operadores", headers, rows);
    }

    private SheetData sheetResumoPdvCaixas(PdvResumoDiarioResponse rel) {
        List<String> headers = List.of(
                "Caixa #", "Operador", "Abertura", "Fechamento", "Status",
                "Qtd Vendas", "Cancelamentos", "Total Vendido (R$)", "Dinheiro (R$)", "PIX (R$)",
                "Débito (R$)", "Crédito (R$)", "Suprimentos (R$)", "Sangrias (R$)",
                "Gaveta Esperada (R$)", "Gaveta Conferida (R$)", "Diferença (R$)"
        );
        List<List<Cell>> rows = new ArrayList<>();
        for (CaixaSessaoResponse cx : rel.caixas()) {
            rows.add(List.of(
                    Cell.integer(cx.id()),
                    Cell.text(safe(cx.operadorNome())),
                    Cell.text(fmtDate(cx.abertoEm())),
                    Cell.text(fmtDate(cx.fechadoEm())),
                    Cell.text(safe(cx.status())),
                    Cell.integer(cx.quantidadeVendas() != null ? cx.quantidadeVendas() : 0),
                    Cell.integer(cx.quantidadeCancelamentos() != null ? cx.quantidadeCancelamentos() : 0),
                    Cell.currency(cx.totalVendidoBruto()),
                    Cell.currency(cx.totalVendasDinheiro()),
                    Cell.currency(cx.totalVendasPix()),
                    Cell.currency(cx.totalVendasDebito()),
                    Cell.currency(cx.totalVendasCredito()),
                    Cell.currency(cx.totalSuprimentos()),
                    Cell.currency(cx.totalSangrias()),
                    Cell.currency(cx.saldoEsperadoDinheiro()),
                    cx.saldoInformadoFechamento() != null ? Cell.currency(cx.saldoInformadoFechamento()) : Cell.text(""),
                    cx.diferencaFechamento() != null ? Cell.currency(cx.diferencaFechamento()) : Cell.text("")
            ));
        }
        return new SheetData("Sessoes de Caixa", headers, rows);
    }

    private SheetData sheetResumoPdvHorarios(PdvResumoDiarioResponse rel) {
        List<String> headers = List.of("Faixa Horária", "Qtd Vendas", "Total Vendido (R$)", "Ticket Médio (R$)", "% do Período");
        List<List<Cell>> rows = new ArrayList<>();
        for (PdvResumoDiarioResponse.FaixaHoraria fh : rel.porHora()) {
            rows.add(List.of(
                    Cell.text(safe(fh.faixa())),
                    Cell.integer(fh.quantidadeVendas()),
                    Cell.currency(fh.totalVendido()),
                    Cell.currency(fh.ticketMedio()),
                    Cell.text(fh.percentualDia() + "%")
            ));
        }
        return new SheetData("Movimento por Horario", headers, rows);
    }

    private String fmtDate(LocalDateTime dt) {
        return dt != null ? dt.format(DT_FMT) : "";
    }

    private String safe(String s) {
        return s != null ? s : "";
    }
}
