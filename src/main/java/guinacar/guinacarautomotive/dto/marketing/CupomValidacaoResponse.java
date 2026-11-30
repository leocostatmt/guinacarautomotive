package guinacar.guinacarautomotive.dto.marketing;

import java.math.BigDecimal;

public record CupomValidacaoResponse(
        String codigo,
        String descricao,
        String tipoDesconto,
        BigDecimal valorDesconto,
        BigDecimal descontoCalculado
) {
}
