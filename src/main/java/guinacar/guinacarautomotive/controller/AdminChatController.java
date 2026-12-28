package guinacar.guinacarautomotive.controller;

import guinacar.guinacarautomotive.dto.chat.ChatAutoAtendimentoConfigDTO;
import guinacar.guinacarautomotive.dto.chat.ChatConversaResumoResponse;
import guinacar.guinacarautomotive.security.UserDetailsImpl;
import guinacar.guinacarautomotive.service.ChatService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

/**
 * Central de Atendimento (Chat Loja & Oficina) + Configuração de Mensagens Automáticas.
 */
@RestController
@RequestMapping("/api/admin/chat")
public class AdminChatController {

    private final ChatService chatService;

    public AdminChatController(ChatService chatService) {
        this.chatService = chatService;
    }

    @GetMapping("/conversas")
    @PreAuthorize("hasAnyRole('ADMIN', 'FUNCIONARIO')")
    public ResponseEntity<List<ChatConversaResumoResponse>> listarConversas(
            @RequestParam(required = false) String contextoTipo,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) Boolean somenteNaoLidas,
            @RequestParam(required = false) String busca
    ) {
        return ResponseEntity.ok(chatService.listarConversasAdmin(contextoTipo, status, somenteNaoLidas, busca));
    }

    @RequestMapping(value = "/conversas/{conversaId}/status", method = {RequestMethod.PATCH, RequestMethod.PUT})
    @PreAuthorize("hasAnyRole('ADMIN', 'FUNCIONARIO')")
    public ResponseEntity<ChatConversaResumoResponse> alterarStatus(
            @PathVariable Long conversaId,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        return ResponseEntity.ok(chatService.alterarStatusConversa(
                conversaId,
                body != null ? body.get("status") : null,
                operador != null ? operador.getId() : null
        ));
    }

    @GetMapping("/config")
    @PreAuthorize("hasAnyRole('ADMIN', 'FUNCIONARIO')")
    public ResponseEntity<List<ChatAutoAtendimentoConfigDTO>> listarConfiguracoes() {
        return ResponseEntity.ok(chatService.listarConfiguracoesAutoAtendimento());
    }

    @PutMapping("/config/{contextoTipo}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ChatAutoAtendimentoConfigDTO> atualizarConfiguracao(
            @PathVariable String contextoTipo,
            @RequestBody ChatAutoAtendimentoConfigDTO dto
    ) {
        return ResponseEntity.ok(chatService.atualizarConfiguracaoAutoAtendimento(contextoTipo, dto));
    }
}
