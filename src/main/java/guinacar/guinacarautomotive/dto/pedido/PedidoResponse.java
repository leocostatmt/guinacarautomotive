package guinacar.guinacarautomotive.dto.pedido;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record PedidoResponse(
        Long id,
        String status,
        BigDecimal subtotal,
        BigDecimal frete,
        BigDecimal desconto,
        String cupomCodigo,
        BigDecimal descontoCupom,
        BigDecimal total,
        String codigoRastreio,
        String transportadora,
        LocalDateTime enviadoEm,
        LocalDateTime entregueEm,
        LocalDateTime criadoEm,
        String motivoCancelamento,
        String observacaoCancelamento,
        String canceladoPor,
        LocalDateTime canceladoEm,
        LocalDateTime devolucaoSolicitadaEm,
        String respostaDevolucao,
        EntregaResponse entrega,
        PagamentoResponse pagamento,
        List<ItemPedidoResponse> itens,
        List<PedidoEventoResponse> eventos
) {
}
