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
        String name,
        String manufacturer,
        String categoryName,
        BigDecimal price,
        BigDecimal originalPrice,
        Integer discountPercent,
        String promoBadge,
        BigDecimal precoCusto,
        Integer stock,
        boolean active,
        String disponibilidade,
        String image,
        List<ProdutoSpecDTO> specs,
        List<CompatibilidadeDTO> compatibilidades,
        LocalDateTime atualizadoEm
) {
}
