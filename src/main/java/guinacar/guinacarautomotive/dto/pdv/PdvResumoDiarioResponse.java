package guinacar.guinacarautomotive.dto.pdv;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public record PdvResumoDiarioResponse(
        LocalDate dataInicio,
        LocalDate dataFim,
        String terminalFiltro,
        ResumoGeral resumo,
        List<ResumoPorTerminal> porTerminal,
        List<OperadorOpcao> operadoresFiltro,
        List<RelatorioOperador> porOperador,
        List<VendaDetalheLinha> vendas,
        List<CaixaSessaoResponse> caixas,
        List<FaixaHoraria> porHora,
        List<FormaPagamentoResumo> porFormaPagamento
) {
    public record ResumoPorTerminal(
            String terminalCodigo,
            String terminalNome,
            long quantidadeTurnos,
            long turnosAbertos,
            long quantidadeVendas,
            long quantidadeItensVendidos,
            long quantidadeCancelamentos,
            long quantidadeDevolucoes,
            BigDecimal totalBruto,
            BigDecimal totalDescontos,
            BigDecimal totalLiquido,
            BigDecimal ticketMedio,
            BigDecimal totalDinheiro,
            BigDecimal totalPix,
            BigDecimal totalDebito,
            BigDecimal totalCredito,
            long totalNotasEmitidas
    ) {}

    public record ItemVendaDetalhe(
            String produtoNome,
            String fabricante,
            int quantidade,
            BigDecimal precoUnitario,
            BigDecimal descontoItem,
            BigDecimal subtotal
    ) {}

    public record ResumoGeral(
            long quantidadeVendas,
            long quantidadeCancelamentos,
            long quantidadeDevolucoes,
            BigDecimal totalVendasBruto,
            BigDecimal totalDescontos,
            BigDecimal totalVendasLiquido,
            BigDecimal totalCancelado,
            BigDecimal totalDevolvido,
            BigDecimal ticketMedio,
            BigDecimal totalDinheiro,
            BigDecimal totalPix,
            BigDecimal totalDebito,
            BigDecimal totalCredito,
            BigDecimal totalSangrias,
            BigDecimal totalSuprimentos,
            long caixasAbertos,
            long caixasFechados,
            long totalCaixas,
            long totalNotasEmitidas
    ) {}

    public record OperadorOpcao(
            Long id,
            String nome,
            String role
    ) {}

    public record RelatorioOperador(
            Long operadorId,
            String operadorNome,
            String operadorEmail,
            String operadorRole,
            int sessoesCaixa,
            long quantidadeVendas,
            long quantidadeCancelamentos,
            long quantidadeDevolucoes,
            BigDecimal totalBruto,
            BigDecimal totalDescontos,
            BigDecimal totalLiquido,
            BigDecimal ticketMedio,
            BigDecimal totalDinheiro,
            BigDecimal totalPix,
            BigDecimal totalDebito,
            BigDecimal totalCredito,
            long totalNotasEmitidas,
            LocalDateTime primeiraVendaEm,
            LocalDateTime ultimaVendaEm
    ) {}

    public record VendaDetalheLinha(
            Long pedidoId,
            LocalDateTime dataHora,
            String hora,
            Long sessaoCaixaId,
            String terminalCodigo,
            String numeroCupom,
            Long notaId,
            String notaModelo,
            String notaNumero,
            String notaSerie,
            String notaStatus,
            String notaChaveAcesso,
            String notaDanfeUrl,
            Long operadorId,
            String operadorNome,
            String clienteNome,
            String clienteCpf,
            String observacao,
            int quantidadeItens,
            List<ItemVendaDetalhe> itens,
            String formaPagamento,
            String detalhesPagamento,
            BigDecimal subtotal,
            BigDecimal desconto,
            BigDecimal total,
            String status
    ) {}

    public record FaixaHoraria(
            String faixa,
            int horaInt,
            long quantidadeVendas,
            BigDecimal totalVendido,
            BigDecimal ticketMedio,
            BigDecimal percentualDia
    ) {}

    public record FormaPagamentoResumo(
            String forma,
            long quantidadeVendas,
            BigDecimal totalVendido,
            BigDecimal percentual
    ) {}
}
