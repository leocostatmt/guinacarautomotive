package guinacar.guinacarautomotive.controller;

import guinacar.guinacarautomotive.dto.common.PageResponse;
import guinacar.guinacarautomotive.dto.fiscal.NotaFiscalDTO;
import guinacar.guinacarautomotive.security.UserDetailsImpl;
import guinacar.guinacarautomotive.service.NotaFiscalService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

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

    @PostMapping("/{id}/consultar")
    @PreAuthorize("hasAnyRole('ADMIN', 'FUNCIONARIO')")
    public ResponseEntity<NotaFiscalDTO> consultar(@PathVariable("id") Long id) {
        return ResponseEntity.ok(notaFiscalService.consultarNota(id));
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
}
