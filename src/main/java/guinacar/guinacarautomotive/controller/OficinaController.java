package guinacar.guinacarautomotive.controller;

import guinacar.guinacarautomotive.dto.oficina.OficinaDTOs.*;
import guinacar.guinacarautomotive.security.UserDetailsImpl;
import guinacar.guinacarautomotive.service.AdminExportService;
import guinacar.guinacarautomotive.service.OficinaService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/admin/oficina")
@PreAuthorize("hasAnyRole('ADMIN', 'FUNCIONARIO')")
public class OficinaController {

    private final OficinaService oficinaService;

    public OficinaController(OficinaService oficinaService) {
        this.oficinaService = oficinaService;
    }

    // ---- Dashboard & Equipe ----

    @GetMapping("/dashboard")
    public ResponseEntity<OficinaDashboardDTO> dashboard() {
        return ResponseEntity.ok(oficinaService.obterDashboard());
    }

    @GetMapping("/revisoes")
    public ResponseEntity<List<RevisaoPendenteDTO>> listarRevisoes() {
        return ResponseEntity.ok(oficinaService.listarRevisoesPendentes());
    }

    @GetMapping("/mecanicos")
    public ResponseEntity<List<MecanicoOptionDTO>> listarMecanicos() {
        return ResponseEntity.ok(oficinaService.listarMecanicos());
    }

    // ---- Cliente Rápido da Oficina ----

    @PostMapping("/clientes/rapido")
    public ResponseEntity<ClienteResumoOficinaDTO> cadastrarClienteRapido(
            @RequestBody ClienteRapidoOficinaRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(oficinaService.cadastrarClienteRapido(request));
    }

    // ---- Veículos / Garagem ----

    @GetMapping("/veiculos")
    public ResponseEntity<List<VeiculoDTO>> listarVeiculos(
            @RequestParam(required = false) String busca,
            @RequestParam(required = false) Boolean ativo
    ) {
        return ResponseEntity.ok(oficinaService.listarVeiculos(busca, ativo));
    }

    @GetMapping("/veiculos/cliente/{clienteId}")
    public ResponseEntity<List<VeiculoDTO>> listarVeiculosCliente(@PathVariable Long clienteId) {
        return ResponseEntity.ok(oficinaService.listarVeiculosPorCliente(clienteId));
    }

    @GetMapping("/veiculos/{veiculoId}/ordens")
    public ResponseEntity<List<OrdemServicoResumoDTO>> historicoVeiculo(@PathVariable Long veiculoId) {
        return ResponseEntity.ok(oficinaService.listarHistoricoVeiculo(veiculoId));
    }

    @PostMapping("/veiculos")
    public ResponseEntity<VeiculoDTO> criarVeiculo(@RequestBody VeiculoRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(oficinaService.criarVeiculo(request));
    }

    @PutMapping("/veiculos/{id}")
    public ResponseEntity<VeiculoDTO> atualizarVeiculo(@PathVariable Long id, @RequestBody VeiculoRequest request) {
        return ResponseEntity.ok(oficinaService.atualizarVeiculo(id, request));
    }

    // ---- Catálogo de Serviços ----

    @GetMapping("/servicos")
    public ResponseEntity<List<ServicoCatalogoDTO>> listarServicos(
            @RequestParam(required = false) String busca,
            @RequestParam(required = false) String categoria,
            @RequestParam(required = false) Boolean ativo
    ) {
        return ResponseEntity.ok(oficinaService.listarServicos(busca, categoria, ativo));
    }

    @PostMapping("/servicos")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ServicoCatalogoDTO> criarServico(@RequestBody ServicoCatalogoRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(oficinaService.criarServico(request));
    }

    @PutMapping("/servicos/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ServicoCatalogoDTO> atualizarServico(@PathVariable Long id, @RequestBody ServicoCatalogoRequest request) {
        return ResponseEntity.ok(oficinaService.atualizarServico(id, request));
    }

    @DeleteMapping("/servicos/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> excluirServico(@PathVariable Long id) {
        oficinaService.excluirServico(id);
        return ResponseEntity.noContent().build();
    }

    // ---- Ordens de Serviço & Orçamentos ----

    @GetMapping("/ordens")
    public ResponseEntity<List<OrdemServicoResumoDTO>> listarOrdens(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) Long mecanicoId,
            @RequestParam(required = false) String statusPagamento,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataInicio,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataFim,
            @RequestParam(required = false) String busca
    ) {
        return ResponseEntity.ok(oficinaService.listarOrdens(status, mecanicoId, statusPagamento, dataInicio, dataFim, busca));
    }

    @GetMapping("/ordens/{id}")
    public ResponseEntity<OrdemServicoDetalheDTO> obterDetalhe(@PathVariable Long id) {
        return ResponseEntity.ok(oficinaService.obterDetalhe(id));
    }

    @PostMapping("/ordens")
    public ResponseEntity<OrdemServicoDetalheDTO> criarOrdem(
            @RequestBody OrdemServicoRequest request,
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(oficinaService.criarOrdem(request, operador != null ? operador.getId() : null));
    }

    @PutMapping("/ordens/{id}")
    public ResponseEntity<OrdemServicoDetalheDTO> atualizarOrdem(
            @PathVariable Long id,
            @RequestBody OrdemServicoRequest request,
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        return ResponseEntity.ok(oficinaService.atualizarOrdem(id, request, operador != null ? operador.getId() : null));
    }

    @PatchMapping("/ordens/{id}/status")
    public ResponseEntity<OrdemServicoDetalheDTO> alterarStatus(
            @PathVariable Long id,
            @RequestBody AlterarStatusOsRequest request,
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        return ResponseEntity.ok(oficinaService.alterarStatus(id, request, operador != null ? operador.getId() : null));
    }

    @DeleteMapping("/ordens/{id}")
    public ResponseEntity<Void> excluirOrdem(
            @PathVariable Long id,
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        oficinaService.excluirOrdem(id, operador != null ? operador.getId() : null);
        return ResponseEntity.noContent().build();
    }

    // ---- Fotos da OS ----

    @PostMapping("/ordens/{id}/fotos")
    public ResponseEntity<OrdemServicoDetalheDTO> adicionarFoto(
            @PathVariable Long id,
            @RequestBody AdicionarFotoOsRequest request,
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(oficinaService.adicionarFoto(id, request, operador != null ? operador.getId() : null));
    }

    @DeleteMapping("/ordens/{id}/fotos/{fotoId}")
    public ResponseEntity<OrdemServicoDetalheDTO> removerFoto(
            @PathVariable Long id,
            @PathVariable Long fotoId,
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        return ResponseEntity.ok(oficinaService.removerFoto(id, fotoId, operador != null ? operador.getId() : null));
    }

    // ---- Pagamento Dual (Direto na OS OU Envio/Recebimento no PDV) ----

    @PostMapping("/ordens/{id}/receber")
    public ResponseEntity<OrdemServicoDetalheDTO> finalizarEReceber(
            @PathVariable Long id,
            @RequestBody ReceberOsRequest request,
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        return ResponseEntity.ok(oficinaService.finalizarEReceberNaOs(id, request, operador != null ? operador.getId() : null));
    }

    @PostMapping("/ordens/{id}/enviar-pdv")
    public ResponseEntity<OrdemServicoDetalheDTO> enviarParaPdv(
            @PathVariable Long id,
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        return ResponseEntity.ok(oficinaService.enviarParaPdv(id, operador != null ? operador.getId() : null));
    }

    @GetMapping("/pdv-pendentes")
    public ResponseEntity<List<OrdemServicoResumoDTO>> listarPendentesPdv() {
        return ResponseEntity.ok(oficinaService.listarPendentesPdv());
    }

    @PostMapping("/ordens/{id}/receber-pdv")
    public ResponseEntity<OrdemServicoDetalheDTO> receberNoPdv(
            @PathVariable Long id,
            @RequestBody ReceberOsRequest request,
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        return ResponseEntity.ok(oficinaService.receberOsNoPdv(id, request, operador.getId()));
    }

    // ---- Relatórios & Exportação (ADMIN) ----

    @GetMapping("/relatorios")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<OficinaRelatorioDTO> obterRelatorio(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataInicio,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataFim,
            @RequestParam(required = false) Long mecanicoId,
            @RequestParam(required = false) String status
    ) {
        return ResponseEntity.ok(oficinaService.obterRelatorio(dataInicio, dataFim, mecanicoId, status));
    }

    @GetMapping("/exportar")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<byte[]> exportar(
            @RequestParam(defaultValue = "xlsx") String formato,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataInicio,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataFim,
            @RequestParam(required = false) Long mecanicoId,
            @RequestParam(required = false) String status
    ) {
        AdminExportService.ExportFile file = oficinaService.exportarPlanilha(formato, dataInicio, dataFim, mecanicoId, status);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + file.filename() + "\"")
                .contentType(MediaType.parseMediaType(file.contentType()))
                .contentLength(file.bytes().length)
                .body(file.bytes());
    }
}
