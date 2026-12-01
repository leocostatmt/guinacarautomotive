package guinacar.guinacarautomotive.dto.pagamento;

public record PagamentoConfigResponse(
        String gateway,
        String publicKey,
        boolean mercadoPagoAtivo,
        boolean allowSimulatedConfirmation
) {
}
