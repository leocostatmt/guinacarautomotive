package guinacar.guinacarautomotive.dto.frete;

import java.math.BigDecimal;

public record OpcaoFreteResponse(
        String id,
        String codigoServico,
        String nome,
        String transportadora,
        String logoUrl,
        BigDecimal valor,
        Integer prazoDiasUteis,
        String prazoTexto,
        String tipoEntrega,
        boolean simulado
) {
}
