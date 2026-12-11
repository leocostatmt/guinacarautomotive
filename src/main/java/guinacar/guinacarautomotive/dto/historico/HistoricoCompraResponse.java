package guinacar.guinacarautomotive.dto.historico;

import guinacar.guinacarautomotive.dto.produto.ProdutoDTO;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record HistoricoCompraResponse(
        String produtoSlug,
        String nome,
        String imagem,
        BigDecimal ultimoPrecoPago,
        Integer quantidadeTotal,
        Integer vezesComprado,
        Long ultimoPedidoId,
        String ultimoPedidoStatus,
        LocalDateTime ultimaCompraEm,
        ProdutoDTO produtoAtual
) {
}
