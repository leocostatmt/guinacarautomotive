package guinacar.guinacarautomotive.dto.chat;

public record ChatOpcaoMenuDTO(
        String id,
        int ordem,
        String titulo,
        String respostaAutomatica,
        boolean chamarAtendente,
        boolean ativo
) {
}
