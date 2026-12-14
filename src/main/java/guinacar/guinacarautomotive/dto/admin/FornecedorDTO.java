package guinacar.guinacarautomotive.dto.admin;

import java.time.LocalDateTime;

public record FornecedorDTO(
        Long id,
        String razaoSocial,
        String nomeFantasia,
        String nomeExibicao,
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
        boolean ativo,
        long quantidadeProdutos,
        LocalDateTime criadoEm,
        LocalDateTime atualizadoEm
) {
}
