package guinacar.guinacarautomotive.dto.chat;

import jakarta.validation.constraints.Size;

public record EnviarMensagemChatRequest(
        @Size(max = 2000, message = "A mensagem deve ter no máximo 2000 caracteres")
        String conteudo,
        String opcaoId,
        @Size(max = 500, message = "URL do anexo inválida")
        String anexoUrl
) {
}
