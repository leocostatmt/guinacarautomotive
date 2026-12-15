package guinacar.guinacarautomotive.dto.marketing;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record CupomRequest(
        @NotBlank(message = "Informe o código do cupom") String codigo,
        String descricao,
        @NotBlank(message = "Informe o tipo de desconto") String tipoDesconto,

        @NotNull(message = "Informe o valor do desconto")
        @DecimalMin(value = "0.01", message = "O desconto deve ser maior que zero")
        BigDecimal valorDesconto,

        BigDecimal valorMinimoPedido,
        BigDecimal descontoMaximo,
        Integer limiteUso,
        LocalDateTime dataInicio,
        LocalDateTime dataFim,
        Boolean ativo,
        Boolean exclusivoClube
) {
}
