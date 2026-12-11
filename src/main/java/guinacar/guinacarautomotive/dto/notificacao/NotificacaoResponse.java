package guinacar.guinacarautomotive.dto.notificacao;

import java.time.LocalDateTime;

public record NotificacaoResponse(
        Long id,
        String tipo,
        String titulo,
        String mensagem,
        String linkUrl,
        String imagemUrl,
        String referenciaId,
        boolean lida,
        LocalDateTime criadaEm,
        LocalDateTime lidaEm
) {
}
