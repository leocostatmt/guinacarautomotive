package guinacar.guinacarautomotive.dto.historico;

import java.time.LocalDateTime;

public record HistoricoBuscaResponse(
        Long id,
        String termo,
        String categoriaSlug,
        String montadoraSlug,
        Integer resultadosCount,
        LocalDateTime buscadoEm
) {
}
