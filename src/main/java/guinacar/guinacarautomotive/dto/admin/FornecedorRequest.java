package guinacar.guinacarautomotive.dto.admin;

import jakarta.validation.constraints.NotBlank;

public record FornecedorRequest(
        @NotBlank(message = "A razão social do fornecedor é obrigatória") String razaoSocial,
        String nomeFantasia,
        String cnpj,
        String inscricaoEstadual,
        String contatoNome,
        String telefone,
        String whatsapp,
        String email,
        String site,
        String cidade,
        String estado,
        String endereco,
        Integer prazoEntregaDias,
        String condicaoPagamento,
        String observacoes,
        Boolean ativo
) {
}
