package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.dto.oficina.ClienteOficinaDTOs.*;
import guinacar.guinacarautomotive.model.*;
import guinacar.guinacarautomotive.repository.*;
import guinacar.guinacarautomotive.util.FeriadosBrasilUtil;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OficinaAgendaServiceTest {

    @Mock private OficinaDisponibilidadeMecanicoRepository disponibilidadeRepository;
    @Mock private OficinaFeriadoBloqueioRepository bloqueioRepository;
    @Mock private OficinaAgendamentoRepository agendamentoRepository;
    @Mock private UsuarioRepository usuarioRepository;

    private OficinaAgendaService agendaService;
    private Usuario mecCarlos;
    private Usuario funcAna;

    @BeforeEach
    void setup() {
        agendaService = new OficinaAgendaService(
                disponibilidadeRepository,
                bloqueioRepository,
                agendamentoRepository,
                usuarioRepository
        );

        mecCarlos = new Usuario();
        mecCarlos.setId(1L);
        mecCarlos.setNome("Carlos Mecânico");
        mecCarlos.setCargo("Mecânico Chefe");
        mecCarlos.setRole(Role.FUNCIONARIO);
        mecCarlos.setMecanico(true);
        mecCarlos.setAtivo(true);

        funcAna = new Usuario();
        funcAna.setId(2L);
        funcAna.setNome("Ana Consultora");
        funcAna.setCargo("Atendimento");
        funcAna.setRole(Role.ADMIN);
        funcAna.setMecanico(false);
        funcAna.setAtivo(true);
    }

    private LocalDate proximoDiaUtilNaoFeriado(DayOfWeek diaSemana) {
        LocalDate d = LocalDate.now().plusDays(1).with(TemporalAdjusters.nextOrSame(diaSemana));
        while (FeriadosBrasilUtil.obterFeriadoNacional(d).isPresent()) {
            d = d.plusWeeks(1);
        }
        return d;
    }

    @Test
    @DisplayName("Padrão GuinaCar: Seg–Sex 08h–11h e 14h–17h, Sábado 08h–11h e 14h–16h, Domingo fechado")
    void deveAplicarHorarioPadraoParaTodosMecanicosEFuncionarios() {
        when(usuarioRepository.findEquipeOficinaAtiva()).thenReturn(List.of(mecCarlos, funcAna));
        when(disponibilidadeRepository.findAllByOrderByDiaSemanaAsc()).thenReturn(List.of());
        when(bloqueioRepository.findByDataBetweenOrRecorrenteAnualTrueOrderByDataAsc(any(), any())).thenReturn(List.of());
        when(agendamentoRepository.findByDataAgendadaBetweenOrderByDataAgendadaAscHorarioPreferencialAscCriadoEmAsc(any(), any()))
                .thenReturn(List.of());

        // 1. Segunda-feira: 08..11 e 14..17 (8 horários, 2 vagas em cada = 16 vagas)
        LocalDate segunda = proximoDiaUtilNaoFeriado(DayOfWeek.MONDAY);
        DisponibilidadeDiaDTO dispSeg = agendaService.consultarDisponibilidadePublica(segunda);
        assertTrue(dispSeg.diaAtendimento());
        List<String> horariosSeg = dispSeg.horarios().stream().map(SlotHorarioDTO::horario).toList();
        assertEquals(List.of("08:00", "09:00", "10:00", "11:00", "14:00", "15:00", "16:00", "17:00"), horariosSeg);
        assertTrue(dispSeg.horarios().stream().allMatch(s -> s.capacidadeTotal() == 2 && s.vagasRestantes() == 2));

        // 2. Sábado: 08..11 e 14..16 (7 horários, sem 17:00)
        LocalDate sabado = proximoDiaUtilNaoFeriado(DayOfWeek.SATURDAY);
        DisponibilidadeDiaDTO dispSab = agendaService.consultarDisponibilidadePublica(sabado);
        assertTrue(dispSab.diaAtendimento());
        List<String> horariosSab = dispSab.horarios().stream().map(SlotHorarioDTO::horario).toList();
        assertEquals(List.of("08:00", "09:00", "10:00", "11:00", "14:00", "15:00", "16:00"), horariosSab);
        assertFalse(horariosSab.contains("17:00"));

        // 3. Domingo: fechado
        LocalDate domingo = LocalDate.now().plusDays(1).with(TemporalAdjusters.nextOrSame(DayOfWeek.SUNDAY));
        DisponibilidadeDiaDTO dispDom = agendaService.consultarDisponibilidadePublica(domingo);
        assertFalse(dispDom.diaAtendimento());
        assertTrue(dispDom.horarios().isEmpty());
    }

    @Test
    @DisplayName("Feriados Nacionais automáticos (fixos e móveis) fecham a oficina automaticamente")
    void deveFecharAutomaticamenteEmFeriadosNacionaisECustomizados() {
        // Verifica cálculo de Páscoa e feriados nacionais
        assertEquals("Natal", FeriadosBrasilUtil.obterFeriadoNacional(LocalDate.of(2026, 12, 25)).orElseThrow());
        assertEquals("Confraternização Universal", FeriadosBrasilUtil.obterFeriadoNacional(LocalDate.of(2027, 1, 1)).orElseThrow());
        assertEquals("Sexta-Feira Santa", FeriadosBrasilUtil.obterFeriadoNacional(LocalDate.of(2027, 3, 26)).orElseThrow());

        when(usuarioRepository.findEquipeOficinaAtiva()).thenReturn(List.of(mecCarlos));
        when(disponibilidadeRepository.findAllByOrderByDiaSemanaAsc()).thenReturn(List.of());
        when(bloqueioRepository.findByDataBetweenOrRecorrenteAnualTrueOrderByDataAsc(any(), any())).thenReturn(List.of());
        when(agendamentoRepository.findByDataAgendadaBetweenOrderByDataAgendadaAscHorarioPreferencialAscCriadoEmAsc(any(), any()))
                .thenReturn(List.of());

        // Próximo feriado nacional dentro dos próximos 90 dias (ex.: 01/01 ou Tiradentes ou Natal)
        LocalDate hoje = LocalDate.now();
        LocalDate feriadoProximo = null;
        for (int i = 1; i <= 89; i++) {
            LocalDate cand = hoje.plusDays(i);
            if (FeriadosBrasilUtil.obterFeriadoNacional(cand).isPresent()) {
                feriadoProximo = cand;
                break;
            }
        }
        if (feriadoProximo != null) {
            DisponibilidadeDiaDTO dispFeriado = agendaService.consultarDisponibilidadePublica(feriadoProximo);
            assertFalse(dispFeriado.diaAtendimento());
            assertTrue(dispFeriado.mensagemDia().contains("Feriado Nacional"));
        }
    }

    @Test
    @DisplayName("Personalização por mecânico + folga + agendamento existente ajustam vagas no calendário")
    void deveRefletirPersonalizacaoDeMecanicoFolgaEAgendamentosNoCalendario() {
        LocalDate terca = proximoDiaUtilNaoFeriado(DayOfWeek.TUESDAY);

        // Carlos trabalha só de manhã na terça (08:00, 09:00)
        OficinaDisponibilidadeMecanico regraCarlos = new OficinaDisponibilidadeMecanico();
        regraCarlos.setMecanico(mecCarlos);
        regraCarlos.setDiaSemana(DayOfWeek.TUESDAY.getValue());
        regraCarlos.setAtivo(true);
        regraCarlos.setHorariosCsv("08:00,09:00");

        // Ana está com folga registrada nesta terça
        OficinaFeriadoBloqueio folgaAna = new OficinaFeriadoBloqueio();
        folgaAna.setId(50L);
        folgaAna.setData(terca);
        folgaAna.setTipo("FOLGA_MECANICO");
        folgaAna.setMecanico(funcAna);
        folgaAna.setDescricao("Folga compensatória");

        // 1 agendamento já marcado às 08:00
        OficinaAgendamento ag = new OficinaAgendamento();
        ag.setId(10L);
        ag.setProtocolo("AGD-2026-0010");
        ag.setStatus(StatusAgendamentoOficina.PENDENTE);
        ag.setDataAgendada(terca);
        ag.setHorarioPreferencial("08:00");
        ag.setPeriodo("MANHA");
        ag.setPlacaInformada("ABC1D23");
        ag.setMontadoraInformada("Honda");
        ag.setModeloInformado("Civic");
        ag.setValorEstimado(new BigDecimal("120.00"));

        when(usuarioRepository.findEquipeOficinaAtiva()).thenReturn(List.of(mecCarlos, funcAna));
        when(disponibilidadeRepository.findAllByOrderByDiaSemanaAsc()).thenReturn(List.of(regraCarlos));
        when(bloqueioRepository.findByDataBetweenOrRecorrenteAnualTrueOrderByDataAsc(any(), any()))
                .thenReturn(List.of(folgaAna));
        when(agendamentoRepository.findByDataAgendadaBetweenOrderByDataAgendadaAscHorarioPreferencialAscCriadoEmAsc(any(), any()))
                .thenReturn(List.of(ag));

        CalendarioMesAdminDTO cal = agendaService.obterCalendarioMesAdmin(
                terca.getYear(),
                terca.getMonthValue(),
                a -> new AgendamentoOficinaDTO(
                        a.getId(), a.getProtocolo(), a.getStatus().name(),
                        null, "Cliente Teste", null, null, null,
                        null, a.getPlacaInformada(), a.getMontadoraInformada(), a.getModeloInformado(),
                        null, null, null, a.getDataAgendada(), a.getPeriodo(), a.getHorarioPreferencial(),
                        List.of(), "Troca de óleo", a.getValorEstimado(),
                        null, null, null, null, null, null, null, null, null
                )
        );

        CalendarioDiaAdminDTO diaTerca = cal.dias().stream()
                .filter(d -> d.data().equals(terca))
                .findFirst()
                .orElseThrow();

        assertTrue(diaTerca.diaAtendimento());
        assertEquals(2, diaTerca.totalVagas());
        assertEquals(1, diaTerca.vagasOcupadas());
        assertEquals(1, diaTerca.vagasRestantes());
        assertEquals(1, diaTerca.agendamentosPendentes());

        CalendarioSlotAdminDTO slot08 = diaTerca.horarios().stream()
                .filter(s -> "08:00".equals(s.horario())).findFirst().orElseThrow();
        CalendarioSlotAdminDTO slot09 = diaTerca.horarios().stream()
                .filter(s -> "09:00".equals(s.horario())).findFirst().orElseThrow();

        // 08:00: 1 mecânico (Carlos) e 1 agendamento -> lotado (0 vagas restantes)
        assertFalse(slot08.disponivel());
        assertEquals(1, slot08.capacidadeTotal());
        assertEquals(0, slot08.vagasRestantes());
        assertEquals(1, slot08.agendamentos().size());
        assertEquals("AGD-2026-0010", slot08.agendamentos().get(0).protocolo());

        // 09:00: 1 mecânico (Carlos) e 0 agendamentos -> livre!
        assertTrue(slot09.disponivel());
        assertEquals(1, slot09.vagasRestantes());
        assertEquals("Carlos Mecânico", slot09.profissionaisDisponiveis().get(0).nome());
    }
}
