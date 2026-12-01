package guinacar.guinacarautomotive.dto.frete;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;

import java.util.List;

public record CotacaoFreteRequest(
        @NotBlank(message = "Informe o CEP de destino") String cepDestino,
        @NotEmpty(message = "Informe ao menos um item para cotar o frete") List<ItemFreteRequest> itens
) {
    public record ItemFreteRequest(
            @NotBlank(message = "Identificador do produto obrigatório") String produtoSlug,
            Integer quantidade
    ) {}
}
