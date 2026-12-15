package guinacar.guinacarautomotive.dto.marketing;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record CupomResponse(
        Long id,
        String codigo,
        String descricao,
        String tipoDesconto,
        BigDecimal valorDesconto,
        BigDecimal valorMinimoPedido,
        BigDecimal descontoMaximo,
        Integer limiteUso,
        Integer usosAtuais,
        LocalDateTime dataInicio,
        LocalDateTime dataFim,
        boolean ativo,
        boolean exclusivoClube,
        String statusVigencia,
        LocalDateTime criadoEm
) {
}
