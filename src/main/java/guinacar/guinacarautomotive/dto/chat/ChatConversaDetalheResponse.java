package guinacar.guinacarautomotive.dto.chat;

import java.util.List;

public record ChatConversaDetalheResponse(
        ChatConversaResumoResponse conversa,
        List<ChatMensagemResponse> mensagens,
        boolean autoAtendimentoAtivo,
        String nomeAssistente,
        String horarioAtendimento,
        List<ChatOpcaoMenuDTO> opcoesAtendimento,
        List<ChatRespostaRapidaDTO> respostasRapidasEquipe
) {
}
