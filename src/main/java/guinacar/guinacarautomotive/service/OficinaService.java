package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.dto.oficina.OficinaDTOs.*;
import guinacar.guinacarautomotive.exception.RecursoNaoEncontradoException;
import guinacar.guinacarautomotive.exception.RegraNegocioException;
import guinacar.guinacarautomotive.model.*;
import guinacar.guinacarautomotive.repository.*;
import guinacar.guinacarautomotive.util.SpreadsheetExporter;
import guinacar.guinacarautomotive.util.SpreadsheetExporter.Cell;
import guinacar.guinacarautomotive.util.SpreadsheetExporter.SheetData;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.Year;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
public class OficinaService {

    private static final BigDecimal CEM = new BigDecimal("100");
    private static final DateTimeFormatter DT_BR = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");

    private final OficinaVeiculoRepository veiculoRepository;
    private final OficinaServicoCatalogoRepository servicoRepository;
    private final OrdemServicoRepository osRepository;
    private final UsuarioRepository usuarioRepository;
    private final ProdutoRepository produtoRepository;
    private final CaixaSessaoRepository caixaSessaoRepository;
    private final PedidoRepository pedidoRepository;
    private final PdvAuditLogRepository pdvAuditLogRepository;
    private final PasswordEncoder passwordEncoder;
    private final CpfValidator cpfValidator;
    private final CnpjValidator cnpjValidator;

    @Autowired(required = false)
    private NotificacaoService notificacaoService;

    @Autowired(required = false)
    private OficinaAgendamentoRepository agendamentoRepository;

    public OficinaService(
            OficinaVeiculoRepository veiculoRepository,
            OficinaServicoCatalogoRepository servicoRepository,
            OrdemServicoRepository osRepository,
            UsuarioRepository usuarioRepository,
            ProdutoRepository produtoRepository,
            CaixaSessaoRepository caixaSessaoRepository,
            PedidoRepository pedidoRepository,
            PdvAuditLogRepository pdvAuditLogRepository,
            PasswordEncoder passwordEncoder,
            CpfValidator cpfValidator,
            CnpjValidator cnpjValidator
    ) {
        this.veiculoRepository = veiculoRepository;
        this.servicoRepository = servicoRepository;
        this.osRepository = osRepository;
        this.usuarioRepository = usuarioRepository;
        this.produtoRepository = produtoRepository;
        this.caixaSessaoRepository = caixaSessaoRepository;
        this.pedidoRepository = pedidoRepository;
        this.pdvAuditLogRepository = pdvAuditLogRepository;
        this.passwordEncoder = passwordEncoder;
        this.cpfValidator = cpfValidator;
        this.cnpjValidator = cnpjValidator;
    }

    // ==================== CLIENTE RÁPIDO NA OFICINA ====================

    /**
     * Cadastra um cliente rapidamente na recepção da oficina (Pessoa Física ou Pessoa Jurídica/CNPJ)
     * exigindo apenas o Nome (telefone/WhatsApp, CPF e e-mail são opcionais para PF e NUNCA são
     * preenchidos com valores fictícios/aleatórios). Se o CPF, CNPJ ou e-mail informado já existir,
     * retorna o cliente existente automaticamente sem bloquear o atendimento.
     */
    @Transactional
    public ClienteResumoOficinaDTO cadastrarClienteRapido(ClienteRapidoOficinaRequest req) {
        if (req == null || isBlank(req.nome()) || req.nome().trim().length() < 2) {
            throw new RegraNegocioException("Informe o nome ou nome fantasia do cliente.");
        }

        String nome = trimOrNull(req.nome(), 150);
        String telDigitos = req.telefone() != null ? req.telefone().replaceAll("\\D", "") : "";
        if (!telDigitos.isEmpty() && (telDigitos.length() < 10 || telDigitos.length() > 11)) {
            throw new RegraNegocioException("Informe um telefone válido com DDD (10 ou 11 dígitos) ou deixe em branco.");
        }
        String telefoneFinal = telDigitos.isEmpty() ? null : telDigitos;

        String cpfInformado = req.cpf() != null ? req.cpf().replaceAll("\\D", "") : "";
        String cnpjInformado = req.cnpj() != null ? req.cnpj().replaceAll("\\D", "") : "";
        if (cnpjInformado.isEmpty() && cpfInformado.length() == 14) {
            cnpjInformado = cpfInformado;
            cpfInformado = "";
        }

        boolean ehPj = "PJ".equalsIgnoreCase(req.tipoPessoa() != null ? req.tipoPessoa().trim() : "")
                || !cnpjInformado.isEmpty();

        String cpfFinal = null;
        String cnpjFinal = null;
        String tipoPessoaFinal = ehPj ? "PJ" : "PF";

        if (ehPj) {
            if (cnpjInformado.isEmpty()) {
                throw new RegraNegocioException("Informe o CNPJ (14 dígitos) para cadastrar cliente Pessoa Jurídica.");
            }
            cnpjValidator.validarOuLancar(cnpjInformado);
            Optional<Usuario> existentePorCnpj = usuarioRepository.findByCnpj(cnpjInformado);
            if (existentePorCnpj.isPresent()) {
                return toClienteResumoDto(existentePorCnpj.get(), true);
            }
            cnpjFinal = cnpjInformado;
        } else if (!cpfInformado.isEmpty()) {
            cpfValidator.validarOuLancar(cpfInformado);
            Optional<Usuario> existentePorCpf = usuarioRepository.findByCpf(cpfInformado);
            if (existentePorCpf.isPresent()) {
                return toClienteResumoDto(existentePorCpf.get(), true);
            }
            cpfFinal = cpfInformado;
        }

        String emailFinal = null;
        if (!isBlank(req.email())) {
            emailFinal = req.email().trim().toLowerCase(Locale.ROOT);
            if (!emailFinal.contains("@") || !emailFinal.contains(".")) {
                throw new RegraNegocioException("Informe um e-mail válido ou deixe o campo em branco.");
            }
            Optional<Usuario> existentePorEmail = usuarioRepository.findByEmailIgnoreCase(emailFinal);
            if (existentePorEmail.isPresent()) {
                return toClienteResumoDto(existentePorEmail.get(), true);
            }
        }

        Usuario novo = new Usuario();
        novo.setNome(nome);
        novo.setTelefone(telefoneFinal);
        novo.setTipoPessoa(tipoPessoaFinal);
        novo.setCpf(cpfFinal);
        novo.setCnpj(cnpjFinal);
        novo.setRazaoSocial(ehPj ? trimOrNull(req.razaoSocial(), 180) : null);
        novo.setInscricaoEstadual(ehPj ? trimOrNull(req.inscricaoEstadual(), 30) : null);
        novo.setEmail(emailFinal);
        novo.setRole(Role.USER);
        novo.setAtivo(true);
        novo.setMecanico(false);
        novo.setComissaoMecanicoPct(BigDecimal.ZERO);
        novo.setSenha(passwordEncoder.encode("GcOfc@" + UUID.randomUUID().toString().substring(0, 12)));

        Usuario salvo = usuarioRepository.save(novo);
        return toClienteResumoDto(salvo, false);
    }

    private ClienteResumoOficinaDTO toClienteResumoDto(Usuario u, boolean jaExistia) {
        return new ClienteResumoOficinaDTO(
                u.getId(),
                u.getNome(),
                u.getTelefone(),
                u.getCpf(),
                u.getEmail(),
                jaExistia,
                u.getTipoPessoa(),
                u.getCnpj(),
                u.getRazaoSocial(),
                u.getInscricaoEstadual()
        );
    }

    // ==================== MECÂNICOS / EQUIPE ====================

    @Transactional(readOnly = true)
    public List<MecanicoOptionDTO> listarMecanicos() {
        return usuarioRepository.findEquipeOficinaAtiva().stream()
                .map(u -> new MecanicoOptionDTO(
                        u.getId(),
                        u.getNome(),
                        u.getCargo(),
                        u.getRole().name(),
                        u.isMecanico(),
                        u.getComissaoMecanicoPct() != null ? u.getComissaoMecanicoPct() : BigDecimal.ZERO
                ))
                .toList();
    }

    // ==================== VEÍCULOS / GARAGEM ====================

    @Transactional(readOnly = true)
    public List<VeiculoDTO> listarVeiculos(String busca, Boolean ativo) {
        String termo = busca != null ? busca.trim().toLowerCase(Locale.ROOT) : "";
        String termoPlaca = normalizarPlaca(busca);
        return veiculoRepository.findAllByOrderByAtualizadoEmDesc().stream()
                .filter(v -> ativo == null || v.isAtivo() == ativo)
                .filter(v -> {
                    if (termo.isEmpty()) return true;
                    String placa = v.getPlaca() != null ? v.getPlaca().toUpperCase(Locale.ROOT) : "";
                    String mont = v.getMontadora() != null ? v.getMontadora().toLowerCase(Locale.ROOT) : "";
                    String mod = v.getModelo() != null ? v.getModelo().toLowerCase(Locale.ROOT) : "";
                    String cor = v.getCor() != null ? v.getCor().toLowerCase(Locale.ROOT) : "";
                    String cliNome = v.getCliente() != null && v.getCliente().getNome() != null
                            ? v.getCliente().getNome().toLowerCase(Locale.ROOT) : "";
                    String cliRazao = v.getCliente() != null && v.getCliente().getRazaoSocial() != null
                            ? v.getCliente().getRazaoSocial().toLowerCase(Locale.ROOT) : "";
                    String cliCpf = v.getCliente() != null && v.getCliente().getCpf() != null ? v.getCliente().getCpf() : "";
                    String cliCnpj = v.getCliente() != null && v.getCliente().getCnpj() != null ? v.getCliente().getCnpj() : "";
                    String cliTel = v.getCliente() != null && v.getCliente().getTelefone() != null ? v.getCliente().getTelefone() : "";
                    String termoDig = termo.replaceAll("\\D", "");
                    return (!termoPlaca.isEmpty() && placa.contains(termoPlaca))
                            || mont.contains(termo)
                            || mod.contains(termo)
                            || cor.contains(termo)
                            || cliNome.contains(termo)
                            || cliRazao.contains(termo)
                            || cliCpf.contains(termo)
                            || cliCnpj.contains(termo)
                            || cliTel.contains(termo)
                            || (!termoDig.isEmpty() && (cliCpf.contains(termoDig) || cliCnpj.contains(termoDig) || cliTel.contains(termoDig)));
                })
                .map(this::toVeiculoDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<VeiculoDTO> listarVeiculosPorCliente(Long clienteId) {
        return veiculoRepository.findByClienteIdOrderByAtualizadoEmDesc(clienteId).stream()
                .map(this::toVeiculoDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<OrdemServicoResumoDTO> listarHistoricoVeiculo(Long veiculoId) {
        if (!veiculoRepository.existsById(veiculoId)) {
            throw new RecursoNaoEncontradoException("Veículo não encontrado.");
        }
        return osRepository.findByVeiculoIdOrderByCriadoEmDesc(veiculoId).stream()
                .map(this::toResumoDto)
                .toList();
    }

    @Transactional
    public VeiculoDTO criarVeiculo(VeiculoRequest req) {
        validarVeiculoRequest(req);
        String placa = normalizarPlaca(req.placa());
        if (veiculoRepository.existsByPlacaIgnoreCase(placa)) {
            throw new RegraNegocioException("Já existe um veículo cadastrado com a placa " + formatarPlaca(placa) + ".");
        }

        Usuario cliente = usuarioRepository.findById(req.clienteId())
                .orElseThrow(() -> new RecursoNaoEncontradoException("Cliente não encontrado."));

        OficinaVeiculo v = new OficinaVeiculo();
        aplicarDadosVeiculo(v, req, cliente, placa);
        v.setAtivo(req.ativo() == null || req.ativo());
        return toVeiculoDto(veiculoRepository.save(v));
    }

    @Transactional
    public VeiculoDTO atualizarVeiculo(Long id, VeiculoRequest req) {
        validarVeiculoRequest(req);
        OficinaVeiculo v = veiculoRepository.findById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Veículo não encontrado."));

        String placa = normalizarPlaca(req.placa());
        if (!v.getPlaca().equalsIgnoreCase(placa) && veiculoRepository.existsByPlacaIgnoreCase(placa)) {
            throw new RegraNegocioException("Já existe outro veículo cadastrado com a placa " + formatarPlaca(placa) + ".");
        }

        Usuario cliente = usuarioRepository.findById(req.clienteId())
                .orElseThrow(() -> new RecursoNaoEncontradoException("Cliente não encontrado."));

        aplicarDadosVeiculo(v, req, cliente, placa);
        if (req.ativo() != null) {
            v.setAtivo(req.ativo());
        }
        return toVeiculoDto(veiculoRepository.save(v));
    }

    private void validarVeiculoRequest(VeiculoRequest req) {
        if (req == null) throw new RegraNegocioException("Informe os dados do veículo.");
        if (req.clienteId() == null) throw new RegraNegocioException("Selecione o cliente proprietário do veículo.");
        String placa = normalizarPlaca(req.placa());
        if (placa.length() != 7) {
            throw new RegraNegocioException("Informe uma placa válida com 7 caracteres (ex.: ABC1D23 ou ABC1234).");
        }
        if (isBlank(req.montadora()) || isBlank(req.modelo())) {
            throw new RegraNegocioException("Informe a montadora e o modelo do veículo.");
        }
    }

    private void aplicarDadosVeiculo(OficinaVeiculo v, VeiculoRequest req, Usuario cliente, String placa) {
        v.setCliente(cliente);
        v.setPlaca(placa);
        v.setMontadora(req.montadora().trim());
        v.setModelo(req.modelo().trim());
        v.setModeloVeiculoId(req.modeloVeiculoId());
        v.setCarroceria(resolverCarroceria(req.carroceria(), req.modelo()));
        v.setCor(!isBlank(req.cor()) ? req.cor().trim().toUpperCase(Locale.ROOT) : "PRATA");
        v.setAnoFabricacao(req.anoFabricacao());
        v.setAnoModelo(req.anoModelo() != null ? req.anoModelo() : req.anoFabricacao());
        v.setMotorizacao(trimOrNull(req.motorizacao(), 80));
        v.setCombustivel(!isBlank(req.combustivel()) ? req.combustivel().trim().toUpperCase(Locale.ROOT) : "FLEX");
        v.setKmAtual(req.kmAtual() != null && req.kmAtual() >= 0 ? req.kmAtual() : (v.getKmAtual() != null ? v.getKmAtual() : 0));
        v.setChassi(trimOrNull(req.chassi(), 30));
        v.setFotoUrl(trimOrNull(req.fotoUrl(), 500));
        v.setObservacoes(trimOrNull(req.observacoes(), 2000));
    }

    // ==================== CATÁLOGO DE SERVIÇOS ====================

    @Transactional(readOnly = true)
    public List<ServicoCatalogoDTO> listarServicos(String busca, String categoria, Boolean ativo) {
        String termo = busca != null ? busca.trim().toLowerCase(Locale.ROOT) : "";
        String cat = (categoria != null && !"TODOS".equalsIgnoreCase(categoria.trim()))
                ? categoria.trim().toUpperCase(Locale.ROOT) : "";
        return servicoRepository.findAllByOrderByCategoriaAscNomeAsc().stream()
                .filter(s -> ativo == null || s.isAtivo() == ativo)
                .filter(s -> cat.isEmpty() || cat.equalsIgnoreCase(s.getCategoria()))
                .filter(s -> {
                    if (termo.isEmpty()) return true;
                    String nome = s.getNome() != null ? s.getNome().toLowerCase(Locale.ROOT) : "";
                    String desc = s.getDescricao() != null ? s.getDescricao().toLowerCase(Locale.ROOT) : "";
                    return nome.contains(termo) || desc.contains(termo);
                })
                .map(this::toServicoDto)
                .toList();
    }

    @Transactional
    public ServicoCatalogoDTO criarServico(ServicoCatalogoRequest req) {
        validarServicoRequest(req);
        OficinaServicoCatalogo s = new OficinaServicoCatalogo();
        s.setNome(req.nome().trim());
        s.setCategoria(!isBlank(req.categoria()) ? req.categoria().trim().toUpperCase(Locale.ROOT) : "REVISAO");
        s.setDescricao(trimOrNull(req.descricao(), 1000));
        s.setPrecoPadrao(req.precoPadrao().setScale(2, RoundingMode.HALF_UP));
        s.setTempoEstimadoMin(req.tempoEstimadoMin() != null && req.tempoEstimadoMin() > 0 ? req.tempoEstimadoMin() : 60);
        s.setGarantiaDias(req.garantiaDias() != null && req.garantiaDias() >= 0 ? req.garantiaDias() : 90);
        s.setAtivo(req.ativo() == null || req.ativo());
        return toServicoDto(servicoRepository.save(s));
    }

    @Transactional
    public ServicoCatalogoDTO atualizarServico(Long id, ServicoCatalogoRequest req) {
        validarServicoRequest(req);
        OficinaServicoCatalogo s = servicoRepository.findById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Serviço não encontrado."));
        s.setNome(req.nome().trim());
        s.setCategoria(!isBlank(req.categoria()) ? req.categoria().trim().toUpperCase(Locale.ROOT) : "REVISAO");
        s.setDescricao(trimOrNull(req.descricao(), 1000));
        s.setPrecoPadrao(req.precoPadrao().setScale(2, RoundingMode.HALF_UP));
        s.setTempoEstimadoMin(req.tempoEstimadoMin() != null && req.tempoEstimadoMin() > 0 ? req.tempoEstimadoMin() : 60);
        s.setGarantiaDias(req.garantiaDias() != null && req.garantiaDias() >= 0 ? req.garantiaDias() : 90);
        if (req.ativo() != null) {
            s.setAtivo(req.ativo());
        }
        return toServicoDto(servicoRepository.save(s));
    }

    @Transactional
    public void excluirServico(Long id) {
        OficinaServicoCatalogo s = servicoRepository.findById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Serviço não encontrado."));
        servicoRepository.delete(s);
    }

    private void validarServicoRequest(ServicoCatalogoRequest req) {
        if (req == null || isBlank(req.nome())) {
            throw new RegraNegocioException("Informe o nome do serviço.");
        }
        if (req.precoPadrao() == null || req.precoPadrao().compareTo(BigDecimal.ZERO) < 0) {
            throw new RegraNegocioException("Informe um preço padrão válido.");
        }
    }

    // ==================== ORDENS DE SERVIÇO & ORÇAMENTOS ====================

    @Transactional(readOnly = true)
    public List<OrdemServicoResumoDTO> listarOrdens(
            String statusRaw,
            Long mecanicoId,
            String statusPagamentoRaw,
            LocalDate dataInicio,
            LocalDate dataFim,
            String busca
    ) {
        StatusOrdemServico status = parseStatusOpcional(statusRaw);
        StatusPagamentoOs statusPag = parseStatusPagamentoOpcional(statusPagamentoRaw);
        LocalDateTime inicio = dataInicio != null ? dataInicio.atStartOfDay() : null;
        LocalDateTime fim = dataFim != null ? LocalDateTime.of(dataFim, LocalTime.of(23, 59, 59, 999_000_000)) : null;

        List<OrdemServico> base = (inicio != null && fim != null)
                ? osRepository.findPeriodo(inicio, fim)
                : osRepository.findAllByOrderByCriadoEmDesc();

        return filtrarOrdens(base, status, mecanicoId, statusPag, inicio, fim, busca)
                .stream()
                .map(this::toResumoDto)
                .toList();
    }

    private List<OrdemServico> filtrarOrdens(
            List<OrdemServico> base,
            StatusOrdemServico status,
            Long mecanicoId,
            StatusPagamentoOs statusPag,
            LocalDateTime inicio,
            LocalDateTime fim,
            String busca
    ) {
        String termo = busca != null ? busca.trim().toLowerCase(Locale.ROOT) : "";
        String termoPlaca = normalizarPlaca(busca);
        return base.stream()
                .filter(o -> status == null || o.getStatus() == status)
                .filter(o -> mecanicoId == null || (o.getMecanico() != null && mecanicoId.equals(o.getMecanico().getId())))
                .filter(o -> statusPag == null || o.getStatusPagamento() == statusPag)
                .filter(o -> inicio == null || (o.getCriadoEm() != null && !o.getCriadoEm().isBefore(inicio)))
                .filter(o -> fim == null || (o.getCriadoEm() != null && !o.getCriadoEm().isAfter(fim)))
                .filter(o -> {
                    if (termo.isEmpty()) return true;
                    String num = o.getNumeroOs() != null ? o.getNumeroOs().toLowerCase(Locale.ROOT) : "";
                    String placa = o.getVeiculo() != null && o.getVeiculo().getPlaca() != null
                            ? o.getVeiculo().getPlaca().toUpperCase(Locale.ROOT) : "";
                    String mont = o.getVeiculo() != null && o.getVeiculo().getMontadora() != null
                            ? o.getVeiculo().getMontadora().toLowerCase(Locale.ROOT) : "";
                    String mod = o.getVeiculo() != null && o.getVeiculo().getModelo() != null
                            ? o.getVeiculo().getModelo().toLowerCase(Locale.ROOT) : "";
                    String cli = o.getCliente() != null && o.getCliente().getNome() != null
                            ? o.getCliente().getNome().toLowerCase(Locale.ROOT) : "";
                    String razao = o.getCliente() != null && o.getCliente().getRazaoSocial() != null
                            ? o.getCliente().getRazaoSocial().toLowerCase(Locale.ROOT) : "";
                    String cpf = o.getCliente() != null && o.getCliente().getCpf() != null ? o.getCliente().getCpf() : "";
                    String cnpj = o.getCliente() != null && o.getCliente().getCnpj() != null ? o.getCliente().getCnpj() : "";
                    String termoDig = termo.replaceAll("\\D", "");
                    String queixa = o.getQueixaCliente() != null ? o.getQueixaCliente().toLowerCase(Locale.ROOT) : "";
                    return num.contains(termo)
                            || (!termoPlaca.isEmpty() && placa.contains(termoPlaca))
                            || mont.contains(termo)
                            || mod.contains(termo)
                            || cli.contains(termo)
                            || razao.contains(termo)
                            || cpf.contains(termo)
                            || cnpj.contains(termo)
                            || (!termoDig.isEmpty() && (cpf.contains(termoDig) || cnpj.contains(termoDig)))
                            || queixa.contains(termo);
                })
                .toList();
    }

    @Transactional
    public OrdemServicoDetalheDTO obterDetalhe(Long id) {
        OrdemServico os = osRepository.findDetailedById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Ordem de Serviço não encontrada."));
        if (isBlank(os.getTokenPublico())) {
            os.setTokenPublico(OrdemServico.gerarTokenPublicoSeguro());
            os = osRepository.save(os);
        }
        return toDetalheDto(os);
    }

    @Transactional
    public OrdemServicoDetalheDTO criarOrdem(OrdemServicoRequest req, Long operadorId) {
        if (req == null || req.veiculoId() == null) {
            throw new RegraNegocioException("Selecione um veículo para abrir a Ordem de Serviço.");
        }

        OficinaVeiculo veiculo = veiculoRepository.findById(req.veiculoId())
                .orElseThrow(() -> new RecursoNaoEncontradoException("Veículo não encontrado."));

        Usuario cliente = req.clienteId() != null
                ? usuarioRepository.findById(req.clienteId())
                        .orElseThrow(() -> new RecursoNaoEncontradoException("Cliente não encontrado."))
                : veiculo.getCliente();

        Usuario mecanico = req.mecanicoId() != null
                ? usuarioRepository.findById(req.mecanicoId())
                        .orElseThrow(() -> new RecursoNaoEncontradoException("Mecânico responsável não encontrado."))
                : null;

        Usuario operador = operadorId != null ? usuarioRepository.findById(operadorId).orElse(null) : null;
        String autorNome = operador != null ? operador.getNome() : "Equipe Oficina";

        StatusOrdemServico statusInicial = parseStatusComFallback(req.status(), StatusOrdemServico.ORCAMENTO);
        if (statusInicial == StatusOrdemServico.CONCLUIDA || statusInicial == StatusOrdemServico.CANCELADA) {
            statusInicial = StatusOrdemServico.ORCAMENTO;
        }

        OrdemServico os = new OrdemServico();
        os.setNumeroOs(gerarNumeroOs());
        os.setVeiculo(veiculo);
        os.setCliente(cliente);
        os.setMecanico(mecanico);
        os.setCriadoPor(operador);
        os.setStatus(statusInicial);
        os.setKmEntrada(req.kmEntrada() != null ? req.kmEntrada() : veiculo.getKmAtual());
        os.setNivelCombustivel(!isBlank(req.nivelCombustivel()) ? req.nivelCombustivel().trim() : "1/2");
        os.setQueixaCliente(trimOrNull(req.queixaCliente(), 2000));
        os.setDiagnosticoTecnico(trimOrNull(req.diagnosticoTecnico(), 3000));
        os.setObservacoesInternas(trimOrNull(req.observacoesInternas(), 2000));
        os.setPrevisaoEntrega(req.previsaoEntrega());
        os.setGarantiaDias(req.garantiaDias() != null && req.garantiaDias() >= 0 ? req.garantiaDias() : 90);
        os.setBoxElevador(trimOrNull(req.boxElevador(), 40));
        os.setChecklistJson(trimOrNull(req.checklistJson(), 16000));
        os.setProximaRevisaoData(req.proximaRevisaoData());
        os.setProximaRevisaoKm(req.proximaRevisaoKm());
        os.setTokenPublico(OrdemServico.gerarTokenPublicoSeguro());

        // Atualiza quilometragem do veículo se maior
        if (os.getKmEntrada() != null && (veiculo.getKmAtual() == null || os.getKmEntrada() > veiculo.getKmAtual())) {
            veiculo.setKmAtual(os.getKmEntrada());
            veiculoRepository.save(veiculo);
        }

        // Popula itens e calcula totais no servidor
        sincronizarItensEEstoque(os, req.itens(), req.desconto(), statusInicial, autorNome);

        LocalDateTime agora = LocalDateTime.now();
        if (statusInicial.exigeEstoqueBaixado()) {
            os.setAprovadoEm(agora);
        }
        if (statusInicial == StatusOrdemServico.EM_EXECUCAO) {
            os.setIniciadoEm(agora);
        }

        os.adicionarEvento("OS_CRIADA",
                "Ordem de Serviço " + os.getNumeroOs() + " criada em status " + statusInicial.name()
                        + (mecanico != null ? " · Mecânico: " + mecanico.getNome() : ""),
                autorNome);

        OrdemServico salva = osRepository.save(os);
        return toDetalheDto(salva);
    }

    @Transactional
    public OrdemServicoDetalheDTO atualizarOrdem(Long id, OrdemServicoRequest req, Long operadorId) {
        OrdemServico os = osRepository.findDetailedById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Ordem de Serviço não encontrada."));

        if (os.getStatus() == StatusOrdemServico.CANCELADA) {
            throw new RegraNegocioException("Esta Ordem de Serviço está cancelada e não pode ser alterada.");
        }
        if (os.getStatusPagamento() == StatusPagamentoOs.PAGO) {
            throw new RegraNegocioException("Esta Ordem de Serviço já foi finalizada e paga.");
        }

        Usuario operador = operadorId != null ? usuarioRepository.findById(operadorId).orElse(null) : null;
        String autorNome = operador != null ? operador.getNome() : "Equipe Oficina";

        if (req.veiculoId() != null && !req.veiculoId().equals(os.getVeiculo().getId())) {
            OficinaVeiculo veiculo = veiculoRepository.findById(req.veiculoId())
                    .orElseThrow(() -> new RecursoNaoEncontradoException("Veículo não encontrado."));
            os.setVeiculo(veiculo);
            if (req.clienteId() == null) {
                os.setCliente(veiculo.getCliente());
            }
        }
        if (req.clienteId() != null && !req.clienteId().equals(os.getCliente().getId())) {
            Usuario cliente = usuarioRepository.findById(req.clienteId())
                    .orElseThrow(() -> new RecursoNaoEncontradoException("Cliente não encontrado."));
            os.setCliente(cliente);
        }
        if (req.mecanicoId() != null) {
            Usuario mecanico = usuarioRepository.findById(req.mecanicoId())
                    .orElseThrow(() -> new RecursoNaoEncontradoException("Mecânico não encontrado."));
            os.setMecanico(mecanico);
        } else {
            os.setMecanico(null);
        }

        if (req.kmEntrada() != null) {
            os.setKmEntrada(req.kmEntrada());
            OficinaVeiculo v = os.getVeiculo();
            if (v.getKmAtual() == null || req.kmEntrada() > v.getKmAtual()) {
                v.setKmAtual(req.kmEntrada());
                veiculoRepository.save(v);
            }
        }
        if (!isBlank(req.nivelCombustivel())) os.setNivelCombustivel(req.nivelCombustivel().trim());
        os.setQueixaCliente(trimOrNull(req.queixaCliente(), 2000));
        os.setDiagnosticoTecnico(trimOrNull(req.diagnosticoTecnico(), 3000));
        os.setObservacoesInternas(trimOrNull(req.observacoesInternas(), 2000));
        os.setPrevisaoEntrega(req.previsaoEntrega());
        if (req.garantiaDias() != null && req.garantiaDias() >= 0) {
            os.setGarantiaDias(req.garantiaDias());
        }
        if (req.boxElevador() != null) {
            os.setBoxElevador(trimOrNull(req.boxElevador(), 40));
        }
        if (req.checklistJson() != null) {
            os.setChecklistJson(trimOrNull(req.checklistJson(), 16000));
        }
        os.setProximaRevisaoData(req.proximaRevisaoData());
        os.setProximaRevisaoKm(req.proximaRevisaoKm());
        if (isBlank(os.getTokenPublico())) {
            os.setTokenPublico(OrdemServico.gerarTokenPublicoSeguro());
        }

        StatusOrdemServico statusAnterior = os.getStatus();
        StatusOrdemServico novoStatus = parseStatusComFallback(req.status(), statusAnterior);
        if (novoStatus == StatusOrdemServico.CONCLUIDA && os.getStatusPagamento() != StatusPagamentoOs.PAGO) {
            // Para concluir e receber, usa-se o endpoint de pagamento ou envio ao PDV; aqui permite PRONTO_RETIRADA
            novoStatus = StatusOrdemServico.PRONTO_RETIRADA;
        }
        os.setStatus(novoStatus);

        sincronizarItensEEstoque(os, req.itens(), req.desconto(), novoStatus, autorNome);

        if (statusAnterior != novoStatus) {
            aplicarTimestampsStatus(os, novoStatus, null);
            os.adicionarEvento("STATUS_ALTERADO",
                    "Status alterado de " + statusAnterior.name() + " para " + novoStatus.name(),
                    autorNome);
        } else {
            os.adicionarEvento("OS_ATUALIZADA",
                    "Dados e itens da OS atualizados · Total: " + fmtBrl(os.getTotal()),
                    autorNome);
        }

        return toDetalheDto(osRepository.save(os));
    }

    @Transactional
    public OrdemServicoDetalheDTO alterarStatus(Long id, AlterarStatusOsRequest req, Long operadorId) {
        if (req == null || isBlank(req.status())) {
            throw new RegraNegocioException("Informe o novo status da Ordem de Serviço.");
        }
        OrdemServico os = osRepository.findDetailedById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Ordem de Serviço não encontrada."));

        StatusOrdemServico statusAnterior = os.getStatus();
        StatusOrdemServico novoStatus;
        try {
            novoStatus = StatusOrdemServico.valueOf(req.status().trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw new RegraNegocioException("Status de OS inválido: " + req.status());
        }

        if (statusAnterior == novoStatus) {
            return toDetalheDto(os);
        }
        if (statusAnterior == StatusOrdemServico.CANCELADA) {
            throw new RegraNegocioException("Não é possível reativar uma Ordem de Serviço já cancelada.");
        }
        if (os.getStatusPagamento() == StatusPagamentoOs.PAGO && novoStatus != StatusOrdemServico.CANCELADA) {
            throw new RegraNegocioException("Esta OS já foi paga e concluída.");
        }
        if (novoStatus == StatusOrdemServico.CONCLUIDA && os.getStatusPagamento() != StatusPagamentoOs.PAGO) {
            throw new RegraNegocioException(
                    "Para concluir e entregar o veículo, marque primeiro como 'Pronto p/ Retirada' e registre o pagamento.");
        }

        Usuario operador = operadorId != null ? usuarioRepository.findById(operadorId).orElse(null) : null;
        String autorNome = operador != null ? operador.getNome() : "Equipe Oficina";

        // Sincroniza reserva/estorno de estoque conforme o novo status
        if (novoStatus.exigeEstoqueBaixado()) {
            baixarEstoquePendenteDaOs(os);
        } else {
            estornarTodoEstoqueDaOs(os);
        }

        os.setStatus(novoStatus);
        if (novoStatus != StatusOrdemServico.PRONTO_RETIRADA
                && novoStatus != StatusOrdemServico.CONCLUIDA
                && os.getStatusPagamento() == StatusPagamentoOs.ENVIADO_PDV) {
            // Se o carro voltou para o box/orçamento antes de pagar, retira da fila do caixa PDV até ficar pronto novamente
            os.setStatusPagamento(StatusPagamentoOs.PENDENTE);
        }
        aplicarTimestampsStatus(os, novoStatus, req.observacao());

        String obs = !isBlank(req.observacao()) ? " · Obs: " + req.observacao().trim() : "";
        String notaEstoque = "";
        if (!statusAnterior.exigeEstoqueBaixado() && novoStatus.exigeEstoqueBaixado() && os.isEstoqueBaixado()) {
            notaEstoque = " · Peças reservadas/baixadas do estoque";
        } else if (statusAnterior.exigeEstoqueBaixado() && !novoStatus.exigeEstoqueBaixado()) {
            notaEstoque = " · Peças estornadas ao estoque";
        }

        os.adicionarEvento("STATUS_ALTERADO",
                "Status: " + statusAnterior.name() + " → " + novoStatus.name() + notaEstoque + obs,
                autorNome);

        OrdemServico salva = osRepository.save(os);
        dispararNotificacaoStatusOsCliente(salva);
        return toDetalheDto(salva);
    }

    @Transactional
    public void excluirOrdem(Long id, Long operadorId) {
        OrdemServico os = osRepository.findDetailedById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Ordem de Serviço não encontrada."));

        Usuario operador = operadorId != null ? usuarioRepository.findById(operadorId).orElse(null) : null;

        // Integridade financeira: OS recebida no caixa PDV gerou venda/cupom e entrou na gaveta e na Redução Z
        if (os.getPedidoPdvId() != null) {
            throw new RegraNegocioException(
                    "Esta OS já foi recebida no Caixa PDV (cupom vinculado) e não pode ser excluída para preservar o caixa e a Redução Z. "
                            + "Use o cancelamento da venda no PDV caso precise estornar.");
        }
        // OS paga direto na oficina entra no faturamento: somente o Dono (ADMIN) pode excluir
        if (os.getStatusPagamento() == StatusPagamentoOs.PAGO
                && (operador == null || operador.getRole() != Role.ADMIN)) {
            throw new RegraNegocioException(
                    "Esta OS já está paga e compõe o faturamento da oficina. Somente o Dono (ADMIN) pode excluí-la.");
        }

        // Estorna qualquer peça reservada/baixada do estoque antes de excluir definitivamente
        estornarTodoEstoqueDaOs(os);

        if (operador != null) {
            PdvAuditLog audit = new PdvAuditLog();
            audit.setOperador(operador);
            audit.setOperadorNome(operador.getNome());
            audit.setOperadorRole(operador.getRole().name());
            audit.setAcao("OS_OFICINA_EXCLUIDA");
            audit.setValor(os.getTotal());
            String placa = os.getVeiculo() != null ? formatarPlaca(os.getVeiculo().getPlaca()) : "—";
            audit.setDetalhes("OS " + os.getNumeroOs() + " (" + placa + " · Status: " + os.getStatus().name() + ") excluída definitivamente.");
            pdvAuditLogRepository.save(audit);
        }

        osRepository.delete(os);
    }

    // ==================== FOTOS DA OS ====================

    @Transactional
    public OrdemServicoDetalheDTO adicionarFoto(Long osId, AdicionarFotoOsRequest req, Long operadorId) {
        if (req == null || isBlank(req.url())) {
            throw new RegraNegocioException("URL da foto é obrigatória.");
        }
        OrdemServico os = osRepository.findDetailedById(osId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Ordem de Serviço não encontrada."));

        Usuario operador = operadorId != null ? usuarioRepository.findById(operadorId).orElse(null) : null;
        String autorNome = operador != null ? operador.getNome() : "Equipe Oficina";

        EtapaFotoOs etapa = EtapaFotoOs.ENTRADA;
        if (!isBlank(req.etapa())) {
            try {
                etapa = EtapaFotoOs.valueOf(req.etapa().trim().toUpperCase(Locale.ROOT));
            } catch (IllegalArgumentException ignored) {}
        }

        OrdemServicoFoto foto = new OrdemServicoFoto();
        foto.setUrl(req.url().trim());
        foto.setLegenda(trimOrNull(req.legenda(), 200));
        foto.setEtapa(etapa);
        foto.setEnviadoPorNome(autorNome);
        os.adicionarFoto(foto);

        os.adicionarEvento("FOTO_ANEXADA",
                "Foto adicionada (" + etapa.name() + ")" + (foto.getLegenda() != null ? ": " + foto.getLegenda() : ""),
                autorNome);

        return toDetalheDto(osRepository.save(os));
    }

    @Transactional
    public OrdemServicoDetalheDTO removerFoto(Long osId, Long fotoId, Long operadorId) {
        OrdemServico os = osRepository.findDetailedById(osId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Ordem de Serviço não encontrada."));

        boolean removida = os.getFotos().removeIf(f -> fotoId.equals(f.getId()));
        if (!removida) {
            throw new RecursoNaoEncontradoException("Foto não encontrada nesta OS.");
        }
        return toDetalheDto(osRepository.save(os));
    }

    // ==================== PAGAMENTO DUAL: DIRETO NA OS OU ENVIO AO PDV ====================

    @Transactional
    public OrdemServicoDetalheDTO finalizarEReceberNaOs(Long osId, ReceberOsRequest req, Long operadorId) {
        OrdemServico os = osRepository.findDetailedById(osId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Ordem de Serviço não encontrada."));

        if (os.getStatus() == StatusOrdemServico.CANCELADA) {
            throw new RegraNegocioException("Não é possível receber pagamento de uma OS cancelada.");
        }
        if (os.getStatusPagamento() == StatusPagamentoOs.PAGO) {
            throw new RegraNegocioException("Esta Ordem de Serviço já foi paga.");
        }
        if (os.getStatus() != StatusOrdemServico.PRONTO_RETIRADA) {
            throw new RegraNegocioException(
                    "O pagamento só pode ser realizado após o serviço ser terminado e o veículo estar marcado como 'Pronto p/ Retirada'.");
        }
        if (os.getItens().isEmpty() && os.getTotal().compareTo(BigDecimal.ZERO) <= 0) {
            throw new RegraNegocioException("Adicione ao menos uma peça ou serviço antes de finalizar a OS.");
        }

        String forma = normalizarFormaPagamento(req != null ? req.formaPagamento() : "PIX");
        int parcelas = (req != null && req.parcelas() != null && req.parcelas() >= 1 && req.parcelas() <= 12)
                ? req.parcelas() : 1;

        Usuario operador = operadorId != null ? usuarioRepository.findById(operadorId).orElse(null) : null;
        String autorNome = operador != null ? operador.getNome() : "Equipe Oficina";

        // Garante baixa de estoque das peças antes de concluir
        baixarEstoquePendenteDaOs(os);

        LocalDateTime agora = LocalDateTime.now();
        os.setStatus(StatusOrdemServico.CONCLUIDA);
        os.setStatusPagamento(StatusPagamentoOs.PAGO);
        os.setFormaPagamento(forma);
        os.setParcelas(parcelas);
        os.setDetalhesPagamento(trimOrNull(
                req != null && !isBlank(req.detalhesPagamento())
                        ? req.detalhesPagamento()
                        : forma + (parcelas > 1 ? " (" + parcelas + "x)" : "") + " · Recebido na Oficina",
                200));
        os.setPagoEm(agora);
        if (os.getAprovadoEm() == null) os.setAprovadoEm(agora);
        os.setConcluidoEm(agora);

        os.adicionarEvento("OS_PAGA_OFICINA",
                "OS concluída e recebida na Oficina · " + fmtBrl(os.getTotal()) + " (" + os.getDetalhesPagamento() + ")",
                autorNome);

        OrdemServico salva = osRepository.save(os);
        marcarAgendamentoConcluidoSeHouver(salva);
        dispararNotificacaoStatusOsCliente(salva);
        return toDetalheDto(salva);
    }

    @Transactional
    public OrdemServicoDetalheDTO enviarParaPdv(Long osId, Long operadorId) {
        OrdemServico os = osRepository.findDetailedById(osId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Ordem de Serviço não encontrada."));

        if (os.getStatus() == StatusOrdemServico.CANCELADA) {
            throw new RegraNegocioException("Não é possível enviar ao PDV uma OS cancelada.");
        }
        if (os.getStatusPagamento() == StatusPagamentoOs.PAGO) {
            throw new RegraNegocioException("Esta Ordem de Serviço já foi paga.");
        }
        if (os.getStatus() != StatusOrdemServico.PRONTO_RETIRADA) {
            throw new RegraNegocioException(
                    "Finalize o serviço e marque o veículo como 'Pronto p/ Retirada' antes de enviar a OS para pagamento no Caixa PDV.");
        }
        if (os.getItens().isEmpty() && os.getTotal().compareTo(BigDecimal.ZERO) <= 0) {
            throw new RegraNegocioException("Adicione ao menos uma peça ou serviço antes de enviar ao PDV.");
        }

        Usuario operador = operadorId != null ? usuarioRepository.findById(operadorId).orElse(null) : null;
        String autorNome = operador != null ? operador.getNome() : "Equipe Oficina";

        // Garante baixa de estoque agora para evitar venda dupla no balcão
        baixarEstoquePendenteDaOs(os);

        if (os.getStatus() != StatusOrdemServico.PRONTO_RETIRADA && os.getStatus() != StatusOrdemServico.CONCLUIDA) {
            os.setStatus(StatusOrdemServico.PRONTO_RETIRADA);
        }
        if (os.getAprovadoEm() == null) {
            os.setAprovadoEm(LocalDateTime.now());
        }
        os.setStatusPagamento(StatusPagamentoOs.ENVIADO_PDV);

        os.adicionarEvento("ENVIADO_PDV",
                "OS enviada para recebimento no Caixa PDV · Total: " + fmtBrl(os.getTotal()),
                autorNome);

        return toDetalheDto(osRepository.save(os));
    }

    @Transactional(readOnly = true)
    public List<OrdemServicoResumoDTO> listarPendentesPdv() {
        return osRepository.findByStatusPagamentoOrderByAtualizadoEmDesc(StatusPagamentoOs.ENVIADO_PDV)
                .stream()
                .filter(o -> o.getStatus() == StatusOrdemServico.PRONTO_RETIRADA)
                .map(this::toResumoDto)
                .toList();
    }

    /**
     * Recebe uma OS da Oficina diretamente dentro do caixa aberto do PDV de Balcão,
     * registrando a entrada no caixa atual e concluindo a OS sem baixar estoque em duplicidade.
     */
    @Transactional
    public OrdemServicoDetalheDTO receberOsNoPdv(Long osId, ReceberOsRequest req, Long operadorId) {
        OrdemServico os = osRepository.findDetailedById(osId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Ordem de Serviço não encontrada."));

        if (os.getStatus() == StatusOrdemServico.CANCELADA) {
            throw new RegraNegocioException("Esta Ordem de Serviço está cancelada.");
        }
        if (os.getStatusPagamento() == StatusPagamentoOs.PAGO) {
            throw new RegraNegocioException("Esta Ordem de Serviço já foi paga.");
        }
        if (os.getStatus() != StatusOrdemServico.PRONTO_RETIRADA) {
            throw new RegraNegocioException(
                    "Esta Ordem de Serviço ainda não está marcada como 'Pronto p/ Retirada' na oficina.");
        }

        Usuario operador = usuarioRepository.findById(operadorId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Operador não encontrado."));

        CaixaSessao sessao = caixaSessaoRepository
                .findFirstByOperadorIdAndStatusOrderByAbertoEmDesc(operadorId, StatusCaixa.ABERTO)
                .orElseThrow(() -> new RegraNegocioException(
                        "Abra o seu caixa no PDV antes de receber pagamentos de Ordens de Serviço."));

        String formaStr = normalizarFormaPagamento(req != null ? req.formaPagamento() : "PIX");
        FormaPagamento formaEnum = parseFormaPagamentoEnum(formaStr);
        int parcelas = (req != null && req.parcelas() != null && req.parcelas() >= 1 && req.parcelas() <= 12)
                ? req.parcelas() : 1;

        // Garante baixa de estoque uma única vez (não baixa de novo ao criar o pedido PDV)
        baixarEstoquePendenteDaOs(os);

        LocalDateTime agora = LocalDateTime.now();
        BigDecimal total = os.getTotal().setScale(2, RoundingMode.HALF_UP);
        BigDecimal subtotal = os.getSubtotalPecas().add(os.getSubtotalServicos()).setScale(2, RoundingMode.HALF_UP);

        // Cria o Pedido de Balcão vinculado à sessão de caixa para constar no fechamento/Redução Z
        Pedido pedido = new Pedido();
        pedido.setUsuario(os.getCliente());
        pedido.setVendedor(operador);
        pedido.setSessaoCaixa(sessao);
        pedido.setCanalVenda(CanalVenda.BALCAO);
        pedido.setStatus(StatusPedido.ENTREGUE);
        pedido.setStatusPagamento(StatusPagamento.APROVADO);
        pedido.setFormaPagamento(formaEnum);
        pedido.setParcelas(parcelas);
        pedido.setTipoEntrega(TipoEntrega.RETIRADA);
        pedido.setDestinatario(os.getCliente().getNome());
        pedido.setCpfNota(os.getCliente().getDocumentoPrincipal());
        pedido.setSubtotal(subtotal);
        pedido.setFrete(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
        pedido.setDescontoCupom(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
        pedido.setDesconto(os.getDesconto().setScale(2, RoundingMode.HALF_UP));
        pedido.setTotal(total);
        pedido.setGatewayPagamento("PDV_OFICINA");
        pedido.setCodigoTransacao("PDV-" + os.getNumeroOs());
        pedido.setNumeroCupomFiscal("CUP-" + os.getNumeroOs());
        pedido.setDetalhesPagamentoPdv(formaStr + (parcelas > 1 ? " " + parcelas + "x" : "") + " · " + os.getNumeroOs() + " (" + formatarPlaca(os.getVeiculo().getPlaca()) + ")");
        pedido.setObservacaoPdv("Recebimento da Ordem de Serviço " + os.getNumeroOs() + " — " + os.getVeiculo().getMontadora() + " " + os.getVeiculo().getModelo() + " (" + formatarPlaca(os.getVeiculo().getPlaca()) + ")");
        pedido.setPagoEm(agora);
        pedido.setEntregueEm(agora);
        if (req != null && req.valorRecebido() != null && req.valorRecebido().compareTo(BigDecimal.ZERO) > 0) {
            pedido.setValorRecebido(req.valorRecebido().setScale(2, RoundingMode.HALF_UP));
            pedido.setTroco(req.valorRecebido().subtract(total).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP));
        }

        for (OrdemServicoItem it : os.getItens()) {
            ItemPedido ip = new ItemPedido();
            ip.setProdutoSlug(it.getCodigoReferencia() != null ? it.getCodigoReferencia() : ("os-item-" + it.getId()));
            ip.setNome((it.getTipo() == TipoItemOrdemServico.SERVICO ? "[Serviço] " : "") + it.getDescricao());
            ip.setQuantidade(Math.max(1, it.getQuantidade().setScale(0, RoundingMode.CEILING).intValue()));
            ip.setPrecoUnitario(it.getValorUnitario());
            ip.setDescontoItem(it.getDesconto());
            pedido.adicionarItem(ip);
        }

        Pedido pedidoSalvo = pedidoRepository.save(pedido);

        // Atualiza totalizadores do caixa aberto no PDV
        switch (formaEnum) {
            case DINHEIRO -> sessao.setTotalVendasDinheiro(sessao.getTotalVendasDinheiro().add(total));
            case PIX -> sessao.setTotalVendasPix(sessao.getTotalVendasPix().add(total));
            case CARTAO_DEBITO -> sessao.setTotalVendasDebito(sessao.getTotalVendasDebito().add(total));
            case CARTAO_CREDITO -> sessao.setTotalVendasCredito(sessao.getTotalVendasCredito().add(total));
            default -> sessao.setTotalVendasPix(sessao.getTotalVendasPix().add(total));
        }
        sessao.setQuantidadeVendas(sessao.getQuantidadeVendas() + 1);
        sessao.recalcularSaldoEsperadoDinheiro();
        caixaSessaoRepository.save(sessao);

        // Auditoria no PDV
        PdvAuditLog audit = new PdvAuditLog();
        audit.setSessaoCaixaId(sessao.getId());
        audit.setTerminalCodigo(sessao.getTerminalCodigo());
        audit.setPedidoId(pedidoSalvo.getId());
        audit.setOperador(operador);
        audit.setOperadorNome(operador.getNome());
        audit.setOperadorRole(operador.getRole().name());
        audit.setAcao("OS_OFICINA_RECEBIDA");
        audit.setValor(total);
        audit.setDetalhes("Recebimento da " + os.getNumeroOs() + " (" + formatarPlaca(os.getVeiculo().getPlaca())
                + ") via " + formaStr + " · Cupom " + pedidoSalvo.getNumeroCupomFiscal());
        pdvAuditLogRepository.save(audit);

        // Atualiza e conclui a OS
        os.setStatus(StatusOrdemServico.CONCLUIDA);
        os.setStatusPagamento(StatusPagamentoOs.PAGO);
        os.setFormaPagamento(formaStr);
        os.setParcelas(parcelas);
        os.setDetalhesPagamento(formaStr + (parcelas > 1 ? " (" + parcelas + "x)" : "") + " · Recebido no PDV (Caixa #" + sessao.getId() + ")");
        os.setPagoEm(agora);
        os.setConcluidoEm(agora);
        os.setPedidoPdvId(pedidoSalvo.getId());

        os.adicionarEvento("OS_PAGA_PDV",
                "OS recebida no Caixa #" + sessao.getId() + " (" + sessao.getTerminalCodigo() + ") · "
                        + fmtBrl(total) + " (" + formaStr + ")",
                operador.getNome());

        OrdemServico salva = osRepository.save(os);
        marcarAgendamentoConcluidoSeHouver(salva);
        dispararNotificacaoStatusOsCliente(salva);
        return toDetalheDto(salva);
    }

    // ==================== PÁGINA PÚBLICA DO CLIENTE (LINK & APROVAÇÃO ONLINE) ====================

    @Transactional(readOnly = true)
    public OrdemServicoPublicaDTO obterOsPublica(String token) {
        OrdemServico os = buscarPorTokenPublicoValido(token);
        return toPublicaDto(os);
    }

    @Transactional
    public OrdemServicoPublicaDTO aprovarOsPublica(String token, AprovarOsPublicaRequest req) {
        OrdemServico os = buscarPorTokenPublicoValido(token);

        if (os.getStatus() == StatusOrdemServico.CANCELADA) {
            throw new RegraNegocioException("Esta Ordem de Serviço foi cancelada e não pode mais ser aprovada.");
        }
        if (os.getStatus() != StatusOrdemServico.ORCAMENTO && os.getStatus() != StatusOrdemServico.AGUARDANDO_APROVACAO) {
            // Já foi aprovada anteriormente — retorna estado atual sem duplicar
            return toPublicaDto(os);
        }

        String nomeClientePadrao = os.getCliente() != null && !isBlank(os.getCliente().getNome())
                ? os.getCliente().getNome()
                : "Cliente";
        String aprovador = req != null && !isBlank(req.nomeAprovador())
                ? trimOrNull(req.nomeAprovador(), 120)
                : nomeClientePadrao;

        // Tenta reservar peças do estoque (se houver falta, alerta de forma clara)
        baixarEstoquePendenteDaOs(os);

        LocalDateTime agora = LocalDateTime.now();
        os.setStatus(StatusOrdemServico.APROVADA);
        if (os.getAprovadoEm() == null) {
            os.setAprovadoEm(agora);
        }
        os.setAprovadoOnlinePor(aprovador);

        String obs = req != null && !isBlank(req.observacao()) ? " · Obs: " + trimOrNull(req.observacao(), 250) : "";
        os.adicionarEvento("APROVACAO_ONLINE",
                "Orçamento aprovado digitalmente pelo cliente (" + aprovador + ") via Link Público" + obs,
                aprovador);

        return toPublicaDto(osRepository.save(os));
    }

    private OrdemServico buscarPorTokenPublicoValido(String token) {
        if (token == null || !token.matches("^[a-fA-F0-9]{16,64}$")) {
            throw new RecursoNaoEncontradoException("Link de acompanhamento da OS inválido ou expirado.");
        }
        return osRepository.findDetailedByTokenPublico(token.trim())
                .orElseThrow(() -> new RecursoNaoEncontradoException("Ordem de Serviço não encontrada para este link."));
    }

    private OrdemServicoPublicaDTO toPublicaDto(OrdemServico o) {
        OficinaVeiculo v = o.getVeiculo();
        Usuario c = o.getCliente();
        Usuario m = o.getMecanico();

        String primeiroNome = "Cliente";
        if (c != null && !isBlank(c.getNome())) {
            String[] parts = c.getNome().trim().split("\\s+");
            primeiroNome = parts[0];
        }

        List<OsItemPublicoDTO> itensPub = o.getItens().stream()
                .map(i -> new OsItemPublicoDTO(
                        i.getTipo().name(),
                        i.getDescricao(),
                        i.getQuantidade(),
                        i.getValorUnitario(),
                        i.getValorTotal()
                ))
                .toList();

        List<OsFotoPublicaDTO> fotosPub = o.getFotos().stream()
                .map(f -> new OsFotoPublicaDTO(f.getUrl(), f.getLegenda(), f.getEtapa().name(), f.getCriadoEm()))
                .toList();

        boolean podeAprovar = o.getStatus() == StatusOrdemServico.ORCAMENTO
                || o.getStatus() == StatusOrdemServico.AGUARDANDO_APROVACAO;

        return new OrdemServicoPublicaDTO(
                o.getNumeroOs(),
                o.getStatus().name(),
                o.getStatusPagamento().name(),
                primeiroNome,
                v != null ? v.getPlaca() : "",
                v != null ? v.getMontadora() : "",
                v != null ? v.getModelo() : "",
                v != null ? v.getCarroceria().name() : "HATCH",
                v != null ? v.getCor() : "PRATA",
                v != null ? v.getAnoModelo() : null,
                v != null ? v.getFotoUrl() : null,
                o.getKmEntrada(),
                o.getNivelCombustivel(),
                m != null ? m.getNome() : null,
                o.getBoxElevador(),
                o.getQueixaCliente(),
                o.getDiagnosticoTecnico(),
                o.getChecklistJson(),
                o.getPrevisaoEntrega(),
                o.getGarantiaDias(),
                o.getProximaRevisaoData(),
                o.getProximaRevisaoKm(),
                o.getSubtotalPecas(),
                o.getSubtotalServicos(),
                o.getDesconto(),
                o.getTotal(),
                podeAprovar,
                o.getAprovadoOnlinePor(),
                o.getAprovadoEm(),
                o.getIniciadoEm(),
                o.getConcluidoEm(),
                o.getCriadoEm(),
                itensPub,
                fotosPub
        );
    }

    // ==================== CRM PÓS-VENDA: REVISÕES PREVENTIVAS ====================

    @Transactional(readOnly = true)
    public List<RevisaoPendenteDTO> listarRevisoesPendentes() {
        List<OrdemServico> concluidas = osRepository.findByStatusOrderByConcluidoEmDesc(StatusOrdemServico.CONCLUIDA);
        LocalDate hoje = LocalDate.now();
        // Considera apenas a OS concluída mais recente de cada veículo (evita duplicar carro no CRM)
        Map<Long, OrdemServico> ultimaPorVeiculo = new LinkedHashMap<>();
        for (OrdemServico os : concluidas) {
            if (os.getVeiculo() == null) continue;
            ultimaPorVeiculo.putIfAbsent(os.getVeiculo().getId(), os);
        }

        List<RevisaoPendenteDTO> resultado = new ArrayList<>();
        for (OrdemServico os : ultimaPorVeiculo.values()) {
            OficinaVeiculo v = os.getVeiculo();
            Usuario c = os.getCliente();
            LocalDate dataBase = os.getConcluidoEm() != null
                    ? os.getConcluidoEm().toLocalDate()
                    : (os.getCriadoEm() != null ? os.getCriadoEm().toLocalDate() : hoje);

            LocalDate proxData = os.getProximaRevisaoData() != null
                    ? os.getProximaRevisaoData()
                    : dataBase.plusMonths(6);
            Integer proxKm = os.getProximaRevisaoKm() != null
                    ? os.getProximaRevisaoKm()
                    : (os.getKmEntrada() != null && os.getKmEntrada() > 0 ? os.getKmEntrada() + 10000 : null);

            long dias = ChronoUnit.DAYS.between(hoje, proxData);
            String urgencia = dias < 0 ? "ATRASADA" : (dias <= 30 ? "PROXIMA" : "AGENDADA");

            resultado.add(new RevisaoPendenteDTO(
                    os.getId(),
                    os.getNumeroOs(),
                    v.getId(),
                    v.getPlaca(),
                    v.getMontadora(),
                    v.getModelo(),
                    v.getCarroceria().name(),
                    v.getCor(),
                    v.getAnoModelo(),
                    c != null ? c.getId() : null,
                    c != null ? c.getNome() : "—",
                    c != null ? c.getTelefone() : null,
                    os.getKmEntrada() != null ? os.getKmEntrada() : v.getKmAtual(),
                    dataBase,
                    proxData,
                    proxKm,
                    dias,
                    urgencia
            ));
        }

        resultado.sort(Comparator.comparingLong(RevisaoPendenteDTO::diasParaRevisao));
        return resultado;
    }

    // ==================== DASHBOARD, RELATÓRIOS & EXPORTAÇÃO ====================

    @Transactional(readOnly = true)
    public OficinaDashboardDTO obterDashboard() {
        List<StatusOrdemServico> ativas = List.of(
                StatusOrdemServico.ORCAMENTO,
                StatusOrdemServico.AGUARDANDO_APROVACAO,
                StatusOrdemServico.APROVADA,
                StatusOrdemServico.EM_EXECUCAO,
                StatusOrdemServico.AGUARDANDO_PECA,
                StatusOrdemServico.PRONTO_RETIRADA
        );
        List<OrdemServico> patio = osRepository.findByStatusInOrderByAtualizadoEmDesc(ativas);

        long orcamentosAbertos = patio.stream()
                .filter(o -> o.getStatus() == StatusOrdemServico.ORCAMENTO || o.getStatus() == StatusOrdemServico.AGUARDANDO_APROVACAO)
                .count();
        long emExecucao = patio.stream()
                .filter(o -> o.getStatus() == StatusOrdemServico.APROVADA || o.getStatus() == StatusOrdemServico.EM_EXECUCAO)
                .count();
        long aguardandoPeca = patio.stream()
                .filter(o -> o.getStatus() == StatusOrdemServico.AGUARDANDO_PECA)
                .count();
        long prontosRetirada = patio.stream()
                .filter(o -> o.getStatus() == StatusOrdemServico.PRONTO_RETIRADA)
                .count();
        long pendentesPdv = patio.stream()
                .filter(o -> o.getStatusPagamento() == StatusPagamentoOs.ENVIADO_PDV)
                .count();

        LocalDate hoje = LocalDate.now();
        LocalDateTime inicioMes = hoje.withDayOfMonth(1).atStartOfDay();
        LocalDateTime fimMes = LocalDateTime.of(hoje, LocalTime.of(23, 59, 59, 999_000_000));
        List<OrdemServico> ordensMes = osRepository.findPeriodo(inicioMes, fimMes);

        List<OrdemServico> concluidasMes = ordensMes.stream()
                .filter(o -> o.getStatus() == StatusOrdemServico.CONCLUIDA)
                .toList();

        BigDecimal fatTotal = BigDecimal.ZERO;
        BigDecimal fatPecas = BigDecimal.ZERO;
        BigDecimal fatServicos = BigDecimal.ZERO;
        for (OrdemServico o : concluidasMes) {
            fatTotal = fatTotal.add(nvl(o.getTotal()));
            fatPecas = fatPecas.add(nvl(o.getSubtotalPecas()));
            fatServicos = fatServicos.add(nvl(o.getSubtotalServicos()));
        }
        BigDecimal ticketMedio = !concluidasMes.isEmpty()
                ? fatTotal.divide(BigDecimal.valueOf(concluidasMes.size()), 2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

        List<ProdutividadeMecanicoDTO> ranking = calcularProdutividadeMecanicos(ordensMes);
        long revisoesUrgentes = listarRevisoesPendentes().stream()
                .filter(r -> "ATRASADA".equals(r.urgencia()) || "PROXIMA".equals(r.urgencia()))
                .count();

        return new OficinaDashboardDTO(
                patio.size(),
                orcamentosAbertos,
                emExecucao,
                aguardandoPeca,
                prontosRetirada,
                pendentesPdv,
                concluidasMes.size(),
                revisoesUrgentes,
                fatTotal.setScale(2, RoundingMode.HALF_UP),
                fatPecas.setScale(2, RoundingMode.HALF_UP),
                fatServicos.setScale(2, RoundingMode.HALF_UP),
                ticketMedio,
                veiculoRepository.count(),
                patio.stream().map(this::toResumoDto).toList(),
                ranking
        );
    }

    @Transactional(readOnly = true)
    public OficinaRelatorioDTO obterRelatorio(LocalDate dataInicio, LocalDate dataFim, Long mecanicoId, String statusRaw) {
        LocalDate fimDate = dataFim != null ? dataFim : LocalDate.now();
        LocalDate inicioDate = dataInicio != null ? dataInicio : fimDate.withDayOfMonth(1);
        if (inicioDate.isAfter(fimDate)) {
            LocalDate tmp = inicioDate;
            inicioDate = fimDate;
            fimDate = tmp;
        }

        StatusOrdemServico statusFilter = parseStatusOpcional(statusRaw);
        LocalDateTime inicio = inicioDate.atStartOfDay();
        LocalDateTime fim = LocalDateTime.of(fimDate, LocalTime.of(23, 59, 59, 999_000_000));

        List<OrdemServico> ordens = filtrarOrdens(
                osRepository.findPeriodo(inicio, fim),
                statusFilter,
                mecanicoId,
                null,
                null,
                null,
                null
        );

        long orcamentos = 0;
        long emAndamento = 0;
        long concluidas = 0;
        long canceladas = 0;
        long aprovadasOuMais = 0;

        BigDecimal totalPecas = BigDecimal.ZERO;
        BigDecimal totalServicos = BigDecimal.ZERO;
        BigDecimal totalDescontos = BigDecimal.ZERO;
        BigDecimal faturamentoTotal = BigDecimal.ZERO;

        BigDecimal totalDin = BigDecimal.ZERO;
        BigDecimal totalPix = BigDecimal.ZERO;
        BigDecimal totalDeb = BigDecimal.ZERO;
        BigDecimal totalCred = BigDecimal.ZERO;
        BigDecimal totalMisto = BigDecimal.ZERO;

        Map<String, ServicoAcc> servicosMap = new HashMap<>();

        for (OrdemServico o : ordens) {
            StatusOrdemServico st = o.getStatus();
            if (st == StatusOrdemServico.ORCAMENTO || st == StatusOrdemServico.AGUARDANDO_APROVACAO) {
                orcamentos++;
            } else if (st == StatusOrdemServico.CONCLUIDA) {
                concluidas++;
                aprovadasOuMais++;
            } else if (st == StatusOrdemServico.CANCELADA) {
                canceladas++;
            } else {
                emAndamento++;
                aprovadasOuMais++;
            }

            if (st == StatusOrdemServico.CONCLUIDA || o.getStatusPagamento() == StatusPagamentoOs.PAGO) {
                totalPecas = totalPecas.add(nvl(o.getSubtotalPecas()));
                totalServicos = totalServicos.add(nvl(o.getSubtotalServicos()));
                totalDescontos = totalDescontos.add(nvl(o.getDesconto()));
                BigDecimal tot = nvl(o.getTotal());
                faturamentoTotal = faturamentoTotal.add(tot);

                String fp = o.getFormaPagamento() != null ? o.getFormaPagamento().toUpperCase(Locale.ROOT) : "";
                switch (fp) {
                    case "DINHEIRO" -> totalDin = totalDin.add(tot);
                    case "PIX" -> totalPix = totalPix.add(tot);
                    case "CARTAO_DEBITO" -> totalDeb = totalDeb.add(tot);
                    case "CARTAO_CREDITO" -> totalCred = totalCred.add(tot);
                    default -> totalMisto = totalMisto.add(tot);
                }

                for (OrdemServicoItem it : o.getItens()) {
                    if (it.getTipo() == TipoItemOrdemServico.SERVICO) {
                        String key = it.getDescricao().trim();
                        ServicoAcc acc = servicosMap.computeIfAbsent(key, k -> new ServicoAcc(key));
                        acc.qtd++;
                        acc.valor = acc.valor.add(nvl(it.getValorTotal()));
                    }
                }
            }
        }

        long baseConversao = ordens.size() - canceladas;
        BigDecimal taxaConversao = baseConversao > 0
                ? BigDecimal.valueOf(aprovadasOuMais * 100.0 / baseConversao).setScale(1, RoundingMode.HALF_UP)
                : BigDecimal.ZERO.setScale(1, RoundingMode.HALF_UP);

        BigDecimal ticketMedio = concluidas > 0
                ? faturamentoTotal.divide(BigDecimal.valueOf(concluidas), 2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

        List<ProdutividadeMecanicoDTO> mecanicos = calcularProdutividadeMecanicos(ordens);
        BigDecimal totalComissoes = mecanicos.stream()
                .map(ProdutividadeMecanicoDTO::valorComissao)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        List<ServicoRankingDTO> topServicos = servicosMap.values().stream()
                .sorted(Comparator.comparing((ServicoAcc a) -> a.qtd).reversed().thenComparing(a -> a.valor, Comparator.reverseOrder()))
                .limit(12)
                .map(a -> new ServicoRankingDTO(a.descricao, a.qtd, a.valor.setScale(2, RoundingMode.HALF_UP)))
                .toList();

        return new OficinaRelatorioDTO(
                inicioDate.toString(),
                fimDate.toString(),
                ordens.size(),
                orcamentos,
                emAndamento,
                concluidas,
                canceladas,
                taxaConversao,
                totalPecas.setScale(2, RoundingMode.HALF_UP),
                totalServicos.setScale(2, RoundingMode.HALF_UP),
                totalDescontos.setScale(2, RoundingMode.HALF_UP),
                faturamentoTotal.setScale(2, RoundingMode.HALF_UP),
                totalComissoes,
                ticketMedio,
                totalDin.setScale(2, RoundingMode.HALF_UP),
                totalPix.setScale(2, RoundingMode.HALF_UP),
                totalDeb.setScale(2, RoundingMode.HALF_UP),
                totalCred.setScale(2, RoundingMode.HALF_UP),
                totalMisto.setScale(2, RoundingMode.HALF_UP),
                mecanicos,
                topServicos,
                ordens.stream().map(this::toResumoDto).toList()
        );
    }

    @Transactional(readOnly = true)
    public AdminExportService.ExportFile exportarPlanilha(
            String formato, LocalDate inicio, LocalDate fim, Long mecanicoId, String status
    ) {
        OficinaRelatorioDTO rel = obterRelatorio(inicio, fim, mecanicoId, status);
        boolean isCsv = "csv".equalsIgnoreCase(formato);

        List<String> osHeaders = List.of(
                "Nº OS", "Data Abertura", "Status", "Pagamento", "Forma Pag.",
                "Placa", "Veículo", "Cor", "Cliente", "Mecânico",
                "Peças (R$)", "Mão de Obra (R$)", "Desconto (R$)", "Total (R$)"
        );
        List<List<Cell>> osRows = rel.ordens().stream().map(o -> List.of(
                Cell.text(o.numeroOs()),
                Cell.text(o.criadoEm() != null ? o.criadoEm().format(DT_BR) : ""),
                Cell.text(o.status()),
                Cell.text(o.statusPagamento()),
                Cell.text(o.formaPagamento() != null ? o.formaPagamento() : "—"),
                Cell.text(formatarPlaca(o.placa())),
                Cell.text(o.montadora() + " " + o.modelo() + (o.anoModelo() != null ? " " + o.anoModelo() : "")),
                Cell.text(o.cor()),
                Cell.text(o.clienteNome()),
                Cell.text(o.mecanicoNome() != null ? o.mecanicoNome() : "Não atribuído"),
                Cell.currency(o.subtotalPecas()),
                Cell.currency(o.subtotalServicos()),
                Cell.currency(o.desconto()),
                Cell.currency(o.total())
        )).toList();

        SheetData sheetOs = new SheetData("Ordens de Serviço", osHeaders, osRows);

        if (isCsv) {
            byte[] bytes = SpreadsheetExporter.toCsv(sheetOs);
            return new AdminExportService.ExportFile(
                    "guinacar-oficina-" + rel.dataInicio() + "_a_" + rel.dataFim() + ".csv",
                    "text/csv; charset=UTF-8",
                    bytes
            );
        }

        SheetData sheetMecanicos = new SheetData(
                "Mecânicos e Comissões",
                List.of("Mecânico", "Cargo", "OS Atendidas", "OS Concluídas", "Peças (R$)", "Mão de Obra (R$)", "Total Geral (R$)", "Comissão (%)", "Valor Comissão (R$)", "Ticket Médio (R$)"),
                rel.mecanicos().stream().map(m -> List.of(
                        Cell.text(m.mecanicoNome()),
                        Cell.text(m.cargo() != null ? m.cargo() : "Mecânico"),
                        Cell.integer(m.ordensAtendidas()),
                        Cell.integer(m.ordensConcluidas()),
                        Cell.currency(m.totalPecas()),
                        Cell.currency(m.totalServicos()),
                        Cell.currency(m.totalGeral()),
                        Cell.decimal(m.comissaoPct()),
                        Cell.currency(m.valorComissao()),
                        Cell.currency(m.ticketMedio())
                )).toList()
        );

        SheetData sheetResumo = new SheetData(
                "Resumo Oficina",
                List.of("Indicador", "Valor"),
                List.of(
                        List.of(Cell.text("Período"), Cell.text(rel.dataInicio() + " até " + rel.dataFim())),
                        List.of(Cell.text("Total de OS"), Cell.integer(rel.totalOrdens())),
                        List.of(Cell.text("OS Concluídas"), Cell.integer(rel.concluidas())),
                        List.of(Cell.text("Taxa de Conversão (%)"), Cell.decimal(rel.taxaConversaoPct())),
                        List.of(Cell.text("Total Peças (R$)"), Cell.currency(rel.totalPecas())),
                        List.of(Cell.text("Total Mão de Obra (R$)"), Cell.currency(rel.totalServicos())),
                        List.of(Cell.text("Descontos (R$)"), Cell.currency(rel.totalDescontos())),
                        List.of(Cell.text("Faturamento Total (R$)"), Cell.currency(rel.faturamentoTotal())),
                        List.of(Cell.text("Total Comissões Mecânicos (R$)"), Cell.currency(rel.totalComissoes())),
                        List.of(Cell.text("Ticket Médio (R$)"), Cell.currency(rel.ticketMedio()))
                )
        );

        byte[] bytes = SpreadsheetExporter.toXlsx(List.of(sheetResumo, sheetOs, sheetMecanicos));
        return new AdminExportService.ExportFile(
                "guinacar-oficina-" + rel.dataInicio() + "_a_" + rel.dataFim() + ".xlsx",
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                bytes
        );
    }

    // ==================== MOTOR TRANSACIONAL DE ESTOQUE & ITENS ====================

    private void sincronizarItensEEstoque(
            OrdemServico os,
            List<OsItemRequest> itensReq,
            BigDecimal descontoGeralReq,
            StatusOrdemServico statusAlvo,
            String autorNome
    ) {
        // Guarda defensiva: se itensReq vier null, preserva os itens existentes (só substitui quando a lista é enviada)
        if (itensReq == null) {
            if (statusAlvo.exigeEstoqueBaixado()) {
                baixarEstoquePendenteDaOs(os);
            } else {
                estornarTodoEstoqueDaOs(os);
                os.setEstoqueBaixado(false);
            }
            return;
        }

        // 1. Estorna temporariamente qualquer estoque já baixado nos itens antigos para recalcular com precisão exata
        estornarTodoEstoqueDaOs(os);
        os.getItens().clear();

        BigDecimal subtotalPecas = BigDecimal.ZERO;
        BigDecimal subtotalServicos = BigDecimal.ZERO;

        for (OsItemRequest ir : itensReq) {
                if (ir == null) continue;
                TipoItemOrdemServico tipo = parseTipoItem(ir.tipo());
                BigDecimal qtd = (ir.quantidade() != null && ir.quantidade().compareTo(BigDecimal.ZERO) > 0)
                        ? ir.quantidade().setScale(2, RoundingMode.HALF_UP)
                        : BigDecimal.ONE.setScale(2, RoundingMode.HALF_UP);

                OrdemServicoItem item = new OrdemServicoItem();
                item.setTipo(tipo);
                item.setQuantidade(qtd);
                item.setObservacao(trimOrNull(ir.observacao(), 250));

                BigDecimal unitario;
                if (tipo == TipoItemOrdemServico.PECA_ESTOQUE) {
                    if (ir.produtoId() == null) {
                        throw new RegraNegocioException("Selecione um produto do estoque para itens do tipo Peça do Estoque.");
                    }
                    Produto prod = produtoRepository.findById(ir.produtoId())
                            .orElseThrow(() -> new RegraNegocioException("Produto #" + ir.produtoId() + " não encontrado no estoque."));
                    item.setProdutoId(prod.getId());
                    item.setCodigoReferencia(prod.getSku() != null ? prod.getSku() : prod.getSlug());
                    item.setDescricao(!isBlank(ir.descricao()) ? trimOrNull(ir.descricao(), 200) : prod.getName());
                    unitario = (ir.valorUnitario() != null && ir.valorUnitario().compareTo(BigDecimal.ZERO) >= 0)
                            ? ir.valorUnitario().setScale(2, RoundingMode.HALF_UP)
                            : prod.getPrice().setScale(2, RoundingMode.HALF_UP);
                } else if (tipo == TipoItemOrdemServico.SERVICO) {
                    if (ir.servicoCatalogoId() != null) {
                        OficinaServicoCatalogo cat = servicoRepository.findById(ir.servicoCatalogoId()).orElse(null);
                        item.setServicoCatalogoId(ir.servicoCatalogoId());
                        item.setDescricao(!isBlank(ir.descricao()) ? trimOrNull(ir.descricao(), 200)
                                : (cat != null ? cat.getNome() : "Serviço Mecânico"));
                        unitario = (ir.valorUnitario() != null && ir.valorUnitario().compareTo(BigDecimal.ZERO) >= 0)
                                ? ir.valorUnitario().setScale(2, RoundingMode.HALF_UP)
                                : (cat != null ? cat.getPrecoPadrao() : BigDecimal.ZERO);
                    } else {
                        if (isBlank(ir.descricao())) {
                            throw new RegraNegocioException("Informe a descrição do serviço.");
                        }
                        item.setDescricao(trimOrNull(ir.descricao(), 200));
                        unitario = ir.valorUnitario() != null && ir.valorUnitario().compareTo(BigDecimal.ZERO) >= 0
                                ? ir.valorUnitario().setScale(2, RoundingMode.HALF_UP)
                                : BigDecimal.ZERO;
                    }
                    item.setCodigoReferencia(trimOrNull(ir.codigoReferencia(), 60));
                } else {
                    // PECA_AVULSA
                    if (isBlank(ir.descricao())) {
                        throw new RegraNegocioException("Informe o nome da peça avulsa.");
                    }
                    item.setDescricao(trimOrNull(ir.descricao(), 200));
                    item.setCodigoReferencia(trimOrNull(ir.codigoReferencia(), 60));
                    unitario = ir.valorUnitario() != null && ir.valorUnitario().compareTo(BigDecimal.ZERO) >= 0
                            ? ir.valorUnitario().setScale(2, RoundingMode.HALF_UP)
                            : BigDecimal.ZERO;
                }

                if (ir.mecanicoExecutorId() != null) {
                    usuarioRepository.findById(ir.mecanicoExecutorId()).ifPresent(item::setMecanicoExecutor);
                }

                BigDecimal bruto = unitario.multiply(qtd).setScale(2, RoundingMode.HALF_UP);
                BigDecimal descItem = (ir.desconto() != null && ir.desconto().compareTo(BigDecimal.ZERO) > 0)
                        ? ir.desconto().min(bruto).setScale(2, RoundingMode.HALF_UP)
                        : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
                BigDecimal liquido = bruto.subtract(descItem).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);

                item.setValorUnitario(unitario);
                item.setDesconto(descItem);
                item.setValorTotal(liquido);
                item.setEstoqueBaixadoQtd(0);

                if (tipo == TipoItemOrdemServico.SERVICO) {
                    subtotalServicos = subtotalServicos.add(liquido);
                } else {
                    subtotalPecas = subtotalPecas.add(liquido);
                }

                os.adicionarItem(item);
        }

        BigDecimal somaSub = subtotalPecas.add(subtotalServicos).setScale(2, RoundingMode.HALF_UP);
        BigDecimal descGeral = (descontoGeralReq != null && descontoGeralReq.compareTo(BigDecimal.ZERO) > 0)
                ? descontoGeralReq.min(somaSub).setScale(2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

        os.setSubtotalPecas(subtotalPecas.setScale(2, RoundingMode.HALF_UP));
        os.setSubtotalServicos(subtotalServicos.setScale(2, RoundingMode.HALF_UP));
        os.setDesconto(descGeral);
        os.setTotal(somaSub.subtract(descGeral).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP));

        // 2. Se o status exigir reserva/baixa, baixa o estoque exato agora
        if (statusAlvo.exigeEstoqueBaixado()) {
            baixarEstoquePendenteDaOs(os);
        } else {
            os.setEstoqueBaixado(false);
        }
    }

    private void baixarEstoquePendenteDaOs(OrdemServico os) {
        boolean baixouAlgum = false;
        for (OrdemServicoItem item : os.getItens()) {
            if (item.getTipo() != TipoItemOrdemServico.PECA_ESTOQUE || item.getProdutoId() == null) {
                continue;
            }
            int qtdNecessaria = Math.max(1, item.getQuantidade().setScale(0, RoundingMode.CEILING).intValue());
            int jaBaixado = item.getEstoqueBaixadoQtd() != null ? item.getEstoqueBaixadoQtd() : 0;
            int delta = qtdNecessaria - jaBaixado;
            if (delta > 0) {
                Produto prod = produtoRepository.findById(item.getProdutoId())
                        .orElseThrow(() -> new RegraNegocioException(
                                "Produto '" + item.getDescricao() + "' não encontrado no estoque."));
                int disponivel = prod.getStock() != null ? prod.getStock() : 0;
                if (disponivel < delta) {
                    throw new RegraNegocioException(
                            "Estoque insuficiente para a peça '" + prod.getName()
                                    + "'. Necessário: " + delta + " un. · Disponível: " + disponivel + " un.");
                }
                prod.setStock(disponivel - delta);
                produtoRepository.save(prod);
                item.setEstoqueBaixadoQtd(jaBaixado + delta);
            }
            if (item.getEstoqueBaixadoQtd() > 0) {
                baixouAlgum = true;
            }
        }
        os.setEstoqueBaixado(baixouAlgum || os.getItens().stream().anyMatch(i -> i.getEstoqueBaixadoQtd() != null && i.getEstoqueBaixadoQtd() > 0));
    }

    private void estornarTodoEstoqueDaOs(OrdemServico os) {
        for (OrdemServicoItem item : os.getItens()) {
            if (item.getTipo() == TipoItemOrdemServico.PECA_ESTOQUE
                    && item.getProdutoId() != null
                    && item.getEstoqueBaixadoQtd() != null
                    && item.getEstoqueBaixadoQtd() > 0) {
                int devolver = item.getEstoqueBaixadoQtd();
                produtoRepository.findById(item.getProdutoId()).ifPresent(prod -> {
                    int atual = prod.getStock() != null ? prod.getStock() : 0;
                    prod.setStock(atual + devolver);
                    produtoRepository.save(prod);
                });
                item.setEstoqueBaixadoQtd(0);
            }
        }
        os.setEstoqueBaixado(false);
    }

    // ==================== PRODUTIVIDADE E COMISSÕES ====================

    private List<ProdutividadeMecanicoDTO> calcularProdutividadeMecanicos(List<OrdemServico> ordens) {
        Map<Long, MecAcc> map = new LinkedHashMap<>();

        for (OrdemServico o : ordens) {
            if (o.getStatus() == StatusOrdemServico.CANCELADA) continue;
            Usuario mecOs = o.getMecanico();
            if (mecOs != null) {
                MecAcc acc = map.computeIfAbsent(mecOs.getId(), k -> new MecAcc(mecOs));
                acc.atendidas++;
                if (o.getStatus() == StatusOrdemServico.CONCLUIDA || o.getStatusPagamento() == StatusPagamentoOs.PAGO) {
                    acc.concluidas++;
                    acc.pecas = acc.pecas.add(nvl(o.getSubtotalPecas()));
                    acc.totalGeral = acc.totalGeral.add(nvl(o.getTotal()));
                }
            }
            // Mão de obra por executor (se item tiver executor específico, credita a ele; senão, ao mecânico da OS)
            if (o.getStatus() == StatusOrdemServico.CONCLUIDA || o.getStatusPagamento() == StatusPagamentoOs.PAGO) {
                for (OrdemServicoItem it : o.getItens()) {
                    if (it.getTipo() != TipoItemOrdemServico.SERVICO) continue;
                    Usuario exec = it.getMecanicoExecutor() != null ? it.getMecanicoExecutor() : mecOs;
                    if (exec != null) {
                        MecAcc acc = map.computeIfAbsent(exec.getId(), k -> new MecAcc(exec));
                        acc.servicos = acc.servicos.add(nvl(it.getValorTotal()));
                    }
                }
            }
        }

        return map.values().stream()
                .map(a -> {
                    BigDecimal pct = a.comissaoPct != null ? a.comissaoPct : BigDecimal.ZERO;
                    BigDecimal valorComissao = a.servicos.multiply(pct).divide(CEM, 2, RoundingMode.HALF_UP);
                    BigDecimal ticket = a.concluidas > 0
                            ? a.totalGeral.divide(BigDecimal.valueOf(a.concluidas), 2, RoundingMode.HALF_UP)
                            : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
                    return new ProdutividadeMecanicoDTO(
                            a.id,
                            a.nome,
                            a.cargo,
                            pct.setScale(2, RoundingMode.HALF_UP),
                            a.atendidas,
                            a.concluidas,
                            a.pecas.setScale(2, RoundingMode.HALF_UP),
                            a.servicos.setScale(2, RoundingMode.HALF_UP),
                            a.totalGeral.setScale(2, RoundingMode.HALF_UP),
                            valorComissao,
                            ticket
                    );
                })
                .sorted(Comparator.comparing(ProdutividadeMecanicoDTO::totalServicos).reversed()
                        .thenComparing(ProdutividadeMecanicoDTO::ordensConcluidas, Comparator.reverseOrder()))
                .toList();
    }

    private static final class MecAcc {
        final Long id;
        final String nome;
        final String cargo;
        final BigDecimal comissaoPct;
        long atendidas = 0;
        long concluidas = 0;
        BigDecimal pecas = BigDecimal.ZERO;
        BigDecimal servicos = BigDecimal.ZERO;
        BigDecimal totalGeral = BigDecimal.ZERO;

        MecAcc(Usuario u) {
            this.id = u.getId();
            this.nome = u.getNome();
            this.cargo = u.getCargo();
            this.comissaoPct = u.getComissaoMecanicoPct() != null ? u.getComissaoMecanicoPct() : BigDecimal.ZERO;
        }
    }

    private static final class ServicoAcc {
        final String descricao;
        long qtd = 0;
        BigDecimal valor = BigDecimal.ZERO;
        ServicoAcc(String descricao) { this.descricao = descricao; }
    }

    // ==================== HELPERS & MAPPERS ====================

    private void aplicarTimestampsStatus(OrdemServico os, StatusOrdemServico novo, String motivo) {
        LocalDateTime agora = LocalDateTime.now();
        switch (novo) {
            case APROVADA -> { if (os.getAprovadoEm() == null) os.setAprovadoEm(agora); }
            case EM_EXECUCAO -> {
                if (os.getAprovadoEm() == null) os.setAprovadoEm(agora);
                if (os.getIniciadoEm() == null) os.setIniciadoEm(agora);
            }
            case CONCLUIDA -> {
                if (os.getAprovadoEm() == null) os.setAprovadoEm(agora);
                os.setConcluidoEm(agora);
            }
            case CANCELADA -> {
                os.setCanceladoEm(agora);
                os.setMotivoCancelamento(trimOrNull(motivo, 250));
            }
            default -> {}
        }
    }

    private String gerarNumeroOs() {
        int ano = Year.now().getValue();
        long seq = osRepository.findMaxId() + 1;
        String candidato = String.format("OS-%d-%04d", ano, seq);
        int tentativas = 0;
        while (osRepository.existsByNumeroOs(candidato) && tentativas < 50) {
            seq++;
            tentativas++;
            candidato = String.format("OS-%d-%04d", ano, seq);
        }
        return candidato;
    }

    public static CarroceriaVeiculo inferirCarroceriaPorModelo(String modelo) {
        if (modelo == null || modelo.isBlank()) return CarroceriaVeiculo.HATCH;
        String m = modelo.toLowerCase(Locale.ROOT);
        if (m.contains("hilux") || m.contains("strada") || m.contains("toro") || m.contains("s10")
                || m.contains("ranger") || m.contains("amarok") || m.contains("saveiro") || m.contains("montana")
                || m.contains("oroch") || m.contains("frontier") || m.contains("l200") || m.contains("ram")
                || m.contains("maverick") || m.contains("courier")) {
            return CarroceriaVeiculo.PICAPE;
        }
        if (m.contains("fiorino") || m.contains("doblo") || m.contains("ducato") || m.contains("master")
                || m.contains("kangoo") || m.contains("sprinter") || m.contains("boxer") || m.contains("expert")
                || m.contains("partner") || m.contains("berlingo") || m.contains("jumper") || m.contains("jumpy")
                || m.contains("transit") || m.contains("kombi") || m.contains("bongo") || m.contains("hr")) {
            return CarroceriaVeiculo.VAN;
        }
        if (m.contains("camaro") || m.contains("911") || m.contains("boxster") || m.contains("cayman")
                || m.contains("tt") || m.contains("z4") || m.contains("m3") || m.contains("rs3")) {
            return CarroceriaVeiculo.ESPORTIVO;
        }
        if (m.contains("tracker") || m.contains("compass") || m.contains("renegade") || m.contains("commander")
                || m.contains("creta") || m.contains("t-cross") || m.contains("nivus") || m.contains("taos")
                || m.contains("tiguan") || m.contains("hr-v") || m.contains("cr-v") || m.contains("wr-v")
                || m.contains("zr-v") || m.contains("kicks") || m.contains("duster") || m.contains("captur")
                || m.contains("kardian") || m.contains("pulse") || m.contains("fastback") || m.contains("ecosport")
                || m.contains("territory") || m.contains("bronco") || m.contains("corolla cross") || m.contains("sw4")
                || m.contains("rav4") || m.contains("tucson") || m.contains("ix35") || m.contains("santa fe")
                || m.contains("2008") || m.contains("3008") || m.contains("aircross") || m.contains("cactus")
                || m.contains("basalt") || m.contains("pajero") || m.contains("outlander") || m.contains("asx")
                || m.contains("eclipse") || m.contains("sportage") || m.contains("sorento") || m.contains("seltos")
                || m.contains("x1") || m.contains("x2") || m.contains("x3") || m.contains("x4") || m.contains("x5")
                || m.contains("x6") || m.contains("gla") || m.contains("glb") || m.contains("glc") || m.contains("gle")
                || m.contains("q3") || m.contains("q5") || m.contains("q7") || m.contains("q8") || m.contains("cayenne")
                || m.contains("macan") || m.contains("tiggo") || m.contains("song") || m.contains("yuan")
                || m.contains("xc40") || m.contains("xc60") || m.contains("xc90") || m.contains("ex30")
                || m.contains("evoque") || m.contains("discovery") || m.contains("defender") || m.contains("velar")
                || m.contains("jimny") || m.contains("vitara") || m.contains("s-cross") || m.contains("trailblazer")
                || m.contains("equinox") || m.contains("spin") || m.contains("wrangler") || m.contains("cherokee")) {
            return CarroceriaVeiculo.SUV;
        }
        if (m.contains("civic") || m.contains("corolla") || m.contains("city") || m.contains("accord")
                || m.contains("prisma") || m.contains("onix plus") || m.contains("cobalt") || m.contains("cruze")
                || m.contains("vectra") || m.contains("virtus") || m.contains("voyage") || m.contains("jetta")
                || m.contains("passat") || m.contains("santana") || m.contains("siena") || m.contains("cronos")
                || m.contains("linea") || m.contains("sedan") || m.contains("fusion") || m.contains("hb20s")
                || m.contains("elantra") || m.contains("azera") || m.contains("logan") || m.contains("fluence")
                || m.contains("versa") || m.contains("sentra") || m.contains("408") || m.contains("lounge")
                || m.contains("pallas") || m.contains("lancer") || m.contains("cerato") || m.contains("série 3")
                || m.contains("série 5") || m.contains("classe c") || m.contains("classe e") || m.contains("cla")
                || m.contains("a4") || m.contains("a6") || m.contains("panamera") || m.contains("taycan")
                || m.contains("arrizo") || m.contains("seal") || m.contains("king") || m.contains("s60")
                || m.contains("camry") || m.contains("prius") || m.contains("classic")) {
            return CarroceriaVeiculo.SEDAN;
        }
        return CarroceriaVeiculo.HATCH;
    }

    private CarroceriaVeiculo resolverCarroceria(String raw, String modelo) {
        if (!isBlank(raw)) {
            try {
                return CarroceriaVeiculo.valueOf(raw.trim().toUpperCase(Locale.ROOT));
            } catch (IllegalArgumentException ignored) {}
        }
        return inferirCarroceriaPorModelo(modelo);
    }

    public VeiculoDTO converterVeiculoDto(OficinaVeiculo v) {
        return toVeiculoDto(v);
    }

    public OrdemServicoDetalheDTO obterDetalheLeituraSegura(OrdemServico o) {
        return toDetalheDto(o);
    }

    private void marcarAgendamentoConcluidoSeHouver(OrdemServico os) {
        if (agendamentoRepository == null || os == null || os.getId() == null || os.getCliente() == null) return;
        try {
            agendamentoRepository.findByClienteIdOrderByDataAgendadaDescCriadoEmDesc(os.getCliente().getId())
                    .stream()
                    .filter(a -> os.getId().equals(a.getOrdemServicoId()) && a.getStatus() != StatusAgendamentoOficina.CONCLUIDO)
                    .forEach(a -> {
                        a.setStatus(StatusAgendamentoOficina.CONCLUIDO);
                        agendamentoRepository.save(a);
                    });
        } catch (Exception ignored) {}
    }

    private void dispararNotificacaoStatusOsCliente(OrdemServico os) {
        if (notificacaoService == null || os == null || os.getCliente() == null) return;
        String carro = os.getVeiculo() != null
                ? (os.getVeiculo().getMontadora() + " " + os.getVeiculo().getModelo())
                : "seu veículo";
        switch (os.getStatus()) {
            case AGUARDANDO_APROVACAO -> notificacaoService.notificarClienteOficina(
                    os.getCliente(),
                    "📋 Orçamento Pronto p/ Aprovação (" + os.getNumeroOs() + ")",
                    "O orçamento e diagnóstico de " + carro + " já estão disponíveis para você aprovar online.",
                    "/minha-oficina?tab=SERVICOS",
                    os.getNumeroOs()
            );
            case EM_EXECUCAO -> notificacaoService.notificarClienteOficina(
                    os.getCliente(),
                    "🔧 Serviço Iniciado no Box (" + os.getNumeroOs() + ")",
                    "Nosso mecânico já está realizando o serviço em " + carro + ".",
                    "/minha-oficina?tab=SERVICOS",
                    os.getNumeroOs()
            );
            case AGUARDANDO_PECA -> notificacaoService.notificarClienteOficina(
                    os.getCliente(),
                    "⏳ Aguardando Chegada de Peça (" + os.getNumeroOs() + ")",
                    "O atendimento de " + carro + " aguarda a chegada de componente específico para finalizar a montagem.",
                    "/minha-oficina?tab=SERVICOS",
                    os.getNumeroOs()
            );
            case PRONTO_RETIRADA -> notificacaoService.notificarClienteOficina(
                    os.getCliente(),
                    "✅ Veículo Pronto para Retirada! (" + os.getNumeroOs() + ")",
                    "O serviço de " + carro + " foi concluído e revisado! Você já pode pagar online ou retirar na loja.",
                    "/minha-oficina?tab=SERVICOS",
                    os.getNumeroOs()
            );
            case CONCLUIDA -> notificacaoService.notificarClienteOficina(
                    os.getCliente(),
                    "🏁 Serviço Concluído e Pago (" + os.getNumeroOs() + ")",
                    "Obrigado pela preferência! O histórico e a garantia de " + carro + " já estão salvos em Minha Garagem.",
                    "/minha-oficina?tab=GARAGEM",
                    os.getNumeroOs()
            );
            default -> {}
        }
    }

    private VeiculoDTO toVeiculoDto(OficinaVeiculo v) {
        Usuario c = v.getCliente();
        return new VeiculoDTO(
                v.getId(),
                c != null ? c.getId() : null,
                c != null ? c.getNome() : "—",
                c != null ? c.getTelefone() : null,
                c != null ? c.getCpf() : null,
                c != null ? c.getTipoPessoa() : "PF",
                c != null ? c.getCnpj() : null,
                c != null ? c.getRazaoSocial() : null,
                v.getPlaca(),
                v.getMontadora(),
                v.getModelo(),
                v.getModeloVeiculoId(),
                v.getCarroceria().name(),
                v.getCor(),
                v.getAnoFabricacao(),
                v.getAnoModelo(),
                v.getMotorizacao(),
                v.getCombustivel(),
                v.getKmAtual(),
                v.getChassi(),
                v.getFotoUrl(),
                v.getObservacoes(),
                v.isAtivo(),
                osRepository.countByVeiculoId(v.getId()),
                v.getCriadoEm(),
                v.getAtualizadoEm()
        );
    }

    private ServicoCatalogoDTO toServicoDto(OficinaServicoCatalogo s) {
        return new ServicoCatalogoDTO(
                s.getId(), s.getNome(), s.getCategoria(), s.getDescricao(),
                s.getPrecoPadrao(), s.getTempoEstimadoMin(), s.getGarantiaDias(),
                s.isAtivo(), s.getCriadoEm()
        );
    }

    private OrdemServicoResumoDTO toResumoDto(OrdemServico o) {
        OficinaVeiculo v = o.getVeiculo();
        Usuario c = o.getCliente();
        Usuario m = o.getMecanico();
        return new OrdemServicoResumoDTO(
                o.getId(),
                o.getNumeroOs(),
                o.getStatus().name(),
                o.getStatusPagamento().name(),
                o.getFormaPagamento(),
                v != null ? v.getId() : null,
                v != null ? v.getPlaca() : "",
                v != null ? v.getMontadora() : "",
                v != null ? v.getModelo() : "",
                v != null ? v.getCarroceria().name() : "HATCH",
                v != null ? v.getCor() : "PRATA",
                v != null ? v.getAnoModelo() : null,
                v != null ? v.getFotoUrl() : null,
                c != null ? c.getId() : null,
                c != null ? c.getNome() : "—",
                c != null ? c.getTelefone() : null,
                m != null ? m.getId() : null,
                m != null ? m.getNome() : null,
                o.getKmEntrada(),
                o.getQueixaCliente(),
                o.getPrevisaoEntrega(),
                o.getSubtotalPecas(),
                o.getSubtotalServicos(),
                o.getDesconto(),
                o.getTotal(),
                o.isEstoqueBaixado(),
                o.getItens() != null ? o.getItens().size() : 0,
                o.getFotos() != null ? o.getFotos().size() : 0,
                o.getPedidoPdvId(),
                o.getTokenPublico(),
                o.getBoxElevador(),
                o.getChecklistJson(),
                o.getProximaRevisaoData(),
                o.getProximaRevisaoKm(),
                o.getAprovadoOnlinePor(),
                o.getCriadoEm(),
                o.getAtualizadoEm(),
                o.getConcluidoEm()
        );
    }

    private OrdemServicoDetalheDTO toDetalheDto(OrdemServico o) {
        Usuario c = o.getCliente();
        Usuario m = o.getMecanico();
        List<OsItemDTO> itensDto = o.getItens().stream().map(i -> new OsItemDTO(
                i.getId(),
                i.getTipo().name(),
                i.getProdutoId(),
                i.getServicoCatalogoId(),
                i.getCodigoReferencia(),
                i.getDescricao(),
                i.getQuantidade(),
                i.getValorUnitario(),
                i.getDesconto(),
                i.getValorTotal(),
                i.getEstoqueBaixadoQtd(),
                i.getMecanicoExecutor() != null ? i.getMecanicoExecutor().getId() : null,
                i.getMecanicoExecutor() != null ? i.getMecanicoExecutor().getNome() : null,
                i.getObservacao()
        )).toList();

        List<OsFotoDTO> fotosDto = o.getFotos().stream().map(f -> new OsFotoDTO(
                f.getId(), f.getUrl(), f.getLegenda(), f.getEtapa().name(),
                f.getEnviadoPorNome(), f.getCriadoEm()
        )).toList();

        List<OsEventoDTO> eventosDto = o.getEventos().stream().map(e -> new OsEventoDTO(
                e.getId(), e.getTipo(), e.getDescricao(), e.getAutorNome(), e.getCriadoEm()
        )).toList();

        return new OrdemServicoDetalheDTO(
                o.getId(),
                o.getNumeroOs(),
                o.getStatus().name(),
                o.getStatusPagamento().name(),
                o.getFormaPagamento(),
                o.getDetalhesPagamento(),
                o.getParcelas(),
                o.getPagoEm(),
                o.getPedidoPdvId(),
                toVeiculoDto(o.getVeiculo()),
                c != null ? c.getId() : null,
                c != null ? c.getNome() : "—",
                c != null ? c.getEmail() : null,
                c != null ? c.getTelefone() : null,
                c != null ? c.getCpf() : null,
                c != null ? c.getTipoPessoa() : "PF",
                c != null ? c.getCnpj() : null,
                c != null ? c.getRazaoSocial() : null,
                m != null ? m.getId() : null,
                m != null ? m.getNome() : null,
                m != null && m.getComissaoMecanicoPct() != null ? m.getComissaoMecanicoPct() : BigDecimal.ZERO,
                o.getCriadoPor() != null ? o.getCriadoPor().getNome() : null,
                o.getKmEntrada(),
                o.getNivelCombustivel(),
                o.getQueixaCliente(),
                o.getDiagnosticoTecnico(),
                o.getObservacoesInternas(),
                o.getPrevisaoEntrega(),
                o.getGarantiaDias(),
                o.getSubtotalPecas(),
                o.getSubtotalServicos(),
                o.getDesconto(),
                o.getTotal(),
                o.isEstoqueBaixado(),
                o.getTokenPublico(),
                o.getBoxElevador(),
                o.getChecklistJson(),
                o.getProximaRevisaoData(),
                o.getProximaRevisaoKm(),
                o.getAprovadoOnlinePor(),
                o.getAprovadoEm(),
                o.getIniciadoEm(),
                o.getConcluidoEm(),
                o.getCanceladoEm(),
                o.getMotivoCancelamento(),
                o.getCriadoEm(),
                o.getAtualizadoEm(),
                itensDto,
                fotosDto,
                eventosDto
        );
    }

    private TipoItemOrdemServico parseTipoItem(String raw) {
        if (isBlank(raw)) return TipoItemOrdemServico.SERVICO;
        try {
            return TipoItemOrdemServico.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw new RegraNegocioException("Tipo de item inválido: " + raw);
        }
    }

    private StatusOrdemServico parseStatusOpcional(String raw) {
        if (isBlank(raw) || "TODOS".equalsIgnoreCase(raw.trim())) return null;
        try {
            return StatusOrdemServico.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private StatusOrdemServico parseStatusComFallback(String raw, StatusOrdemServico fallback) {
        StatusOrdemServico parsed = parseStatusOpcional(raw);
        return parsed != null ? parsed : fallback;
    }

    private StatusPagamentoOs parseStatusPagamentoOpcional(String raw) {
        if (isBlank(raw) || "TODOS".equalsIgnoreCase(raw.trim())) return null;
        try {
            return StatusPagamentoOs.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private String normalizarFormaPagamento(String raw) {
        if (isBlank(raw)) return "PIX";
        String u = raw.trim().toUpperCase(Locale.ROOT);
        return switch (u) {
            case "DINHEIRO", "PIX", "CARTAO_DEBITO", "CARTAO_CREDITO", "MISTO" -> u;
            default -> "PIX";
        };
    }

    private FormaPagamento parseFormaPagamentoEnum(String forma) {
        return switch (forma) {
            case "DINHEIRO" -> FormaPagamento.DINHEIRO;
            case "CARTAO_DEBITO" -> FormaPagamento.CARTAO_DEBITO;
            case "CARTAO_CREDITO" -> FormaPagamento.CARTAO_CREDITO;
            case "MISTO" -> FormaPagamento.MISTO;
            default -> FormaPagamento.PIX;
        };
    }

    private String normalizarPlaca(String placa) {
        return placa != null ? placa.replaceAll("[^A-Za-z0-9]", "").toUpperCase(Locale.ROOT) : "";
    }

    private String formatarPlaca(String placa) {
        if (placa == null) return "";
        String p = normalizarPlaca(placa);
        return p.length() == 7 ? p.substring(0, 3) + "-" + p.substring(3) : p;
    }

    private BigDecimal nvl(BigDecimal v) {
        return v != null ? v : BigDecimal.ZERO;
    }

    private boolean isBlank(String s) {
        return s == null || s.trim().isEmpty();
    }

    private String trimOrNull(String s, int maxLen) {
        if (s == null || s.trim().isEmpty()) return null;
        String t = s.trim();
        return t.length() > maxLen ? t.substring(0, maxLen) : t;
    }

    private String fmtBrl(BigDecimal v) {
        return String.format(Locale.forLanguageTag("pt-BR"), "R$ %,.2f", nvl(v));
    }
}
