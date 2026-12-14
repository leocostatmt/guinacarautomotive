package guinacar.guinacarautomotive.dto.pdv;

import guinacar.guinacarautomotive.dto.produto.CompatibilidadeDTO;
import guinacar.guinacarautomotive.dto.produto.ProdutoSpecDTO;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record PdvEstoqueDetalheResponse(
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
        BigDecimal precoCusto,
        String localizacaoEstoque,
        String description,
        Integer stock,
        boolean active,
        String disponibilidade,
        String image,
        List<String> images,
        BigDecimal pesoKg,
        Integer alturaCm,
        Integer larguraCm,
        Integer comprimentoCm,
        BigDecimal lucroUnitario,
        BigDecimal margemLucroPercentual,
        BigDecimal markupPercentual,
        List<ProdutoSpecDTO> specs,
        List<CompatibilidadeDTO> compatibilidades,
        LocalDateTime atualizadoEm
) {
}
