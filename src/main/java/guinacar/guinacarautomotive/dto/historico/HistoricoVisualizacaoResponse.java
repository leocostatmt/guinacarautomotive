package guinacar.guinacarautomotive.dto.historico;

import guinacar.guinacarautomotive.dto.produto.ProdutoDTO;

import java.time.LocalDateTime;

public record HistoricoVisualizacaoResponse(
        Long id,
        ProdutoDTO produto,
        Integer visualizacoes,
        LocalDateTime visualizadoEm
) {
}
