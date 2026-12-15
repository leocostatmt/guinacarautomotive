package guinacar.guinacarautomotive.controller;

import guinacar.guinacarautomotive.dto.marketing.PromocaoRequest;
import guinacar.guinacarautomotive.dto.marketing.PromocaoResponse;
import guinacar.guinacarautomotive.service.PromocaoService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin/promocoes")
@PreAuthorize("hasRole('ADMIN')")
public class AdminPromocaoController {

    private final PromocaoService promocaoService;

    public AdminPromocaoController(PromocaoService promocaoService) {
        this.promocaoService = promocaoService;
    }

    @GetMapping
    public ResponseEntity<List<PromocaoResponse>> listar() {
        return ResponseEntity.ok(promocaoService.listarTodas());
    }

    @GetMapping("/clube/resumo")
    public ResponseEntity<PromocaoService.ResumoClubeResponse> resumoClube() {
        return ResponseEntity.ok(promocaoService.obterResumoClube());
    }

    @GetMapping("/{id}/preview-email")
    public ResponseEntity<PromocaoService.PreviewEmailPromocaoResponse> previewEmail(@PathVariable("id") Long id) {
        return ResponseEntity.ok(promocaoService.gerarPreviewEmail(id));
    }

    @PostMapping("/{id}/enviar-email")
    public ResponseEntity<PromocaoService.DisparoEmailPromocaoResponse> enviarEmailClube(@PathVariable("id") Long id) {
        return ResponseEntity.ok(promocaoService.dispararEmailClube(id));
    }

    @PostMapping
    public ResponseEntity<PromocaoResponse> criar(@Valid @RequestBody PromocaoRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(promocaoService.criar(request));
    }

    @PutMapping("/{id}")
    public ResponseEntity<PromocaoResponse> atualizar(
            @PathVariable("id") Long id,
            @Valid @RequestBody PromocaoRequest request
    ) {
        return ResponseEntity.ok(promocaoService.atualizar(id, request));
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<PromocaoResponse> alterarStatus(
            @PathVariable("id") Long id,
            @RequestBody Map<String, Boolean> body
    ) {
        boolean ativa = Boolean.TRUE.equals(body.get("ativa"));
        return ResponseEntity.ok(promocaoService.alterarStatus(id, ativa));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> remover(@PathVariable("id") Long id) {
        promocaoService.remover(id);
        return ResponseEntity.noContent().build();
    }
}
