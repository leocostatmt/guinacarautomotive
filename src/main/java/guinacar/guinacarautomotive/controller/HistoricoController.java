package guinacar.guinacarautomotive.controller;

import guinacar.guinacarautomotive.dto.historico.HistoricoBuscaResponse;
import guinacar.guinacarautomotive.dto.historico.HistoricoCompraResponse;
import guinacar.guinacarautomotive.dto.historico.HistoricoVisualizacaoResponse;
import guinacar.guinacarautomotive.dto.historico.RecomendacaoProdutoResponse;
import guinacar.guinacarautomotive.dto.historico.RegistrarBuscaRequest;
import guinacar.guinacarautomotive.security.UserDetailsImpl;
import guinacar.guinacarautomotive.service.HistoricoService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/historico")
public class HistoricoController {

    private final HistoricoService historicoService;

    public HistoricoController(HistoricoService historicoService) {
        this.historicoService = historicoService;
    }

    // ---- Visualizações de produtos ----

    @PostMapping("/visualizacoes/{produtoSlug}")
    public ResponseEntity<Void> registrarVisualizacao(
            @PathVariable String produtoSlug,
            @AuthenticationPrincipal UserDetailsImpl usuarioAutenticado
    ) {
        historicoService.registrarVisualizacao(usuarioAutenticado.getId(), produtoSlug);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/visualizacoes")
    public ResponseEntity<List<HistoricoVisualizacaoResponse>> listarVisualizacoes(
            @RequestParam(defaultValue = "24") int limit,
            @AuthenticationPrincipal UserDetailsImpl usuarioAutenticado
    ) {
        return ResponseEntity.ok(historicoService.listarVisualizacoes(usuarioAutenticado.getId(), limit));
    }

    @DeleteMapping("/visualizacoes/{produtoSlug}")
    public ResponseEntity<Void> removerVisualizacao(
            @PathVariable String produtoSlug,
            @AuthenticationPrincipal UserDetailsImpl usuarioAutenticado
    ) {
        historicoService.removerVisualizacao(usuarioAutenticado.getId(), produtoSlug);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/visualizacoes")
    public ResponseEntity<Void> limparVisualizacoes(
            @AuthenticationPrincipal UserDetailsImpl usuarioAutenticado
    ) {
        historicoService.limparVisualizacoes(usuarioAutenticado.getId());
        return ResponseEntity.noContent().build();
    }

    // ---- Pesquisas ----

    @PostMapping("/buscas")
    public ResponseEntity<Void> registrarBusca(
            @RequestBody RegistrarBuscaRequest request,
            @AuthenticationPrincipal UserDetailsImpl usuarioAutenticado
    ) {
        historicoService.registrarBusca(usuarioAutenticado.getId(), request);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/buscas")
    public ResponseEntity<List<HistoricoBuscaResponse>> listarBuscas(
            @RequestParam(defaultValue = "20") int limit,
            @AuthenticationPrincipal UserDetailsImpl usuarioAutenticado
    ) {
        return ResponseEntity.ok(historicoService.listarBuscas(usuarioAutenticado.getId(), limit));
    }

    @DeleteMapping("/buscas/{id}")
    public ResponseEntity<Void> removerBusca(
            @PathVariable Long id,
            @AuthenticationPrincipal UserDetailsImpl usuarioAutenticado
    ) {
        historicoService.removerBusca(usuarioAutenticado.getId(), id);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/buscas")
    public ResponseEntity<Void> limparBuscas(
            @AuthenticationPrincipal UserDetailsImpl usuarioAutenticado
    ) {
        historicoService.limparBuscas(usuarioAutenticado.getId());
        return ResponseEntity.noContent().build();
    }

    // ---- Histórico de compras ("Comprar novamente") ----

    @GetMapping("/compras")
    public ResponseEntity<List<HistoricoCompraResponse>> listarCompras(
            @AuthenticationPrincipal UserDetailsImpl usuarioAutenticado
    ) {
        return ResponseEntity.ok(historicoService.listarHistoricoCompras(usuarioAutenticado.getId()));
    }

    // ---- Recomendações personalizadas ----

    @GetMapping("/recomendacoes")
    public ResponseEntity<List<RecomendacaoProdutoResponse>> listarRecomendacoes(
            @RequestParam(defaultValue = "12") int limit,
            @AuthenticationPrincipal UserDetailsImpl usuarioAutenticado
    ) {
        return ResponseEntity.ok(historicoService.gerarRecomendacoes(usuarioAutenticado.getId(), limit));
    }
}
