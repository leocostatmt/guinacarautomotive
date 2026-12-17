package guinacar.guinacarautomotive.controller;

import guinacar.guinacarautomotive.dto.common.PageResponse;
import guinacar.guinacarautomotive.dto.pdv.CaixaSessaoResponse;
import guinacar.guinacarautomotive.dto.pdv.OrcamentoPdvResponse;
import guinacar.guinacarautomotive.dto.pdv.PdvAuditLogResponse;
import guinacar.guinacarautomotive.dto.pdv.PdvClienteResponse;
import guinacar.guinacarautomotive.dto.pdv.PdvEstoqueDetalheResponse;
import guinacar.guinacarautomotive.dto.pdv.PdvProdutoResponse;
import guinacar.guinacarautomotive.dto.pdv.PdvResumoDiarioResponse;
import guinacar.guinacarautomotive.dto.pdv.PdvRotinaDTOs.AbrirDiaRequest;
import guinacar.guinacarautomotive.dto.pdv.PdvRotinaDTOs.DiaOperacionalResponse;
import guinacar.guinacarautomotive.dto.pdv.PdvRotinaDTOs.PdvConsistenciaDiaResponse;
import guinacar.guinacarautomotive.dto.pdv.PdvRotinaDTOs.ReduzirDiaRequest;
import guinacar.guinacarautomotive.dto.pdv.PdvRotinaDTOs.TerminalStatusResponse;
import guinacar.guinacarautomotive.dto.pdv.PdvRequests.AbrirCaixaRequest;
import guinacar.guinacarautomotive.dto.pdv.PdvRequests.AjustarEstoquePdvRequest;
import guinacar.guinacarautomotive.dto.pdv.PdvRequests.AlterarStatusProdutoPdvRequest;
import guinacar.guinacarautomotive.dto.pdv.PdvRequests.ClienteRapidoRequest;
import guinacar.guinacarautomotive.dto.pdv.PdvRequests.CriarOrcamentoPdvRequest;
import guinacar.guinacarautomotive.dto.pdv.PdvRequests.DevolucaoPdvRequest;
import guinacar.guinacarautomotive.dto.pdv.PdvRequests.FecharCaixaRequest;
import guinacar.guinacarautomotive.dto.pdv.PdvRequests.FinalizarVendaPdvRequest;
import guinacar.guinacarautomotive.dto.pdv.PdvRequests.GerarPixPdvRequest;
import guinacar.guinacarautomotive.dto.pdv.PdvRequests.MotivoPdvRequest;
import guinacar.guinacarautomotive.dto.pdv.PdvRequests.MovimentacaoCaixaRequest;
import guinacar.guinacarautomotive.dto.pdv.PdvRequests.ValidarGerenteRequest;
import guinacar.guinacarautomotive.dto.pdv.PdvVendaResponse;
import guinacar.guinacarautomotive.dto.pdv.RetiradaOnlineResponse;
import guinacar.guinacarautomotive.security.UserDetailsImpl;
import guinacar.guinacarautomotive.service.PdvService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/pdv")
@PreAuthorize("hasAnyRole('ADMIN', 'FUNCIONARIO')")
public class PdvController {

    private final PdvService pdvService;

    public PdvController(PdvService pdvService) {
        this.pdvService = pdvService;
    }

    // ---- Gestão de Caixa ----

    @GetMapping("/caixa/atual")
    public ResponseEntity<Map<String, Object>> obterCaixaAtual(
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        CaixaSessaoResponse sessao = pdvService.obterCaixaAberto(operador.getId());
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("aberto", sessao != null);
        body.put("sessao", sessao);
        return ResponseEntity.ok(body);
    }

    @PostMapping("/caixa/abrir")
    public ResponseEntity<CaixaSessaoResponse> abrirCaixa(
            @RequestBody(required = false) AbrirCaixaRequest request,
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(pdvService.abrirCaixa(operador.getId(), request));
    }

    @PostMapping("/caixa/movimentacoes")
    public ResponseEntity<CaixaSessaoResponse> movimentarCaixa(
            @RequestBody MovimentacaoCaixaRequest request,
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        return ResponseEntity.ok(pdvService.registrarMovimentacao(operador.getId(), request));
    }

    @PostMapping("/caixa/fechar")
    public ResponseEntity<CaixaSessaoResponse> fecharCaixa(
            @RequestBody FecharCaixaRequest request,
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        return ResponseEntity.ok(pdvService.fecharCaixa(operador.getId(), request));
    }

    @GetMapping("/caixa/historico")
    public ResponseEntity<List<CaixaSessaoResponse>> historicoCaixas(
            @RequestParam(required = false, defaultValue = "TODOS") String terminal,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataInicio,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataFim,
            @RequestParam(required = false) String status,
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        boolean isAdmin = operador.getAuthorities().stream()
                .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
        return ResponseEntity.ok(pdvService.listarHistoricoCaixas(
                operador.getId(), isAdmin, terminal, dataInicio, dataFim, status));
    }

    // ---- Produtos & Clientes ----

    @GetMapping("/produtos/buscar")
    public ResponseEntity<List<PdvProdutoResponse>> buscarProdutos(
            @RequestParam(required = false, defaultValue = "") String q
    ) {
        return ResponseEntity.ok(pdvService.buscarProdutos(q));
    }

    @GetMapping("/produtos/consultar")
    public ResponseEntity<List<PdvEstoqueDetalheResponse>> consultarProdutosScanner(
            @RequestParam(required = false, defaultValue = "") String q
    ) {
        return ResponseEntity.ok(pdvService.consultarProdutosScanner(q));
    }

    @GetMapping("/produtos/{produtoId}")
    public ResponseEntity<PdvEstoqueDetalheResponse> obterDetalheProduto(
            @PathVariable("produtoId") Long produtoId
    ) {
        return ResponseEntity.ok(pdvService.obterDetalheProduto(produtoId));
    }

    @GetMapping("/estoque/consultar")
    public ResponseEntity<List<PdvEstoqueDetalheResponse>> consultarEstoque(
            @RequestParam(required = false, defaultValue = "") String q,
            @RequestParam(required = false, defaultValue = "TODOS") String filtro
    ) {
        return ResponseEntity.ok(pdvService.consultarEstoque(q, filtro));
    }

    @PatchMapping("/estoque/{produtoId}/ajustar")
    public ResponseEntity<PdvEstoqueDetalheResponse> ajustarEstoque(
            @PathVariable("produtoId") Long produtoId,
            @RequestBody AjustarEstoquePdvRequest request,
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        return ResponseEntity.ok(pdvService.ajustarEstoque(operador.getId(), produtoId, request));
    }

    @PatchMapping("/estoque/{produtoId}/status")
    public ResponseEntity<PdvEstoqueDetalheResponse> alterarStatusProduto(
            @PathVariable("produtoId") Long produtoId,
            @RequestBody AlterarStatusProdutoPdvRequest request,
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        boolean ativo = request != null && Boolean.TRUE.equals(request.ativo());
        return ResponseEntity.ok(pdvService.alterarStatusProduto(operador.getId(), produtoId, ativo));
    }

    @GetMapping("/clientes/buscar")
    public ResponseEntity<List<PdvClienteResponse>> buscarClientes(
            @RequestParam(required = false, defaultValue = "") String q
    ) {
        return ResponseEntity.ok(pdvService.buscarClientes(q));
    }

    @PostMapping("/clientes/rapido")
    public ResponseEntity<PdvClienteResponse> cadastrarClienteRapido(
            @RequestBody ClienteRapidoRequest request,
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(pdvService.cadastrarClienteRapido(operador.getId(), request));
    }

    // ---- Vendas, Cancelamento, Troca/Devolução e Reimpressão ----

    @PostMapping("/vendas")
    public ResponseEntity<PdvVendaResponse> finalizarVenda(
            @RequestBody FinalizarVendaPdvRequest request,
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(pdvService.finalizarVenda(operador.getId(), request));
    }

    @GetMapping("/vendas/sessao")
    public ResponseEntity<List<PdvVendaResponse>> listarVendasSessaoAtual(
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        return ResponseEntity.ok(pdvService.listarVendasSessaoAtual(operador.getId()));
    }

    @GetMapping("/vendas/{id}")
    public ResponseEntity<PdvVendaResponse> obterVendaDetalhe(
            @PathVariable("id") Long id,
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        boolean isAdmin = operador.getAuthorities().stream()
                .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
        return ResponseEntity.ok(pdvService.obterVendaDetalhe(operador.getId(), isAdmin, id));
    }

    @GetMapping("/caixa/{sessaoId}/vendas")
    public ResponseEntity<List<PdvVendaResponse>> listarVendasPorSessao(
            @PathVariable("sessaoId") Long sessaoId,
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        boolean isAdmin = operador.getAuthorities().stream()
                .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
        return ResponseEntity.ok(pdvService.listarVendasPorSessao(operador.getId(), isAdmin, sessaoId));
    }

    @PostMapping("/vendas/{id}/cancelar")
    public ResponseEntity<PdvVendaResponse> cancelarVenda(
            @PathVariable("id") Long id,
            @RequestBody MotivoPdvRequest request,
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        return ResponseEntity.ok(pdvService.cancelarVendaPdv(operador.getId(), id, request != null ? request.motivo() : null));
    }

    @PostMapping("/vendas/{id}/devolucao")
    public ResponseEntity<PdvVendaResponse> devolverOuTrocar(
            @PathVariable("id") Long id,
            @RequestBody DevolucaoPdvRequest request,
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        return ResponseEntity.ok(pdvService.registrarDevolucaoOuTroca(operador.getId(), id, request));
    }

    @PostMapping("/vendas/{id}/reimpressao")
    public ResponseEntity<Void> registrarReimpressao(
            @PathVariable("id") Long id,
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        pdvService.registrarReimpressaoCupom(operador.getId(), id);
        return ResponseEntity.noContent().build();
    }

    // ---- Autorização de Gerente (Override de Desconto > 5%) ----

    @PostMapping("/autorizar-gerente")
    public ResponseEntity<Map<String, Object>> autorizarGerente(@RequestBody ValidarGerenteRequest request) {
        return ResponseEntity.ok(pdvService.validarGerente(request));
    }

    // ---- Orçamentos / Pré-venda ----

    @PostMapping("/orcamentos")
    public ResponseEntity<OrcamentoPdvResponse> criarOrcamento(
            @RequestBody CriarOrcamentoPdvRequest request,
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(pdvService.criarOrcamento(operador.getId(), request));
    }

    @GetMapping("/orcamentos")
    public ResponseEntity<List<OrcamentoPdvResponse>> listarOrcamentos(
            @RequestParam(required = false, defaultValue = "TODOS") String status,
            @RequestParam(required = false, defaultValue = "") String busca
    ) {
        return ResponseEntity.ok(pdvService.listarOrcamentos(status, busca));
    }

    @PatchMapping("/orcamentos/{id}/cancelar")
    public ResponseEntity<OrcamentoPdvResponse> cancelarOrcamento(
            @PathVariable("id") Long id,
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        return ResponseEntity.ok(pdvService.cancelarOrcamento(operador.getId(), id));
    }

    // ---- Retiradas Online no Balcão ----

    @GetMapping("/retiradas-online")
    public ResponseEntity<List<RetiradaOnlineResponse>> listarRetiradasOnline(
            @RequestParam(required = false, defaultValue = "") String q
    ) {
        return ResponseEntity.ok(pdvService.listarRetiradasOnline(q));
    }

    @PostMapping("/retiradas-online/{pedidoId}/entregar")
    public ResponseEntity<Void> confirmarRetiradaOnline(
            @PathVariable("pedidoId") Long pedidoId,
            @RequestBody(required = false) Map<String, String> body,
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        String recebedor = body != null ? body.get("recebedorNome") : null;
        pdvService.confirmarRetiradaOnline(operador.getId(), pedidoId, recebedor);
        return ResponseEntity.noContent().build();
    }

    // ---- PIX Dinâmico Mercado Pago no PDV ----

    @PostMapping("/pix/gerar")
    public ResponseEntity<Map<String, Object>> gerarPixPdv(@RequestBody GerarPixPdvRequest request) {
        return ResponseEntity.ok(pdvService.gerarPixPdv(request));
    }

    @GetMapping("/pix/{paymentId}/status")
    public ResponseEntity<Map<String, Object>> consultarStatusPixPdv(@PathVariable("paymentId") String paymentId) {
        return ResponseEntity.ok(pdvService.consultarStatusPixPdv(paymentId));
    }

    // ---- Rotina Oficial Diária do PDV por Terminal (PDV 1 / PDV 2) ----

    @GetMapping("/rotina/terminais")
    public ResponseEntity<List<TerminalStatusResponse>> listarStatusTerminais(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate data
    ) {
        return ResponseEntity.ok(pdvService.listarStatusTerminais(data));
    }

    @GetMapping("/rotina/hoje")
    public ResponseEntity<DiaOperacionalResponse> obterRotinaDiaHoje(
            @RequestParam(required = false, defaultValue = "PDV-01") String terminal
    ) {
        return ResponseEntity.ok(pdvService.obterEstadoDiaAtual(terminal));
    }

    @PostMapping("/rotina/abrir-dia")
    public ResponseEntity<DiaOperacionalResponse> abrirDiaPdv(
            @RequestBody(required = false) AbrirDiaRequest request,
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        String terminal = request != null ? request.terminalCodigo() : "PDV-01";
        String obs = request != null ? request.observacao() : null;
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(pdvService.abrirDiaPdv(operador.getId(), terminal, obs));
    }

    @PostMapping("/rotina/reduzir-dia")
    public ResponseEntity<DiaOperacionalResponse> executarReducaoDia(
            @RequestBody(required = false) ReduzirDiaRequest request,
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        LocalDate data = request != null ? request.data() : null;
        String terminal = request != null ? request.terminalCodigo() : "PDV-01";
        String obs = request != null ? request.observacao() : null;
        return ResponseEntity.ok(pdvService.executarReducaoDia(operador.getId(), data, terminal, obs));
    }

    @GetMapping("/rotina/consistencia")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<PdvConsistenciaDiaResponse> obterLogEConsistenciaDia(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate data,
            @RequestParam(required = false, defaultValue = "TODOS") String terminal
    ) {
        return ResponseEntity.ok(pdvService.obterLogEConsistenciaDia(data, terminal));
    }

    // ---- Resumo Diário & Relatórios Consolidados PDV (Admin) ----

    @GetMapping("/relatorio-diario")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<PdvResumoDiarioResponse> obterResumoDiario(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataInicio,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataFim,
            @RequestParam(required = false) Long operadorId,
            @RequestParam(required = false) String busca,
            @RequestParam(required = false, defaultValue = "TODOS") String terminal
    ) {
        return ResponseEntity.ok(pdvService.obterResumoDiarioPdv(dataInicio, dataFim, operadorId, busca, terminal));
    }

    // ---- Logs de Auditoria ----

    @GetMapping("/auditoria")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<PageResponse<PdvAuditLogResponse>> listarAuditoria(
            @RequestParam(required = false) String acao,
            @RequestParam(required = false) Long sessaoId,
            @RequestParam(required = false, defaultValue = "TODOS") String terminal,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataInicio,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataFim,
            @RequestParam(required = false) String busca,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "25") int size
    ) {
        return ResponseEntity.ok(pdvService.listarLogsAuditoria(
                acao, sessaoId, terminal, dataInicio, dataFim, busca, page, size));
    }
}
