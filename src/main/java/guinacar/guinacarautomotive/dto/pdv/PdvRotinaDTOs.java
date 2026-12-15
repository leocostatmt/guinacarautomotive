package guinacar.guinacarautomotive.dto.pdv;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public final class PdvRotinaDTOs {

    private PdvRotinaDTOs() {
    }

    public record AbrirDiaRequest(String observacao) {}

    public record ReduzirDiaRequest(LocalDate data, String observacao) {}

    public record DiaOperacionalResponse(
            Long id,
            LocalDate dataOperacional,
            String status, // NAO_ABERTO | ABERTO | REDUZIDO
            String abertoPorNome,
            LocalDateTime abertoEm,
            String observacaoAbertura,
            String reduzidoPorNome,
            LocalDateTime reduzidoEm,
            String codigoReducao,
            String observacaoReducao,
            int caixasAbertosNoDia,
            int caixasFechadosNoDia,
            int quantidadeVendas,
            int quantidadeCancelamentos,
            int quantidadeDevolucoes,
            int quantidadeNotasEmitidas,
            BigDecimal totalVendasBruto,
            BigDecimal totalDescontos,
            BigDecimal totalLiquido,
            BigDecimal totalDinheiro,
            BigDecimal totalPix,
            BigDecimal totalDebito,
            BigDecimal totalCredito,
            BigDecimal totalSangrias,
            BigDecimal totalSuprimentos,
            BigDecimal totalDiferencaCaixas,
            List<LocalDate> diasAnterioresPendentes
    ) {}

    public record ConsistenciaItem(
            String codigo,
            String titulo,
            String status, // OK | ATENCAO | DIVERGENCIA
            String valorEsperado,
            String valorRegistrado,
            String diferenca,
            String detalhes
    ) {}

    public record TurnoOperadorDia(
            Long sessaoCaixaId,
            Long operadorId,
            String operadorNome,
            String operadorRole,
            LocalDateTime entradaEm,
            LocalDateTime saidaEm,
            String status,
            int quantidadeVendas,
            int quantidadeCancelamentos,
            BigDecimal totalVendidoBruto,
            BigDecimal saldoInicial,
            BigDecimal saldoEsperadoDinheiro,
            BigDecimal saldoConferidoFechamento,
            BigDecimal diferencaFechamento
    ) {}

    public record PdvConsistenciaDiaResponse(
            LocalDate data,
            DiaOperacionalResponse diaOperacional,
            String statusGeralConsistencia, // CONSISTENTE | ATENCAO | DIVERGENCIA
            int totalOk,
            int totalAlertas,
            int totalDivergencias,
            List<ConsistenciaItem> consistencias,
            List<TurnoOperadorDia> turnosOperadores,
            List<PdvAuditLogResponse> logsDoDia,
            List<DiaOperacionalResponse> historicoDias
    ) {}
}
