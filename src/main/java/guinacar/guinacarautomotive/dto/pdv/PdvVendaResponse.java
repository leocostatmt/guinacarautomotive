package guinacar.guinacarautomotive.dto.pdv;

import guinacar.guinacarautomotive.dto.pedido.ItemPedidoResponse;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record PdvVendaResponse(
        Long id,
        String numeroCupom,
        String status,
        String canalVenda,
        Long sessaoCaixaId,
        String vendedorNome,
        Long clienteId,
        String clienteNome,
        String cpfNota,
        String formaPagamento,
        String detalhesPagamento,
        BigDecimal subtotal,
        BigDecimal desconto,
        BigDecimal total,
        BigDecimal valorRecebido,
        BigDecimal troco,
        String observacao,
        String motivoCancelamento,
        LocalDateTime criadoEm,
        LocalDateTime canceladoEm,
        List<ItemPedidoResponse> itens
) {
}
