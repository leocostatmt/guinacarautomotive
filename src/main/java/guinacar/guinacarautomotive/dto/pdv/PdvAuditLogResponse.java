package guinacar.guinacarautomotive.dto.pdv;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record PdvAuditLogResponse(
        Long id,
        Long sessaoCaixaId,
        String terminalCodigo,
        Long pedidoId,
        String operadorNome,
        String operadorRole,
        String acao,
        BigDecimal valor,
        String detalhes,
        LocalDateTime criadoEm
) {
}
