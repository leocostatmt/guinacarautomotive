package guinacar.guinacarautomotive.controller;

import guinacar.guinacarautomotive.dto.marketing.CupomRequest;
import guinacar.guinacarautomotive.dto.marketing.CupomResponse;
import guinacar.guinacarautomotive.service.CupomService;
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
@RequestMapping("/api/admin/cupons")
@PreAuthorize("hasRole('ADMIN')")
public class AdminCupomController {

    private final CupomService cupomService;

    public AdminCupomController(CupomService cupomService) {
        this.cupomService = cupomService;
    }

    @GetMapping
    public ResponseEntity<List<CupomResponse>> listar() {
        return ResponseEntity.ok(cupomService.listarTodos());
    }

    @PostMapping
    public ResponseEntity<CupomResponse> criar(@Valid @RequestBody CupomRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(cupomService.criar(request));
    }

    @PutMapping("/{id}")
    public ResponseEntity<CupomResponse> atualizar(
            @PathVariable("id") Long id,
            @Valid @RequestBody CupomRequest request
    ) {
        return ResponseEntity.ok(cupomService.atualizar(id, request));
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<CupomResponse> alterarStatus(
            @PathVariable("id") Long id,
            @RequestBody Map<String, Boolean> body
    ) {
        boolean ativo = Boolean.TRUE.equals(body.get("ativo"));
        return ResponseEntity.ok(cupomService.alterarStatus(id, ativo));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> remover(@PathVariable("id") Long id) {
        cupomService.remover(id);
        return ResponseEntity.noContent().build();
    }
}
