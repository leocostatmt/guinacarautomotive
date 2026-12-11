package guinacar.guinacarautomotive.dto.historico;

public record RegistrarBuscaRequest(
        String termo,
        String categoriaSlug,
        String montadoraSlug,
        Integer resultadosCount
) {
}
