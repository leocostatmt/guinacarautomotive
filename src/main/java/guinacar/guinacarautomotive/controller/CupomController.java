package guinacar.guinacarautomotive.controller;

import guinacar.guinacarautomotive.dto.marketing.CupomValidacaoResponse;
import guinacar.guinacarautomotive.dto.marketing.ValidarCupomRequest;
import guinacar.guinacarautomotive.service.CupomService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/cupons")
public class CupomController {

    private final CupomService cupomService;

    public CupomController(CupomService cupomService) {
        this.cupomService = cupomService;
    }

    @PostMapping("/validar")
    public ResponseEntity<CupomValidacaoResponse> validar(@Valid @RequestBody ValidarCupomRequest request) {
        return ResponseEntity.ok(cupomService.validar(request.codigo(), request.subtotal()));
    }
}
