package guinacar.guinacarautomotive.controller;

import guinacar.guinacarautomotive.service.MelhorEnvioService;
import guinacar.guinacarautomotive.service.MercadoPagoService;
import org.springframework.boot.json.JsonParserFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/webhooks")
public class WebhookController {

    private final MercadoPagoService mercadoPagoService;
    private final MelhorEnvioService melhorEnvioService;

    public WebhookController(
            MercadoPagoService mercadoPagoService,
            MelhorEnvioService melhorEnvioService
    ) {
        this.mercadoPagoService = mercadoPagoService;
        this.melhorEnvioService = melhorEnvioService;
    }

    @PostMapping("/mercadopago")
    public ResponseEntity<Map<String, String>> webhookMercadoPago(
            @RequestHeader(value = "x-signature", required = false) String xSignature,
            @RequestHeader(value = "x-request-id", required = false) String xRequestId,
            @RequestParam(value = "data.id", required = false) String queryDataId,
            @RequestParam(value = "id", required = false) String queryId,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        String dataId = queryDataId != null ? queryDataId : queryId;
        if ((dataId == null || dataId.isBlank()) && body != null) {
            Object dataObj = body.get("data");
            if (dataObj instanceof Map<?, ?> dataMap && dataMap.get("id") != null) {
                dataId = String.valueOf(dataMap.get("id"));
            } else if (body.get("id") != null) {
                dataId = String.valueOf(body.get("id"));
            }
        }

        mercadoPagoService.processarWebhook(xSignature, xRequestId, dataId);
        return ResponseEntity.ok(Map.of("received", "true"));
    }

    @PostMapping("/melhorenvio")
    public ResponseEntity<Map<String, String>> webhookMelhorEnvio(
            @RequestHeader(value = "x-me-signature", required = false) String signature,
            @RequestBody(required = false) String rawBody
    ) {
        Map<String, Object> payload = null;
        if (rawBody != null && !rawBody.isBlank()) {
            payload = JsonParserFactory.getJsonParser().parseMap(rawBody);
        }
        melhorEnvioService.processarWebhook(signature, rawBody, payload);
        return ResponseEntity.ok(Map.of("received", "true"));
    }
}
