package guinacar.guinacarautomotive.dto.oficina;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Contratos Request/Response do módulo Centro Automotivo (Oficina Mecânica).
 */
public final class OficinaDTOs {

    private OficinaDTOs() {}

    // ---- Cliente Rápido da Oficina (PF ou PJ, sem exigir senha/e-mail/CPF fictício) ----

    public record ClienteRapidoOficinaRequest(
            String nome,
            String telefone,
            String cpf,
            String email,
            String tipoPessoa,
            String cnpj,
            String razaoSocial,
            String inscricaoEstadual
    ) {
        public ClienteRapidoOficinaRequest(String nome, String telefone, String cpf, String email) {
            this(nome, telefone, cpf, email, null, null, null, null);
        }
    }

    public record ClienteResumoOficinaDTO(
            Long id,
            String nome,
            String telefone,
            String cpf,
            String email,
            boolean jaExistia,
            String tipoPessoa,
            String cnpj,
            String razaoSocial,
            String inscricaoEstadual
    ) {
        public ClienteResumoOficinaDTO(Long id, String nome, String telefone, String cpf, String email, boolean jaExistia) {
            this(id, nome, telefone, cpf, email, jaExistia, "PF", null, null, null);
        }
    }

    // ---- Mecânicos / Equipe ----

    public record MecanicoOptionDTO(
            Long id,
            String nome,
            String cargo,
            String role,
            boolean mecanico,
            BigDecimal comissaoPct
    ) {}

    // ---- Veículos / Garagem ----

    public record VeiculoRequest(
            Long clienteId,
            String placa,
            String montadora,
            String modelo,
            Long modeloVeiculoId,
            String carroceria,
            String cor,
            Integer anoFabricacao,
            Integer anoModelo,
            String motorizacao,
            String combustivel,
            Integer kmAtual,
            String chassi,
            String fotoUrl,
            String observacoes,
            Boolean ativo
    ) {}

    public record VeiculoDTO(
            Long id,
            Long clienteId,
            String clienteNome,
            String clienteTelefone,
            String clienteCpf,
            String clienteTipoPessoa,
            String clienteCnpj,
            String clienteRazaoSocial,
            String placa,
            String montadora,
            String modelo,
            Long modeloVeiculoId,
            String carroceria,
            String cor,
            Integer anoFabricacao,
            Integer anoModelo,
            String motorizacao,
            String combustivel,
            Integer kmAtual,
            String chassi,
            String fotoUrl,
            String observacoes,
            boolean ativo,
            long totalOrdens,
            LocalDateTime criadoEm,
            LocalDateTime atualizadoEm
    ) {}

    // ---- Catálogo de Serviços ----

    public record ServicoCatalogoRequest(
            String nome,
            String categoria,
            String descricao,
            BigDecimal precoPadrao,
            Integer tempoEstimadoMin,
            Integer garantiaDias,
            Boolean ativo
    ) {}

    public record ServicoCatalogoDTO(
            Long id,
            String nome,
            String categoria,
            String descricao,
            BigDecimal precoPadrao,
            Integer tempoEstimadoMin,
            Integer garantiaDias,
            boolean ativo,
            LocalDateTime criadoEm
    ) {}

    // ---- Ordens de Serviço ----

    public record OsItemRequest(
            Long id,
            String tipo,              // PECA_ESTOQUE | PECA_AVULSA | SERVICO
            Long produtoId,
            Long servicoCatalogoId,
            String codigoReferencia,
            String descricao,
            BigDecimal quantidade,
            BigDecimal valorUnitario,
            BigDecimal desconto,
            Long mecanicoExecutorId,
            String observacao
    ) {}

    public record OrdemServicoRequest(
            Long veiculoId,
            Long clienteId,
            Long mecanicoId,
            String status,
            Integer kmEntrada,
            String nivelCombustivel,
            String queixaCliente,
            String diagnosticoTecnico,
            String observacoesInternas,
            LocalDateTime previsaoEntrega,
            Integer garantiaDias,
            BigDecimal desconto,
            List<OsItemRequest> itens,
            String boxElevador,
            String checklistJson,
            LocalDate proximaRevisaoData,
            Integer proximaRevisaoKm
    ) {
        public OrdemServicoRequest(
                Long veiculoId, Long clienteId, Long mecanicoId, String status,
                Integer kmEntrada, String nivelCombustivel, String queixaCliente,
                String diagnosticoTecnico, String observacoesInternas,
                LocalDateTime previsaoEntrega, Integer garantiaDias,
                BigDecimal desconto, List<OsItemRequest> itens
        ) {
            this(veiculoId, clienteId, mecanicoId, status, kmEntrada, nivelCombustivel,
                    queixaCliente, diagnosticoTecnico, observacoesInternas, previsaoEntrega,
                    garantiaDias, desconto, itens, null, null, null, null);
        }
    }

    public record AprovarOsPublicaRequest(
            String nomeAprovador,
            String observacao
    ) {}

    public record AlterarStatusOsRequest(
            String status,
            String observacao
    ) {}

    public record AdicionarFotoOsRequest(
            String url,
            String legenda,
            String etapa
    ) {}

    public record ReceberOsRequest(
            String formaPagamento,    // PIX | DINHEIRO | CARTAO_DEBITO | CARTAO_CREDITO | MISTO
            Integer parcelas,
            BigDecimal valorRecebido,
            String detalhesPagamento,
            String observacao
    ) {}

    public record OsItemDTO(
            Long id,
            String tipo,
            Long produtoId,
            Long servicoCatalogoId,
            String codigoReferencia,
            String descricao,
            BigDecimal quantidade,
            BigDecimal valorUnitario,
            BigDecimal desconto,
            BigDecimal valorTotal,
            Integer estoqueBaixadoQtd,
            Long mecanicoExecutorId,
            String mecanicoExecutorNome,
            String observacao
    ) {}

    public record OsFotoDTO(
            Long id,
            String url,
            String legenda,
            String etapa,
            String enviadoPorNome,
            LocalDateTime criadoEm
    ) {}

    public record OsEventoDTO(
            Long id,
            String tipo,
            String descricao,
            String autorNome,
            LocalDateTime criadoEm
    ) {}

    public record OrdemServicoResumoDTO(
            Long id,
            String numeroOs,
            String status,
            String statusPagamento,
            String formaPagamento,
            Long veiculoId,
            String placa,
            String montadora,
            String modelo,
            String carroceria,
            String cor,
            Integer anoModelo,
            String veiculoFotoUrl,
            Long clienteId,
            String clienteNome,
            String clienteTelefone,
            Long mecanicoId,
            String mecanicoNome,
            Integer kmEntrada,
            String queixaCliente,
            LocalDateTime previsaoEntrega,
            BigDecimal subtotalPecas,
            BigDecimal subtotalServicos,
            BigDecimal desconto,
            BigDecimal total,
            boolean estoqueBaixado,
            int quantidadeItens,
            int quantidadeFotos,
            Long pedidoPdvId,
            String tokenPublico,
            String boxElevador,
            String checklistJson,
            LocalDate proximaRevisaoData,
            Integer proximaRevisaoKm,
            String aprovadoOnlinePor,
            LocalDateTime criadoEm,
            LocalDateTime atualizadoEm,
            LocalDateTime concluidoEm
    ) {}

    public record OrdemServicoDetalheDTO(
            Long id,
            String numeroOs,
            String status,
            String statusPagamento,
            String formaPagamento,
            String detalhesPagamento,
            Integer parcelas,
            LocalDateTime pagoEm,
            Long pedidoPdvId,
            VeiculoDTO veiculo,
            Long clienteId,
            String clienteNome,
            String clienteEmail,
            String clienteTelefone,
            String clienteCpf,
            String clienteTipoPessoa,
            String clienteCnpj,
            String clienteRazaoSocial,
            Long mecanicoId,
            String mecanicoNome,
            BigDecimal mecanicoComissaoPct,
            String criadoPorNome,
            Integer kmEntrada,
            String nivelCombustivel,
            String queixaCliente,
            String diagnosticoTecnico,
            String observacoesInternas,
            LocalDateTime previsaoEntrega,
            Integer garantiaDias,
            BigDecimal subtotalPecas,
            BigDecimal subtotalServicos,
            BigDecimal desconto,
            BigDecimal total,
            boolean estoqueBaixado,
            String tokenPublico,
            String boxElevador,
            String checklistJson,
            LocalDate proximaRevisaoData,
            Integer proximaRevisaoKm,
            String aprovadoOnlinePor,
            LocalDateTime aprovadoEm,
            LocalDateTime iniciadoEm,
            LocalDateTime concluidoEm,
            LocalDateTime canceladoEm,
            String motivoCancelamento,
            LocalDateTime criadoEm,
            LocalDateTime atualizadoEm,
            List<OsItemDTO> itens,
            List<OsFotoDTO> fotos,
            List<OsEventoDTO> eventos
    ) {}

    // ---- Página Pública do Cliente (Link de Acompanhamento & Aprovação Online) ----

    public record OsItemPublicoDTO(
            String tipo,
            String descricao,
            BigDecimal quantidade,
            BigDecimal valorUnitario,
            BigDecimal valorTotal
    ) {}

    public record OsFotoPublicaDTO(
            String url,
            String legenda,
            String etapa,
            LocalDateTime criadoEm
    ) {}

    public record OrdemServicoPublicaDTO(
            String numeroOs,
            String status,
            String statusPagamento,
            String clientePrimeiroNome,
            String placa,
            String montadora,
            String modelo,
            String carroceria,
            String cor,
            Integer anoModelo,
            String veiculoFotoUrl,
            Integer kmEntrada,
            String nivelCombustivel,
            String mecanicoNome,
            String boxElevador,
            String queixaCliente,
            String diagnosticoTecnico,
            String checklistJson,
            LocalDateTime previsaoEntrega,
            Integer garantiaDias,
            LocalDate proximaRevisaoData,
            Integer proximaRevisaoKm,
            BigDecimal subtotalPecas,
            BigDecimal subtotalServicos,
            BigDecimal desconto,
            BigDecimal total,
            boolean podeAprovarOnline,
            String aprovadoOnlinePor,
            LocalDateTime aprovadoEm,
            LocalDateTime iniciadoEm,
            LocalDateTime concluidoEm,
            LocalDateTime criadoEm,
            List<OsItemPublicoDTO> itens,
            List<OsFotoPublicaDTO> fotos
    ) {}

    // ---- CRM Pós-Venda: Revisões Preventivas & Retornos ----

    public record RevisaoPendenteDTO(
            Long osId,
            String numeroOs,
            Long veiculoId,
            String placa,
            String montadora,
            String modelo,
            String carroceria,
            String cor,
            Integer anoModelo,
            Long clienteId,
            String clienteNome,
            String clienteTelefone,
            Integer ultimoKm,
            LocalDate dataUltimaOs,
            LocalDate proximaRevisaoData,
            Integer proximaRevisaoKm,
            long diasParaRevisao,
            String urgencia // ATRASADA | PROXIMA | AGENDADA
    ) {}

    // ---- Dashboard & Relatórios ----

    public record ProdutividadeMecanicoDTO(
            Long mecanicoId,
            String mecanicoNome,
            String cargo,
            BigDecimal comissaoPct,
            long ordensAtendidas,
            long ordensConcluidas,
            BigDecimal totalPecas,
            BigDecimal totalServicos,
            BigDecimal totalGeral,
            BigDecimal valorComissao,
            BigDecimal ticketMedio
    ) {}

    public record ServicoRankingDTO(
            String descricao,
            long quantidadeVezes,
            BigDecimal valorTotal
    ) {}

    public record OficinaDashboardDTO(
            long veiculosNoPatio,
            long orcamentosAbertos,
            long emExecucao,
            long aguardandoPeca,
            long prontosRetirada,
            long pendentesPdv,
            long concluidasMes,
            long revisoesPendentesCount,
            BigDecimal faturamentoMesTotal,
            BigDecimal faturamentoMesPecas,
            BigDecimal faturamentoMesServicos,
            BigDecimal ticketMedioMes,
            long totalVeiculosCadastrados,
            List<OrdemServicoResumoDTO> patioAtivo,
            List<ProdutividadeMecanicoDTO> rankingMecanicosMes
    ) {}

    public record OficinaRelatorioDTO(
            String dataInicio,
            String dataFim,
            long totalOrdens,
            long orcamentos,
            long emAndamento,
            long concluidas,
            long canceladas,
            BigDecimal taxaConversaoPct,
            BigDecimal totalPecas,
            BigDecimal totalServicos,
            BigDecimal totalDescontos,
            BigDecimal faturamentoTotal,
            BigDecimal totalComissoes,
            BigDecimal ticketMedio,
            BigDecimal totalDinheiro,
            BigDecimal totalPix,
            BigDecimal totalDebito,
            BigDecimal totalCredito,
            BigDecimal totalMisto,
            List<ProdutividadeMecanicoDTO> mecanicos,
            List<ServicoRankingDTO> topServicos,
            List<OrdemServicoResumoDTO> ordens
    ) {}
}
