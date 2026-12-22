package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.dto.oficina.ClienteOficinaDTOs.*;
import guinacar.guinacarautomotive.dto.oficina.OficinaDTOs.*;
import guinacar.guinacarautomotive.exception.RegraNegocioException;
import guinacar.guinacarautomotive.model.*;
import guinacar.guinacarautomotive.repository.*;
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
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ClienteOficinaServiceTest {

    @Mock private OficinaAgendamentoRepository agendamentoRepository;
    @Mock private OficinaVeiculoRepository veiculoRepository;
    @Mock private OficinaServicoCatalogoRepository servicoRepository;
    @Mock private OrdemServicoRepository osRepository;
    @Mock private UsuarioRepository usuarioRepository;
    @Mock private OficinaService oficinaService;
    @Mock private NotificacaoService notificacaoService;

    private ClienteOficinaService clienteOficinaService;

    private Usuario cliente;
    private Usuario outroCliente;
    private OficinaVeiculo veiculo;
    private OficinaServicoCatalogo servicoOleo;
    private OficinaServicoCatalogo servicoAlinhamento;

    @BeforeEach
    void setup() {
        clienteOficinaService = new ClienteOficinaService(
                agendamentoRepository,
                veiculoRepository,
                servicoRepository,
                osRepository,
                usuarioRepository,
                oficinaService,
                notificacaoService
        );

        cliente = new Usuario();
        cliente.setId(10L);
        cliente.setNome("Rayssa Cliente");
        cliente.setEmail("rayssa@cliente.com");
        cliente.setTelefone("11940028922");
        cliente.setRole(Role.USER);
        cliente.setAtivo(true);

        outroCliente = new Usuario();
        outroCliente.setId(99L);
        outroCliente.setNome("Outro Motorista");
        outroCliente.setRole(Role.USER);

        veiculo = new OficinaVeiculo();
        veiculo.setId(100L);
        veiculo.setCliente(cliente);
        veiculo.setPlaca("ABC1D23");
        veiculo.setMontadora("Chevrolet");
        veiculo.setModelo("Onix");
        veiculo.setAnoModelo(2023);
        veiculo.setCarroceria(CarroceriaVeiculo.HATCH);
        veiculo.setCor("PRATA");
        veiculo.setKmAtual(32000);
        veiculo.setAtivo(true);

        servicoOleo = new OficinaServicoCatalogo();
        servicoOleo.setId(1L);
        servicoOleo.setNome("Troca de Óleo e Filtros");
        servicoOleo.setCategoria("REVISAO");
        servicoOleo.setPrecoPadrao(new BigDecimal("90.00"));
        servicoOleo.setAtivo(true);

        servicoAlinhamento = new OficinaServicoCatalogo();
        servicoAlinhamento.setId(2L);
        servicoAlinhamento.setNome("Alinhamento + Balanceamento");
        servicoAlinhamento.setCategoria("ALINHAMENTO");
        servicoAlinhamento.setPrecoPadrao(new BigDecimal("140.00"));
        servicoAlinhamento.setAtivo(true);
    }

    private LocalDate proximaDataComDiaDaSemana(DayOfWeek dia) {
        return LocalDate.now().plusDays(1).with(TemporalAdjusters.nextOrSame(dia));
    }

    @Test
    @DisplayName("Disponibilidade: bloqueia domingos e datas passadas, fecha sábado à tarde e respeita limite de 3 boxes por horário")
    void deveValidarDisponibilidadeDomingosSabadosELimiteBoxes() {
        // 1. Data passada -> indisponível
        DisponibilidadeDiaDTO ontem = clienteOficinaService.consultarDisponibilidade(LocalDate.now().minusDays(1));
        assertFalse(ontem.diaAtendimento());

        // 2. Domingo -> oficina fechada
        LocalDate proximoDomingo = proximaDataComDiaDaSemana(DayOfWeek.SUNDAY);
        DisponibilidadeDiaDTO dom = clienteOficinaService.consultarDisponibilidade(proximoDomingo);
        assertFalse(dom.diaAtendimento());

        // 3. Sábado -> manhã aberta, tarde bloqueada
        LocalDate proximoSabado = proximaDataComDiaDaSemana(DayOfWeek.SATURDAY);
        when(agendamentoRepository.findByDataAgendadaAndStatusNot(proximoSabado, StatusAgendamentoOficina.CANCELADO))
                .thenReturn(List.of());
        DisponibilidadeDiaDTO sab = clienteOficinaService.consultarDisponibilidade(proximoSabado);
        assertTrue(sab.diaAtendimento());
        assertTrue(sab.horarios().stream().filter(s -> "08:00".equals(s.horario())).findFirst().orElseThrow().disponivel());
        assertFalse(sab.horarios().stream().filter(s -> "15:00".equals(s.horario())).findFirst().orElseThrow().disponivel());

        // 4. Segunda-feira com 3 carros já agendados às 09:30 -> 09:30 lotado, 11:00 livre
        LocalDate proximaSegunda = proximaDataComDiaDaSemana(DayOfWeek.MONDAY);
        OficinaAgendamento a1 = new OficinaAgendamento(); a1.setHorarioPreferencial("09:30");
        OficinaAgendamento a2 = new OficinaAgendamento(); a2.setHorarioPreferencial("09:30");
        OficinaAgendamento a3 = new OficinaAgendamento(); a3.setHorarioPreferencial("09:30");
        when(agendamentoRepository.findByDataAgendadaAndStatusNot(proximaSegunda, StatusAgendamentoOficina.CANCELADO))
                .thenReturn(List.of(a1, a2, a3));

        DisponibilidadeDiaDTO seg = clienteOficinaService.consultarDisponibilidade(proximaSegunda);
        SlotHorarioDTO slot0930 = seg.horarios().stream().filter(s -> "09:30".equals(s.horario())).findFirst().orElseThrow();
        SlotHorarioDTO slot1100 = seg.horarios().stream().filter(s -> "11:00".equals(s.horario())).findFirst().orElseThrow();
        assertFalse(slot0930.disponivel());
        assertEquals(0, slot0930.vagasRestantes());
        assertTrue(slot1100.disponivel());
        assertEquals(3, slot1100.vagasRestantes());
    }

    @Test
    @DisplayName("Minha Garagem: valida placa Mercosul, bloqueia placa de outro cliente e protege veículo com OS em andamento")
    void deveProtegerMinhaGaragemContraPlacaInvalidaOuDeTerceiroEOsAtiva() {
        when(usuarioRepository.findById(10L)).thenReturn(Optional.of(cliente));

        // Placa inválida
        assertThrows(RegraNegocioException.class, () ->
                clienteOficinaService.cadastrarMeuVeiculo(10L,
                        new ClienteVeiculoRequest("123-ABCD", "VW", "Gol", 2020, 2020, "BRANCO", "HATCH", null, "FLEX", 10000)));

        // Placa pertencente a outro cliente
        OficinaVeiculo carroDeOutro = new OficinaVeiculo();
        carroDeOutro.setId(777L);
        carroDeOutro.setCliente(outroCliente);
        carroDeOutro.setPlaca("XYZ9K88");
        when(veiculoRepository.findByPlacaIgnoreCase("XYZ9K88")).thenReturn(Optional.of(carroDeOutro));

        assertThrows(RegraNegocioException.class, () ->
                clienteOficinaService.cadastrarMeuVeiculo(10L,
                        new ClienteVeiculoRequest("XYZ-9K88", "Fiat", "Pulse", 2024, 2024, "VERMELHO", "SUV", null, "FLEX", 5000)));

        // Impede remover veículo que está atualmente no box (EM_EXECUCAO)
        OrdemServico osEmExecucao = new OrdemServico();
        osEmExecucao.setId(501L);
        osEmExecucao.setStatus(StatusOrdemServico.EM_EXECUCAO);
        when(veiculoRepository.findById(100L)).thenReturn(Optional.of(veiculo));
        when(osRepository.findByVeiculoIdOrderByCriadoEmDesc(100L)).thenReturn(List.of(osEmExecucao));

        assertThrows(RegraNegocioException.class, () ->
                clienteOficinaService.removerMeuVeiculo(10L, 100L));
    }

    @Test
    @DisplayName("Fluxo completo: Cliente agenda online -> Admin confirma -> Converte em OS em 1 clique sem duplicar")
    void deveAgendarConfirmarEConverterEmOsSemDuplicidade() {
        LocalDate dataUtil = proximaDataComDiaDaSemana(DayOfWeek.TUESDAY);

        when(usuarioRepository.findById(10L)).thenReturn(Optional.of(cliente));
        when(veiculoRepository.findById(100L)).thenReturn(Optional.of(veiculo));
        when(agendamentoRepository.findByDataAgendadaAndStatusNot(dataUtil, StatusAgendamentoOficina.CANCELADO))
                .thenReturn(List.of());
        when(agendamentoRepository.existsByPlacaInformadaIgnoreCaseAndDataAgendadaAndStatusIn(anyString(), eq(dataUtil), anyCollection()))
                .thenReturn(false);
        when(servicoRepository.findAllById(List.of(1L, 2L))).thenReturn(List.of(servicoOleo, servicoAlinhamento));
        when(agendamentoRepository.findMaxId()).thenReturn(0L);
        when(agendamentoRepository.save(any(OficinaAgendamento.class))).thenAnswer(inv -> {
            OficinaAgendamento a = inv.getArgument(0);
            if (a.getId() == null) a.setId(300L);
            return a;
        });

        // 1. Cliente cria o agendamento com 2 serviços da tabela (90 + 140 = R$ 230,00)
        AgendamentoOficinaDTO criado = clienteOficinaService.criarAgendamento(
                10L,
                new CriarAgendamentoRequest(
                        100L, null, null, null, null, null, null, null,
                        "(11) 94002-8922", dataUtil, "09:30",
                        List.of(1L, 2L), "Revisão antes de viajar"
                )
        );

        assertEquals(300L, criado.id());
        assertEquals("PENDENTE", criado.status());
        assertEquals(new BigDecimal("230.00"), criado.valorEstimado());
        verify(notificacaoService, times(1)).notificarEquipeOficina(anyString(), anyString(), anyString(), eq(criado.protocolo()));

        // Prepara entidade salva para confirmação e conversão pelo Admin
        OficinaAgendamento entidade = new OficinaAgendamento();
        entidade.setId(300L);
        entidade.setProtocolo(criado.protocolo());
        entidade.setCliente(cliente);
        entidade.setVeiculo(veiculo);
        entidade.setPlacaInformada("ABC1D23");
        entidade.setMontadoraInformada("Chevrolet");
        entidade.setModeloInformado("Onix");
        entidade.setDataAgendada(dataUtil);
        entidade.setPeriodo("MANHA");
        entidade.setHorarioPreferencial("09:30");
        entidade.setServicosIdsCsv("1,2");
        entidade.setServicosResumo(criado.servicosResumo());
        entidade.setValorEstimado(criado.valorEstimado());
        entidade.setDescricaoProblema("Revisão antes de viajar");
        entidade.setStatus(StatusAgendamentoOficina.PENDENTE);

        when(agendamentoRepository.findDetailedById(300L)).thenReturn(Optional.of(entidade));

        // 2. Admin confirma o horário -> notifica o cliente
        AgendamentoOficinaDTO confirmado = clienteOficinaService.atualizarAgendamentoAdmin(
                300L,
                new AdminAtualizarAgendamentoRequest("CONFIRMADO", null, null, "Box 1 reservado para você!", null),
                1L
        );
        assertEquals("CONFIRMADO", confirmado.status());
        assertEquals("Box 1 reservado para você!", confirmado.observacaoOficina());
        verify(notificacaoService, times(1)).notificarClienteOficina(eq(cliente), anyString(), anyString(), anyString(), eq(criado.protocolo()));

        // 3. Carro chegou na oficina -> Admin converte em OS em 1 clique
        when(servicoRepository.findById(1L)).thenReturn(Optional.of(servicoOleo));
        when(servicoRepository.findById(2L)).thenReturn(Optional.of(servicoAlinhamento));

        OrdemServicoDetalheDTO osDetalheMock = new OrdemServicoDetalheDTO(
                777L, "OS-2026-0777", "ORCAMENTO", "PENDENTE", null, null, null, null, null,
                null, 10L, "Rayssa Cliente", "rayssa@cliente.com", "11940028922", null, "PF", null, null,
                null, null, BigDecimal.ZERO, "Admin", 32000, "1/2", "Queixa", null, null, null, 90,
                BigDecimal.ZERO, new BigDecimal("230.00"), BigDecimal.ZERO, new BigDecimal("230.00"),
                false, "tok123", null, null, null, null, null, null, null, null, null, null, null, null,
                List.of(), List.of(), List.of()
        );
        when(oficinaService.criarOrdem(any(OrdemServicoRequest.class), eq(1L))).thenReturn(osDetalheMock);
        when(oficinaService.obterDetalhe(777L)).thenReturn(osDetalheMock);

        OrdemServicoDetalheDTO osGerada = clienteOficinaService.converterAgendamentoEmOs(300L, 1L);
        assertEquals(777L, osGerada.id());
        assertEquals(StatusAgendamentoOficina.EM_ATENDIMENTO, entidade.getStatus());
        assertEquals(777L, entidade.getOrdemServicoId());
        assertEquals("OS-2026-0777", entidade.getNumeroOsGerada());

        // 4. Se clicar para converter uma 2ª vez, NÃO cria OS duplicada — apenas retorna a OS já vinculada
        OrdemServicoDetalheDTO segundaChamada = clienteOficinaService.converterAgendamentoEmOs(300L, 1L);
        assertEquals(777L, segundaChamada.id());
        verify(oficinaService, times(1)).criarOrdem(any(OrdemServicoRequest.class), anyLong());

        // 5. Cliente não pode cancelar um agendamento que já virou OS em atendimento
        assertThrows(RegraNegocioException.class, () ->
                clienteOficinaService.cancelarMeuAgendamento(10L, 300L, "Mudei de ideia"));
    }

    @Test
    @DisplayName("Pagamento Online da OS pelo Cliente: bloqueia OS de terceiro e bloqueia antes de Pronto p/ Retirar; libera em Pronto p/ Retirar")
    void deveValidarPropriedadeEBloquearPagamentoOnlineAntesDeProntoRetirada() {
        OrdemServico os = new OrdemServico();
        os.setId(900L);
        os.setNumeroOs("OS-2026-0900");
        os.setCliente(cliente);
        os.setVeiculo(veiculo);
        os.setStatus(StatusOrdemServico.EM_EXECUCAO);
        os.setStatusPagamento(StatusPagamentoOs.PENDENTE);
        os.setTotal(new BigDecimal("450.00"));

        when(osRepository.findDetailedById(900L)).thenReturn(Optional.of(os));

        // 1. Outro cliente (id 99) jamais pode pagar ou aprovar OS do cliente 10
        assertThrows(RegraNegocioException.class, () ->
                clienteOficinaService.pagarMinhaOsOnline(99L, 900L, new PagarOsOnlineRequest("PIX", 1, null)));

        // 2. Próprio cliente NÃO pode pagar enquanto ainda está EM_EXECUCAO
        assertThrows(RegraNegocioException.class, () ->
                clienteOficinaService.pagarMinhaOsOnline(10L, 900L, new PagarOsOnlineRequest("PIX", 1, null)));

        // 3. Mecânico marca como PRONTO_RETIRADA -> agora cliente consegue pagar online!
        os.setStatus(StatusOrdemServico.PRONTO_RETIRADA);
        OrdemServicoDetalheDTO osPagaMock = mock(OrdemServicoDetalheDTO.class);
        when(oficinaService.finalizarEReceberNaOs(eq(900L), any(ReceberOsRequest.class), eq(10L)))
                .thenReturn(osPagaMock);

        OrdemServicoDetalheDTO resultado = clienteOficinaService.pagarMinhaOsOnline(
                10L, 900L, new PagarOsOnlineRequest("CARTAO_CREDITO", 3, "4829")
        );
        assertNotNull(resultado);
        verify(oficinaService, times(1)).finalizarEReceberNaOs(eq(900L), any(ReceberOsRequest.class), eq(10L));
        verify(notificacaoService, times(1)).notificarEquipeOficina(anyString(), anyString(), anyString(), eq("OS-2026-0900"));
    }
}
