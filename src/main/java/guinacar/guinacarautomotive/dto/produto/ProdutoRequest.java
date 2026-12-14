package guinacar.guinacarautomotive.dto.produto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.util.List;

/** Corpo enviado pelo Admin ao criar ou editar um anúncio de produto. */
public record ProdutoRequest(
        String slug,
        @NotBlank(message = "O nome é obrigatório") String name,
        @NotBlank(message = "O fabricante é obrigatório") String manufacturer,
        String sku,
        String codigoBarras,
        String ncm,
        String cest,
        String cfop,
        String csosn,
        String origem,
        String unidadeComercial,
        BigDecimal precoCusto,
        String localizacaoEstoque,
        String description,

        @NotNull(message = "O preço é obrigatório")
        @DecimalMin(value = "0.01", message = "O preço deve ser maior que zero")
        BigDecimal price,

        @NotNull(message = "O estoque é obrigatório")
        @Min(value = 0, message = "O estoque não pode ser negativo")
        Integer stock,

        @DecimalMin(value = "0.05", message = "O peso mínimo é 0,05 kg")
        BigDecimal pesoKg,

        @Min(value = 1, message = "Altura mínima de 1 cm")
        Integer alturaCm,

        @Min(value = 1, message = "Largura mínima de 1 cm")
        Integer larguraCm,

        @Min(value = 1, message = "Comprimento mínimo de 1 cm")
        Integer comprimentoCm,

        Boolean active,
        String image,
        List<String> images,

        @NotNull(message = "A categoria é obrigatória") Long categoryId,
        Long fornecedorId,

        @Valid List<ProdutoSpecDTO> specs,
        @Valid List<CompatibilidadeRequest> compatibilidades
) {
}
