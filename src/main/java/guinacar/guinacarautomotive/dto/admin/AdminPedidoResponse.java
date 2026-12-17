package guinacar.guinacarautomotive.dto.admin;

import guinacar.guinacarautomotive.dto.pedido.EntregaResponse;
import guinacar.guinacarautomotive.dto.pedido.ItemPedidoResponse;
import guinacar.guinacarautomotive.dto.pedido.PagamentoResponse;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record AdminPedidoResponse(
        Long id,
        Long clienteId,
        String clienteNome,
        String clienteEmail,
        String clienteTelefone,
        String status,
        String canalVenda,
        String terminalCodigo,
        String vendedorNome,
        String numeroCupomFiscal,
        String detalhesPagamentoPdv,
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
        List<ItemPedidoResponse> itens
) {
}
