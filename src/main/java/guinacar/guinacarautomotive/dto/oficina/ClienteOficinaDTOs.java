package guinacar.guinacarautomotive.dto.oficina;

import guinacar.guinacarautomotive.dto.oficina.OficinaDTOs.OrdemServicoDetalheDTO;
import guinacar.guinacarautomotive.dto.oficina.OficinaDTOs.VeiculoDTO;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Contratos Request/Response do Portal do Cliente do Centro Automotivo
 * (Tabela de Serviços Pública, Agendamentos Online, Minha Garagem e Acompanhamento/Pagamento de OS).
 */
public final class ClienteOficinaDTOs {

    private ClienteOficinaDTOs() {}

    // ---- Disponibilidade de Horários ----

    public record SlotHorarioDTO(
            String horario,
            String periodo,
            int capacidadeTotal,
            int vagasRestantes,
            boolean disponivel,
            String motivoIndisponivel
    ) {}

    public record DisponibilidadeDiaDTO(
            LocalDate data,
            boolean diaAtendimento,
            String mensagemDia,
            List<SlotHorarioDTO> horarios
    ) {}

    // ---- Minha Garagem (Veículos do Cliente) ----

    public record ClienteVeiculoRequest(
            String placa,
            String montadora,
            String modelo,
            Integer anoFabricacao,
            Integer anoModelo,
            String cor,
            String carroceria,
            String motorizacao,
            String combustivel,
            Integer kmAtual
    ) {}

    // ---- Agendamento Online ----

    public record CriarAgendamentoRequest(
            Long veiculoId,
            String placa,
            String montadora,
            String modelo,
            Integer anoModelo,
            String cor,
            String carroceria,
            Integer kmAtual,
            String telefoneContato,
            LocalDate dataAgendada,
            String horarioPreferencial,
            List<Long> servicoIds,
            String descricaoProblema
    ) {}

    public record CancelarAgendamentoRequest(
            String motivo
    ) {}

    public record AdminAtualizarAgendamentoRequest(
            String status,
            LocalDate dataAgendada,
            String horarioPreferencial,
            String observacaoOficina,
            String motivoCancelamento
    ) {}

    public record AgendamentoOficinaDTO(
            Long id,
            String protocolo,
            String status,
            Long clienteId,
            String clienteNome,
            String clienteTelefone,
            String clienteEmail,
            String clienteDocumento,
            Long veiculoId,
            String placa,
            String montadora,
            String modelo,
            Integer anoModelo,
            String cor,
            String carroceria,
            LocalDate dataAgendada,
            String periodo,
            String horarioPreferencial,
            List<Long> servicoIds,
            String servicosResumo,
            BigDecimal valorEstimado,
            String descricaoProblema,
            String observacaoOficina,
            String motivoCancelamento,
            Long ordemServicoId,
            String numeroOsGerada,
            LocalDateTime confirmadoEm,
            LocalDateTime canceladoEm,
            LocalDateTime criadoEm,
            LocalDateTime atualizadoEm
    ) {}

    public record AdminAgendamentosResumoDTO(
            long pendentes,
            long confirmadosHoje,
            long totalAtivos,
            List<AgendamentoOficinaDTO> agendamentos
    ) {}

    // ---- Pagamento Online da OS pelo Cliente ----

    public record PagarOsOnlineRequest(
            String formaPagamento, // PIX | CARTAO_CREDITO
            Integer parcelas,
            String ultimosDigitosCartao
    ) {}

    // ---- Resumo Unificado Minha Oficina & Garagem ----

    public record MinhaOficinaResumoDTO(
            List<VeiculoDTO> veiculos,
            List<OrdemServicoDetalheDTO> ordensAtivas,
            List<OrdemServicoDetalheDTO> historicoOrdens,
            List<AgendamentoOficinaDTO> agendamentos
    ) {}
}
