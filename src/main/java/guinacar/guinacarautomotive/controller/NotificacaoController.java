package guinacar.guinacarautomotive.controller;

import guinacar.guinacarautomotive.dto.notificacao.NotificacaoResponse;
import guinacar.guinacarautomotive.dto.notificacao.NotificacaoResumoResponse;
import guinacar.guinacarautomotive.security.UserDetailsImpl;
import guinacar.guinacarautomotive.service.NotificacaoService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/notificacoes")
public class NotificacaoController {

    private final NotificacaoService notificacaoService;

    public NotificacaoController(NotificacaoService notificacaoService) {
        this.notificacaoService = notificacaoService;
    }

    @GetMapping
    public ResponseEntity<NotificacaoResumoResponse> listar(
            @RequestParam(required = false, defaultValue = "TODAS") String tipo,
            @AuthenticationPrincipal UserDetailsImpl usuarioAutenticado
    ) {
        return ResponseEntity.ok(notificacaoService.listarDoUsuario(usuarioAutenticado.getId(), tipo));
    }

    @GetMapping("/nao-lidas")
    public ResponseEntity<Map<String, Long>> contarNaoLidas(
            @AuthenticationPrincipal UserDetailsImpl usuarioAutenticado
    ) {
        return ResponseEntity.ok(Map.of("count", notificacaoService.contarNaoLidas(usuarioAutenticado.getId())));
    }

    @PatchMapping("/{id}/lida")
    public ResponseEntity<NotificacaoResponse> marcarComoLida(
            @PathVariable Long id,
            @AuthenticationPrincipal UserDetailsImpl usuarioAutenticado
    ) {
        return ResponseEntity.ok(notificacaoService.marcarComoLida(usuarioAutenticado.getId(), id));
    }

    @PatchMapping("/ler-todas")
    public ResponseEntity<Map<String, Integer>> marcarTodasComoLidas(
            @AuthenticationPrincipal UserDetailsImpl usuarioAutenticado
    ) {
        int atualizadas = notificacaoService.marcarTodasComoLidas(usuarioAutenticado.getId());
        return ResponseEntity.ok(Map.of("atualizadas", atualizadas));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> remover(
            @PathVariable Long id,
            @AuthenticationPrincipal UserDetailsImpl usuarioAutenticado
    ) {
        notificacaoService.remover(usuarioAutenticado.getId(), id);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/lidas")
    public ResponseEntity<Void> limparLidas(
            @AuthenticationPrincipal UserDetailsImpl usuarioAutenticado
    ) {
        notificacaoService.limparLidas(usuarioAutenticado.getId());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/atualizar-ofertas")
    public ResponseEntity<Map<String, Integer>> gerarOfertasAgora(
            @AuthenticationPrincipal UserDetailsImpl usuarioAutenticado
    ) {
        int geradas = notificacaoService.gerarOfertasPersonalizadasSeElegivel(usuarioAutenticado.getId(), true);
        return ResponseEntity.ok(Map.of("geradas", geradas));
    }
}
