package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.dto.chat.ChatAutoAtendimentoConfigDTO;
import guinacar.guinacarautomotive.dto.chat.ChatConversaDetalheResponse;
import guinacar.guinacarautomotive.dto.chat.ChatConversaResumoResponse;
import guinacar.guinacarautomotive.dto.chat.ChatMensagemResponse;
import guinacar.guinacarautomotive.dto.chat.ChatOpcaoMenuDTO;
import guinacar.guinacarautomotive.dto.chat.ChatRespostaRapidaDTO;
import guinacar.guinacarautomotive.dto.chat.ChatResumoNaoLidasResponse;
import guinacar.guinacarautomotive.dto.chat.EnviarMensagemChatRequest;
import guinacar.guinacarautomotive.dto.chat.IniciarAtendimentoChatRequest;
import guinacar.guinacarautomotive.exception.RecursoNaoEncontradoException;
import guinacar.guinacarautomotive.exception.RegraNegocioException;
import guinacar.guinacarautomotive.model.ChatAutoAtendimentoConfig;
import guinacar.guinacarautomotive.model.ChatOpcaoAutoAtendimento;
import guinacar.guinacarautomotive.model.ChatRespostaRapida;
import guinacar.guinacarautomotive.model.ConversaChat;
import guinacar.guinacarautomotive.model.MensagemChat;
import guinacar.guinacarautomotive.model.OrdemServico;
import guinacar.guinacarautomotive.model.Pedido;
import guinacar.guinacarautomotive.model.RemetenteTipoChat;
import guinacar.guinacarautomotive.model.Role;
import guinacar.guinacarautomotive.model.StatusConversaChat;
import guinacar.guinacarautomotive.model.TipoContextoChat;
import guinacar.guinacarautomotive.model.Usuario;
import guinacar.guinacarautomotive.repository.ChatAutoAtendimentoConfigRepository;
import guinacar.guinacarautomotive.repository.ConversaChatRepository;
import guinacar.guinacarautomotive.repository.MensagemChatRepository;
import guinacar.guinacarautomotive.repository.OrdemServicoRepository;
import guinacar.guinacarautomotive.repository.PedidoRepository;
import guinacar.guinacarautomotive.repository.UsuarioRepository;
import guinacar.guinacarautomotive.security.ImageMagicBytesValidator;
import guinacar.guinacarautomotive.security.ImageMagicBytesValidator.DetectedImage;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.text.NumberFormat;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@Service
public class ChatService {

    private static final Locale PT_BR = Locale.forLanguageTag("pt-BR");
    private static final long MAX_ANEXO_SIZE_BYTES = 5L * 1024 * 1024; // 5 MB
    private static final Set<String> ALLOWED_ANEXO_TYPES = Set.of(
            "image/jpeg", "image/jpg", "image/png", "image/webp"
    );

    private final ConversaChatRepository conversaRepository;
    private final MensagemChatRepository mensagemRepository;
    private final ChatAutoAtendimentoConfigRepository configRepository;
    private final PedidoRepository pedidoRepository;
    private final OrdemServicoRepository ordemServicoRepository;
    private final UsuarioRepository usuarioRepository;
    private final NotificacaoService notificacaoService;
    private final CloudStorageService cloudStorageService;

    public ChatService(ConversaChatRepository conversaRepository,
                       MensagemChatRepository mensagemRepository,
                       ChatAutoAtendimentoConfigRepository configRepository,
                       PedidoRepository pedidoRepository,
                       OrdemServicoRepository ordemServicoRepository,
                       UsuarioRepository usuarioRepository,
                       NotificacaoService notificacaoService,
                       CloudStorageService cloudStorageService) {
        this.conversaRepository = conversaRepository;
        this.mensagemRepository = mensagemRepository;
        this.configRepository = configRepository;
        this.pedidoRepository = pedidoRepository;
        this.ordemServicoRepository = ordemServicoRepository;
        this.usuarioRepository = usuarioRepository;
        this.notificacaoService = notificacaoService;
        this.cloudStorageService = cloudStorageService;
    }

    // ==================== ABERTURA / LEITURA DE CONVERSA ====================

    @Transactional
    public ChatConversaDetalheResponse abrirOuCarregarPorContexto(
            String tipoRaw,
            Long contextoId,
            Long usuarioId
    ) {
        TipoContextoChat tipo = parseContextoTipo(tipoRaw);
        Usuario autenticado = buscarUsuarioAtivo(usuarioId);
        boolean isEquipe = isEquipe(autenticado);

        ConversaChat conversa = obterOuCriarConversa(tipo, contextoId, autenticado, isEquipe);
        ChatAutoAtendimentoConfig config = obterOuCriarConfigPadrao(tipo);

        marcarComoLidaPara(conversa, isEquipe);
        return montarDetalhe(conversa, config, isEquipe);
    }

    @Transactional
    public ChatConversaDetalheResponse carregarPorId(Long conversaId, Long usuarioId) {
        Usuario autenticado = buscarUsuarioAtivo(usuarioId);
        boolean isEquipe = isEquipe(autenticado);

        ConversaChat conversa = conversaRepository.findById(conversaId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Conversa não encontrada"));

        if (!isEquipe && !conversa.getCliente().getId().equals(autenticado.getId())) {
            throw new AccessDeniedException("Você não tem permissão para acessar esta conversa.");
        }

        ChatAutoAtendimentoConfig config = obterOuCriarConfigPadrao(conversa.getContextoTipo());
        marcarComoLidaPara(conversa, isEquipe);
        return montarDetalhe(conversa, config, isEquipe);
    }

    @Transactional
    public ChatConversaDetalheResponse iniciarAtendimentoGuiado(
            IniciarAtendimentoChatRequest request,
            Long usuarioId
    ) {
        if (request == null) {
            throw new RegraNegocioException("Informe os dados para iniciar o atendimento.");
        }
        Usuario autenticado = buscarUsuarioAtivo(usuarioId);
        boolean isEquipe = isEquipe(autenticado);

        ConversaChat conversa;
        if (request.contextoId() != null && request.contextoTipo() != null && !request.contextoTipo().isBlank()) {
            TipoContextoChat tipoCtx = parseContextoTipo(request.contextoTipo());
            if (!tipoCtx.isAtendimentoGeral()) {
                conversa = obterOuCriarConversa(tipoCtx, request.contextoId(), autenticado, isEquipe);
                if (conversa.getStatus() == StatusConversaChat.ENCERRADA) {
                    reabrirInterno(conversa, autenticado);
                }
            } else {
                conversa = obterOuCriarAtendimentoGeral(tipoCtx, request.assuntoTitulo(), autenticado);
            }
        } else {
            boolean ehOficina = "OFICINA".equalsIgnoreCase(request.canal())
                    || "ORDEM_SERVICO".equalsIgnoreCase(request.canal())
                    || "ATENDIMENTO_OFICINA".equalsIgnoreCase(request.canal());
            TipoContextoChat tipoGeral = ehOficina
                    ? TipoContextoChat.ATENDIMENTO_OFICINA
                    : TipoContextoChat.ATENDIMENTO_LOJA;
            conversa = obterOuCriarAtendimentoGeral(tipoGeral, request.assuntoTitulo(), autenticado);
        }

        ChatAutoAtendimentoConfig config = obterOuCriarConfigPadrao(conversa.getContextoTipo());
        String msgTexto = request.mensagemInicial() != null ? request.mensagemInicial().trim() : "";
        String opcaoId = request.opcaoId() != null ? request.opcaoId().trim() : "";
        String assunto = request.assuntoTitulo() != null ? request.assuntoTitulo().trim() : "";

        // Se o cliente selecionou um assunto e/ou escreveu mensagem na linha do tempo, já envia imediatamente
        if (!opcaoId.isEmpty() || !msgTexto.isEmpty()) {
            String conteudoEnvio = msgTexto;
            if (!assunto.isEmpty() && !msgTexto.isEmpty() && opcaoId.isEmpty()) {
                conteudoEnvio = "[" + assunto + "] " + msgTexto;
            }
            return processarEnvioMensagem(
                    conversa,
                    new EnviarMensagemChatRequest(conteudoEnvio.isEmpty() ? null : conteudoEnvio, opcaoId.isEmpty() ? null : opcaoId, null),
                    autenticado,
                    false
            );
        }

        marcarComoLidaPara(conversa, isEquipe);
        return montarDetalhe(conversa, config, isEquipe);
    }

    @Transactional
    public ChatConversaDetalheResponse reabrirConversa(Long conversaId, Long usuarioId) {
        Usuario autenticado = buscarUsuarioAtivo(usuarioId);
        boolean isEquipe = isEquipe(autenticado);

        ConversaChat conversa = conversaRepository.findById(conversaId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Conversa não encontrada"));
        if (!isEquipe && !conversa.getCliente().getId().equals(autenticado.getId())) {
            throw new AccessDeniedException("Você não tem permissão para reabrir esta conversa.");
        }

        if (conversa.getStatus() == StatusConversaChat.ENCERRADA) {
            reabrirInterno(conversa, autenticado);
        }

        ChatAutoAtendimentoConfig config = obterOuCriarConfigPadrao(conversa.getContextoTipo());
        marcarComoLidaPara(conversa, isEquipe);
        return montarDetalhe(conversa, config, isEquipe);
    }

    @Transactional
    public List<ChatAutoAtendimentoConfigDTO> listarOpcoesPublicas() {
        ChatAutoAtendimentoConfig loja = obterOuCriarConfigPadrao(TipoContextoChat.PEDIDO);
        ChatAutoAtendimentoConfig oficina = obterOuCriarConfigPadrao(TipoContextoChat.ORDEM_SERVICO);
        return List.of(
                new ChatAutoAtendimentoConfigDTO(
                        loja.getContextoTipo().name(),
                        loja.isAtivo(),
                        loja.getNomeAssistente(),
                        loja.getHorarioAtendimento(),
                        loja.getMensagemBoasVindas(),
                        loja.getMensagemFallback(),
                        loja.getOpcoes().stream().filter(ChatOpcaoAutoAtendimento::isAtivo).map(this::toOpcaoDto).toList(),
                        List.of(),
                        loja.getAtualizadoEm()
                ),
                new ChatAutoAtendimentoConfigDTO(
                        oficina.getContextoTipo().name(),
                        oficina.isAtivo(),
                        oficina.getNomeAssistente(),
                        oficina.getHorarioAtendimento(),
                        oficina.getMensagemBoasVindas(),
                        oficina.getMensagemFallback(),
                        oficina.getOpcoes().stream().filter(ChatOpcaoAutoAtendimento::isAtivo).map(this::toOpcaoDto).toList(),
                        List.of(),
                        oficina.getAtualizadoEm()
                )
        );
    }

    // ==================== ENVIO DE MENSAGENS ====================

    @Transactional
    public ChatConversaDetalheResponse enviarMensagemPorContexto(
            String tipoRaw,
            Long contextoId,
            EnviarMensagemChatRequest request,
            Long usuarioId
    ) {
        TipoContextoChat tipo = parseContextoTipo(tipoRaw);
        Usuario autenticado = buscarUsuarioAtivo(usuarioId);
        boolean isEquipe = isEquipe(autenticado);

        ConversaChat conversa = obterOuCriarConversa(tipo, contextoId, autenticado, isEquipe);
        return processarEnvioMensagem(conversa, request, autenticado, isEquipe);
    }

    @Transactional
    public ChatConversaDetalheResponse enviarMensagemPorConversaId(
            Long conversaId,
            EnviarMensagemChatRequest request,
            Long usuarioId
    ) {
        Usuario autenticado = buscarUsuarioAtivo(usuarioId);
        boolean isEquipe = isEquipe(autenticado);

        ConversaChat conversa = conversaRepository.findById(conversaId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Conversa não encontrada"));

        if (!isEquipe && !conversa.getCliente().getId().equals(autenticado.getId())) {
            throw new AccessDeniedException("Você não tem permissão para responder nesta conversa.");
        }

        return processarEnvioMensagem(conversa, request, autenticado, isEquipe);
    }

    private ChatConversaDetalheResponse processarEnvioMensagem(
            ConversaChat conversa,
            EnviarMensagemChatRequest request,
            Usuario autenticado,
            boolean isEquipe
    ) {
        ChatAutoAtendimentoConfig config = obterOuCriarConfigPadrao(conversa.getContextoTipo());

        String texto = request.conteudo() != null ? request.conteudo().trim() : "";
        String opcaoId = request.opcaoId() != null ? request.opcaoId().trim() : "";
        String anexoUrl = request.anexoUrl() != null ? request.anexoUrl().trim() : "";
        if (!anexoUrl.isEmpty() && !isUrlAnexoValida(anexoUrl)) {
            throw new RegraNegocioException("URL do anexo inválida.");
        }

        if (isEquipe) {
            if (texto.isEmpty() && anexoUrl.isEmpty()) {
                throw new RegraNegocioException("Escreva uma mensagem ou anexe uma imagem para enviar.");
            }
            if (texto.isEmpty()) {
                texto = "Enviou uma imagem.";
            }

            MensagemChat msg = new MensagemChat();
            msg.setConversa(conversa);
            msg.setRemetenteTipo(RemetenteTipoChat.EQUIPE);
            msg.setRemetente(autenticado);
            msg.setRemetenteNome(autenticado.getNome());
            msg.setRemetenteCargo(resolverCargoExibicao(autenticado));
            msg.setConteudo(texto);
            msg.setAnexoUrl(anexoUrl.isEmpty() ? null : anexoUrl);
            msg.setLida(false);
            mensagemRepository.save(msg);

            conversa.setStatus(StatusConversaChat.RESPONDIDA);
            conversa.setAtendimentoHumanoSolicitado(false);
            conversa.setNaoLidasEquipe(0);
            conversa.setNaoLidasCliente(conversa.getNaoLidasCliente() + 1);
            conversa.setUltimaMensagemResumo(truncar(autenticado.getNome() + ": " + texto, 240));
            conversa.setUltimaMensagemEm(LocalDateTime.now());
            conversaRepository.save(conversa);

            String linkCliente = resolverLinkCliente(conversa);
            notificacaoService.notificarMensagemChatCliente(
                    conversa.getCliente(),
                    "Nova mensagem · " + conversa.getReferenciaCodigo(),
                    autenticado.getNome() + ": " + truncar(texto, 160),
                    linkCliente,
                    "CHAT:" + conversa.getId()
            );

            return montarDetalhe(conversa, config, true);
        }

        // ---- Fluxo do CLIENTE ----
        if (conversa.getStatus() == StatusConversaChat.ENCERRADA) {
            throw new RegraNegocioException(
                    "Este atendimento foi encerrado pela equipe. Clique em \"Reabrir conversa\" ou inicie um novo atendimento.");
        }

        ChatOpcaoAutoAtendimento opcaoSelecionada = null;
        if (!opcaoId.isEmpty() && config.isAtivo()) {
            opcaoSelecionada = config.getOpcoes().stream()
                    .filter(o -> o.isAtivo() && o.getCodigo().equalsIgnoreCase(opcaoId))
                    .findFirst()
                    .orElse(null);
        }

        if (opcaoSelecionada == null && texto.isEmpty() && anexoUrl.isEmpty()) {
            throw new RegraNegocioException("Escreva sua mensagem, selecione uma opção ou anexe uma foto.");
        }

        String conteudoCliente = texto;
        if (conteudoCliente.isEmpty()) {
            conteudoCliente = opcaoSelecionada != null ? opcaoSelecionada.getTitulo() : "Enviou uma imagem.";
        }

        MensagemChat msgCliente = new MensagemChat();
        msgCliente.setConversa(conversa);
        msgCliente.setRemetenteTipo(RemetenteTipoChat.CLIENTE);
        msgCliente.setRemetente(autenticado);
        msgCliente.setRemetenteNome(autenticado.getNome());
        msgCliente.setRemetenteCargo("Cliente");
        msgCliente.setConteudo(conteudoCliente);
        msgCliente.setAnexoUrl(anexoUrl.isEmpty() ? null : anexoUrl);
        msgCliente.setOpcaoSelecionadaTitulo(opcaoSelecionada != null ? opcaoSelecionada.getTitulo() : null);
        msgCliente.setLida(false);
        mensagemRepository.save(msgCliente);

        LocalDateTime agora = LocalDateTime.now();
        String ultimoResumo = truncar(autenticado.getNome() + ": " + conteudoCliente, 240);
        boolean notificarEquipe = true;

        if (opcaoSelecionada != null) {
            // Responde imediatamente com a resposta automática configurada pelo Admin
            MensagemChat msgBot = new MensagemChat();
            msgBot.setConversa(conversa);
            msgBot.setRemetenteTipo(RemetenteTipoChat.BOT);
            msgBot.setRemetenteNome(config.getNomeAssistente());
            msgBot.setRemetenteCargo("Atendimento Automático");
            msgBot.setConteudo(opcaoSelecionada.getRespostaAutomatica());
            msgBot.setOpcaoSelecionadaTitulo(opcaoSelecionada.getTitulo());
            msgBot.setLida(true);
            msgBot.setCriadaEm(agora.plusNanos(1_000_000));
            mensagemRepository.save(msgBot);

            ultimoResumo = truncar(opcaoSelecionada.getTitulo(), 240);
            if (opcaoSelecionada.isChamarAtendente()) {
                conversa.setAtendimentoHumanoSolicitado(true);
                conversa.setStatus(StatusConversaChat.AGUARDANDO_EQUIPE);
                conversa.setNaoLidasEquipe(conversa.getNaoLidasEquipe() + 1);
            } else {
                notificarEquipe = false;
                if (conversa.getStatus() == StatusConversaChat.ENCERRADA) {
                    conversa.setStatus(StatusConversaChat.ABERTA);
                }
            }
        } else {
            // Texto livre ou imagem do cliente
            conversa.setStatus(StatusConversaChat.AGUARDANDO_EQUIPE);
            conversa.setAtendimentoHumanoSolicitado(true);
            conversa.setNaoLidasEquipe(conversa.getNaoLidasEquipe() + 1);

            // Se ainda nenhum humano da equipe respondeu e há mensagem fallback configurada, envia confirmação simpática 1 vez
            boolean equipeJaRespondeu = mensagemRepository.existsByConversaIdAndRemetenteTipo(
                    conversa.getId(), RemetenteTipoChat.EQUIPE);
            if (config.isAtivo()
                    && !equipeJaRespondeu
                    && config.getMensagemFallback() != null
                    && !config.getMensagemFallback().isBlank()) {
                List<MensagemChat> existentes = mensagemRepository.findByConversaIdComRemetente(conversa.getId());
                boolean jaEnviouFallback = existentes.stream()
                        .anyMatch(m -> m.getRemetenteTipo() == RemetenteTipoChat.BOT
                                && config.getMensagemFallback().trim().equals(m.getConteudo().trim()));
                if (!jaEnviouFallback) {
                    MensagemChat msgBot = new MensagemChat();
                    msgBot.setConversa(conversa);
                    msgBot.setRemetenteTipo(RemetenteTipoChat.BOT);
                    msgBot.setRemetenteNome(config.getNomeAssistente());
                    msgBot.setRemetenteCargo("Atendimento Automático");
                    msgBot.setConteudo(config.getMensagemFallback().trim());
                    msgBot.setLida(true);
                    msgBot.setCriadaEm(agora.plusNanos(1_000_000));
                    mensagemRepository.save(msgBot);
                }
            }
        }

        conversa.setNaoLidasCliente(0);
        conversa.setUltimaMensagemResumo(ultimoResumo);
        conversa.setUltimaMensagemEm(LocalDateTime.now());
        conversaRepository.save(conversa);

        if (notificarEquipe) {
            notificacaoService.notificarMensagemChatEquipe(
                    "Nova mensagem · " + conversa.getReferenciaCodigo(),
                    autenticado.getNome() + ": " + truncar(conteudoCliente, 160),
                    "/admin/atendimento?conversa=" + conversa.getId(),
                    "CHAT:" + conversa.getId()
            );
        }

        return montarDetalhe(conversa, config, false);
    }

    // ==================== LISTAGENS E CONTADORES ====================

    @Transactional(readOnly = true)
    public List<ChatConversaResumoResponse> listarConversasCliente(Long usuarioId) {
        return conversaRepository.findByClienteIdOrderByUltimaMensagemEmDesc(usuarioId).stream()
                .map(this::toResumoResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ChatConversaResumoResponse> listarConversasAdmin(
            String contextoTipoRaw,
            String statusRaw,
            Boolean somenteNaoLidas,
            String busca
    ) {
        String filtroGrupo = contextoTipoRaw != null ? contextoTipoRaw.trim().toUpperCase(Locale.ROOT) : "TODOS";
        StatusConversaChat filtroStatus = null;
        if (statusRaw != null && !statusRaw.isBlank() && !"TODOS".equalsIgnoreCase(statusRaw)) {
            try {
                filtroStatus = StatusConversaChat.valueOf(statusRaw.trim().toUpperCase(Locale.ROOT));
            } catch (IllegalArgumentException ignored) {
                filtroStatus = null;
            }
        }
        String termo = busca != null ? busca.trim().toLowerCase(Locale.ROOT) : "";

        final StatusConversaChat statusFinal = filtroStatus;

        return conversaRepository.findAllComClienteOrderByPrioridade().stream()
                .filter(c -> {
                    if (filtroGrupo.isEmpty() || "TODOS".equals(filtroGrupo)) return true;
                    if ("PEDIDO".equals(filtroGrupo) || "LOJA".equals(filtroGrupo)) {
                        return c.getContextoTipo() == TipoContextoChat.PEDIDO
                                || c.getContextoTipo() == TipoContextoChat.ATENDIMENTO_LOJA;
                    }
                    if ("ORDEM_SERVICO".equals(filtroGrupo) || "OFICINA".equals(filtroGrupo)) {
                        return c.getContextoTipo() == TipoContextoChat.ORDEM_SERVICO
                                || c.getContextoTipo() == TipoContextoChat.ATENDIMENTO_OFICINA;
                    }
                    return c.getContextoTipo().name().equalsIgnoreCase(filtroGrupo);
                })
                .filter(c -> statusFinal == null || c.getStatus() == statusFinal)
                .filter(c -> !Boolean.TRUE.equals(somenteNaoLidas) || c.getNaoLidasEquipe() > 0)
                .filter(c -> {
                    if (termo.isEmpty()) return true;
                    return containsIgnoreCase(c.getReferenciaCodigo(), termo)
                            || containsIgnoreCase(c.getReferenciaResumo(), termo)
                            || containsIgnoreCase(c.getCliente().getNome(), termo)
                            || containsIgnoreCase(c.getCliente().getEmail(), termo)
                            || containsIgnoreCase(c.getUltimaMensagemResumo(), termo);
                })
                .map(this::toResumoResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public ChatResumoNaoLidasResponse contarNaoLidas(Long usuarioId) {
        Usuario u = buscarUsuarioAtivo(usuarioId);
        if (isEquipe(u)) {
            long total = conversaRepository.sumNaoLidasEquipe();
            long pedidos = conversaRepository.sumNaoLidasEquipePorTipos(
                    List.of(TipoContextoChat.PEDIDO, TipoContextoChat.ATENDIMENTO_LOJA));
            long oficina = conversaRepository.sumNaoLidasEquipePorTipos(
                    List.of(TipoContextoChat.ORDEM_SERVICO, TipoContextoChat.ATENDIMENTO_OFICINA));
            return new ChatResumoNaoLidasResponse(total, pedidos, oficina);
        }
        long clienteTotal = conversaRepository.sumNaoLidasCliente(usuarioId);
        return new ChatResumoNaoLidasResponse(clienteTotal, clienteTotal, 0);
    }

    @Transactional
    public ChatConversaResumoResponse alterarStatusConversa(Long conversaId, String novoStatusRaw) {
        return alterarStatusConversa(conversaId, novoStatusRaw, null);
    }

    @Transactional
    public ChatConversaResumoResponse alterarStatusConversa(Long conversaId, String novoStatusRaw, Long operadorId) {
        ConversaChat conversa = conversaRepository.findById(conversaId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Conversa não encontrada"));
        StatusConversaChat novoStatus;
        try {
            novoStatus = StatusConversaChat.valueOf(novoStatusRaw.trim().toUpperCase(Locale.ROOT));
        } catch (Exception e) {
            throw new RegraNegocioException("Status de conversa inválido.");
        }

        StatusConversaChat statusAnterior = conversa.getStatus();
        Usuario operador = operadorId != null ? usuarioRepository.findById(operadorId).orElse(null) : null;
        String nomeOperador = operador != null ? operador.getNome() : "Equipe GuinaCar";
        ChatAutoAtendimentoConfig config = obterOuCriarConfigPadrao(conversa.getContextoTipo());

        conversa.setStatus(novoStatus);
        if (novoStatus == StatusConversaChat.ENCERRADA) {
            conversa.setAtendimentoHumanoSolicitado(false);
            conversa.setNaoLidasEquipe(0);
            if (statusAnterior != StatusConversaChat.ENCERRADA) {
                String textoEncerramento = "✅ Atendimento encerrado por " + nomeOperador
                        + ". Esperamos ter ajudado! Se precisar de algo mais, clique em \"Reabrir conversa\" ou inicie um novo atendimento.";
                MensagemChat msgSistema = new MensagemChat();
                msgSistema.setConversa(conversa);
                msgSistema.setRemetenteTipo(RemetenteTipoChat.BOT);
                msgSistema.setRemetenteNome(config.getNomeAssistente());
                msgSistema.setRemetenteCargo("Encerramento");
                msgSistema.setConteudo(textoEncerramento);
                msgSistema.setLida(false);
                mensagemRepository.save(msgSistema);

                conversa.setNaoLidasCliente(conversa.getNaoLidasCliente() + 1);
                conversa.setUltimaMensagemResumo("Atendimento encerrado por " + nomeOperador);
                conversa.setUltimaMensagemEm(LocalDateTime.now());

                notificacaoService.notificarMensagemChatCliente(
                        conversa.getCliente(),
                        "Atendimento encerrado · " + conversa.getReferenciaCodigo(),
                        "Seu atendimento foi finalizado por " + nomeOperador + ".",
                        resolverLinkCliente(conversa),
                        "CHAT-CLOSE:" + conversa.getId()
                );
            }
        } else if (statusAnterior == StatusConversaChat.ENCERRADA && novoStatus == StatusConversaChat.ABERTA) {
            MensagemChat msgReaberta = new MensagemChat();
            msgReaberta.setConversa(conversa);
            msgReaberta.setRemetenteTipo(RemetenteTipoChat.BOT);
            msgReaberta.setRemetenteNome(config.getNomeAssistente());
            msgReaberta.setRemetenteCargo("Atendimento Reaberto");
            msgReaberta.setConteudo("🔓 Atendimento reaberto por " + nomeOperador + ". Pode enviar sua mensagem por aqui!");
            msgReaberta.setLida(false);
            mensagemRepository.save(msgReaberta);

            conversa.setNaoLidasCliente(conversa.getNaoLidasCliente() + 1);
            conversa.setUltimaMensagemResumo("Atendimento reaberto por " + nomeOperador);
            conversa.setUltimaMensagemEm(LocalDateTime.now());
        }
        return toResumoResponse(conversaRepository.save(conversa));
    }

    // ==================== CONFIGURAÇÃO DE AUTO-ATENDIMENTO (ADMIN) ====================

    @Transactional
    public List<ChatAutoAtendimentoConfigDTO> listarConfiguracoesAutoAtendimento() {
        ChatAutoAtendimentoConfig pedido = obterOuCriarConfigPadrao(TipoContextoChat.PEDIDO);
        ChatAutoAtendimentoConfig oficina = obterOuCriarConfigPadrao(TipoContextoChat.ORDEM_SERVICO);
        return List.of(toConfigDto(pedido), toConfigDto(oficina));
    }

    @Transactional
    public ChatAutoAtendimentoConfigDTO atualizarConfiguracaoAutoAtendimento(
            String contextoTipoRaw,
            ChatAutoAtendimentoConfigDTO dto
    ) {
        TipoContextoChat tipo = parseContextoTipo(contextoTipoRaw);
        ChatAutoAtendimentoConfig config = obterOuCriarConfigPadrao(tipo);

        if (dto.mensagemBoasVindas() == null || dto.mensagemBoasVindas().trim().isEmpty()) {
            throw new RegraNegocioException("Informe a mensagem de boas-vindas do primeiro atendimento.");
        }

        config.setAtivo(dto.ativo());
        config.setNomeAssistente(
                dto.nomeAssistente() != null && !dto.nomeAssistente().trim().isEmpty()
                        ? truncar(dto.nomeAssistente().trim(), 80)
                        : "Assistente GuinaCar"
        );
        config.setHorarioAtendimento(
                dto.horarioAtendimento() != null ? truncar(dto.horarioAtendimento().trim(), 180) : null
        );
        config.setMensagemBoasVindas(dto.mensagemBoasVindas().trim());
        config.setMensagemFallback(
                dto.mensagemFallback() != null && !dto.mensagemFallback().trim().isEmpty()
                        ? dto.mensagemFallback().trim()
                        : null
        );

        // Atualiza opções clicáveis
        config.getOpcoes().clear();
        if (dto.opcoes() != null) {
            int ordem = 1;
            for (ChatOpcaoMenuDTO opt : dto.opcoes()) {
                if (opt == null || opt.titulo() == null || opt.titulo().trim().isEmpty()) continue;
                String resp = opt.respostaAutomatica() != null ? opt.respostaAutomatica().trim() : "";
                if (resp.isEmpty()) {
                    throw new RegraNegocioException("A opção \"" + opt.titulo().trim() + "\" precisa de uma resposta automática.");
                }
                String codigo = (opt.id() != null && !opt.id().isBlank())
                        ? truncar(opt.id().trim(), 60)
                        : "opt-" + UUID.randomUUID().toString().substring(0, 8);
                config.getOpcoes().add(new ChatOpcaoAutoAtendimento(
                        config,
                        codigo,
                        ordem++,
                        truncar(opt.titulo().trim(), 140),
                        resp,
                        opt.chamarAtendente(),
                        opt.ativo()
                ));
            }
        }

        // Atualiza respostas rápidas da equipe
        config.getRespostasRapidas().clear();
        if (dto.respostasRapidas() != null) {
            int ordem = 1;
            for (ChatRespostaRapidaDTO rr : dto.respostasRapidas()) {
                if (rr == null || rr.titulo() == null || rr.titulo().trim().isEmpty()) continue;
                if (rr.texto() == null || rr.texto().trim().isEmpty()) continue;
                String codigo = (rr.id() != null && !rr.id().isBlank())
                        ? truncar(rr.id().trim(), 60)
                        : "rr-" + UUID.randomUUID().toString().substring(0, 8);
                config.getRespostasRapidas().add(new ChatRespostaRapida(
                        config,
                        codigo,
                        ordem++,
                        truncar(rr.titulo().trim(), 100),
                        rr.texto().trim()
                ));
            }
        }

        ChatAutoAtendimentoConfig salvo = configRepository.save(config);
        return toConfigDto(salvo);
    }

    // ==================== UPLOAD DE ANEXO (IMAGEM NO CHAT) ====================

    public String uploadAnexoChat(MultipartFile file, HttpServletRequest request) {
        if (file == null || file.isEmpty()) {
            throw new RegraNegocioException("Selecione uma imagem para enviar no chat.");
        }
        if (file.getSize() > MAX_ANEXO_SIZE_BYTES) {
            throw new RegraNegocioException("A imagem anexada deve ter no máximo 5 MB.");
        }
        String ct = file.getContentType() != null ? file.getContentType().toLowerCase() : "";
        if (!ALLOWED_ANEXO_TYPES.contains(ct)) {
            throw new RegraNegocioException("Envie apenas imagens JPG, PNG ou WEBP.");
        }

        byte[] header = new byte[16];
        try (InputStream is = file.getInputStream()) {
            int read = is.read(header);
            if (read < 12) {
                throw new RegraNegocioException("Imagem inválida ou corrompida.");
            }
        } catch (IOException e) {
            throw new RegraNegocioException("Não foi possível ler a imagem enviada.");
        }

        DetectedImage detected = ImageMagicBytesValidator.detect(header)
                .orElseThrow(() -> new RegraNegocioException("O arquivo não é uma imagem válida (JPG, PNG ou WEBP)."));
        if (!ALLOWED_ANEXO_TYPES.contains(detected.contentType().toLowerCase())) {
            throw new RegraNegocioException("Formato não suportado. Use JPG, PNG ou WEBP.");
        }

        return cloudStorageService.salvarImagem(file, "chat", detected.extension(), detected.contentType(), request);
    }

    // ==================== HELPERS INTERNOS ====================

    private ConversaChat obterOuCriarConversa(
            TipoContextoChat tipo,
            Long contextoId,
            Usuario autenticado,
            boolean isEquipe
    ) {
        if (tipo == TipoContextoChat.PEDIDO) {
            Pedido pedido = pedidoRepository.findById(contextoId)
                    .orElseThrow(() -> new RecursoNaoEncontradoException("Pedido não encontrado"));
            if (!isEquipe && !pedido.getUsuario().getId().equals(autenticado.getId())) {
                throw new AccessDeniedException("Você não tem acesso ao chat deste pedido.");
            }
            return conversaRepository.findByContextoTipoAndContextoId(tipo, contextoId)
                    .orElseGet(() -> criarConversaComBoasVindas(
                            tipo,
                            contextoId,
                            "Pedido #" + String.format("%04d", pedido.getId()),
                            construirResumoPedido(pedido),
                            pedido.getUsuario()
                    ));
        }

        OrdemServico os = ordemServicoRepository.findById(contextoId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Ordem de Serviço não encontrada"));
        if (!isEquipe && !os.getCliente().getId().equals(autenticado.getId())) {
            throw new AccessDeniedException("Você não tem acesso ao chat desta Ordem de Serviço.");
        }
        return conversaRepository.findByContextoTipoAndContextoId(tipo, contextoId)
                .orElseGet(() -> criarConversaComBoasVindas(
                        tipo,
                        contextoId,
                        os.getNumeroOs(),
                        construirResumoOs(os),
                        os.getCliente()
                ));
    }

    private ConversaChat criarConversaComBoasVindas(
            TipoContextoChat tipo,
            Long contextoId,
            String referenciaCodigo,
            String referenciaResumo,
            Usuario cliente
    ) {
        ChatAutoAtendimentoConfig config = obterOuCriarConfigPadrao(tipo);

        ConversaChat conversa = new ConversaChat();
        conversa.setContextoTipo(tipo);
        conversa.setContextoId(contextoId);
        conversa.setReferenciaCodigo(truncar(referenciaCodigo, 80));
        conversa.setReferenciaResumo(truncar(referenciaResumo, 220));
        conversa.setCliente(cliente);
        conversa.setStatus(StatusConversaChat.ABERTA);
        conversa.setUltimaMensagemEm(LocalDateTime.now());
        conversa.setUltimaMensagemResumo(
                config.isAtivo()
                        ? truncar(config.getMensagemBoasVindas(), 240)
                        : "Conversa iniciada"
        );
        conversa = conversaRepository.save(conversa);

        if (config.isAtivo() && config.getMensagemBoasVindas() != null && !config.getMensagemBoasVindas().isBlank()) {
            MensagemChat boasVindas = new MensagemChat();
            boasVindas.setConversa(conversa);
            boasVindas.setRemetenteTipo(RemetenteTipoChat.BOT);
            boasVindas.setRemetenteNome(config.getNomeAssistente());
            boasVindas.setRemetenteCargo("Atendimento Automático");
            boasVindas.setConteudo(config.getMensagemBoasVindas());
            boasVindas.setLida(true);
            mensagemRepository.save(boasVindas);
        }

        return conversa;
    }

    private void marcarComoLidaPara(ConversaChat conversa, boolean isEquipe) {
        if (isEquipe) {
            if (conversa.getNaoLidasEquipe() > 0) {
                conversa.setNaoLidasEquipe(0);
                conversaRepository.save(conversa);
            }
            mensagemRepository.marcarComoLidasPorTipos(conversa.getId(), List.of(RemetenteTipoChat.CLIENTE));
        } else {
            if (conversa.getNaoLidasCliente() > 0) {
                conversa.setNaoLidasCliente(0);
                conversaRepository.save(conversa);
            }
            mensagemRepository.marcarComoLidasPorTipos(
                    conversa.getId(), List.of(RemetenteTipoChat.EQUIPE, RemetenteTipoChat.BOT));
        }
    }

    private ConversaChat obterOuCriarAtendimentoGeral(
            TipoContextoChat tipoGeral,
            String assuntoTitulo,
            Usuario cliente
    ) {
        List<ConversaChat> abertas = conversaRepository.findAbertasClientePorTipo(cliente.getId(), tipoGeral);
        if (!abertas.isEmpty()) {
            return abertas.get(0);
        }

        long proxSeq = conversaRepository.findMaxContextoIdByTipo(tipoGeral) + 1;
        String codigo = (tipoGeral == TipoContextoChat.ATENDIMENTO_OFICINA ? "ATD-OFC-" : "ATD-LOJA-")
                + String.format("%04d", proxSeq);
        String resumoPadrao = tipoGeral == TipoContextoChat.ATENDIMENTO_OFICINA
                ? "Atendimento Direto · Oficina Mecânica"
                : "Atendimento Direto · Loja de Autopeças";
        String resumo = (assuntoTitulo != null && !assuntoTitulo.isBlank())
                ? assuntoTitulo.trim()
                : resumoPadrao;

        return criarConversaComBoasVindas(tipoGeral, proxSeq, codigo, resumo, cliente);
    }

    private void reabrirInterno(ConversaChat conversa, Usuario ator) {
        ChatAutoAtendimentoConfig config = obterOuCriarConfigPadrao(conversa.getContextoTipo());
        conversa.setStatus(StatusConversaChat.ABERTA);
        MensagemChat msg = new MensagemChat();
        msg.setConversa(conversa);
        msg.setRemetenteTipo(RemetenteTipoChat.BOT);
        msg.setRemetenteNome(config.getNomeAssistente());
        msg.setRemetenteCargo("Atendimento Reaberto");
        msg.setConteudo("🔓 Atendimento reaberto por " + ator.getNome() + ". Como podemos ajudar?");
        msg.setLida(true);
        mensagemRepository.save(msg);

        conversa.setUltimaMensagemResumo("Atendimento reaberto por " + ator.getNome());
        conversa.setUltimaMensagemEm(LocalDateTime.now());
        conversaRepository.save(conversa);
    }

    private String resolverLinkCliente(ConversaChat conversa) {
        if (conversa.getContextoTipo() == TipoContextoChat.PEDIDO) {
            return "/meus-pedidos?pedido=" + conversa.getContextoId() + "&chat=1";
        }
        if (conversa.getContextoTipo() == TipoContextoChat.ORDEM_SERVICO) {
            return "/minha-oficina?tab=SERVICOS&os=" + conversa.getContextoId() + "&chat=1";
        }
        return "/minhas-mensagens?conversa=" + conversa.getId();
    }

    private ChatAutoAtendimentoConfig obterOuCriarConfigPadrao(TipoContextoChat tipo) {
        TipoContextoChat canalBase = tipo != null ? tipo.configCanalBase() : TipoContextoChat.PEDIDO;
        return configRepository.findByContextoTipo(canalBase)
                .orElseGet(() -> criarConfigPadrao(canalBase));
    }

    private ChatAutoAtendimentoConfig criarConfigPadrao(TipoContextoChat tipo) {
        ChatAutoAtendimentoConfig cfg = new ChatAutoAtendimentoConfig();
        cfg.setContextoTipo(tipo);
        cfg.setAtivo(true);
        cfg.setHorarioAtendimento("Seg a Sex das 08h às 18h · Sáb das 08h às 13h");

        if (tipo == TipoContextoChat.PEDIDO) {
            cfg.setNomeAssistente("Atendimento Loja GuinaCar");
            cfg.setMensagemBoasVindas(
                    "Olá! 👋 Seja bem-vindo ao chat do seu pedido na GuinaCar Autopeças. "
                            + "Escolha uma opção abaixo para resposta imediata ou escreva sua mensagem que nossa equipe responde por aqui!"
            );
            cfg.setMensagemFallback(
                    "Recebemos sua mensagem! ✅ Nossa equipe da loja já foi avisada e responderá por aqui o mais rápido possível."
            );
            cfg.setOpcoes(new ArrayList<>(List.of(
                    new ChatOpcaoAutoAtendimento(
                            cfg, "ped-prazo", 1,
                            "Prazo de entrega e rastreio",
                            "Você pode acompanhar o código de rastreio direto no card do seu pedido assim que postarmos. Se precisar de uma atualização urgente sobre a entrega, nossa equipe já recebeu seu contato e vai conferir para você!",
                            true, true
                    ),
                    new ChatOpcaoAutoAtendimento(
                            cfg, "ped-compatibilidade", 2,
                            "Confirmar se a peça serve no meu carro",
                            "Claro! Para confirmarmos 100% a aplicação da peça, envie aqui o modelo, ano e motor do seu carro (ou a placa). Um especialista já foi acionado para validar para você.",
                            true, true
                    ),
                    new ChatOpcaoAutoAtendimento(
                            cfg, "ped-retirada", 3,
                            "Combinar retirada na loja ou alterar endereço",
                            "Nossa loja fica na Rua Iguape, 7 — Jardim Maria Helena, Barueri/SP (Seg a Sex 08h–18h, Sáb 08h–13h). Já avisamos a equipe para ajustar ou liberar a retirada do seu pedido!",
                            true, true
                    ),
                    new ChatOpcaoAutoAtendimento(
                            cfg, "ped-troca", 4,
                            "Troca, devolução ou garantia",
                            "Todas as compras contam com garantia e devolução gratuita em até 7 dias corridos após o recebimento. Conte para nós o que aconteceu ou envie uma foto aqui no chat que resolvemos rápido!",
                            true, true
                    ),
                    new ChatOpcaoAutoAtendimento(
                            cfg, "ped-atendente", 5,
                            "Falar com um vendedor agora",
                            "Perfeito! Já notificamos nossos vendedores aqui na loja. Pode escrever sua dúvida abaixo que responderemos em instantes.",
                            true, true
                    )
            )));
            cfg.setRespostasRapidas(new ArrayList<>(List.of(
                    new ChatRespostaRapida(cfg, "rr-ped-1", 1, "Pedido em separação",
                            "Olá! Já estamos separando e conferindo suas peças no estoque. Assim que postarmos, o rastreio aparece aqui no seu pedido!"),
                    new ChatRespostaRapida(cfg, "rr-ped-2", 2, "Pronto para retirada",
                            "Ótima notícia! Seu pedido já está separado e pronto para retirada aqui na GuinaCar (Rua Iguape, 7 — Barueri/SP)."),
                    new ChatRespostaRapida(cfg, "rr-ped-3", 3, "Confirmar carro/ano",
                            "Olá! Para garantir que a peça sirva perfeitamente, poderia confirmar o modelo, ano e motorização do seu veículo?")
            )));
        } else {
            cfg.setNomeAssistente("Atendimento Oficina GuinaCar");
            cfg.setMensagemBoasVindas(
                    "Olá! 🔧 Bem-vindo ao chat direto da Oficina GuinaCar. "
                            + "Selecione um assunto abaixo para resposta rápida ou escreva sua dúvida para falar com nossa recepção e mecânicos!"
            );
            cfg.setMensagemFallback(
                    "Mensagem recebida pela Oficina! 🔧 Nossa equipe técnica já foi notificada e vai te responder aqui mesmo em breve."
            );
            cfg.setOpcoes(new ArrayList<>(List.of(
                    new ChatOpcaoAutoAtendimento(
                            cfg, "os-previsao", 1,
                            "Previsão de entrega do meu carro",
                            "Já avisamos a recepção e o mecânico responsável pelo seu veículo para confirmarem a previsão atualizada de entrega aqui no chat!",
                            true, true
                    ),
                    new ChatOpcaoAutoAtendimento(
                            cfg, "os-orcamento", 2,
                            "Dúvida sobre o orçamento ou peças",
                            "Nossa equipe técnica já foi acionada para explicar cada item do orçamento com total transparência. Se tiver alguma peça específica em dúvida, pode escrever abaixo!",
                            true, true
                    ),
                    new ChatOpcaoAutoAtendimento(
                            cfg, "os-fotos", 3,
                            "Pedir mais fotos ou detalhes do serviço",
                            "Combinado! Já solicitamos ao mecânico responsável para enviar fotos atualizadas e detalhes do diagnóstico diretamente aqui.",
                            true, true
                    ),
                    new ChatOpcaoAutoAtendimento(
                            cfg, "os-pagamento", 4,
                            "Como funciona o pagamento e retirada",
                            "Para sua segurança, o pagamento só é liberado depois que o serviço termina e seu carro entra na etapa '4. Pronto p/ Retirar'. Você poderá pagar por PIX, Cartão (online ou na loja) ou no caixa na hora de buscar!",
                            false, true
                    ),
                    new ChatOpcaoAutoAtendimento(
                            cfg, "os-atendente", 5,
                            "Falar direto com a oficina",
                            "Certo! Notificamos nossa equipe da oficina agora mesmo. Escreva sua mensagem abaixo que já vamos te atender.",
                            true, true
                    )
            )));
            cfg.setRespostasRapidas(new ArrayList<>(List.of(
                    new ChatRespostaRapida(cfg, "rr-os-1", 1, "Carro no elevador",
                            "Olá! Seu veículo já está no box com nosso mecânico executando o serviço. Qualquer novidade avisamos por aqui!"),
                    new ChatRespostaRapida(cfg, "rr-os-2", 2, "Orçamento atualizado",
                            "Acabamos de atualizar o orçamento e as fotos da sua OS. Você já pode conferir e aprovar direto pela sua área Minha Garagem!"),
                    new ChatRespostaRapida(cfg, "rr-os-3", 3, "Carro pronto p/ retirar",
                            "Ótima notícia! Seu carro foi finalizado e revisado com sucesso. Já liberamos o pagamento e ele está pronto para retirada!")
            )));
        }

        return configRepository.save(cfg);
    }

    private ChatConversaDetalheResponse montarDetalhe(
            ConversaChat conversa,
            ChatAutoAtendimentoConfig config,
            boolean isEquipe
    ) {
        List<ChatMensagemResponse> msgs = mensagemRepository.findByConversaIdComRemetente(conversa.getId()).stream()
                .map(this::toMensagemResponse)
                .toList();

        List<ChatOpcaoMenuDTO> opcoesAtivas = config.isAtivo()
                ? config.getOpcoes().stream()
                .filter(ChatOpcaoAutoAtendimento::isAtivo)
                .map(this::toOpcaoDto)
                .toList()
                : List.of();

        List<ChatRespostaRapidaDTO> respostasRapidas = isEquipe
                ? config.getRespostasRapidas().stream().map(this::toRespostaRapidaDto).toList()
                : List.of();

        return new ChatConversaDetalheResponse(
                toResumoResponse(conversa),
                msgs,
                config.isAtivo(),
                config.getNomeAssistente(),
                config.getHorarioAtendimento(),
                opcoesAtivas,
                respostasRapidas
        );
    }

    private ChatConversaResumoResponse toResumoResponse(ConversaChat c) {
        Usuario cli = c.getCliente();
        return new ChatConversaResumoResponse(
                c.getId(),
                c.getContextoTipo().name(),
                c.getContextoId(),
                c.getReferenciaCodigo(),
                c.getReferenciaResumo(),
                cli.getId(),
                cli.getNome(),
                cli.getEmail(),
                cli.getTelefone(),
                cli.getFotoPerfilUrl(),
                c.getStatus().name(),
                c.isAtendimentoHumanoSolicitado(),
                c.getNaoLidasCliente(),
                c.getNaoLidasEquipe(),
                c.getUltimaMensagemResumo(),
                c.getUltimaMensagemEm()
        );
    }

    private ChatMensagemResponse toMensagemResponse(MensagemChat m) {
        Usuario rem = m.getRemetente();
        return new ChatMensagemResponse(
                m.getId(),
                m.getRemetenteTipo().name(),
                rem != null ? rem.getId() : null,
                m.getRemetenteNome(),
                m.getRemetenteCargo(),
                rem != null ? rem.getFotoPerfilUrl() : null,
                m.getConteudo(),
                m.getAnexoUrl(),
                m.getOpcaoSelecionadaTitulo(),
                m.isLida(),
                m.getCriadaEm()
        );
    }

    private ChatAutoAtendimentoConfigDTO toConfigDto(ChatAutoAtendimentoConfig c) {
        return new ChatAutoAtendimentoConfigDTO(
                c.getContextoTipo().name(),
                c.isAtivo(),
                c.getNomeAssistente(),
                c.getHorarioAtendimento(),
                c.getMensagemBoasVindas(),
                c.getMensagemFallback(),
                c.getOpcoes().stream().map(this::toOpcaoDto).toList(),
                c.getRespostasRapidas().stream().map(this::toRespostaRapidaDto).toList(),
                c.getAtualizadoEm()
        );
    }

    private ChatOpcaoMenuDTO toOpcaoDto(ChatOpcaoAutoAtendimento o) {
        return new ChatOpcaoMenuDTO(
                o.getCodigo(),
                o.getOrdem(),
                o.getTitulo(),
                o.getRespostaAutomatica(),
                o.isChamarAtendente(),
                o.isAtivo()
        );
    }

    private ChatRespostaRapidaDTO toRespostaRapidaDto(ChatRespostaRapida r) {
        return new ChatRespostaRapidaDTO(r.getCodigo(), r.getTitulo(), r.getTexto());
    }

    private Usuario buscarUsuarioAtivo(Long usuarioId) {
        return usuarioRepository.findById(usuarioId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Usuário não encontrado"));
    }

    private boolean isEquipe(Usuario u) {
        return u.getRole() == Role.ADMIN || u.getRole() == Role.FUNCIONARIO;
    }

    private String resolverCargoExibicao(Usuario u) {
        if (u.getCargo() != null && !u.getCargo().isBlank()) {
            return u.getCargo().trim();
        }
        if (u.getRole() == Role.ADMIN) return "Administrador";
        if (u.isMecanico()) return "Mecânico";
        return "Atendimento GuinaCar";
    }

    private TipoContextoChat parseContextoTipo(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new RegraNegocioException("Tipo de atendimento inválido.");
        }
        String norm = raw.trim().toUpperCase(Locale.ROOT);
        if ("OS".equals(norm) || "OFICINA".equals(norm)) {
            return TipoContextoChat.ORDEM_SERVICO;
        }
        if ("LOJA".equals(norm)) {
            return TipoContextoChat.ATENDIMENTO_LOJA;
        }
        try {
            return TipoContextoChat.valueOf(norm);
        } catch (IllegalArgumentException e) {
            throw new RegraNegocioException("Tipo de conversa inválido. Use PEDIDO, ORDEM_SERVICO, ATENDIMENTO_LOJA ou ATENDIMENTO_OFICINA.");
        }
    }

    private String construirResumoPedido(Pedido pedido) {
        int qtd = pedido.getItens() != null ? pedido.getItens().size() : 0;
        String totalFmt = pedido.getTotal() != null
                ? NumberFormat.getCurrencyInstance(PT_BR).format(pedido.getTotal())
                : "R$ 0,00";
        return qtd + (qtd == 1 ? " item" : " itens") + " · " + totalFmt + " · " + pedido.getStatus().name();
    }

    private String construirResumoOs(OrdemServico os) {
        if (os.getVeiculo() != null) {
            return os.getVeiculo().getMontadora() + " " + os.getVeiculo().getModelo()
                    + " · Placa " + os.getVeiculo().getPlaca();
        }
        return "Ordem de Serviço " + os.getNumeroOs();
    }

    private boolean isUrlAnexoValida(String url) {
        return url.startsWith("http://") || url.startsWith("https://") || url.startsWith("/uploads/");
    }

    private boolean containsIgnoreCase(String value, String lowerTerm) {
        return value != null && value.toLowerCase(Locale.ROOT).contains(lowerTerm);
    }

    private String truncar(String s, int max) {
        if (s == null) return null;
        return s.length() > max ? s.substring(0, max) : s;
    }
}
