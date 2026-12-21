package guinacar.guinacarautomotive.dto.admin;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record AdminAtualizarUsuarioRequest(
        @NotBlank(message = "Informe o nome do cliente ou funcionário")
        @Size(min = 2, max = 150, message = "O nome deve ter entre 2 e 150 caracteres")
        String nome,

        String email,
        String cpf,
        String telefone,

        @NotBlank(message = "Informe o perfil de acesso")
        String role,

        String cargo,
        String departamento,
        Boolean ativo,
        String novaSenha,
        Boolean mecanico,
        BigDecimal comissaoMecanicoPct,
        String tipoPessoa,
        String cnpj,
        String razaoSocial,
        String inscricaoEstadual
) {
}
