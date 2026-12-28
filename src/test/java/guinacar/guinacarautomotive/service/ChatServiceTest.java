package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.dto.chat.ChatAutoAtendimentoConfigDTO;
import guinacar.guinacarautomotive.dto.chat.ChatConversaDetalheResponse;
import guinacar.guinacarautomotive.dto.chat.ChatConversaResumoResponse;
import guinacar.guinacarautomotive.dto.chat.ChatOpcaoMenuDTO;
import guinacar.guinacarautomotive.dto.chat.ChatRespostaRapidaDTO;
import guinacar.guinacarautomotive.dto.chat.EnviarMensagemChatRequest;
import guinacar.guinacarautomotive.dto.chat.IniciarAtendimentoChatRequest;
import guinacar.guinacarautomotive.exception.RegraNegocioException;
import guinacar.guinacarautomotive.model.ChatAutoAtendimentoConfig;
import guinacar.guinacarautomotive.model.ChatOpcaoAutoAtendimento;
import guinacar.guinacarautomotive.model.ConversaChat;
import guinacar.guinacarautomotive.model.MensagemChat;
import guinacar.guinacarautomotive.model.OficinaVeiculo;
import guinacar.guinacarautomotive.model.OrdemServico;
import guinacar.guinacarautomotive.model.Pedido;
import guinacar.guinacarautomotive.model.RemetenteTipoChat;
import guinacar.guinacarautomotive.model.Role;
import guinacar.guinacarautomotive.model.StatusConversaChat;
import guinacar.guinacarautomotive.model.StatusPedido;
import guinacar.guinacarautomotive.model.TipoContextoChat;
import guinacar.guinacarautomotive.model.Usuario;
import guinacar.guinacarautomotive.repository.ChatAutoAtendimentoConfigRepository;
import guinacar.guinacarautomotive.repository.ConversaChatRepository;
import guinacar.guinacarautomotive.repository.MensagemChatRepository;
import guinacar.guinacarautomotive.repository.OrdemServicoRepository;
import guinacar.guinacarautomotive.repository.PedidoRepository;
import guinacar.guinacarautomotive.repository.UsuarioRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ChatServiceTest {

    @Mock private ConversaChatRepository conversaRepository;
    @Mock private MensagemChatRepository mensagemRepository;
    @Mock private ChatAutoAtendimentoConfigRepository configRepository;
    @Mock private PedidoRepository pedidoRepository;
    @Mock private OrdemServicoRepository ordemServicoRepository;
    @Mock private UsuarioRepository usuarioRepository;
    @Mock private NotificacaoService notificacaoService;
    @Mock private CloudStorageService cloudStorageService;

    private ChatService chatService;

    private Usuario cliente;
    private Usuario outroCliente;
    private Usuario admin;
    private Pedido pedido;
    private OrdemServico os;

    @BeforeEach
    void setup() {
        chatService = new ChatService(
                conversaRepository,
                mensagemRepository,
                configRepository,
                pedidoRepository,
                ordemServicoRepository,
                usuarioRepository,
                notificacaoService,
                cloudStorageService
        );

        cliente = new Usuario();
        cliente.setId(10L);
        cliente.setNome("João da Silva");
        cliente.setEmail("joao@cliente.com");
        cliente.setRole(Role.USER);
        cliente.setFotoPerfilUrl("https://cdn.guinacar.com.br/perfis/joao.png");

        outroCliente = new Usuario();
        outroCliente.setId(99L);
        outroCliente.setNome("Invasor");
        outroCliente.setRole(Role.USER);

        admin = new Usuario();
        admin.setId(1L);
        admin.setNome("Carlos Dono");
        admin.setEmail("admin@guinacar.com.br");
        admin.setRole(Role.ADMIN);
        admin.setFotoPerfilUrl("https://cdn.guinacar.com.br/perfis/carlos.png");

        pedido = new Pedido();
        pedido.setId(42L);
        pedido.setUsuario(cliente);
        pedido.setStatus(StatusPedido.CONFIRMADO);
        pedido.setTotal(new BigDecimal("299.90"));

        OficinaVeiculo veiculo = new OficinaVeiculo();
        veiculo.setMontadora("Chevrolet");
        veiculo.setModelo("Onix");
        veiculo.setPlaca("ABC1D23");

        os = new OrdemServico();
        os.setId(12L);
        os.setNumeroOs("OS-2026-0012");
        os.setCliente(cliente);
        os.setVeiculo(veiculo);
    }

    @Test
    @DisplayName("Deve bloquear acesso de cliente a chat de pedido ou OS que pertence a outro cliente")
    void deveBloquearAcessoDeTerceiroAoChat() {
        when(usuarioRepository.findById(99L)).thenReturn(Optional.of(outroCliente));
        when(pedidoRepository.findById(42L)).thenReturn(Optional.of(pedido));
        when(ordemServicoRepository.findById(12L)).thenReturn(Optional.of(os));

        assertThrows(AccessDeniedException.class,
                () -> chatService.abrirOuCarregarPorContexto("PEDIDO", 42L, 99L));
        assertThrows(AccessDeniedException.class,
                () -> chatService.abrirOuCarregarPorContexto("ORDEM_SERVICO", 12L, 99L));
    }

    @Test
    @DisplayName("Ao abrir chat de Pedido pela primeira vez, cria conversa e envia mensagem de boas-vindas automática")
    void deveCriarConversaComBoasVindasNoPrimeiroContato() {
        ChatAutoAtendimentoConfig cfg = criarConfigFake(TipoContextoChat.PEDIDO);

        when(usuarioRepository.findById(10L)).thenReturn(Optional.of(cliente));
        when(pedidoRepository.findById(42L)).thenReturn(Optional.of(pedido));
        when(conversaRepository.findByContextoTipoAndContextoId(TipoContextoChat.PEDIDO, 42L))
                .thenReturn(Optional.empty());
        when(configRepository.findByContextoTipo(TipoContextoChat.PEDIDO)).thenReturn(Optional.of(cfg));
        when(conversaRepository.save(any(ConversaChat.class))).thenAnswer(inv -> {
            ConversaChat c = inv.getArgument(0);
            if (c.getId() == null) c.setId(500L);
            return c;
        });

        List<MensagemChat> salvas = new ArrayList<>();
        when(mensagemRepository.save(any(MensagemChat.class))).thenAnswer(inv -> {
            MensagemChat m = inv.getArgument(0);
            m.setId((long) (salvas.size() + 1));
            salvas.add(m);
            return m;
        });
        when(mensagemRepository.findByConversaIdComRemetente(500L)).thenReturn(salvas);

        ChatConversaDetalheResponse resp = chatService.abrirOuCarregarPorContexto("PEDIDO", 42L, 10L);

        assertEquals("Pedido #0042", resp.conversa().referenciaCodigo());
        assertEquals(1, resp.mensagens().size());
        assertEquals("BOT", resp.mensagens().get(0).remetenteTipo());
        assertEquals("Olá! Escolha uma opção abaixo:", resp.mensagens().get(0).conteudo());
        assertEquals(1, resp.opcoesAtendimento().size());
    }

    @Test
    @DisplayName("Quando cliente clica em opção configurada, envia resposta automática na hora e notifica equipe")
    void deveResponderAutomaticamenteOpcaoClicadaENotificarEquipe() {
        ChatAutoAtendimentoConfig cfg = criarConfigFake(TipoContextoChat.ORDEM_SERVICO);
        ConversaChat conversa = new ConversaChat();
        conversa.setId(700L);
        conversa.setContextoTipo(TipoContextoChat.ORDEM_SERVICO);
        conversa.setContextoId(12L);
        conversa.setReferenciaCodigo("OS-2026-0012");
        conversa.setCliente(cliente);
        conversa.setStatus(StatusConversaChat.ABERTA);

        when(usuarioRepository.findById(10L)).thenReturn(Optional.of(cliente));
        when(ordemServicoRepository.findById(12L)).thenReturn(Optional.of(os));
        when(conversaRepository.findByContextoTipoAndContextoId(TipoContextoChat.ORDEM_SERVICO, 12L))
                .thenReturn(Optional.of(conversa));
        when(configRepository.findByContextoTipo(TipoContextoChat.ORDEM_SERVICO)).thenReturn(Optional.of(cfg));
        when(conversaRepository.save(any(ConversaChat.class))).thenAnswer(inv -> inv.getArgument(0));

        List<MensagemChat> salvas = new ArrayList<>();
        when(mensagemRepository.save(any(MensagemChat.class))).thenAnswer(inv -> {
            MensagemChat m = inv.getArgument(0);
            m.setId((long) (salvas.size() + 1));
            salvas.add(m);
            return m;
        });
        when(mensagemRepository.findByConversaIdComRemetente(700L)).thenReturn(salvas);

        ChatConversaDetalheResponse resp = chatService.enviarMensagemPorContexto(
                "ORDEM_SERVICO", 12L, new EnviarMensagemChatRequest(null, "opt-1", null), 10L);

        assertEquals(2, resp.mensagens().size());
        assertEquals("CLIENTE", resp.mensagens().get(0).remetenteTipo());
        assertEquals("Prazo de entrega", resp.mensagens().get(0).conteudo());
        assertEquals("BOT", resp.mensagens().get(1).remetenteTipo());
        assertEquals("Nossa equipe já vai conferir o prazo!", resp.mensagens().get(1).conteudo());
        assertEquals("AGUARDANDO_EQUIPE", resp.conversa().status());
        assertEquals(1, resp.conversa().naoLidasEquipe());
        verify(notificacaoService).notificarMensagemChatEquipe(contains("OS-2026-0012"), anyString(), contains("700"), eq("CHAT:700"));
    }

    @Test
    @DisplayName("Quando Admin responde ao cliente, muda status para RESPONDIDA, inclui avatar e notifica cliente")
    void deveResponderComoEquipeComAvatarENotificarCliente() {
        ChatAutoAtendimentoConfig cfg = criarConfigFake(TipoContextoChat.PEDIDO);
        ConversaChat conversa = new ConversaChat();
        conversa.setId(800L);
        conversa.setContextoTipo(TipoContextoChat.PEDIDO);
        conversa.setContextoId(42L);
        conversa.setReferenciaCodigo("Pedido #0042");
        conversa.setCliente(cliente);
        conversa.setStatus(StatusConversaChat.AGUARDANDO_EQUIPE);
        conversa.setNaoLidasEquipe(2);

        when(usuarioRepository.findById(1L)).thenReturn(Optional.of(admin));
        when(conversaRepository.findById(800L)).thenReturn(Optional.of(conversa));
        when(configRepository.findByContextoTipo(TipoContextoChat.PEDIDO)).thenReturn(Optional.of(cfg));
        when(conversaRepository.save(any(ConversaChat.class))).thenAnswer(inv -> inv.getArgument(0));

        List<MensagemChat> salvas = new ArrayList<>();
        when(mensagemRepository.save(any(MensagemChat.class))).thenAnswer(inv -> {
            MensagemChat m = inv.getArgument(0);
            m.setId(1L);
            salvas.add(m);
            return m;
        });
        when(mensagemRepository.findByConversaIdComRemetente(800L)).thenReturn(salvas);

        ChatConversaDetalheResponse resp = chatService.enviarMensagemPorConversaId(
                800L, new EnviarMensagemChatRequest("Seu pedido sai hoje às 15h!", null, null), 1L);

        assertEquals("RESPONDIDA", resp.conversa().status());
        assertEquals(0, resp.conversa().naoLidasEquipe());
        assertEquals(1, resp.conversa().naoLidasCliente());
        assertEquals("https://cdn.guinacar.com.br/perfis/carlos.png", resp.mensagens().get(0).remetenteFotoUrl());
        assertEquals("Administrador", resp.mensagens().get(0).remetenteCargo());
        verify(notificacaoService).notificarMensagemChatCliente(
                eq(cliente), contains("Pedido #0042"), contains("Carlos Dono"), contains("chat=1"), eq("CHAT:800"));
    }

    @Test
    @DisplayName("Admin consegue salvar nova configuração de mensagens automáticas e opções clicáveis")
    void deveSalvarConfiguracaoDeAutoAtendimento() {
        ChatAutoAtendimentoConfig cfg = criarConfigFake(TipoContextoChat.PEDIDO);
        when(configRepository.findByContextoTipo(TipoContextoChat.PEDIDO)).thenReturn(Optional.of(cfg));
        when(configRepository.save(any(ChatAutoAtendimentoConfig.class))).thenAnswer(inv -> inv.getArgument(0));

        ChatAutoAtendimentoConfigDTO payload = new ChatAutoAtendimentoConfigDTO(
                "PEDIDO",
                true,
                "Atendimento VIP GuinaCar",
                "Seg a Sáb das 08h às 18h",
                "Oi! Como podemos te ajudar com seu pedido hoje?",
                "Já avisamos nossa equipe!",
                List.of(
                        new ChatOpcaoMenuDTO("opt-a", 1, "Rastreio", "Seu rastreio fica no card do pedido.", false, true),
                        new ChatOpcaoMenuDTO("opt-b", 2, "Falar com vendedor", "Vendedor acionado!", true, true)
                ),
                List.of(new ChatRespostaRapidaDTO("rr-1", "Confirmado", "Tudo certo com seu pedido!")),
                null
        );

        ChatAutoAtendimentoConfigDTO saved = chatService.atualizarConfiguracaoAutoAtendimento("PEDIDO", payload);

        assertEquals("Atendimento VIP GuinaCar", saved.nomeAssistente());
        assertEquals(2, saved.opcoes().size());
        assertEquals("Rastreio", saved.opcoes().get(0).titulo());
        assertEquals(1, saved.respostasRapidas().size());
    }

    @Test
    @DisplayName("Encerramento pelo Admin: grava mensagem de encerramento, notifica cliente, bloqueia envio e permite reabertura")
    void deveEncerrarConversaNotificarClienteBloquearEnvioEPermitirReabertura() {
        ChatAutoAtendimentoConfig cfg = criarConfigFake(TipoContextoChat.PEDIDO);
        ConversaChat conversa = new ConversaChat();
        conversa.setId(900L);
        conversa.setContextoTipo(TipoContextoChat.PEDIDO);
        conversa.setContextoId(42L);
        conversa.setReferenciaCodigo("Pedido #0042");
        conversa.setCliente(cliente);
        conversa.setStatus(StatusConversaChat.RESPONDIDA);

        List<MensagemChat> salvas = new ArrayList<>();
        when(conversaRepository.findById(900L)).thenReturn(Optional.of(conversa));
        when(usuarioRepository.findById(1L)).thenReturn(Optional.of(admin));
        when(usuarioRepository.findById(10L)).thenReturn(Optional.of(cliente));
        when(usuarioRepository.findById(99L)).thenReturn(Optional.of(outroCliente));
        when(configRepository.findByContextoTipo(TipoContextoChat.PEDIDO)).thenReturn(Optional.of(cfg));
        when(conversaRepository.save(any(ConversaChat.class))).thenAnswer(inv -> inv.getArgument(0));
        when(mensagemRepository.save(any(MensagemChat.class))).thenAnswer(inv -> {
            MensagemChat m = inv.getArgument(0);
            m.setId((long) (salvas.size() + 1));
            salvas.add(m);
            return m;
        });
        when(mensagemRepository.findByConversaIdComRemetente(900L)).thenReturn(salvas);

        // 1. Admin encerra o atendimento -> grava mensagem de sistema e notifica cliente
        ChatConversaResumoResponse encerrada = chatService.alterarStatusConversa(900L, "ENCERRADA", 1L);
        assertEquals("ENCERRADA", encerrada.status());
        assertEquals(1, encerrada.naoLidasCliente());
        assertTrue(salvas.stream().anyMatch(m -> m.getConteudo().contains("Atendimento encerrado por Carlos Dono")));
        verify(notificacaoService).notificarMensagemChatCliente(
                eq(cliente), contains("Atendimento encerrado"), contains("Carlos Dono"), contains("/meus-pedidos?pedido=42"), eq("CHAT-CLOSE:900"));

        // 2. Cliente tenta enviar mensagem com conversa encerrada -> bloqueado com orientação clara
        RegraNegocioException ex = assertThrows(RegraNegocioException.class, () ->
                chatService.enviarMensagemPorConversaId(900L, new EnviarMensagemChatRequest("Oi?", null, null), 10L));
        assertTrue(ex.getMessage().toLowerCase().contains("encerrado"));

        // 3. Outro cliente jamais pode reabrir conversa de terceiro
        assertThrows(AccessDeniedException.class, () -> chatService.reabrirConversa(900L, 99L));

        // 4. Próprio cliente reabre a conversa em 1 clique -> status volta para ABERTA e pode voltar a enviar
        ChatConversaDetalheResponse reaberta = chatService.reabrirConversa(900L, 10L);
        assertEquals("ABERTA", reaberta.conversa().status());
        assertTrue(reaberta.mensagens().stream().anyMatch(m -> m.conteudo().contains("Atendimento reaberto por João da Silva")));
    }

    @Test
    @DisplayName("Atendimento Guiado (Widget): inicia chat direto Loja/Oficina sem pedido/OS e responde automaticamente")
    void deveIniciarAtendimentoGuiadoLojaEOficinaComRespostaAutomatica() {
        ChatAutoAtendimentoConfig cfgLoja = criarConfigFake(TipoContextoChat.PEDIDO);
        when(usuarioRepository.findById(10L)).thenReturn(Optional.of(cliente));
        when(conversaRepository.findAbertasClientePorTipo(10L, TipoContextoChat.ATENDIMENTO_LOJA)).thenReturn(List.of());
        when(conversaRepository.findMaxContextoIdByTipo(TipoContextoChat.ATENDIMENTO_LOJA)).thenReturn(0L);
        when(configRepository.findByContextoTipo(TipoContextoChat.PEDIDO)).thenReturn(Optional.of(cfgLoja));
        when(conversaRepository.save(any(ConversaChat.class))).thenAnswer(inv -> {
            ConversaChat c = inv.getArgument(0);
            if (c.getId() == null) c.setId(950L);
            return c;
        });

        List<MensagemChat> salvas = new ArrayList<>();
        when(mensagemRepository.save(any(MensagemChat.class))).thenAnswer(inv -> {
            MensagemChat m = inv.getArgument(0);
            m.setId((long) (salvas.size() + 1));
            salvas.add(m);
            return m;
        });
        when(mensagemRepository.findByConversaIdComRemetente(950L)).thenReturn(salvas);

        ChatConversaDetalheResponse resp = chatService.iniciarAtendimentoGuiado(
                new IniciarAtendimentoChatRequest("LOJA", null, null, "opt-1", "Prazo de entrega", "Vocês entregam hoje em Barueri?"),
                10L
        );

        assertEquals("ATENDIMENTO_LOJA", resp.conversa().contextoTipo());
        assertEquals("ATD-LOJA-0001", resp.conversa().referenciaCodigo());
        assertEquals("AGUARDANDO_EQUIPE", resp.conversa().status());
        // Boas-vindas + mensagem do cliente + resposta automática da opção escolhida
        assertEquals(3, resp.mensagens().size());
        assertEquals("Vocês entregam hoje em Barueri?", resp.mensagens().get(1).conteudo());
        assertEquals("Nossa equipe já vai conferir o prazo!", resp.mensagens().get(2).conteudo());
        verify(notificacaoService).notificarMensagemChatEquipe(contains("ATD-LOJA-0001"), anyString(), contains("950"), eq("CHAT:950"));
    }

    @Test
    @DisplayName("Filtro Admin: aba Pedidos Loja agrupa PEDIDO + ATENDIMENTO_LOJA e Oficina agrupa ORDEM_SERVICO + ATENDIMENTO_OFICINA")
    void deveAgruparFiltrosDeAtendimentoGeralNaInboxAdmin() {
        ConversaChat cPed = new ConversaChat();
        cPed.setId(1L); cPed.setContextoTipo(TipoContextoChat.PEDIDO); cPed.setContextoId(1L);
        cPed.setReferenciaCodigo("Pedido #0001"); cPed.setCliente(cliente); cPed.setStatus(StatusConversaChat.ABERTA);

        ConversaChat cLoja = new ConversaChat();
        cLoja.setId(2L); cLoja.setContextoTipo(TipoContextoChat.ATENDIMENTO_LOJA); cLoja.setContextoId(1L);
        cLoja.setReferenciaCodigo("ATD-LOJA-0001"); cLoja.setCliente(cliente); cLoja.setStatus(StatusConversaChat.ABERTA);

        ConversaChat cOfc = new ConversaChat();
        cOfc.setId(3L); cOfc.setContextoTipo(TipoContextoChat.ATENDIMENTO_OFICINA); cOfc.setContextoId(1L);
        cOfc.setReferenciaCodigo("ATD-OFC-0001"); cOfc.setCliente(cliente); cOfc.setStatus(StatusConversaChat.ABERTA);

        when(conversaRepository.findAllComClienteOrderByPrioridade()).thenReturn(List.of(cPed, cLoja, cOfc));

        List<ChatConversaResumoResponse> lojaList = chatService.listarConversasAdmin("PEDIDO", null, false, null);
        List<ChatConversaResumoResponse> oficinaList = chatService.listarConversasAdmin("ORDEM_SERVICO", null, false, null);

        assertEquals(2, lojaList.size());
        assertEquals(1, oficinaList.size());
        assertEquals("ATD-OFC-0001", oficinaList.get(0).referenciaCodigo());
    }

    private ChatAutoAtendimentoConfig criarConfigFake(TipoContextoChat tipo) {
        ChatAutoAtendimentoConfig cfg = new ChatAutoAtendimentoConfig();
        cfg.setId(1L);
        cfg.setContextoTipo(tipo);
        cfg.setAtivo(true);
        cfg.setNomeAssistente("Assistente GuinaCar");
        cfg.setHorarioAtendimento("Seg a Sex 08h–18h");
        cfg.setMensagemBoasVindas("Olá! Escolha uma opção abaixo:");
        cfg.setMensagemFallback("Recebemos sua mensagem!");
        cfg.setOpcoes(new ArrayList<>(List.of(
                new ChatOpcaoAutoAtendimento(
                        cfg, "opt-1", 1, "Prazo de entrega",
                        "Nossa equipe já vai conferir o prazo!", true, true
                )
        )));
        cfg.setRespostasRapidas(new ArrayList<>());
        return cfg;
    }
}
