package guinacar.guinacarautomotive.dto.marketing;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record PromocaoRequest(
        @NotBlank(message = "Informe o nome da promoção") String nome,
        String badge,
        @NotBlank(message = "Informe o tipo de desconto") String tipoDesconto,

        @NotNull(message = "Informe o valor do desconto")
        @DecimalMin(value = "0.01", message = "O desconto deve ser maior que zero")
        BigDecimal valorDesconto,

        LocalDateTime dataInicio,
        LocalDateTime dataFim,
        Boolean ativa,
        Boolean exclusivaClube,
        String mensagemEmail,
        Boolean enviarEmailAoSalvar,

        @NotEmpty(message = "Selecione ao menos um produto para a promoção")
        List<Long> produtoIds
) {
}
