package guinacar.guinacarautomotive.controller;

import guinacar.guinacarautomotive.dto.common.PageResponse;
import guinacar.guinacarautomotive.dto.fiscal.FiscalDTOs.AuditoriaCatalogoFiscalResponse;
import guinacar.guinacarautomotive.dto.fiscal.FiscalDTOs.CorrigirDestinatarioRequest;
import guinacar.guinacarautomotive.dto.fiscal.FiscalDTOs.CorrigirProdutoFiscalRequest;
import guinacar.guinacarautomotive.dto.fiscal.FiscalDTOs.FiscalPreValidacaoResponse;
import guinacar.guinacarautomotive.dto.fiscal.FiscalDTOs.InutilizarNumeracaoRequest;
import guinacar.guinacarautomotive.dto.fiscal.FiscalDTOs.MonitorFiscalResponse;
import guinacar.guinacarautomotive.dto.fiscal.FiscalDTOs.NotaFiscalEventoDTO;
import guinacar.guinacarautomotive.dto.fiscal.FiscalDTOs.NotaFiscalInutilizacaoDTO;
import guinacar.guinacarautomotive.dto.fiscal.FiscalDTOs.ProdutoAuditoriaFiscalDTO;
import guinacar.guinacarautomotive.dto.fiscal.FiscalDTOs.VendaPendenteNotaDTO;
import guinacar.guinacarautomotive.dto.fiscal.NotaFiscalDTO;
import guinacar.guinacarautomotive.security.UserDetailsImpl;
import guinacar.guinacarautomotive.service.NotaFiscalService;
import guinacar.guinacarautomotive.service.NotaFiscalService.XmlDownloadFile;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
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
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin/notas-fiscais")
public class NotaFiscalController {

    private final NotaFiscalService notaFiscalService;

    public NotaFiscalController(NotaFiscalService notaFiscalService) {
        this.notaFiscalService = notaFiscalService;
    }

    @GetMapping("/status-integracao")
    @PreAuthorize("hasAnyRole('ADMIN', 'FUNCIONARIO')")
    public ResponseEntity<Map<String, Object>> obterStatusIntegracao() {
        return ResponseEntity.ok(notaFiscalService.obterStatusIntegracao());
    }

    @GetMapping("/monitor")
    @PreAuthorize("hasAnyRole('ADMIN', 'FUNCIONARIO')")
    public ResponseEntity<MonitorFiscalResponse> obterMonitorFiscal() {
        return ResponseEntity.ok(notaFiscalService.obterMonitorFiscal());
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'FUNCIONARIO')")
    public ResponseEntity<PageResponse<NotaFiscalDTO>> listar(
            @RequestParam(required = false) String modelo,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String busca,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return ResponseEntity.ok(notaFiscalService.listarAdmin(modelo, status, busca, page, size));
    }

    @GetMapping("/pedido/{pedidoId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'FUNCIONARIO')")
    public ResponseEntity<List<NotaFiscalDTO>> listarPorPedido(@PathVariable("pedidoId") Long pedidoId) {
        return ResponseEntity.ok(notaFiscalService.listarPorPedido(pedidoId));
    }

    @GetMapping("/{id}/eventos")
    @PreAuthorize("hasAnyRole('ADMIN', 'FUNCIONARIO')")
    public ResponseEntity<List<NotaFiscalEventoDTO>> listarEventosNota(@PathVariable("id") Long id) {
        return ResponseEntity.ok(notaFiscalService.listarEventosNota(id));
    }

    @GetMapping("/pre-validar/{pedidoId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'FUNCIONARIO')")
    public ResponseEntity<FiscalPreValidacaoResponse> preValidarPedido(
            @PathVariable("pedidoId") Long pedidoId,
            @RequestParam(required = false) String modelo
    ) {
        return ResponseEntity.ok(notaFiscalService.preValidarPedido(pedidoId, modelo));
    }

    @GetMapping("/vendas-sem-nota")
    @PreAuthorize("hasAnyRole('ADMIN', 'FUNCIONARIO')")
    public ResponseEntity<List<VendaPendenteNotaDTO>> listarVendasSemNota(
            @RequestParam(required = false, defaultValue = "TODOS") String canal
    ) {
        return ResponseEntity.ok(notaFiscalService.listarVendasPendentesDeNota(canal));
    }

    @PostMapping("/emitir")
    @PreAuthorize("hasAnyRole('ADMIN', 'FUNCIONARIO')")
    public ResponseEntity<NotaFiscalDTO> emitir(
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        if (body == null || body.get("pedidoId") == null) {
            return ResponseEntity.badRequest().build();
        }
        Long pedidoId = Long.valueOf(String.valueOf(body.get("pedidoId")));
        String modelo = body.get("modelo") != null ? String.valueOf(body.get("modelo")) : null;
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(notaFiscalService.emitirNota(pedidoId, modelo, operador != null ? operador.getId() : null));
    }

    @PostMapping("/{id}/reemitir")
    @PreAuthorize("hasAnyRole('ADMIN', 'FUNCIONARIO')")
    public ResponseEntity<NotaFiscalDTO> reemitir(
            @PathVariable("id") Long id,
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        return ResponseEntity.ok(notaFiscalService.reemitirNota(id, operador != null ? operador.getId() : null));
    }

    @PostMapping("/{id}/consultar")
    @PreAuthorize("hasAnyRole('ADMIN', 'FUNCIONARIO')")
    public ResponseEntity<NotaFiscalDTO> consultar(@PathVariable("id") Long id) {
        return ResponseEntity.ok(notaFiscalService.consultarNota(id));
    }

    @PostMapping("/sincronizar-processando")
    @PreAuthorize("hasAnyRole('ADMIN', 'FUNCIONARIO')")
    public ResponseEntity<Map<String, Object>> sincronizarProcessando(
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        return ResponseEntity.ok(notaFiscalService.sincronizarNotasProcessando(operador != null ? operador.getId() : null));
    }

    @PostMapping("/{id}/cancelar")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<NotaFiscalDTO> cancelar(
            @PathVariable("id") Long id,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        String motivo = body != null ? body.get("motivo") : "";
        return ResponseEntity.ok(notaFiscalService.cancelarNota(id, motivo, operador != null ? operador.getId() : null));
    }

    // ---- Correção Rápida de Cadastro Fiscal pelo Painel ----

    @PatchMapping("/corrigir-produto/{produtoId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'FUNCIONARIO')")
    public ResponseEntity<ProdutoAuditoriaFiscalDTO> corrigirProduto(
            @PathVariable("produtoId") Long produtoId,
            @RequestBody CorrigirProdutoFiscalRequest request,
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        return ResponseEntity.ok(notaFiscalService.corrigirDadosFiscaisProduto(
                produtoId, request, operador != null ? operador.getId() : null));
    }

    @PatchMapping("/corrigir-pedido/{pedidoId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'FUNCIONARIO')")
    public ResponseEntity<FiscalPreValidacaoResponse> corrigirPedido(
            @PathVariable("pedidoId") Long pedidoId,
            @RequestBody CorrigirDestinatarioRequest request,
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        return ResponseEntity.ok(notaFiscalService.corrigirDestinatarioPedido(
                pedidoId, request, operador != null ? operador.getId() : null));
    }

    // ---- Saúde Fiscal do Catálogo ----

    @GetMapping("/auditoria-catalogo")
    @PreAuthorize("hasAnyRole('ADMIN', 'FUNCIONARIO')")
    public ResponseEntity<AuditoriaCatalogoFiscalResponse> auditarCatalogo(
            @RequestParam(defaultValue = "false") boolean somentePendencias
    ) {
        return ResponseEntity.ok(notaFiscalService.auditarCatalogoFiscal(somentePendencias));
    }

    @PostMapping("/auditoria-catalogo/corrigir-todos")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> corrigirCatalogoEmLote(
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        return ResponseEntity.ok(notaFiscalService.corrigirCatalogoFiscalEmLote(operador != null ? operador.getId() : null));
    }

    // ---- Inutilização de Numeração SEFAZ ----

    @GetMapping("/inutilizacoes")
    @PreAuthorize("hasAnyRole('ADMIN', 'FUNCIONARIO')")
    public ResponseEntity<List<NotaFiscalInutilizacaoDTO>> listarInutilizacoes() {
        return ResponseEntity.ok(notaFiscalService.listarInutilizacoes());
    }

    @PostMapping("/inutilizar")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<NotaFiscalInutilizacaoDTO> inutilizar(
            @RequestBody InutilizarNumeracaoRequest request,
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(notaFiscalService.inutilizarNumeracao(request, operador != null ? operador.getId() : null));
    }

    // ---- Download de XMLs (PostgreSQL) & Lote Contábil (.zip) ----

    @GetMapping("/{id}/xml")
    @PreAuthorize("hasAnyRole('ADMIN', 'FUNCIONARIO')")
    public ResponseEntity<byte[]> baixarXml(@PathVariable("id") Long id) {
        XmlDownloadFile file = notaFiscalService.baixarXmlNota(id);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + file.filename() + "\"")
                .contentType(MediaType.parseMediaType(file.contentType()))
                .contentLength(file.bytes().length)
                .body(file.bytes());
    }

    @GetMapping("/xml-lote")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<byte[]> exportarLoteXml(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate inicio,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fim,
            @RequestParam(required = false) String modelo
    ) {
        XmlDownloadFile file = notaFiscalService.exportarLoteXmlZip(inicio, fim, modelo);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + file.filename() + "\"")
                .contentType(MediaType.parseMediaType(file.contentType()))
                .contentLength(file.bytes().length)
                .body(file.bytes());
    }
}
