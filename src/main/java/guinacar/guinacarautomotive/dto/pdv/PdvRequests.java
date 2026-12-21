package guinacar.guinacarautomotive.dto.pdv;

import java.math.BigDecimal;
import java.util.List;

public record PdvRequests() {

    public record AbrirCaixaRequest(BigDecimal saldoInicial, String observacao, String terminalCodigo) {}

    public record MovimentacaoCaixaRequest(String tipo, BigDecimal valor, String motivo) {}

    public record FecharCaixaRequest(BigDecimal saldoInformado, String observacao, Boolean trocaTurno) {}

    public record ClienteRapidoRequest(
            String nome,
            String cpf,
            String telefone,
            String email,
            String tipoPessoa,
            String cnpj,
            String razaoSocial,
            String inscricaoEstadual
    ) {
        public ClienteRapidoRequest(String nome, String cpf, String telefone, String email) {
            this(nome, cpf, telefone, email, null, null, null, null);
        }
    }

    public record ItemVendaPdvRequest(
            Long produtoId,
            String produtoSlug,
            Integer quantidade,
            BigDecimal descontoValor,
            BigDecimal descontoPercentual
    ) {}

    public record PagamentoPdvRequest(String forma, BigDecimal valor, Integer parcelas, String nsu) {}

    public record FinalizarVendaPdvRequest(
            List<ItemVendaPdvRequest> itens,
            Long clienteId,
            String clienteNomeAvulso,
            String cpfNota,
            BigDecimal descontoValor,
            BigDecimal descontoPercentual,
            List<PagamentoPdvRequest> pagamentos,
            BigDecimal valorRecebidoDinheiro,
            String observacao,
            Long orcamentoId,
            String gerenteEmail,
            String gerenteSenha,
            String motivoDesconto
    ) {}

    public record MotivoPdvRequest(String motivo) {}

    public record ItemDevolucaoPdvRequest(String produtoSlug, Integer quantidade) {}

    public record DevolucaoPdvRequest(
            String motivo,
            List<ItemDevolucaoPdvRequest> itens,
            boolean estornarEmDinheiro
    ) {}

    public record AjustarEstoquePdvRequest(
            String tipo,
            Integer quantidade,
            String motivo
    ) {}

    public record AlterarStatusProdutoPdvRequest(Boolean ativo) {}

    public record CriarOrcamentoPdvRequest(
            List<ItemVendaPdvRequest> itens,
            Long clienteId,
            String clienteNome,
            String clienteTelefone,
            String cpfNota,
            BigDecimal descontoValor,
            BigDecimal descontoPercentual,
            String observacao
    ) {}

    public record GerarPixPdvRequest(BigDecimal valor, String descricao, String cpf, String email) {}

    public record ValidarGerenteRequest(String email, String senha) {}
}
