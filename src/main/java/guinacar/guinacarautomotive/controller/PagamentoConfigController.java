package guinacar.guinacarautomotive.controller;

import guinacar.guinacarautomotive.dto.pagamento.PagamentoConfigResponse;
import guinacar.guinacarautomotive.service.MercadoPagoService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/pagamentos")
public class PagamentoConfigController {

    private final MercadoPagoService mercadoPagoService;

    public PagamentoConfigController(MercadoPagoService mercadoPagoService) {
        this.mercadoPagoService = mercadoPagoService;
    }

    @GetMapping("/config")
    public ResponseEntity<PagamentoConfigResponse> obterConfiguracaoPublica() {
        return ResponseEntity.ok(mercadoPagoService.obterConfigPublica());
    }
}
