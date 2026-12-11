package guinacar.guinacarautomotive.dto.notificacao;

import java.util.List;

public record NotificacaoResumoResponse(
        long naoLidas,
        List<NotificacaoResponse> itens
) {
}
