package guinacar.guinacarautomotive.dto.pdv;

public record PdvClienteResponse(
        Long id,
        String nome,
        String email,
        String cpf,
        String telefone
) {
}
