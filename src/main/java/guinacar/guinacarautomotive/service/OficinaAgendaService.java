package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.dto.oficina.ClienteOficinaDTOs.*;
import guinacar.guinacarautomotive.exception.RecursoNaoEncontradoException;
import guinacar.guinacarautomotive.exception.RegraNegocioException;
import guinacar.guinacarautomotive.model.*;
import guinacar.guinacarautomotive.repository.*;
import guinacar.guinacarautomotive.util.FeriadosBrasilUtil;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.*;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Motor dinâmico de calendário, feriados e disponibilidade horária dos mecânicos e funcionários
 * da GuinaCar Centro Automotivo.
 * <p>
 * Padrão automático para todos os mecânicos e funcionários (sem precisar configurar nada):
 * - Segunda a Sexta: 08:00, 09:00, 10:00, 11:00 e 14:00, 15:00, 16:00, 17:00
 * - Sábado:          08:00, 09:00, 10:00, 11:00 e 14:00, 15:00, 16:00
 * - Domingo e Feriados (nacionais automáticos + customizados): fechado (sem horários)
 */
@Service
public class OficinaAgendaService {

    public static final int MAX_DIAS_ANTECEDENCIA = 90;

    /** Grade completa de horários que admins/funcionários podem habilitar na configuração. */
    public static final List<String> HORARIOS_POSSIVEIS = List.of(
            "07:00", "08:00", "09:00", "10:00", "11:00", "12:00",
            "13:00", "14:00", "15:00", "16:00", "17:00", "18:00"
    );

    /** Padrão oficial GuinaCar — Segunda a Sexta: 08h às 11h e 14h às 17h. */
    public static final List<String> PADRAO_SEG_SEX = List.of(
            "08:00", "09:00", "10:00", "11:00",
            "14:00", "15:00", "16:00", "17:00"
    );

    /** Padrão oficial GuinaCar — Sábado: 08h às 11h e 14h às 16h. */
    public static final List<String> PADRAO_SABADO = List.of(
            "08:00", "09:00", "10:00", "11:00",
            "14:00", "15:00", "16:00"
    );

    private static final Set<String> TIPOS_BLOQUEIO_VALIDOS = Set.of(
            "FERIADO", "BLOQUEIO_DIA", "BLOQUEIO_HORARIOS", "FOLGA_MECANICO", "ABERTO_EXCECAO"
    );

    private static final Map<Integer, String> NOMES_DIAS = Map.of(
            1, "Segunda-feira",
            2, "Terça-feira",
            3, "Quarta-feira",
            4, "Quinta-feira",
            5, "Sexta-feira",
            6, "Sábado",
            7, "Domingo"
    );

    private final OficinaDisponibilidadeMecanicoRepository disponibilidadeRepository;
    private final OficinaFeriadoBloqueioRepository bloqueioRepository;
    private final OficinaAgendamentoRepository agendamentoRepository;
    private final UsuarioRepository usuarioRepository;

    public OficinaAgendaService(
            OficinaDisponibilidadeMecanicoRepository disponibilidadeRepository,
            OficinaFeriadoBloqueioRepository bloqueioRepository,
            OficinaAgendamentoRepository agendamentoRepository,
            UsuarioRepository usuarioRepository
    ) {
        this.disponibilidadeRepository = disponibilidadeRepository;
        this.bloqueioRepository = bloqueioRepository;
        this.agendamentoRepository = agendamentoRepository;
        this.usuarioRepository = usuarioRepository;
    }

    // ==================== 1. DISPONIBILIDADE PÚBLICA (CLIENTE) ====================

    @Transactional(readOnly = true)
    public DisponibilidadeDiaDTO consultarDisponibilidadePublica(LocalDate data) {
        LocalDate dataAlvo = data != null ? data : proximoDiaUtilDisponivel();
        LocalDate hoje = LocalDate.now();
        LocalTime agoraHora = LocalTime.now();

        if (dataAlvo.isBefore(hoje)) {
            return new DisponibilidadeDiaDTO(
                    dataAlvo, false,
                    "Não é possível agendar em datas passadas. Escolha a partir de hoje.",
                    List.of()
            );
        }
        if (dataAlvo.isAfter(hoje.plusDays(MAX_DIAS_ANTECEDENCIA))) {
            return new DisponibilidadeDiaDTO(
                    dataAlvo, false,
                    "Agendamentos disponíveis com até " + MAX_DIAS_ANTECEDENCIA + " dias de antecedência.",
                    List.of()
            );
        }

        AgendaContexto ctx = carregarContexto(dataAlvo, dataAlvo);
        CalendarioDiaAdminDTO dia = montarDiaDetalhado(dataAlvo, ctx, true, hoje, agoraHora, null);

        if (!dia.diaAtendimento()) {
            String motivo = dia.motivoFechamento() != null
                    ? dia.motivoFechamento()
                    : "Não há atendimento na oficina nesta data.";
            return new DisponibilidadeDiaDTO(dataAlvo, false, motivo, List.of());
        }

        List<SlotHorarioDTO> slots = dia.horarios().stream()
                .map(s -> new SlotHorarioDTO(
                        s.horario(),
                        s.periodo(),
                        s.capacidadeTotal(),
                        s.vagasRestantes(),
                        s.disponivel(),
                        s.motivoIndisponivel()
                ))
                .toList();

        boolean temAlgumLivre = slots.stream().anyMatch(SlotHorarioDTO::disponivel);
        String msg;
        if (!temAlgumLivre) {
            msg = "Todos os horários desta data já foram preenchidos. Escolha outro dia no calendário.";
        } else if (dataAlvo.getDayOfWeek() == DayOfWeek.SATURDAY) {
            msg = "Sábado · Atendimento das 08h às 11h e 14h às 16h (" + dia.vagasRestantes() + " vaga(s) aberta(s))";
        } else {
            msg = "Atendimento das 08h às 11h e 14h às 17h (" + dia.vagasRestantes() + " vaga(s) aberta(s))";
        }
        return new DisponibilidadeDiaDTO(dataAlvo, true, msg, slots);
    }

    @Transactional(readOnly = true)
    public CalendarioMesPublicoDTO consultarCalendarioPublico(Integer anoReq, Integer mesReq) {
        YearMonth ym = resolverYearMonth(anoReq, mesReq);
        LocalDate inicio = ym.atDay(1);
        LocalDate fim = ym.atEndOfMonth();
        LocalDate hoje = LocalDate.now();
        LocalDate limite = hoje.plusDays(MAX_DIAS_ANTECEDENCIA);
        LocalTime agoraHora = LocalTime.now();

        AgendaContexto ctx = carregarContexto(inicio, fim);
        List<CalendarioDiaPublicoDTO> dias = new ArrayList<>();

        for (int d = 1; d <= ym.lengthOfMonth(); d++) {
            LocalDate data = ym.atDay(d);
            if (data.isBefore(hoje) || data.isAfter(limite)) {
                Optional<String> feriado = resolverNomeFeriado(data, ctx);
                boolean ehDom = data.getDayOfWeek() == DayOfWeek.SUNDAY;
                dias.add(new CalendarioDiaPublicoDTO(
                        data,
                        data.getDayOfWeek().getValue(),
                        false,
                        ehDom,
                        feriado.isPresent(),
                        feriado.orElse(null),
                        data.isBefore(hoje) ? "Data passada" : "Acima do limite de antecedência",
                        0,
                        0
                ));
                continue;
            }
            CalendarioDiaAdminDTO det = montarDiaDetalhado(data, ctx, true, hoje, agoraHora, null);
            dias.add(new CalendarioDiaPublicoDTO(
                    det.data(),
                    det.diaSemana(),
                    det.diaAtendimento(),
                    det.ehDomingo(),
                    det.ehFeriado(),
                    det.nomeFeriado(),
                    det.motivoFechamento(),
                    det.totalVagas(),
                    det.vagasRestantes()
            ));
        }

        return new CalendarioMesPublicoDTO(ym.getYear(), ym.getMonthValue(), dias);
    }

    @Transactional(readOnly = true)
    public LocalDate proximoDiaUtilDisponivel() {
        LocalDate hoje = LocalDate.now();
        LocalTime agora = LocalTime.now();
        LocalDate inicio = agora.isAfter(LocalTime.of(16, 40)) ? hoje.plusDays(1) : hoje;
        LocalDate fim = inicio.plusDays(30);
        AgendaContexto ctx = carregarContexto(inicio, fim);

        for (int i = 0; i <= 30; i++) {
            LocalDate candidato = inicio.plusDays(i);
            CalendarioDiaAdminDTO det = montarDiaDetalhado(candidato, ctx, true, hoje, agora, null);
            if (det.diaAtendimento() && det.vagasRestantes() > 0) {
                return candidato;
            }
        }
        return inicio;
    }

    // ==================== 2. CALENDÁRIO MENSAL COMPLETO (ADMIN / FUNCIONÁRIO) ====================

    @Transactional(readOnly = true)
    public CalendarioMesAdminDTO obterCalendarioMesAdmin(
            Integer anoReq,
            Integer mesReq,
            java.util.function.Function<OficinaAgendamento, AgendamentoOficinaDTO> dtoMapper
    ) {
        YearMonth ym = resolverYearMonth(anoReq, mesReq);
        LocalDate inicio = ym.atDay(1);
        LocalDate fim = ym.atEndOfMonth();
        LocalDate hoje = LocalDate.now();
        LocalTime agoraHora = LocalTime.now();

        AgendaContexto ctx = carregarContexto(inicio, fim);
        List<CalendarioDiaAdminDTO> dias = new ArrayList<>();

        int totalAgend = 0;
        int pendMes = 0;
        int confMes = 0;
        int emAtendMes = 0;
        int vagasAbertasMes = 0;

        for (int d = 1; d <= ym.lengthOfMonth(); d++) {
            LocalDate data = ym.atDay(d);
            CalendarioDiaAdminDTO det = montarDiaDetalhado(data, ctx, false, hoje, agoraHora, dtoMapper);
            dias.add(det);

            pendMes += det.agendamentosPendentes();
            confMes += det.agendamentosConfirmados();
            emAtendMes += det.agendamentosEmAtendimento();
            totalAgend += det.agendamentosPendentes() + det.agendamentosConfirmados() + det.agendamentosEmAtendimento();
            if (!data.isBefore(hoje)) {
                vagasAbertasMes += det.vagasRestantes();
            }
        }

        return new CalendarioMesAdminDTO(
                ym.getYear(),
                ym.getMonthValue(),
                totalAgend,
                pendMes,
                confMes,
                emAtendMes,
                vagasAbertasMes,
                dias
        );
    }

    // ==================== 3. CONFIGURAÇÃO DE HORÁRIOS E FERIADOS (ADMIN / FUNCIONÁRIO) ====================

    @Transactional(readOnly = true)
    public AgendaConfigDTO obterConfiguracaoAgenda() {
        List<Usuario> equipe = usuarioRepository.findEquipeOficinaAtiva();
        List<OficinaDisponibilidadeMecanico> todasRegras = disponibilidadeRepository.findAllByOrderByDiaSemanaAsc();

        Map<Integer, DiaSemanaRegra> padrao = montarMapaPadraoGlobal(todasRegras);
        Map<Long, List<OficinaDisponibilidadeMecanico>> regrasPorUsuario = todasRegras.stream()
                .filter(r -> r.getMecanico() != null)
                .collect(Collectors.groupingBy(r -> r.getMecanico().getId()));

        List<DiaSemanaConfigDTO> padraoDto = converterMapaParaDtos(padrao);

        List<ProfissionalAgendaConfigDTO> equipeDto = equipe.stream()
                .map(u -> {
                    List<OficinaDisponibilidadeMecanico> custom = regrasPorUsuario.getOrDefault(u.getId(), List.of());
                    boolean usandoPadrao = custom.isEmpty();
                    Map<Integer, DiaSemanaRegra> mapaUsuario = usandoPadrao
                            ? padrao
                            : montarMapaUsuario(custom, padrao);
                    return new ProfissionalAgendaConfigDTO(
                            u.getId(),
                            u.getNome(),
                            u.getCargo(),
                            u.getRole() != null ? u.getRole().name() : "FUNCIONARIO",
                            u.isMecanico(),
                            u.getFotoPerfilUrl(),
                            usandoPadrao,
                            converterMapaParaDtos(mapaUsuario)
                    );
                })
                .toList();

        List<FeriadoBloqueioDTO> bloqueiosDto = bloqueioRepository.findAllByOrderByDataAsc().stream()
                .map(this::toBloqueioDto)
                .toList();

        int anoAtual = LocalDate.now().getYear();
        List<FeriadoNacionalDTO> nacionais = new ArrayList<>();
        FeriadosBrasilUtil.listarFeriadosNacionais(anoAtual)
                .forEach(f -> nacionais.add(new FeriadoNacionalDTO(f.data(), f.nome(), f.movel())));
        FeriadosBrasilUtil.listarFeriadosNacionais(anoAtual + 1)
                .forEach(f -> nacionais.add(new FeriadoNacionalDTO(f.data(), f.nome(), f.movel())));

        return new AgendaConfigDTO(HORARIOS_POSSIVEIS, padraoDto, equipeDto, bloqueiosDto, nacionais);
    }

    @Transactional
    public AgendaConfigDTO salvarPadraoOficina(SalvarAgendaPadraoRequest req) {
        if (req == null || req.dias() == null || req.dias().isEmpty()) {
            throw new RegraNegocioException("Informe os horários da semana para salvar o padrão da oficina.");
        }
        validarDiasRequest(req.dias());

        disponibilidadeRepository.deleteByMecanicoIsNull();
        disponibilidadeRepository.flush();

        Map<Integer, DiaSemanaConfigRequest> porDia = req.dias().stream()
                .collect(Collectors.toMap(DiaSemanaConfigRequest::diaSemana, d -> d, (a, b) -> b));

        for (int dia = 1; dia <= 7; dia++) {
            DiaSemanaConfigRequest dReq = porDia.get(dia);
            List<String> horarios = dReq != null && dReq.ativo()
                    ? normalizarHorarios(dReq.horarios())
                    : List.of();
            boolean ativo = dReq != null && dReq.ativo() && !horarios.isEmpty();

            OficinaDisponibilidadeMecanico ent = new OficinaDisponibilidadeMecanico();
            ent.setMecanico(null);
            ent.setDiaSemana(dia);
            ent.setAtivo(ativo);
            ent.setHorariosCsv(String.join(",", horarios));
            disponibilidadeRepository.save(ent);
        }

        return obterConfiguracaoAgenda();
    }

    @Transactional
    public AgendaConfigDTO restaurarPadraoGuinacar() {
        disponibilidadeRepository.deleteByMecanicoIsNull();
        disponibilidadeRepository.flush();
        return obterConfiguracaoAgenda();
    }

    @Transactional
    public AgendaConfigDTO salvarAgendaProfissional(Long usuarioId, SalvarAgendaProfissionalRequest req) {
        Usuario usuario = usuarioRepository.findById(usuarioId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Profissional não encontrado."));
        if (req == null) {
            throw new RegraNegocioException("Informe a configuração de horários do profissional.");
        }

        disponibilidadeRepository.deleteByMecanicoId(usuarioId);
        disponibilidadeRepository.flush();

        if (!req.usandoPadrao()) {
            if (req.dias() == null || req.dias().isEmpty()) {
                throw new RegraNegocioException("Informe os dias e horários personalizados do profissional.");
            }
            validarDiasRequest(req.dias());

            Map<Integer, DiaSemanaConfigRequest> porDia = req.dias().stream()
                    .collect(Collectors.toMap(DiaSemanaConfigRequest::diaSemana, d -> d, (a, b) -> b));

            for (int dia = 1; dia <= 7; dia++) {
                DiaSemanaConfigRequest dReq = porDia.get(dia);
                List<String> horarios = dReq != null && dReq.ativo()
                        ? normalizarHorarios(dReq.horarios())
                        : List.of();
                boolean ativo = dReq != null && dReq.ativo() && !horarios.isEmpty();

                OficinaDisponibilidadeMecanico ent = new OficinaDisponibilidadeMecanico();
                ent.setMecanico(usuario);
                ent.setDiaSemana(dia);
                ent.setAtivo(ativo);
                ent.setHorariosCsv(String.join(",", horarios));
                disponibilidadeRepository.save(ent);
            }
        }

        return obterConfiguracaoAgenda();
    }

    @Transactional
    public FeriadoBloqueioDTO criarBloqueioOuFeriado(CriarBloqueioAgendaRequest req) {
        if (req == null || req.data() == null) {
            throw new RegraNegocioException("Informe a data do feriado ou bloqueio.");
        }
        String tipo = req.tipo() != null ? req.tipo().trim().toUpperCase(Locale.ROOT) : "FERIADO";
        if (!TIPOS_BLOQUEIO_VALIDOS.contains(tipo)) {
            throw new RegraNegocioException("Tipo de bloqueio inválido: " + tipo);
        }
        String descricao = req.descricao() != null ? req.descricao().trim() : "";
        if (descricao.isEmpty()) {
            descricao = switch (tipo) {
                case "FERIADO" -> "Feriado (Oficina Fechada)";
                case "FOLGA_MECANICO" -> "Folga / Ausência programada";
                case "ABERTO_EXCECAO" -> "Atendimento especial em feriado";
                case "BLOQUEIO_HORARIOS" -> "Bloqueio parcial de horários";
                default -> "Oficina fechada";
            };
        }
        if (descricao.length() > 140) {
            descricao = descricao.substring(0, 140);
        }

        Usuario mecanico = null;
        if (req.mecanicoId() != null) {
            mecanico = usuarioRepository.findById(req.mecanicoId())
                    .orElseThrow(() -> new RecursoNaoEncontradoException("Mecânico/funcionário não encontrado."));
        } else if ("FOLGA_MECANICO".equals(tipo)) {
            throw new RegraNegocioException("Selecione o mecânico ou funcionário para registrar a folga.");
        }

        List<String> horariosBloq = normalizarHorarios(req.horariosBloqueados());
        if ("BLOQUEIO_HORARIOS".equals(tipo) && horariosBloq.isEmpty()) {
            throw new RegraNegocioException("Selecione ao menos um horário para o bloqueio parcial.");
        }

        OficinaFeriadoBloqueio ent = new OficinaFeriadoBloqueio();
        ent.setData(req.data());
        ent.setRecorrenteAnual(Boolean.TRUE.equals(req.recorrenteAnual()) && "FERIADO".equals(tipo));
        ent.setTipo(tipo);
        ent.setMecanico(mecanico);
        ent.setHorariosBloqueadosCsv(horariosBloq.isEmpty() ? null : String.join(",", horariosBloq));
        ent.setDescricao(descricao);

        return toBloqueioDto(bloqueioRepository.save(ent));
    }

    @Transactional
    public void removerBloqueioOuFeriado(Long id) {
        OficinaFeriadoBloqueio ent = bloqueioRepository.findById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Feriado ou bloqueio não encontrado."));
        bloqueioRepository.delete(ent);
    }

    // ==================== 4. MOTOR INTERNO DE CÁLCULO ====================

    private record DiaSemanaRegra(boolean ativo, List<String> horarios) {}

    private record AgendaContexto(
            List<Usuario> equipe,
            Map<Integer, DiaSemanaRegra> padraoGlobal,
            Map<Long, Map<Integer, DiaSemanaRegra>> mapaPorProfissional,
            List<OficinaFeriadoBloqueio> bloqueios,
            Map<LocalDate, List<OficinaAgendamento>> agendamentosPorDia
    ) {}

    private AgendaContexto carregarContexto(LocalDate inicio, LocalDate fim) {
        List<Usuario> equipe = usuarioRepository.findEquipeOficinaAtiva();
        List<OficinaDisponibilidadeMecanico> todasRegras = disponibilidadeRepository.findAllByOrderByDiaSemanaAsc();
        Map<Integer, DiaSemanaRegra> padraoGlobal = montarMapaPadraoGlobal(todasRegras);

        Map<Long, List<OficinaDisponibilidadeMecanico>> regrasPorUsuario = todasRegras.stream()
                .filter(r -> r.getMecanico() != null)
                .collect(Collectors.groupingBy(r -> r.getMecanico().getId()));

        Map<Long, Map<Integer, DiaSemanaRegra>> mapaPorProfissional = new LinkedHashMap<>();
        for (Usuario u : equipe) {
            List<OficinaDisponibilidadeMecanico> custom = regrasPorUsuario.getOrDefault(u.getId(), List.of());
            mapaPorProfissional.put(u.getId(), custom.isEmpty() ? padraoGlobal : montarMapaUsuario(custom, padraoGlobal));
        }

        List<OficinaFeriadoBloqueio> bloqueios = bloqueioRepository
                .findByDataBetweenOrRecorrenteAnualTrueOrderByDataAsc(inicio, fim);

        List<OficinaAgendamento> agends = agendamentoRepository
                .findByDataAgendadaBetweenOrderByDataAgendadaAscHorarioPreferencialAscCriadoEmAsc(inicio, fim);

        Map<LocalDate, List<OficinaAgendamento>> porDia = agends.stream()
                .filter(a -> a.getStatus() != StatusAgendamentoOficina.CANCELADO)
                .collect(Collectors.groupingBy(OficinaAgendamento::getDataAgendada));

        return new AgendaContexto(equipe, padraoGlobal, mapaPorProfissional, bloqueios, porDia);
    }

    private CalendarioDiaAdminDTO montarDiaDetalhado(
            LocalDate data,
            AgendaContexto ctx,
            boolean modoPublico,
            LocalDate hoje,
            LocalTime agoraHora,
            java.util.function.Function<OficinaAgendamento, AgendamentoOficinaDTO> dtoMapper
    ) {
        int diaSemana = data.getDayOfWeek().getValue();
        boolean ehDomingo = data.getDayOfWeek() == DayOfWeek.SUNDAY;

        List<OficinaFeriadoBloqueio> bloqueiosDoDia = ctx.bloqueios().stream()
                .filter(b -> bloqueioAplicaNaData(b, data))
                .toList();

        boolean temExcecaoAbertura = bloqueiosDoDia.stream()
                .anyMatch(b -> b.getMecanico() == null && "ABERTO_EXCECAO".equalsIgnoreCase(b.getTipo()));

        Optional<OficinaFeriadoBloqueio> fechamentoCustom = bloqueiosDoDia.stream()
                .filter(b -> b.getMecanico() == null
                        && ("FERIADO".equalsIgnoreCase(b.getTipo()) || "BLOQUEIO_DIA".equalsIgnoreCase(b.getTipo())))
                .findFirst();

        Optional<String> feriadoNacional = FeriadosBrasilUtil.obterFeriadoNacional(data);

        boolean ehFeriado = false;
        String nomeFeriado = null;
        String motivoFechamento = null;

        if (fechamentoCustom.isPresent()) {
            ehFeriado = "FERIADO".equalsIgnoreCase(fechamentoCustom.get().getTipo());
            nomeFeriado = ehFeriado ? fechamentoCustom.get().getDescricao() : null;
            motivoFechamento = ehFeriado
                    ? "Feriado: " + fechamentoCustom.get().getDescricao() + " (Oficina fechada)"
                    : fechamentoCustom.get().getDescricao();
        } else if (feriadoNacional.isPresent() && !temExcecaoAbertura) {
            ehFeriado = true;
            nomeFeriado = feriadoNacional.get();
            motivoFechamento = "Feriado Nacional: " + feriadoNacional.get() + " (Oficina fechada)";
        }

        // Horários bloqueados para a oficina inteira nesta data
        Set<String> bloqueadosGlobais = new HashSet<>();
        for (OficinaFeriadoBloqueio b : bloqueiosDoDia) {
            if (b.getMecanico() == null && "BLOQUEIO_HORARIOS".equalsIgnoreCase(b.getTipo())) {
                bloqueadosGlobais.addAll(parseCsvHorarios(b.getHorariosBloqueadosCsv()));
            }
        }

        List<OficinaAgendamento> agendsDoDia = ctx.agendamentosPorDia().getOrDefault(data, List.of());
        Map<String, List<OficinaAgendamento>> agendsPorHorario = agendsDoDia.stream()
                .collect(Collectors.groupingBy(OficinaAgendamento::getHorarioPreferencial));

        int pendentes = (int) agendsDoDia.stream().filter(a -> a.getStatus() == StatusAgendamentoOficina.PENDENTE).count();
        int confirmados = (int) agendsDoDia.stream().filter(a -> a.getStatus() == StatusAgendamentoOficina.CONFIRMADO).count();
        int emAtendimento = (int) agendsDoDia.stream().filter(a -> a.getStatus() == StatusAgendamentoOficina.EM_ATENDIMENTO).count();

        // Mapa horário -> profissionais disponíveis naquele horário
        Map<String, List<ProfissionalAgendaResumoDTO>> dispPorHorario = new LinkedHashMap<>();

        if (motivoFechamento == null) {
            // Se não houver nenhum usuário de equipe cadastrado (ex.: ambiente de teste vazio), usa capacidade base 2
            if (ctx.equipe().isEmpty()) {
                DiaSemanaRegra regraPadrao = ctx.padraoGlobal().get(diaSemana);
                if (regraPadrao != null && regraPadrao.ativo()) {
                    for (String h : regraPadrao.horarios()) {
                        if (!bloqueadosGlobais.contains(h)) {
                            dispPorHorario.computeIfAbsent(h, k -> new ArrayList<>())
                                    .add(new ProfissionalAgendaResumoDTO(0L, "Equipe Oficina", "Box", "ADMIN", true, null));
                        }
                    }
                }
            } else {
                for (Usuario prof : ctx.equipe()) {
                    // Verifica se o profissional está de folga o dia inteiro
                    boolean folgaDiaTodo = bloqueiosDoDia.stream()
                            .anyMatch(b -> b.getMecanico() != null
                                    && prof.getId().equals(b.getMecanico().getId())
                                    && ("FOLGA_MECANICO".equalsIgnoreCase(b.getTipo())
                                        || "BLOQUEIO_DIA".equalsIgnoreCase(b.getTipo()))
                                    && (b.getHorariosBloqueadosCsv() == null || b.getHorariosBloqueadosCsv().isBlank()));
                    if (folgaDiaTodo) continue;

                    Set<String> bloqProf = new HashSet<>();
                    for (OficinaFeriadoBloqueio b : bloqueiosDoDia) {
                        if (b.getMecanico() != null && prof.getId().equals(b.getMecanico().getId())) {
                            bloqProf.addAll(parseCsvHorarios(b.getHorariosBloqueadosCsv()));
                        }
                    }

                    Map<Integer, DiaSemanaRegra> mapaProf = ctx.mapaPorProfissional().getOrDefault(prof.getId(), ctx.padraoGlobal());
                    DiaSemanaRegra regra = mapaProf.get(diaSemana);
                    if (regra == null || !regra.ativo()) continue;

                    ProfissionalAgendaResumoDTO resumo = new ProfissionalAgendaResumoDTO(
                            prof.getId(),
                            prof.getNome(),
                            prof.getCargo(),
                            prof.getRole() != null ? prof.getRole().name() : "FUNCIONARIO",
                            prof.isMecanico(),
                            prof.getFotoPerfilUrl()
                    );

                    for (String h : regra.horarios()) {
                        if (!bloqueadosGlobais.contains(h) && !bloqProf.contains(h)) {
                            dispPorHorario.computeIfAbsent(h, k -> new ArrayList<>()).add(resumo);
                        }
                    }
                }
            }
        }

        // Conjunto ordenado de horários do dia (horários disponíveis + eventuais agendamentos legados como 09:30)
        TreeSet<String> horariosDoDia = new TreeSet<>(dispPorHorario.keySet());
        if (!modoPublico) {
            horariosDoDia.addAll(agendsPorHorario.keySet());
        }

        boolean diaAtendimento = motivoFechamento == null && !dispPorHorario.isEmpty();
        if (!diaAtendimento && motivoFechamento == null) {
            motivoFechamento = ehDomingo
                    ? "O Centro Automotivo não funciona aos domingos. Atendemos de segunda a sexta (08h às 11h e 14h às 17h) e aos sábados (08h às 11h e 14h às 16h)."
                    : "Nenhum mecânico disponível nesta data.";
        }

        List<CalendarioSlotAdminDTO> slots = new ArrayList<>();
        int totalVagas = 0;
        int totalOcupadas = 0;
        int totalRestantes = 0;

        for (String h : horariosDoDia) {
            List<ProfissionalAgendaResumoDTO> profs = dispPorHorario.getOrDefault(h, List.of());
            List<OficinaAgendamento> agendsSlot = agendsPorHorario.getOrDefault(h, List.of());
            int cap = profs.size();
            int ocup = agendsSlot.size();
            int rest = Math.max(0, cap - ocup);

            String periodo = resolverPeriodo(h);
            boolean encerradoHoje = false;
            if (modoPublico && data.equals(hoje)) {
                try {
                    LocalTime horaSlot = LocalTime.parse(h);
                    if (!horaSlot.isAfter(agoraHora.plusMinutes(20))) {
                        encerradoHoje = true;
                    }
                } catch (Exception ignored) {}
            }

            boolean disp = !encerradoHoje && rest > 0 && motivoFechamento == null;
            int vagasEfetivasRestantes = encerradoHoje ? 0 : rest;
            String motivoIndisp = null;
            if (encerradoHoje) {
                motivoIndisp = "Horário encerrado hoje";
            } else if (cap == 0) {
                motivoIndisp = "Sem mecânico disponível";
            } else if (rest <= 0) {
                motivoIndisp = "Horário lotado";
            }

            totalVagas += cap;
            totalOcupadas += ocup;
            totalRestantes += vagasEfetivasRestantes;

            List<AgendamentoOficinaDTO> agendsDto = dtoMapper != null
                    ? agendsSlot.stream().map(dtoMapper).toList()
                    : List.of();

            slots.add(new CalendarioSlotAdminDTO(
                    h,
                    periodo,
                    cap,
                    ocup,
                    vagasEfetivasRestantes,
                    disp,
                    motivoIndisp,
                    profs,
                    agendsDto
            ));
        }

        return new CalendarioDiaAdminDTO(
                data,
                diaSemana,
                diaAtendimento,
                ehDomingo,
                ehFeriado,
                nomeFeriado,
                motivoFechamento,
                totalVagas,
                totalOcupadas,
                totalRestantes,
                pendentes,
                confirmados,
                emAtendimento,
                slots
        );
    }

    public static String resolverPeriodo(String horario) {
        if (horario == null || horario.length() < 2) return "MANHA";
        try {
            int hora = Integer.parseInt(horario.substring(0, 2));
            return hora < 13 ? "MANHA" : "TARDE";
        } catch (NumberFormatException e) {
            return "MANHA";
        }
    }

    private Optional<String> resolverNomeFeriado(LocalDate data, AgendaContexto ctx) {
        Optional<OficinaFeriadoBloqueio> custom = ctx.bloqueios().stream()
                .filter(b -> b.getMecanico() == null && "FERIADO".equalsIgnoreCase(b.getTipo()) && bloqueioAplicaNaData(b, data))
                .findFirst();
        if (custom.isPresent()) {
            return Optional.of(custom.get().getDescricao());
        }
        boolean excecao = ctx.bloqueios().stream()
                .anyMatch(b -> b.getMecanico() == null && "ABERTO_EXCECAO".equalsIgnoreCase(b.getTipo()) && bloqueioAplicaNaData(b, data));
        if (excecao) return Optional.empty();
        return FeriadosBrasilUtil.obterFeriadoNacional(data);
    }

    private boolean bloqueioAplicaNaData(OficinaFeriadoBloqueio b, LocalDate data) {
        if (b.getData() == null) return false;
        if (b.getData().equals(data)) return true;
        return b.isRecorrenteAnual()
                && b.getData().getMonthValue() == data.getMonthValue()
                && b.getData().getDayOfMonth() == data.getDayOfMonth();
    }

    private Map<Integer, DiaSemanaRegra> montarMapaPadraoGlobal(List<OficinaDisponibilidadeMecanico> todasRegras) {
        Map<Integer, DiaSemanaRegra> padrao = criarPadraoHardcoded();
        List<OficinaDisponibilidadeMecanico> globais = todasRegras.stream()
                .filter(r -> r.getMecanico() == null)
                .toList();
        if (!globais.isEmpty()) {
            for (OficinaDisponibilidadeMecanico r : globais) {
                if (r.getDiaSemana() >= 1 && r.getDiaSemana() <= 7) {
                    List<String> hrs = r.isAtivo() ? parseCsvHorarios(r.getHorariosCsv()) : List.of();
                    padrao.put(r.getDiaSemana(), new DiaSemanaRegra(r.isAtivo() && !hrs.isEmpty(), hrs));
                }
            }
        }
        return padrao;
    }

    private Map<Integer, DiaSemanaRegra> montarMapaUsuario(
            List<OficinaDisponibilidadeMecanico> custom,
            Map<Integer, DiaSemanaRegra> fallback
    ) {
        Map<Integer, DiaSemanaRegra> mapa = new LinkedHashMap<>(fallback);
        for (OficinaDisponibilidadeMecanico r : custom) {
            if (r.getDiaSemana() >= 1 && r.getDiaSemana() <= 7) {
                List<String> hrs = r.isAtivo() ? parseCsvHorarios(r.getHorariosCsv()) : List.of();
                mapa.put(r.getDiaSemana(), new DiaSemanaRegra(r.isAtivo() && !hrs.isEmpty(), hrs));
            }
        }
        return mapa;
    }

    private Map<Integer, DiaSemanaRegra> criarPadraoHardcoded() {
        Map<Integer, DiaSemanaRegra> m = new LinkedHashMap<>();
        for (int d = 1; d <= 5; d++) {
            m.put(d, new DiaSemanaRegra(true, PADRAO_SEG_SEX));
        }
        m.put(6, new DiaSemanaRegra(true, PADRAO_SABADO));
        m.put(7, new DiaSemanaRegra(false, List.of()));
        return m;
    }

    private List<DiaSemanaConfigDTO> converterMapaParaDtos(Map<Integer, DiaSemanaRegra> mapa) {
        List<DiaSemanaConfigDTO> out = new ArrayList<>();
        for (int d = 1; d <= 7; d++) {
            DiaSemanaRegra r = mapa.getOrDefault(d, new DiaSemanaRegra(false, List.of()));
            out.add(new DiaSemanaConfigDTO(
                    d,
                    NOMES_DIAS.getOrDefault(d, "Dia " + d),
                    r.ativo(),
                    r.horarios()
            ));
        }
        return out;
    }

    private FeriadoBloqueioDTO toBloqueioDto(OficinaFeriadoBloqueio b) {
        return new FeriadoBloqueioDTO(
                b.getId(),
                b.getData(),
                b.isRecorrenteAnual(),
                b.getTipo(),
                b.getMecanico() != null ? b.getMecanico().getId() : null,
                b.getMecanico() != null ? b.getMecanico().getNome() : null,
                parseCsvHorarios(b.getHorariosBloqueadosCsv()),
                b.getDescricao()
        );
    }

    private void validarDiasRequest(List<DiaSemanaConfigRequest> dias) {
        for (DiaSemanaConfigRequest d : dias) {
            if (d == null || d.diaSemana() < 1 || d.diaSemana() > 7) {
                throw new RegraNegocioException("Dia da semana inválido na configuração de horários.");
            }
        }
    }

    private List<String> normalizarHorarios(List<String> raw) {
        if (raw == null || raw.isEmpty()) return List.of();
        TreeSet<String> validos = new TreeSet<>();
        for (String h : raw) {
            if (h == null) continue;
            String t = h.trim();
            if (HORARIOS_POSSIVEIS.contains(t)) {
                validos.add(t);
            }
        }
        return new ArrayList<>(validos);
    }

    private List<String> parseCsvHorarios(String csv) {
        if (csv == null || csv.isBlank()) return List.of();
        TreeSet<String> out = new TreeSet<>();
        for (String p : csv.split(",")) {
            String t = p.trim();
            if (t.matches("^\\d{2}:\\d{2}$")) {
                out.add(t);
            }
        }
        return new ArrayList<>(out);
    }

    private YearMonth resolverYearMonth(Integer ano, Integer mes) {
        LocalDate hoje = LocalDate.now();
        int y = (ano != null && ano >= 2020 && ano <= 2100) ? ano : hoje.getYear();
        int m = (mes != null && mes >= 1 && mes <= 12) ? mes : hoje.getMonthValue();
        return YearMonth.of(y, m);
    }
}
