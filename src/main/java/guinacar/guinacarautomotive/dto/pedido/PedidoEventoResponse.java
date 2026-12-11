package guinacar.guinacarautomotive.dto.pedido;

import java.time.LocalDateTime;

public record PedidoEventoResponse(
        Long id,
        String status,
        String titulo,
        String descricao,
        LocalDateTime criadoEm
) {
}
