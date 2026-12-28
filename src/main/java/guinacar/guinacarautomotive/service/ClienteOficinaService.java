package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.dto.oficina.ClienteOficinaDTOs.*;
import guinacar.guinacarautomotive.dto.oficina.OficinaDTOs.*;
import guinacar.guinacarautomotive.exception.RecursoNaoEncontradoException;
import guinacar.guinacarautomotive.exception.RegraNegocioException;
import guinacar.guinacarautomotive.model.*;
import guinacar.guinacarautomotive.repository.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class ClienteOficinaService {

    private static final int CAPACIDADE_BOXES_POR_HORARIO = 3;
    private static final int MAX_DIAS_ANTECEDENCIA = 90;
    private static final DateTimeFormatter DATA_BR = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private static final List<String> HORARIOS_PADRAO = List.of(
            "08:00", "09:30", "11:00", "13:30", "15:00", "16:30"
    );
    private static final Set<String> HORARIOS_MANHA = Set.of("08:00", "09:30", "11:00");

    private final OficinaAgendamentoRepository agendamentoRepository;
    private final OficinaVeiculoRepository veiculoRepository;
    private final OficinaServicoCatalogoRepository servicoRepository;
    private final OrdemServicoRepository osRepository;
    private final UsuarioRepository usuarioRepository;
    private final OficinaService oficinaService;
    private final NotificacaoService notificacaoService;
    private final OficinaAgendaService agendaService;

    @Autowired
    public ClienteOficinaService(
            OficinaAgendamentoRepository agendamentoRepository,
            OficinaVeiculoRepository veiculoRepository,
            OficinaServicoCatalogoRepository servicoRepository,
            OrdemServicoRepository osRepository,
            UsuarioRepository usuarioRepository,
            OficinaService oficinaService,
            NotificacaoService notificacaoService,
            OficinaAgendaService agendaService
    ) {
        this.agendamentoRepository = agendamentoRepository;
        this.veiculoRepository = veiculoRepository;
        this.servicoRepository = servicoRepository;
        this.osRepository = osRepository;
        this.usuarioRepository = usuarioRepository;
        this.oficinaService = oficinaService;
        this.notificacaoService = notificacaoService;
        this.agendaService = agendaService;
    }

    public ClienteOficinaService(
            OficinaAgendamentoRepository agendamentoRepository,
            OficinaVeiculoRepository veiculoRepository,
            OficinaServicoCatalogoRepository servicoRepository,
            OrdemServicoRepository osRepository,
            UsuarioRepository usuarioRepository,
            OficinaService oficinaService,
            NotificacaoService notificacaoService
    ) {
        this(agendamentoRepository, veiculoRepository, servicoRepository, osRepository,
                usuarioRepository, oficinaService, notificacaoService, null);
    }

    // ==================== 1. PÚBLICO: TABELA DE SERVIÇOS & DISPONIBILIDADE ====================

    @Transactional(readOnly = true)
    public List<ServicoCatalogoDTO> listarTabelaServicosPublica(String busca, String categoria) {
        return oficinaService.listarServicos(busca, categoria, true);
    }

    @Transactional(readOnly = true)
    public DisponibilidadeDiaDTO consultarDisponibilidade(LocalDate data) {
        if (agendaService != null) {
            return agendaService.consultarDisponibilidadePublica(data);
        }
        LocalDate dataAlvo = data != null ? data : proximoDiaUtilSugerido();
        LocalDate hoje = LocalDate.now();
        LocalTime agoraHora = LocalTime.now();

        if (dataAlvo.isBefore(hoje)) {
            return new DisponibilidadeDiaDTO(
                    dataAlvo,
                    false,
                    "Não é possível agendar em datas passadas. Escolha a partir de hoje.",
                    List.of()
            );
        }
        if (dataAlvo.isAfter(hoje.plusDays(MAX_DIAS_ANTECEDENCIA))) {
            return new DisponibilidadeDiaDTO(
                    dataAlvo,
                    false,
                    "Agendamentos disponíveis com até " + MAX_DIAS_ANTECEDENCIA + " dias de antecedência.",
                    List.of()
            );
        }
        if (dataAlvo.getDayOfWeek() == DayOfWeek.SUNDAY) {
            return new DisponibilidadeDiaDTO(
                    dataAlvo,
                    false,
                    "O Centro Automotivo não funciona aos domingos. Atendemos de segunda a sexta (08h às 18h) e aos sábados (08h às 13h).",
                    List.of()
            );
        }

        boolean ehSabado = dataAlvo.getDayOfWeek() == DayOfWeek.SATURDAY;
        List<OficinaAgendamento> doDia = agendamentoRepository.findByDataAgendadaAndStatusNot(
                dataAlvo, StatusAgendamentoOficina.CANCELADO);

        Map<String, Long> ocupacaoPorHorario = doDia.stream()
                .collect(Collectors.groupingBy(OficinaAgendamento::getHorarioPreferencial, Collectors.counting()));

        List<SlotHorarioDTO> slots = new ArrayList<>();
        for (String h : HORARIOS_PADRAO) {
            String periodo = HORARIOS_MANHA.contains(h) ? "MANHA" : "TARDE";
            if (ehSabado && "TARDE".equals(periodo)) {
                slots.add(new SlotHorarioDTO(h, periodo, CAPACIDADE_BOXES_POR_HORARIO, 0, false, "Sábado até 13h"));
                continue;
            }
            LocalTime horaSlot = LocalTime.parse(h);
            if (dataAlvo.equals(hoje) && !horaSlot.isAfter(agoraHora.plusMinutes(20))) {
                slots.add(new SlotHorarioDTO(h, periodo, CAPACIDADE_BOXES_POR_HORARIO, 0, false, "Horário encerrado hoje"));
                continue;
            }

            int ocupados = ocupacaoPorHorario.getOrDefault(h, 0L).intValue();
            int vagas = Math.max(0, CAPACIDADE_BOXES_POR_HORARIO - ocupados);
            boolean disp = vagas > 0;
            slots.add(new SlotHorarioDTO(
                    h,
                    periodo,
                    CAPACIDADE_BOXES_POR_HORARIO,
                    vagas,
                    disp,
                    disp ? null : "Boxes lotados neste horário"
            ));
        }

        boolean temAlgumLivre = slots.stream().anyMatch(SlotHorarioDTO::disponivel);
        String msg = temAlgumLivre
                ? (ehSabado ? "Sábado · Atendimento das 08h às 13h" : "Atendimento das 08h às 18h")
                : "Todos os horários desta data já foram preenchidos. Escolha outro dia.";

        return new DisponibilidadeDiaDTO(dataAlvo, true, msg, slots);
    }

    // ==================== 2. CLIENTE AUTENTICADO: RESUMO, MINHA GARAGEM & HISTÓRICO ====================

    @Transactional(readOnly = true)
    public MinhaOficinaResumoDTO obterResumoCliente(Long usuarioId) {
        validarClienteExistente(usuarioId);

        List<VeiculoDTO> veiculos = listarMeusVeiculos(usuarioId);
        List<OrdemServico> todasOs = osRepository.findByClienteIdOrderByCriadoEmDesc(usuarioId);

        List<OrdemServicoDetalheDTO> ativas = new ArrayList<>();
        List<OrdemServicoDetalheDTO> historico = new ArrayList<>();
        for (OrdemServico os : todasOs) {
            OrdemServicoDetalheDTO dto = oficinaService.obterDetalheLeituraSegura(os);
            boolean finalizada = os.getStatus() == StatusOrdemServico.CONCLUIDA
                    || os.getStatus() == StatusOrdemServico.CANCELADA
                    || os.getStatusPagamento() == StatusPagamentoOs.PAGO;
            if (finalizada) {
                historico.add(dto);
            } else {
                ativas.add(dto);
            }
        }

        List<AgendamentoOficinaDTO> agendamentos = agendamentoRepository
                .findByClienteIdOrderByDataAgendadaDescCriadoEmDesc(usuarioId)
                .stream()
                .map(this::toAgendamentoDto)
                .toList();

        return new MinhaOficinaResumoDTO(veiculos, ativas, historico, agendamentos);
    }

    @Transactional(readOnly = true)
    public List<VeiculoDTO> listarMeusVeiculos(Long usuarioId) {
        return veiculoRepository.findByClienteIdOrderByAtualizadoEmDesc(usuarioId)
                .stream()
                .filter(OficinaVeiculo::isAtivo)
                .map(oficinaService::converterVeiculoDto)
                .toList();
    }

    @Transactional
    public VeiculoDTO cadastrarMeuVeiculo(Long usuarioId, ClienteVeiculoRequest req) {
        Usuario cliente = validarClienteExistente(usuarioId);
        if (req == null) {
            throw new RegraNegocioException("Informe os dados do veículo.");
        }
        String placa = validarENormalizarPlaca(req.placa());
        if (isBlank(req.montadora()) || isBlank(req.modelo())) {
            throw new RegraNegocioException("Informe a montadora e o modelo do veículo.");
        }

        Optional<OficinaVeiculo> existenteOpt = veiculoRepository.findByPlacaIgnoreCase(placa);
        if (existenteOpt.isPresent()) {
            OficinaVeiculo existente = existenteOpt.get();
            if (!existente.getCliente().getId().equals(usuarioId)) {
                throw new RegraNegocioException(
                        "Esta placa já está vinculada a outro cadastro na oficina. Se este veículo é seu, fale conosco pelo WhatsApp para transferir.");
            }
            // Reativa e atualiza caso já fosse do próprio cliente
            aplicarCamposVeiculoCliente(existente, req, placa);
            existente.setAtivo(true);
            return oficinaService.converterVeiculoDto(veiculoRepository.save(existente));
        }

        OficinaVeiculo novo = new OficinaVeiculo();
        novo.setCliente(cliente);
        aplicarCamposVeiculoCliente(novo, req, placa);
        novo.setAtivo(true);
        return oficinaService.converterVeiculoDto(veiculoRepository.save(novo));
    }

    @Transactional
    public VeiculoDTO atualizarMeuVeiculo(Long usuarioId, Long veiculoId, ClienteVeiculoRequest req) {
        OficinaVeiculo v = buscarVeiculoDoCliente(usuarioId, veiculoId);
        if (req == null) {
            throw new RegraNegocioException("Informe os dados do veículo.");
        }
        String novaPlaca = !isBlank(req.placa()) ? validarENormalizarPlaca(req.placa()) : v.getPlaca();
        if (!novaPlaca.equalsIgnoreCase(v.getPlaca())) {
            veiculoRepository.findByPlacaIgnoreCase(novaPlaca).ifPresent(outro -> {
                if (!outro.getId().equals(v.getId())) {
                    throw new RegraNegocioException("Já existe outro veículo cadastrado com esta placa.");
                }
            });
        }
        aplicarCamposVeiculoCliente(v, req, novaPlaca);
        return oficinaService.converterVeiculoDto(veiculoRepository.save(v));
    }

    @Transactional
    public void removerMeuVeiculo(Long usuarioId, Long veiculoId) {
        OficinaVeiculo v = buscarVeiculoDoCliente(usuarioId, veiculoId);

        List<OrdemServico> ordensVeiculo = osRepository.findByVeiculoIdOrderByCriadoEmDesc(veiculoId);
        boolean possuiOsEmAndamento = ordensVeiculo.stream().anyMatch(o ->
                o.getStatus() != StatusOrdemServico.CONCLUIDA && o.getStatus() != StatusOrdemServico.CANCELADA);
        if (possuiOsEmAndamento) {
            throw new RegraNegocioException(
                    "Este veículo possui uma Ordem de Serviço em andamento na oficina e não pode ser removido agora.");
        }

        boolean possuiAgendamentoAtivo = agendamentoRepository
                .findByClienteIdOrderByDataAgendadaDescCriadoEmDesc(usuarioId)
                .stream()
                .anyMatch(a -> a.getVeiculo() != null
                        && veiculoId.equals(a.getVeiculo().getId())
                        && (a.getStatus() == StatusAgendamentoOficina.PENDENTE
                        || a.getStatus() == StatusAgendamentoOficina.CONFIRMADO));
        if (possuiAgendamentoAtivo) {
            throw new RegraNegocioException(
                    "Cancele primeiro o agendamento ativo deste veículo antes de removê-lo da sua garagem.");
        }

        if (!ordensVeiculo.isEmpty()) {
            // Preserva integridade histórica das OS concluídas ocultando o carro da garagem ativa
            v.setAtivo(false);
            veiculoRepository.save(v);
        } else {
            veiculoRepository.delete(v);
        }
    }

    // ==================== 3. CLIENTE AUTENTICADO: AGENDAMENTO ONLINE ====================

    @Transactional
    public AgendamentoOficinaDTO criarAgendamento(Long usuarioId, CriarAgendamentoRequest req) {
        Usuario cliente = validarClienteExistente(usuarioId);
        if (req == null) {
            throw new RegraNegocioException("Preencha os dados do agendamento.");
        }
        if (req.dataAgendada() == null) {
            throw new RegraNegocioException("Escolha a data desejada para o agendamento.");
        }
        if (isBlank(req.horarioPreferencial())) {
            throw new RegraNegocioException("Escolha um dos horários disponíveis da oficina.");
        }

        String horario = req.horarioPreferencial().trim();
        DisponibilidadeDiaDTO dispDia = consultarDisponibilidade(req.dataAgendada());
        if (!dispDia.diaAtendimento()) {
            throw new RegraNegocioException(dispDia.mensagemDia());
        }
        SlotHorarioDTO slotEscolhido = dispDia.horarios().stream()
                .filter(s -> s.horario().equals(horario))
                .findFirst()
                .orElseThrow(() -> new RegraNegocioException("Horário inválido ou indisponível para esta data."));
        if (!slotEscolhido.disponivel()) {
            throw new RegraNegocioException(
                    slotEscolhido.motivoIndisponivel() != null
                            ? slotEscolhido.motivoIndisponivel()
                            : "Este horário não está mais disponível. Escolha outro horário.");
        }

        // Resolve ou cadastra o veículo do cliente na Minha Garagem
        OficinaVeiculo veiculo;
        if (req.veiculoId() != null) {
            veiculo = buscarVeiculoDoCliente(usuarioId, req.veiculoId());
        } else {
            if (isBlank(req.placa()) || isBlank(req.montadora()) || isBlank(req.modelo())) {
                throw new RegraNegocioException("Selecione um veículo da sua garagem ou informe Placa, Montadora e Modelo.");
            }
            VeiculoDTO salvo = cadastrarMeuVeiculo(usuarioId, new ClienteVeiculoRequest(
                    req.placa(), req.montadora(), req.modelo(),
                    req.anoModelo(), req.anoModelo(), req.cor(), req.carroceria(),
                    null, "FLEX", req.kmAtual()
            ));
            veiculo = veiculoRepository.findById(salvo.id())
                    .orElseThrow(() -> new RecursoNaoEncontradoException("Veículo não encontrado."));
        }

        // Impede agendamento duplicado para o mesmo carro no mesmo dia
        boolean jaAgendadoNoDia = agendamentoRepository.existsByPlacaInformadaIgnoreCaseAndDataAgendadaAndStatusIn(
                veiculo.getPlaca(),
                req.dataAgendada(),
                List.of(StatusAgendamentoOficina.PENDENTE, StatusAgendamentoOficina.CONFIRMADO, StatusAgendamentoOficina.EM_ATENDIMENTO)
        );
        if (jaAgendadoNoDia) {
            throw new RegraNegocioException(
                    "Já existe um agendamento ativo para o veículo " + veiculo.getPlaca() + " na data " + req.dataAgendada().format(DATA_BR) + ".");
        }

        // Valida serviços selecionados da tabela e/ou relato do cliente
        List<Long> idsUnicos = req.servicoIds() == null
                ? List.of()
                : req.servicoIds().stream().filter(Objects::nonNull).distinct().toList();
        List<OficinaServicoCatalogo> servicosEscolhidos = idsUnicos.isEmpty()
                ? List.of()
                : servicoRepository.findAllById(idsUnicos).stream()
                        .filter(OficinaServicoCatalogo::isAtivo)
                        .toList();

        String descricao = trimOrNull(req.descricaoProblema(), 2000);
        if (servicosEscolhidos.isEmpty() && (descricao == null || descricao.length() < 4)) {
            throw new RegraNegocioException(
                    "Selecione ao menos um serviço da tabela ou descreva o que seu veículo precisa.");
        }

        BigDecimal valorEstimado = servicosEscolhidos.stream()
                .map(s -> s.getPrecoPadrao() != null ? s.getPrecoPadrao() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        String servicosCsv = servicosEscolhidos.stream()
                .map(s -> String.valueOf(s.getId()))
                .collect(Collectors.joining(","));
        String servicosResumo = servicosEscolhidos.isEmpty()
                ? "Avaliação / Diagnóstico na Oficina"
                : servicosEscolhidos.stream().map(OficinaServicoCatalogo::getNome).collect(Collectors.joining(" · "));

        String telContato = !isBlank(req.telefoneContato())
                ? req.telefoneContato().replaceAll("\\D", "")
                : (cliente.getTelefone() != null ? cliente.getTelefone() : null);
        if (telContato != null && !telContato.isEmpty() && cliente.getTelefone() == null) {
            cliente.setTelefone(telContato);
            usuarioRepository.save(cliente);
        }

        OficinaAgendamento ag = new OficinaAgendamento();
        ag.setProtocolo(gerarProtocolo());
        ag.setCliente(cliente);
        ag.setVeiculo(veiculo);
        ag.setPlacaInformada(veiculo.getPlaca());
        ag.setMontadoraInformada(veiculo.getMontadora());
        ag.setModeloInformado(veiculo.getModelo());
        ag.setAnoInformado(veiculo.getAnoModelo());
        ag.setCorInformada(veiculo.getCor());
        ag.setCarroceriaInformada(veiculo.getCarroceria().name());
        ag.setTelefoneContato(telContato);
        ag.setDataAgendada(req.dataAgendada());
        ag.setPeriodo(OficinaAgendaService.resolverPeriodo(horario));
        ag.setHorarioPreferencial(horario);
        ag.setServicosIdsCsv(servicosCsv.isEmpty() ? null : servicosCsv);
        ag.setServicosResumo(trimOrNull(servicosResumo, 1000));
        ag.setValorEstimado(valorEstimado);
        ag.setDescricaoProblema(descricao);
        ag.setStatus(StatusAgendamentoOficina.PENDENTE);

        OficinaAgendamento salvo = agendamentoRepository.save(ag);

        // Notifica imediatamente os Administradores / Equipe da Oficina
        notificacaoService.notificarEquipeOficina(
                "📅 Novo Agendamento Online: " + salvo.getProtocolo(),
                cliente.getNome() + " agendou " + veiculo.getMontadora() + " " + veiculo.getModelo()
                        + " (" + veiculo.getPlaca() + ") para " + salvo.getDataAgendada().format(DATA_BR)
                        + " às " + salvo.getHorarioPreferencial() + " · " + salvo.getServicosResumo(),
                "/admin/oficina?aba=AGENDAMENTOS",
                salvo.getProtocolo()
        );

        return toAgendamentoDto(salvo);
    }

    @Transactional
    public AgendamentoOficinaDTO cancelarMeuAgendamento(Long usuarioId, Long agendamentoId, String motivoRaw) {
        OficinaAgendamento ag = agendamentoRepository.findDetailedById(agendamentoId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Agendamento não encontrado."));
        if (!ag.getCliente().getId().equals(usuarioId)) {
            throw new RegraNegocioException("Você não tem permissão para alterar este agendamento.");
        }
        if (ag.getStatus() == StatusAgendamentoOficina.CANCELADO) {
            return toAgendamentoDto(ag);
        }
        if (ag.getStatus() == StatusAgendamentoOficina.EM_ATENDIMENTO || ag.getStatus() == StatusAgendamentoOficina.CONCLUIDO) {
            throw new RegraNegocioException(
                    "Seu veículo já está vinculado à Ordem de Serviço " + (ag.getNumeroOsGerada() != null ? ag.getNumeroOsGerada() : "")
                            + ". Fale diretamente com a oficina para alterações.");
        }

        ag.setStatus(StatusAgendamentoOficina.CANCELADO);
        ag.setCanceladoEm(LocalDateTime.now());
        ag.setMotivoCancelamento(!isBlank(motivoRaw) ? trimOrNull(motivoRaw, 500) : "Cancelado pelo cliente no site");
        OficinaAgendamento salvo = agendamentoRepository.save(ag);

        notificacaoService.notificarEquipeOficina(
                "Agendamento Cancelado pelo Cliente: " + salvo.getProtocolo(),
                ag.getCliente().getNome() + " cancelou o agendamento de "
                        + salvo.getDataAgendada().format(DATA_BR) + " às " + salvo.getHorarioPreferencial() + ".",
                "/admin/oficina?aba=AGENDAMENTOS",
                salvo.getProtocolo()
        );

        return toAgendamentoDto(salvo);
    }

    // ==================== 4. CLIENTE AUTENTICADO: APROVAR ORÇAMENTO & PAGAR OS ONLINE ====================

    @Transactional
    public OrdemServicoDetalheDTO aprovarMinhaOs(Long usuarioId, Long osId, AprovarOsPublicaRequest req) {
        OrdemServico os = buscarOsDoCliente(usuarioId, osId);
        if (isBlank(os.getTokenPublico())) {
            os.setTokenPublico(OrdemServico.gerarTokenPublicoSeguro());
            osRepository.save(os);
        }
        String nomeAprovador = req != null && !isBlank(req.nomeAprovador())
                ? req.nomeAprovador().trim()
                : os.getCliente().getNome();
        String obs = req != null ? req.observacao() : null;

        oficinaService.aprovarOsPublica(os.getTokenPublico(), new AprovarOsPublicaRequest(nomeAprovador, obs));

        notificacaoService.notificarEquipeOficina(
                "✅ Orçamento Aprovado Online: " + os.getNumeroOs(),
                os.getCliente().getNome() + " aprovou o orçamento do veículo "
                        + os.getVeiculo().getMontadora() + " " + os.getVeiculo().getModelo() + " pelo site!",
                "/admin/oficina/ordens?osId=" + os.getId(),
                os.getNumeroOs()
        );

        return oficinaService.obterDetalhe(osId);
    }

    @Transactional
    public OrdemServicoDetalheDTO pagarMinhaOsOnline(Long usuarioId, Long osId, PagarOsOnlineRequest req) {
        OrdemServico os = buscarOsDoCliente(usuarioId, osId);
        if (os.getStatus() == StatusOrdemServico.CANCELADA) {
            throw new RegraNegocioException("Esta Ordem de Serviço foi cancelada.");
        }
        if (os.getStatusPagamento() == StatusPagamentoOs.PAGO) {
            throw new RegraNegocioException("Esta Ordem de Serviço já está paga.");
        }
        if (os.getStatus() != StatusOrdemServico.PRONTO_RETIRADA) {
            throw new RegraNegocioException(
                    "O pagamento só é liberado quando o serviço estiver terminado e marcado como 'Pronto p/ Retirar'.");
        }

        String forma = req != null && "CARTAO_CREDITO".equalsIgnoreCase(req.formaPagamento())
                ? "CARTAO_CREDITO"
                : "PIX";
        int parcelas = "CARTAO_CREDITO".equals(forma) && req.parcelas() != null
                ? Math.min(12, Math.max(1, req.parcelas()))
                : 1;
        String finalCartao = req != null && !isBlank(req.ultimosDigitosCartao())
                ? req.ultimosDigitosCartao().replaceAll("\\D", "")
                : "";
        String detalhes = "CARTAO_CREDITO".equals(forma)
                ? "Cartão Online (" + parcelas + "x" + (!finalCartao.isEmpty() ? " · final " + finalCartao : "") + ") pelo Portal do Cliente"
                : "PIX Online confirmado pelo Portal do Cliente";

        OrdemServicoDetalheDTO concluida = oficinaService.finalizarEReceberNaOs(
                osId,
                new ReceberOsRequest(forma, parcelas, os.getTotal(), detalhes, "Pago online pelo cliente"),
                usuarioId
        );

        notificacaoService.notificarEquipeOficina(
                "💲 OS Paga Online pelo Cliente: " + os.getNumeroOs(),
                os.getCliente().getNome() + " realizou o pagamento online (" + forma + ") da " + os.getNumeroOs() + ". Veículo pronto para liberação!",
                "/admin/oficina/ordens?osId=" + os.getId(),
                os.getNumeroOs()
        );

        return concluida;
    }

    // ==================== 5. ADMIN / DONO: GESTÃO DE AGENDAMENTOS & CONVERSÃO EM OS ====================

    @Transactional(readOnly = true)
    public AdminAgendamentosResumoDTO listarAgendamentosAdmin(String statusFiltro, LocalDate dataFiltro, String busca) {
        List<OficinaAgendamento> todos = agendamentoRepository.findAllByOrderByDataAgendadaAscHorarioPreferencialAscCriadoEmDesc();
        LocalDate hoje = LocalDate.now();

        long pendentes = todos.stream().filter(a -> a.getStatus() == StatusAgendamentoOficina.PENDENTE).count();
        long confirmadosHoje = todos.stream()
                .filter(a -> a.getStatus() == StatusAgendamentoOficina.CONFIRMADO && hoje.equals(a.getDataAgendada()))
                .count();
        long totalAtivos = todos.stream()
                .filter(a -> a.getStatus() == StatusAgendamentoOficina.PENDENTE || a.getStatus() == StatusAgendamentoOficina.CONFIRMADO)
                .count();

        StatusAgendamentoOficina stEnum = parseStatusAgendamentoOpcional(statusFiltro);
        String termo = busca != null ? busca.trim().toLowerCase(Locale.ROOT) : "";
        String termoDig = termo.replaceAll("\\D", "");

        List<AgendamentoOficinaDTO> filtrados = todos.stream()
                .filter(a -> {
                    if ("ATIVOS".equalsIgnoreCase(statusFiltro)) {
                        return a.getStatus() == StatusAgendamentoOficina.PENDENTE
                                || a.getStatus() == StatusAgendamentoOficina.CONFIRMADO;
                    }
                    return stEnum == null || a.getStatus() == stEnum;
                })
                .filter(a -> dataFiltro == null || dataFiltro.equals(a.getDataAgendada()))
                .filter(a -> {
                    if (termo.isEmpty()) return true;
                    String prot = safeLower(a.getProtocolo());
                    String placa = safeLower(a.getPlacaInformada());
                    String carro = safeLower(a.getMontadoraInformada() + " " + a.getModeloInformado());
                    String cli = a.getCliente() != null ? safeLower(a.getCliente().getNome()) : "";
                    String doc = a.getCliente() != null && a.getCliente().getDocumentoPrincipal() != null
                            ? a.getCliente().getDocumentoPrincipal() : "";
                    String serv = safeLower(a.getServicosResumo());
                    return prot.contains(termo)
                            || placa.contains(termo.replace("-", ""))
                            || carro.contains(termo)
                            || cli.contains(termo)
                            || serv.contains(termo)
                            || (!termoDig.isEmpty() && doc.contains(termoDig));
                })
                .map(this::toAgendamentoDto)
                .toList();

        return new AdminAgendamentosResumoDTO(pendentes, confirmadosHoje, totalAtivos, filtrados);
    }

    @Transactional
    public AgendamentoOficinaDTO atualizarAgendamentoAdmin(Long agendamentoId, AdminAtualizarAgendamentoRequest req, Long operadorId) {
        OficinaAgendamento ag = agendamentoRepository.findDetailedById(agendamentoId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Agendamento não encontrado."));
        if (req == null) {
            throw new RegraNegocioException("Informe os dados para atualização do agendamento.");
        }

        boolean reagendou = false;
        if (req.dataAgendada() != null && !req.dataAgendada().equals(ag.getDataAgendada())) {
            if (req.dataAgendada().isBefore(LocalDate.now())) {
                throw new RegraNegocioException("A nova data do agendamento não pode estar no passado.");
            }
            if (req.dataAgendada().getDayOfWeek() == DayOfWeek.SUNDAY) {
                throw new RegraNegocioException("A oficina não abre aos domingos.");
            }
            ag.setDataAgendada(req.dataAgendada());
            reagendou = true;
        }
        if (!isBlank(req.horarioPreferencial()) && !req.horarioPreferencial().trim().equals(ag.getHorarioPreferencial())) {
            String novoHor = req.horarioPreferencial().trim();
            if (!OficinaAgendaService.HORARIOS_POSSIVEIS.contains(novoHor) && !HORARIOS_PADRAO.contains(novoHor)) {
                throw new RegraNegocioException("Horário inválido.");
            }
            ag.setHorarioPreferencial(novoHor);
            ag.setPeriodo(OficinaAgendaService.resolverPeriodo(novoHor));
            reagendou = true;
        }

        if (req.observacaoOficina() != null) {
            ag.setObservacaoOficina(trimOrNull(req.observacaoOficina(), 1000));
        }

        StatusAgendamentoOficina statusAnterior = ag.getStatus();
        StatusAgendamentoOficina novoStatus = parseStatusAgendamentoOpcional(req.status());
        if (novoStatus != null && novoStatus != statusAnterior) {
            if (statusAnterior == StatusAgendamentoOficina.EM_ATENDIMENTO && novoStatus == StatusAgendamentoOficina.CANCELADO) {
                throw new RegraNegocioException("Este agendamento já gerou a OS " + ag.getNumeroOsGerada() + ". Cancele a OS caso necessário.");
            }
            ag.setStatus(novoStatus);
            if (novoStatus == StatusAgendamentoOficina.CONFIRMADO) {
                ag.setConfirmadoEm(LocalDateTime.now());
            } else if (novoStatus == StatusAgendamentoOficina.CANCELADO) {
                ag.setCanceladoEm(LocalDateTime.now());
                ag.setMotivoCancelamento(!isBlank(req.motivoCancelamento())
                        ? trimOrNull(req.motivoCancelamento(), 500)
                        : "Cancelado pela oficina");
            }
        }

        OficinaAgendamento salvo = agendamentoRepository.save(ag);

        // Dispara notificação clara ao cliente
        String dataHoraTxt = salvo.getDataAgendada().format(DATA_BR) + " às " + salvo.getHorarioPreferencial();
        String obsTxt = salvo.getObservacaoOficina() != null ? " · Mensagem da oficina: " + salvo.getObservacaoOficina() : "";
        if (salvo.getStatus() == StatusAgendamentoOficina.CONFIRMADO && (statusAnterior != StatusAgendamentoOficina.CONFIRMADO || reagendou)) {
            notificacaoService.notificarClienteOficina(
                    salvo.getCliente(),
                    reagendou ? "📅 Agendamento Confirmado com Novo Horário" : "✅ Seu Agendamento na Oficina foi Confirmado!",
                    "Veículo " + salvo.getMontadoraInformada() + " " + salvo.getModeloInformado()
                            + " confirmado para " + dataHoraTxt + obsTxt,
                    "/minha-oficina?tab=AGENDAMENTOS",
                    salvo.getProtocolo()
            );
        } else if (salvo.getStatus() == StatusAgendamentoOficina.CANCELADO && statusAnterior != StatusAgendamentoOficina.CANCELADO) {
            notificacaoService.notificarClienteOficina(
                    salvo.getCliente(),
                    "Agendamento " + salvo.getProtocolo() + " cancelado",
                    "Motivo: " + (salvo.getMotivoCancelamento() != null ? salvo.getMotivoCancelamento() : "Entre em contato para reagendar."),
                    "/minha-oficina?tab=AGENDAMENTOS",
                    salvo.getProtocolo()
            );
        }

        return toAgendamentoDto(salvo);
    }

    /**
     * Converte o Agendamento Online em uma Ordem de Serviço (OS) real em 1 clique quando o carro chega na oficina,
     * já preenchendo veículo, cliente, serviços escolhidos da tabela e queixa relatada!
     */
    @Transactional
    public OrdemServicoDetalheDTO converterAgendamentoEmOs(Long agendamentoId, Long operadorId) {
        OficinaAgendamento ag = agendamentoRepository.findDetailedById(agendamentoId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Agendamento não encontrado."));

        if (ag.getStatus() == StatusAgendamentoOficina.CANCELADO) {
            throw new RegraNegocioException("Não é possível abrir OS a partir de um agendamento cancelado.");
        }
        if (ag.getOrdemServicoId() != null) {
            return oficinaService.obterDetalhe(ag.getOrdemServicoId());
        }

        OficinaVeiculo veiculo = ag.getVeiculo();
        if (veiculo == null) {
            VeiculoDTO vDto = cadastrarMeuVeiculo(ag.getCliente().getId(), new ClienteVeiculoRequest(
                    ag.getPlacaInformada(),
                    ag.getMontadoraInformada(),
                    ag.getModeloInformado(),
                    ag.getAnoInformado(),
                    ag.getAnoInformado(),
                    ag.getCorInformada(),
                    ag.getCarroceriaInformada(),
                    null,
                    "FLEX",
                    0
            ));
            veiculo = veiculoRepository.findById(vDto.id())
                    .orElseThrow(() -> new RecursoNaoEncontradoException("Veículo não encontrado."));
            ag.setVeiculo(veiculo);
        }

        List<OsItemRequest> itensIniciais = new ArrayList<>();
        for (Long servId : parseServicosIds(ag.getServicosIdsCsv())) {
            servicoRepository.findById(servId).ifPresent(serv -> itensIniciais.add(
                    new OsItemRequest(
                            null,
                            "SERVICO",
                            null,
                            serv.getId(),
                            "AGEND-" + serv.getId(),
                            serv.getNome(),
                            BigDecimal.ONE,
                            serv.getPrecoPadrao(),
                            BigDecimal.ZERO,
                            null,
                            null
                    )
            ));
        }

        StringBuilder queixa = new StringBuilder();
        queixa.append("[Agendamento Online ").append(ag.getProtocolo())
                .append(" · ").append(ag.getDataAgendada().format(DATA_BR))
                .append(" ").append(ag.getHorarioPreferencial()).append("] ");
        if (!isBlank(ag.getServicosResumo())) {
            queixa.append("Serviços solicitados: ").append(ag.getServicosResumo()).append(". ");
        }
        if (!isBlank(ag.getDescricaoProblema())) {
            queixa.append("Relato do cliente: ").append(ag.getDescricaoProblema());
        }

        OrdemServicoDetalheDTO osCriada = oficinaService.criarOrdem(
                new OrdemServicoRequest(
                        veiculo.getId(),
                        ag.getCliente().getId(),
                        null,
                        "ORCAMENTO",
                        veiculo.getKmAtual(),
                        "1/2",
                        queixa.toString().trim(),
                        null,
                        ag.getObservacaoOficina(),
                        null,
                        90,
                        BigDecimal.ZERO,
                        itensIniciais
                ),
                operadorId
        );

        ag.setStatus(StatusAgendamentoOficina.EM_ATENDIMENTO);
        if (ag.getConfirmadoEm() == null) {
            ag.setConfirmadoEm(LocalDateTime.now());
        }
        ag.setOrdemServicoId(osCriada.id());
        ag.setNumeroOsGerada(osCriada.numeroOs());
        agendamentoRepository.save(ag);

        notificacaoService.notificarClienteOficina(
                ag.getCliente(),
                "🔧 Veículo Recebido na Oficina (" + osCriada.numeroOs() + ")",
                "Seu " + veiculo.getMontadora() + " " + veiculo.getModelo()
                        + " deu entrada na oficina! Acompanhe as etapas, fotos e laudo em tempo real.",
                "/minha-oficina?tab=SERVICOS",
                osCriada.numeroOs()
        );

        return osCriada;
    }

    @Transactional(readOnly = true)
    public CalendarioMesAdminDTO obterCalendarioMesAdmin(Integer ano, Integer mes) {
        if (agendaService == null) {
            throw new RegraNegocioException("Serviço de agenda não inicializado.");
        }
        return agendaService.obterCalendarioMesAdmin(ano, mes, this::toAgendamentoDto);
    }

    // ==================== HELPERS INTERNOS ====================

    private Usuario validarClienteExistente(Long usuarioId) {
        if (usuarioId == null) {
            throw new RegraNegocioException("Faça login na sua conta para acessar Minha Garagem e Agendamentos.");
        }
        return usuarioRepository.findById(usuarioId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Cliente não encontrado."));
    }

    private OficinaVeiculo buscarVeiculoDoCliente(Long usuarioId, Long veiculoId) {
        OficinaVeiculo v = veiculoRepository.findById(veiculoId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Veículo não encontrado na sua garagem."));
        if (!v.getCliente().getId().equals(usuarioId)) {
            throw new RegraNegocioException("Este veículo não pertence à sua conta.");
        }
        return v;
    }

    private OrdemServico buscarOsDoCliente(Long usuarioId, Long osId) {
        OrdemServico os = osRepository.findDetailedById(osId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Ordem de Serviço não encontrada."));
        if (os.getCliente() == null || !os.getCliente().getId().equals(usuarioId)) {
            throw new RegraNegocioException("Esta Ordem de Serviço não pertence à sua conta.");
        }
        return os;
    }

    private void aplicarCamposVeiculoCliente(OficinaVeiculo v, ClienteVeiculoRequest req, String placaNormalizada) {
        v.setPlaca(placaNormalizada);
        if (!isBlank(req.montadora())) v.setMontadora(trimOrNull(req.montadora(), 80));
        if (!isBlank(req.modelo())) v.setModelo(trimOrNull(req.modelo(), 100));
        if (req.anoModelo() != null && req.anoModelo() >= 1950 && req.anoModelo() <= Year.now().getValue() + 2) {
            v.setAnoModelo(req.anoModelo());
            v.setAnoFabricacao(req.anoFabricacao() != null ? req.anoFabricacao() : req.anoModelo());
        }
        String cor = !isBlank(req.cor()) ? req.cor().trim().toUpperCase(Locale.ROOT) : (v.getCor() != null ? v.getCor() : "PRATA");
        v.setCor(cor);
        if (!isBlank(req.carroceria())) {
            try {
                v.setCarroceria(CarroceriaVeiculo.valueOf(req.carroceria().trim().toUpperCase(Locale.ROOT)));
            } catch (IllegalArgumentException e) {
                v.setCarroceria(OficinaService.inferirCarroceriaPorModelo(v.getModelo()));
            }
        } else {
            v.setCarroceria(OficinaService.inferirCarroceriaPorModelo(v.getModelo()));
        }
        if (!isBlank(req.motorizacao())) v.setMotorizacao(trimOrNull(req.motorizacao(), 80));
        if (!isBlank(req.combustivel())) v.setCombustivel(trimOrNull(req.combustivel().toUpperCase(Locale.ROOT), 30));
        if (req.kmAtual() != null && req.kmAtual() >= 0) v.setKmAtual(req.kmAtual());
    }

    private String validarENormalizarPlaca(String placaRaw) {
        String limpa = placaRaw == null ? "" : placaRaw.replaceAll("[^A-Za-z0-9]", "").toUpperCase(Locale.ROOT);
        if (!limpa.matches("^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$")) {
            throw new RegraNegocioException("Informe uma placa válida no padrão antigo (ABC-1234) ou Mercosul (ABC-1D23).");
        }
        return limpa;
    }

    private LocalDate proximoDiaUtilSugerido() {
        LocalDate d = LocalDate.now();
        if (LocalTime.now().isAfter(LocalTime.of(16, 15))) {
            d = d.plusDays(1);
        }
        while (d.getDayOfWeek() == DayOfWeek.SUNDAY) {
            d = d.plusDays(1);
        }
        return d;
    }

    private String gerarProtocolo() {
        long seq = agendamentoRepository.findMaxId() + 1;
        return String.format("AGD-%d-%04d", Year.now().getValue(), seq);
    }

    private List<Long> parseServicosIds(String csv) {
        if (isBlank(csv)) return List.of();
        List<Long> out = new ArrayList<>();
        for (String p : csv.split(",")) {
            try {
                out.add(Long.parseLong(p.trim()));
            } catch (NumberFormatException ignored) {}
        }
        return out;
    }

    private StatusAgendamentoOficina parseStatusAgendamentoOpcional(String raw) {
        if (isBlank(raw) || "TODOS".equalsIgnoreCase(raw.trim()) || "ATIVOS".equalsIgnoreCase(raw.trim())) {
            return null;
        }
        try {
            return StatusAgendamentoOficina.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private AgendamentoOficinaDTO toAgendamentoDto(OficinaAgendamento a) {
        Usuario c = a.getCliente();
        return new AgendamentoOficinaDTO(
                a.getId(),
                a.getProtocolo(),
                a.getStatus().name(),
                c != null ? c.getId() : null,
                c != null ? c.getNome() : "—",
                !isBlank(a.getTelefoneContato()) ? a.getTelefoneContato() : (c != null ? c.getTelefone() : null),
                c != null ? c.getEmail() : null,
                c != null ? c.getDocumentoPrincipal() : null,
                a.getVeiculo() != null ? a.getVeiculo().getId() : null,
                a.getPlacaInformada(),
                a.getMontadoraInformada(),
                a.getModeloInformado(),
                a.getAnoInformado(),
                a.getCorInformada(),
                a.getCarroceriaInformada(),
                a.getDataAgendada(),
                a.getPeriodo(),
                a.getHorarioPreferencial(),
                parseServicosIds(a.getServicosIdsCsv()),
                a.getServicosResumo(),
                a.getValorEstimado(),
                a.getDescricaoProblema(),
                a.getObservacaoOficina(),
                a.getMotivoCancelamento(),
                a.getOrdemServicoId(),
                a.getNumeroOsGerada(),
                a.getConfirmadoEm(),
                a.getCanceladoEm(),
                a.getCriadoEm(),
                a.getAtualizadoEm()
        );
    }

    private boolean isBlank(String s) {
        return s == null || s.trim().isEmpty();
    }

    private String safeLower(String s) {
        return s == null ? "" : s.toLowerCase(Locale.ROOT);
    }

    private String trimOrNull(String s, int maxLen) {
        if (s == null) return null;
        String t = s.trim();
        if (t.isEmpty()) return null;
        return t.length() > maxLen ? t.substring(0, maxLen) : t;
    }
}
