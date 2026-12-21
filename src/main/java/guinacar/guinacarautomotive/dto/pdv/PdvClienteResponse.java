package guinacar.guinacarautomotive.dto.pdv;

public record PdvClienteResponse(
        Long id,
        String nome,
        String email,
        String cpf,
        String telefone,
        String tipoPessoa,
        String cnpj,
        String razaoSocial,
        String inscricaoEstadual
) {
    public PdvClienteResponse(Long id, String nome, String email, String cpf, String telefone) {
        this(id, nome, email, cpf, telefone, "PF", null, null, null);
    }
}
