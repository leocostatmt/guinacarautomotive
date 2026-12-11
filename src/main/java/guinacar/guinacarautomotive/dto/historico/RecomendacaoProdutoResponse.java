package guinacar.guinacarautomotive.dto.historico;

import guinacar.guinacarautomotive.dto.produto.ProdutoDTO;

public record RecomendacaoProdutoResponse(
        ProdutoDTO produto,
        String motivo,
        String origem,
        int relevancia
) {
}
