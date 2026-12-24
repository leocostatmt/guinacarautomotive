package guinacar.guinacarautomotive.dto.produto;

import java.math.BigDecimal;
import java.util.List;

public final class ProdutoAssistenteDTOs {

    private ProdutoAssistenteDTOs() {
    }

    public record AssistenteProdutoRequest(
            String termo,
            String manufacturer,
            String sku,
            String codigoBarras,
            String ncm,
            String description
    ) {}

    public record AssistenteCompatibilidadeSugestao(
            Long modeloId,
            String montadora,
            String modelo,
            Integer anoInicio,
            Integer anoFim,
            String motorizacao,
            String versao,
            String observacoesTecnicas
    ) {}

    public record AssistenteProdutoResponse(
            String fonte, // GEMINI_AI | MOTOR_LOCAL
            String modeloIa,
            String aviso,
            String name,
            String manufacturer,
            Long categoryId,
            String categoryName,
            String description,
            String ncm,
            String cest,
            String cfop,
            String csosn,
            String origem,
            String unidadeComercial,
            BigDecimal pesoKg,
            Integer alturaCm,
            Integer larguraCm,
            Integer comprimentoCm,
            List<ProdutoSpecDTO> specs,
            List<AssistenteCompatibilidadeSugestao> compatibilidades,
            String imagemSugerida,
            String imagemSugeridaLabel
    ) {}

    public record AssistenteStatusResponse(
            boolean geminiConfigurado,
            String modeloIa,
            String descricaoModo
    ) {}

    // ==================== IMPORTADOR DE XML NF-e DE COMPRA ====================

    public record NfeFornecedorPreview(
            Long fornecedorExistenteId,
            String razaoSocial,
            String nomeFantasia,
            String cnpj,
            String inscricaoEstadual,
            String telefone,
            String cidade,
            String estado,
            String endereco
    ) {}

    public record NfeItemPreview(
            int numeroItem,
            String acaoSugerida, // CRIAR_NOVO | ATUALIZAR_ESTOQUE
            Long produtoExistenteId,
            String produtoExistenteNome,
            Integer estoqueAtual,
            String sku,
            String codigoBarras,
            String name,
            String manufacturer,
            Long categoryId,
            String categoryName,
            String ncm,
            String cest,
            String cfopEntrada,
            String cfopSaidaSugerido,
            String csosnSugerido,
            String origem,
            String unidadeComercial,
            int quantidadeComprada,
            BigDecimal precoCusto,
            BigDecimal precoVendaSugerido,
            String imagemSugerida
    ) {}

    public record NfePreviewResponse(
            String numeroNota,
            String serieNota,
            String chaveAcesso,
            String dataEmissao,
            BigDecimal valorTotalNota,
            NfeFornecedorPreview fornecedor,
            List<NfeItemPreview> itens
    ) {}

    public record NfeConfirmarItemRequest(
            boolean selecionado,
            String acao, // CRIAR_NOVO | ATUALIZAR_ESTOQUE
            Long produtoExistenteId,
            String sku,
            String codigoBarras,
            String name,
            String manufacturer,
            Long categoryId,
            String ncm,
            String cest,
            String cfop,
            String csosn,
            String origem,
            String unidadeComercial,
            String localizacaoEstoque,
            int quantidadeEntrada,
            BigDecimal precoCusto,
            BigDecimal precoVenda,
            boolean atualizarDadosFiscaisECusto,
            String imagemUrl
    ) {}

    public record NfeConfirmarRequest(
            boolean criarFornecedorSeNaoExistir,
            boolean enriquecerNovosComAssistente,
            Boolean preencherFotoAutomatica,
            NfeFornecedorPreview fornecedor,
            List<NfeConfirmarItemRequest> itens
    ) {}

    public record NfeImportacaoResultadoResponse(
            int totalCriados,
            int totalAtualizados,
            int totalIgnorados,
            Long fornecedorId,
            String fornecedorNome,
            String mensagem
    ) {}
}
