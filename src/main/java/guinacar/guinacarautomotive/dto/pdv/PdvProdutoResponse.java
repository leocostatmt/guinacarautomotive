package guinacar.guinacarautomotive.dto.pdv;

import java.math.BigDecimal;

public record PdvProdutoResponse(
        Long id,
        String slug,
        String sku,
        String codigoBarras,
        String ncm,
        String cest,
        String cfop,
        String csosn,
        String origem,
        String unidadeComercial,
        String name,
        String manufacturer,
        String categoryName,
        String fornecedorNome,
        BigDecimal price,
        BigDecimal originalPrice,
        Integer discountPercent,
        String promoBadge,
        Integer stock,
        String image,
        BigDecimal precoCusto,
        String localizacaoEstoque,
        boolean exactMatch
) {
}
