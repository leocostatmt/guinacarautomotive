package guinacar.guinacarautomotive.dto.pedido;

public record CancelarPedidoRequest(
        String motivo,
        String observacao
) {
}
