package guinacar.guinacarautomotive.controller;

import guinacar.guinacarautomotive.dto.chat.ChatAutoAtendimentoConfigDTO;
import guinacar.guinacarautomotive.dto.chat.ChatConversaDetalheResponse;
import guinacar.guinacarautomotive.dto.chat.ChatConversaResumoResponse;
import guinacar.guinacarautomotive.dto.chat.ChatResumoNaoLidasResponse;
import guinacar.guinacarautomotive.dto.chat.EnviarMensagemChatRequest;
import guinacar.guinacarautomotive.dto.chat.IniciarAtendimentoChatRequest;
import guinacar.guinacarautomotive.security.UserDetailsImpl;
import guinacar.guinacarautomotive.service.ChatService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;

/**
 * Endpoints de chat interno (Cliente ⇄ Loja/Oficina) disponíveis para todos os usuários autenticados,
 * com validação estrita de posse do pedido/OS no ChatService.
 */
@RestController
@RequestMapping("/api/chat")
public class ChatController {

    private final ChatService chatService;

    public ChatController(ChatService chatService) {
        this.chatService = chatService;
    }

    @GetMapping("/opcoes-publicas")
    public ResponseEntity<List<ChatAutoAtendimentoConfigDTO>> listarOpcoesPublicas() {
        return ResponseEntity.ok(chatService.listarOpcoesPublicas());
    }

    @PostMapping("/iniciar-atendimento")
    public ResponseEntity<ChatConversaDetalheResponse> iniciarAtendimento(
            @Valid @RequestBody IniciarAtendimentoChatRequest request,
            @AuthenticationPrincipal UserDetailsImpl usuario
    ) {
        return ResponseEntity.ok(chatService.iniciarAtendimentoGuiado(request, usuario.getId()));
    }

    @PostMapping("/conversas/{conversaId}/reabrir")
    public ResponseEntity<ChatConversaDetalheResponse> reabrirConversa(
            @PathVariable Long conversaId,
            @AuthenticationPrincipal UserDetailsImpl usuario
    ) {
        return ResponseEntity.ok(chatService.reabrirConversa(conversaId, usuario.getId()));
    }

    @GetMapping("/contexto/{tipo}/{contextoId}")
    public ResponseEntity<ChatConversaDetalheResponse> abrirPorContexto(
            @PathVariable String tipo,
            @PathVariable Long contextoId,
            @AuthenticationPrincipal UserDetailsImpl usuario
    ) {
        return ResponseEntity.ok(chatService.abrirOuCarregarPorContexto(tipo, contextoId, usuario.getId()));
    }

    @PostMapping("/contexto/{tipo}/{contextoId}/mensagens")
    public ResponseEntity<ChatConversaDetalheResponse> enviarPorContexto(
            @PathVariable String tipo,
            @PathVariable Long contextoId,
            @Valid @RequestBody EnviarMensagemChatRequest request,
            @AuthenticationPrincipal UserDetailsImpl usuario
    ) {
        return ResponseEntity.ok(chatService.enviarMensagemPorContexto(tipo, contextoId, request, usuario.getId()));
    }

    @GetMapping("/conversas/{conversaId}")
    public ResponseEntity<ChatConversaDetalheResponse> carregarConversa(
            @PathVariable Long conversaId,
            @AuthenticationPrincipal UserDetailsImpl usuario
    ) {
        return ResponseEntity.ok(chatService.carregarPorId(conversaId, usuario.getId()));
    }

    @PostMapping("/conversas/{conversaId}/mensagens")
    public ResponseEntity<ChatConversaDetalheResponse> enviarPorConversa(
            @PathVariable Long conversaId,
            @Valid @RequestBody EnviarMensagemChatRequest request,
            @AuthenticationPrincipal UserDetailsImpl usuario
    ) {
        return ResponseEntity.ok(chatService.enviarMensagemPorConversaId(conversaId, request, usuario.getId()));
    }

    @GetMapping("/minhas-conversas")
    public ResponseEntity<List<ChatConversaResumoResponse>> listarMinhasConversas(
            @AuthenticationPrincipal UserDetailsImpl usuario
    ) {
        return ResponseEntity.ok(chatService.listarConversasCliente(usuario.getId()));
    }

    @GetMapping("/nao-lidas")
    public ResponseEntity<ChatResumoNaoLidasResponse> contarNaoLidas(
            @AuthenticationPrincipal UserDetailsImpl usuario
    ) {
        return ResponseEntity.ok(chatService.contarNaoLidas(usuario.getId()));
    }

    @PostMapping(value = "/upload-anexo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Map<String, String>> uploadAnexo(
            @RequestParam("file") MultipartFile file,
            HttpServletRequest request
    ) {
        String url = chatService.uploadAnexoChat(file, request);
        return ResponseEntity.ok(Map.of("url", url));
    }
}
