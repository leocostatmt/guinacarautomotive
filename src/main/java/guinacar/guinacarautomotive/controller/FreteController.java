package guinacar.guinacarautomotive.controller;

import guinacar.guinacarautomotive.dto.frete.CotacaoFreteRequest;
import guinacar.guinacarautomotive.dto.frete.OpcaoFreteResponse;
import guinacar.guinacarautomotive.service.MelhorEnvioService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/frete")
public class FreteController {

    private final MelhorEnvioService melhorEnvioService;

    public FreteController(MelhorEnvioService melhorEnvioService) {
        this.melhorEnvioService = melhorEnvioService;
    }

    @PostMapping("/cotar")
    public ResponseEntity<List<OpcaoFreteResponse>> cotar(@Valid @RequestBody CotacaoFreteRequest request) {
        return ResponseEntity.ok(melhorEnvioService.cotarFrete(request));
    }
}
