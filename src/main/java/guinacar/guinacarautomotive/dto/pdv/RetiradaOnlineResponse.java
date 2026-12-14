package guinacar.guinacarautomotive.dto.pdv;

import guinacar.guinacarautomotive.dto.pedido.ItemPedidoResponse;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record RetiradaOnlineResponse(
        Long id,
        String status,
        String clienteNome,
        String clienteEmail,
        String clienteCpf,
        String clienteTelefone,
        BigDecimal total,
        String formaPagamento,
        LocalDateTime criadoEm,
        List<ItemPedidoResponse> itens
) {
}
