package guinacar.guinacarautomotive.dto.fiscal;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

public final class FiscalDTOs {

    private FiscalDTOs() {}

    public record DiagnosticoRejeicaoDTO(
            String codigoSefaz,
            String categoria,       // PRODUTO | CLIENTE | TRIBUTACAO | CERTIFICADO_CSC | NUMERACAO | CONEXAO_SEFAZ | OUTRO
            String tituloAmigavel,
            String causaProvavel,
            String acaoRecomendada,
            boolean podeCorrigirNoPainel
    ) {}

    public record ValidacaoIssueDTO(
            String severidade,      // BLOQUEANTE | ALERTA
            String alvo,            // PRODUTO | DESTINATARIO | EMITENTE | TOTAL | PAGAMENTO
            Long entidadeId,        // produtoId ou pedidoId
            String entidadeNome,
            String campo,           // ncm, cest, cfop, csosn, origem, unidadeComercial, cpfNota, cep, uf, etc.
            String mensagem,
            String sugestao
    ) {}

    public record ItemFiscalEditDTO(
            Long produtoId,
            String produtoSlug,
            String nome,
            String sku,
            Integer quantidade,
            BigDecimal precoUnitario,
            String ncm,
            String cest,
            String cfop,
            String csosn,
            String origem,
            String unidadeComercial,
            boolean apto,
            List<String> pendencias,
            SugestaoFiscalProdutoDTO sugestao
    ) {}

    public record DestinatarioFiscalEditDTO(
            Long pedidoId,
            String nome,
            String cpfCnpj,
            String cep,
            String logradouro,
            String numero,
            String bairro,
            String cidade,
            String estado
    ) {}

    public record FiscalPreValidacaoResponse(
            Long pedidoId,
            String modelo,
            String canalVenda,
            boolean aptoParaEmissao,
            int quantidadeErros,
            int quantidadeAlertas,
            List<ValidacaoIssueDTO> erros,
            List<ValidacaoIssueDTO> alertas,
            DestinatarioFiscalEditDTO destinatario,
            List<ItemFiscalEditDTO> itens
    ) {}

    public record SugestaoFiscalProdutoDTO(
            String ncm,
            String cest,
            String cfop,
            String csosn,
            String origem,
            String unidadeComercial,
            String motivoRegra
    ) {}

    public record ProdutoAuditoriaFiscalDTO(
            Long id,
            String name,
            String slug,
            String sku,
            String categoriaNome,
            BigDecimal price,
            String ncm,
            String cest,
            String cfop,
            String csosn,
            String origem,
            String unidadeComercial,
            boolean apto,
            List<String> erros,
            List<String> alertas,
            SugestaoFiscalProdutoDTO sugestao
    ) {}

    public record AuditoriaCatalogoFiscalResponse(
            int totalProdutosAtivos,
            int produtosProntos,
            int produtosComPendencia,
            double percentualSaude,
            List<ProdutoAuditoriaFiscalDTO> produtos
    ) {}

    public record CorrigirProdutoFiscalRequest(
            String ncm,
            String cest,
            String cfop,
            String csosn,
            String origem,
            String unidadeComercial
    ) {}

    public record CorrigirDestinatarioRequest(
            String nome,
            String cpfCnpj,
            String cep,
            String logradouro,
            String numero,
            String bairro,
            String cidade,
            String estado
    ) {}

    public record InutilizarNumeracaoRequest(
            String modelo,
            String serie,
            Integer ano,
            Integer numeroInicial,
            Integer numeroFinal,
            String justificativa
    ) {}

    public record NotaFiscalInutilizacaoDTO(
            Long id,
            String modelo,
            String serie,
            Integer ano,
            Integer numeroInicial,
            Integer numeroFinal,
            String justificativa,
            String status,
            String protocolo,
            String codigoSefaz,
            String mensagemRetorno,
            String ambiente,
            boolean temXmlSalvo,
            String operadorNome,
            LocalDateTime criadoEm
    ) {}

    public record NotaFiscalEventoDTO(
            Long id,
            Long notaFiscalId,
            Long pedidoId,
            String modelo,
            String tipoEvento,
            String codigoSefaz,
            String mensagem,
            String operadorNome,
            LocalDateTime criadoEm
    ) {}

    public record VendaPendenteNotaDTO(
            Long pedidoId,
            String canalVenda,
            String numeroCupomFiscal,
            String clienteNome,
            String cpfNota,
            BigDecimal total,
            String statusPedido,
            LocalDateTime criadoEm,
            String modeloSugerido,
            boolean aptoParaEmissao,
            int quantidadeErros,
            List<String> resumoErros
    ) {}

    public record ResumoMonitorFiscalDTO(
            long totalNotas,
            long autorizadas,
            long processando,
            long rejeitadas,
            long canceladas,
            long inutilizadas,
            long vendasSemNota,
            long notasHoje,
            BigDecimal valorAutorizadoHoje,
            int totalProdutosAtivos,
            int produtosComPendencia,
            double saudeCatalogoPct
    ) {}

    public record MonitorFiscalResponse(
            Map<String, Object> integracao,
            ResumoMonitorFiscalDTO resumo,
            List<NotaFiscalDTO> rejeitadasRecentes,
            List<NotaFiscalEventoDTO> eventosRecentes,
            LocalDateTime atualizadoEm
    ) {}
}
