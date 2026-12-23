package guinacar.guinacarautomotive.dto.chat;

import java.time.LocalDateTime;

public record ChatMensagemResponse(
        Long id,
        String remetenteTipo,
        Long remetenteId,
        String remetenteNome,
        String remetenteCargo,
        String remetenteFotoUrl,
        String conteudo,
        String anexoUrl,
        String opcaoSelecionadaTitulo,
        boolean lida,
        LocalDateTime criadaEm
) {
}
