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

    // ---- Agenda, Calendário e Disponibilidade dos Mecânicos / Funcionários ----

    public record ProfissionalAgendaResumoDTO(
            Long id,
            String nome,
            String cargo,
            String role,
            boolean mecanico,
            String fotoPerfilUrl
    ) {}

    public record DiaSemanaConfigDTO(
            int diaSemana,
            String nomeDia,
            boolean ativo,
            List<String> horarios
    ) {}

    public record DiaSemanaConfigRequest(
            int diaSemana,
            boolean ativo,
            List<String> horarios
    ) {}

    public record ProfissionalAgendaConfigDTO(
            Long usuarioId,
            String nome,
            String cargo,
            String role,
            boolean mecanico,
            String fotoPerfilUrl,
            boolean usandoPadrao,
            List<DiaSemanaConfigDTO> dias
    ) {}

    public record FeriadoBloqueioDTO(
            Long id,
            LocalDate data,
            boolean recorrenteAnual,
            String tipo,
            Long mecanicoId,
            String mecanicoNome,
            List<String> horariosBloqueados,
            String descricao
    ) {}

    public record FeriadoNacionalDTO(
            LocalDate data,
            String nome,
            boolean movel
    ) {}

    public record AgendaConfigDTO(
            List<String> horariosPossiveis,
            List<DiaSemanaConfigDTO> padraoOficina,
            List<ProfissionalAgendaConfigDTO> equipe,
            List<FeriadoBloqueioDTO> bloqueiosCustomizados,
            List<FeriadoNacionalDTO> feriadosNacionais
    ) {}

    public record SalvarAgendaPadraoRequest(
            List<DiaSemanaConfigRequest> dias
    ) {}

    public record SalvarAgendaProfissionalRequest(
            boolean usandoPadrao,
            List<DiaSemanaConfigRequest> dias
    ) {}

    public record CriarBloqueioAgendaRequest(
            LocalDate data,
            Boolean recorrenteAnual,
            String tipo,
            Long mecanicoId,
            List<String> horariosBloqueados,
            String descricao
    ) {}

    public record CalendarioSlotAdminDTO(
            String horario,
            String periodo,
            int capacidadeTotal,
            int vagasOcupadas,
            int vagasRestantes,
            boolean disponivel,
            String motivoIndisponivel,
            List<ProfissionalAgendaResumoDTO> profissionaisDisponiveis,
            List<AgendamentoOficinaDTO> agendamentos
    ) {}

    public record CalendarioDiaAdminDTO(
            LocalDate data,
            int diaSemana,
            boolean diaAtendimento,
            boolean ehDomingo,
            boolean ehFeriado,
            String nomeFeriado,
            String motivoFechamento,
            int totalVagas,
            int vagasOcupadas,
            int vagasRestantes,
            int agendamentosPendentes,
            int agendamentosConfirmados,
            int agendamentosEmAtendimento,
            List<CalendarioSlotAdminDTO> horarios
    ) {}

    public record CalendarioMesAdminDTO(
            int ano,
            int mes,
            int totalAgendamentosMes,
            int pendentesMes,
            int confirmadosMes,
            int emAtendimentoMes,
            int totalVagasAbertasMes,
            List<CalendarioDiaAdminDTO> dias
    ) {}

    public record CalendarioDiaPublicoDTO(
            LocalDate data,
            int diaSemana,
            boolean diaAtendimento,
            boolean ehDomingo,
            boolean ehFeriado,
            String nomeFeriado,
            String motivoFechamento,
            int totalVagas,
            int vagasRestantes
    ) {}

    public record CalendarioMesPublicoDTO(
            int ano,
            int mes,
            List<CalendarioDiaPublicoDTO> dias
    ) {}
}
