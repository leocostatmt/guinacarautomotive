package guinacar.guinacarautomotive.dto.produto;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record ProdutoDTO(
        Long id,
        String slug,
        String name,
        String manufacturer,
        String description,
        BigDecimal price,
        BigDecimal originalPrice,
        Integer discountPercent,
        String promoBadge,
        String promoName,
        LocalDateTime promoEndsAt,
        Integer stock,
        boolean active,
        String image,
        List<String> images,
        CategoriaResumoDTO category,
        List<ProdutoSpecDTO> specs,
        List<CompatibilidadeDTO> compatibilidades,
        LocalDateTime createdAt
) {
}
