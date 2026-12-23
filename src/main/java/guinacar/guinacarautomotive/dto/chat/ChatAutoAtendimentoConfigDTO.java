package guinacar.guinacarautomotive.dto.chat;

import java.time.LocalDateTime;
import java.util.List;

public record ChatAutoAtendimentoConfigDTO(
        String contextoTipo,
        boolean ativo,
        String nomeAssistente,
        String horarioAtendimento,
        String mensagemBoasVindas,
        String mensagemFallback,
        List<ChatOpcaoMenuDTO> opcoes,
        List<ChatRespostaRapidaDTO> respostasRapidas,
        LocalDateTime atualizadoEm
) {
}
