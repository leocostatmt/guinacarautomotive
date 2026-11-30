package guinacar.guinacarautomotive.dto.marketing;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record ValidarCupomRequest(
        @NotBlank(message = "Informe o código do cupom") String codigo,
        @NotNull(message = "Informe o subtotal dos produtos") BigDecimal subtotal
) {
}
