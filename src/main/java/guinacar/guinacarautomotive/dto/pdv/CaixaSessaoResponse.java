package guinacar.guinacarautomotive.dto.pdv;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record CaixaSessaoResponse(
        Long id,
        String terminalCodigo,
        Long operadorId,
        String operadorNome,
        String status,
        BigDecimal saldoInicial,
        BigDecimal totalVendasDinheiro,
        BigDecimal totalVendasPix,
        BigDecimal totalVendasDebito,
        BigDecimal totalVendasCredito,
        BigDecimal totalVendidoBruto,
        BigDecimal totalSuprimentos,
        BigDecimal totalSangrias,
        BigDecimal totalEstornosDinheiro,
        BigDecimal saldoEsperadoDinheiro,
        BigDecimal saldoInformadoFechamento,
        BigDecimal diferencaFechamento,
        Integer quantidadeVendas,
        Integer quantidadeCancelamentos,
        String observacaoAbertura,
        String observacaoFechamento,
        String motivoFechamento,
        LocalDateTime abertoEm,
        LocalDateTime fechadoEm,
        String fechadoPorNome,
        List<CaixaMovimentacaoResponse> movimentacoes
) {
    public record CaixaMovimentacaoResponse(
            Long id,
            String tipo,
            BigDecimal valor,
            String motivo,
            String operadorNome,
            LocalDateTime criadoEm
    ) {}
}
