package guinacar.guinacarautomotive.dto.pdv;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record OrcamentoPdvResponse(
        Long id,
        String codigo,
        String status,
        String operadorNome,
        Long clienteId,
        String clienteNome,
        String clienteTelefone,
        String cpfNota,
        BigDecimal subtotal,
        BigDecimal desconto,
        BigDecimal total,
        String observacao,
        Long pedidoConvertidoId,
        LocalDateTime validoAte,
        LocalDateTime criadoEm,
        List<ItemOrcamentoDTO> itens
) {
    public record ItemOrcamentoDTO(
            Long id,
            Long produtoId,
            String produtoSlug,
            String nome,
            String imagem,
            Integer quantidade,
            BigDecimal precoUnitario,
            BigDecimal descontoItem
    ) {}
}
