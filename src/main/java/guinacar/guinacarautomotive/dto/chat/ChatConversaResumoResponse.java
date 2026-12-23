package guinacar.guinacarautomotive.dto.chat;

import java.time.LocalDateTime;

public record ChatConversaResumoResponse(
        Long id,
        String contextoTipo,
        Long contextoId,
        String referenciaCodigo,
        String referenciaResumo,
        Long clienteId,
        String clienteNome,
        String clienteEmail,
        String clienteTelefone,
        String clienteFotoUrl,
        String status,
        boolean atendimentoHumanoSolicitado,
        int naoLidasCliente,
        int naoLidasEquipe,
        String ultimaMensagemResumo,
        LocalDateTime ultimaMensagemEm
) {
}
