package guinacar.guinacarautomotive.dto.produto;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record ProdutoDTO(
        Long id,
        String slug,
        String name,
        String manufacturer,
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
        BigDecimal price,
        BigDecimal originalPrice,
        Integer discountPercent,
        String promoBadge,
        String promoName,
        LocalDateTime promoEndsAt,
        boolean promoClubeExclusiva,
        BigDecimal clubePrice,
        Integer clubeDiscountPercent,
        Integer stock,
        BigDecimal pesoKg,
        Integer alturaCm,
        Integer larguraCm,
        Integer comprimentoCm,
        boolean active,
        String image,
        List<String> images,
        CategoriaResumoDTO category,
        FornecedorResumoDTO fornecedor,
        List<ProdutoSpecDTO> specs,
        List<CompatibilidadeDTO> compatibilidades,
        LocalDateTime createdAt
) {
}
