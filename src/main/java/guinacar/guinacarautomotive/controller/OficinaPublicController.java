package guinacar.guinacarautomotive.controller;

import guinacar.guinacarautomotive.dto.oficina.OficinaDTOs.AprovarOsPublicaRequest;
import guinacar.guinacarautomotive.dto.oficina.OficinaDTOs.OrdemServicoPublicaDTO;
import guinacar.guinacarautomotive.service.OficinaService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/**
 * Endpoints públicos (protegidos por token criptográfico opaco de 32 hex + rate limit)
 * para o proprietário do veículo acompanhar sua Ordem de Serviço em tempo real,
 * conferir o Laudo Multipontos (Semáforo), ver fotos e aprovar o orçamento online.
 */
@RestController
@RequestMapping("/api/public/oficina/os")
public class OficinaPublicController {

    private final OficinaService oficinaService;

    public OficinaPublicController(OficinaService oficinaService) {
        this.oficinaService = oficinaService;
    }

    @GetMapping("/{token}")
    public ResponseEntity<OrdemServicoPublicaDTO> acompanhar(@PathVariable String token) {
        return ResponseEntity.ok(oficinaService.obterOsPublica(token));
    }

    @PostMapping("/{token}/aprovar")
    public ResponseEntity<OrdemServicoPublicaDTO> aprovarOnline(
            @PathVariable String token,
            @RequestBody(required = false) AprovarOsPublicaRequest request
    ) {
        return ResponseEntity.ok(oficinaService.aprovarOsPublica(token, request));
    }
}
