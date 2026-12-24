package guinacar.guinacarautomotive.controller;

import guinacar.guinacarautomotive.dto.common.PageResponse;
import guinacar.guinacarautomotive.dto.produto.CategoriaResumoDTO;
import guinacar.guinacarautomotive.dto.produto.MontadoraComModelosDTO;
import guinacar.guinacarautomotive.dto.produto.OpcoesAplicacaoDTO;
import guinacar.guinacarautomotive.dto.produto.ProdutoAssistenteDTOs.AssistenteProdutoRequest;
import guinacar.guinacarautomotive.dto.produto.ProdutoAssistenteDTOs.AssistenteProdutoResponse;
import guinacar.guinacarautomotive.dto.produto.ProdutoAssistenteDTOs.AssistenteStatusResponse;
import guinacar.guinacarautomotive.dto.produto.ProdutoAssistenteDTOs.NfeConfirmarRequest;
import guinacar.guinacarautomotive.dto.produto.ProdutoAssistenteDTOs.NfeImportacaoResultadoResponse;
import guinacar.guinacarautomotive.dto.produto.ProdutoAssistenteDTOs.NfePreviewResponse;
import guinacar.guinacarautomotive.dto.produto.ProdutoDTO;
import guinacar.guinacarautomotive.dto.produto.ProdutoRequest;
import guinacar.guinacarautomotive.service.CatalogoImagemReferencia;
import guinacar.guinacarautomotive.service.NfeImportService;
import guinacar.guinacarautomotive.service.ProdutoAssistenteService;
import guinacar.guinacarautomotive.service.ProdutoService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasAnyRole('ADMIN', 'FUNCIONARIO')")
public class AdminProdutoController {

    private final ProdutoService produtoService;
    private final ProdutoAssistenteService assistenteService;
    private final NfeImportService nfeImportService;

    public AdminProdutoController(ProdutoService produtoService,
                                  ProdutoAssistenteService assistenteService,
                                  NfeImportService nfeImportService) {
        this.produtoService = produtoService;
        this.assistenteService = assistenteService;
        this.nfeImportService = nfeImportService;
    }

    // ---- Assistente IA & Importador XML de NF-e ----

    @GetMapping("/produtos/assistente-ia/status")
    public ResponseEntity<AssistenteStatusResponse> statusAssistenteIa() {
        return ResponseEntity.ok(assistenteService.obterStatus());
    }

    @PostMapping("/produtos/assistente-ia")
    public ResponseEntity<AssistenteProdutoResponse> preencherComIa(@RequestBody AssistenteProdutoRequest request) {
        return ResponseEntity.ok(assistenteService.sugerirPreenchimento(request));
    }

    @PostMapping(value = "/produtos/importar-nfe/preview", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<NfePreviewResponse> previewImportarNfe(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "markup", required = false, defaultValue = "60") BigDecimal markup
    ) {
        return ResponseEntity.ok(nfeImportService.lerXmlNfe(file, markup));
    }

    @PostMapping("/produtos/importar-nfe/confirmar")
    public ResponseEntity<NfeImportacaoResultadoResponse> confirmarImportarNfe(
            @RequestBody NfeConfirmarRequest request
    ) {
        return ResponseEntity.ok(nfeImportService.confirmarImportacao(request));
    }

    // ---- Biblioteca Visual de Fotos Automáticas por Tipo de Peça ----

    @GetMapping("/produtos/fotos-referencia")
    public ResponseEntity<List<CatalogoImagemReferencia.ItemReferencia>> listarFotosReferencia() {
        return ResponseEntity.ok(CatalogoImagemReferencia.listarTodas());
    }

    @GetMapping("/produtos/fotos-referencia/sugerir")
    public ResponseEntity<CatalogoImagemReferencia.ItemReferencia> sugerirFotoReferencia(
            @RequestParam(required = false) String termo,
            @RequestParam(required = false) String ncm,
            @RequestParam(required = false) String categoria
    ) {
        return ResponseEntity.ok(CatalogoImagemReferencia.sugerir(termo, ncm, categoria));
    }

    @PostMapping("/produtos/preencher-fotos-faltantes")
    public ResponseEntity<Map<String, Object>> preencherFotosFaltantes() {
        return ResponseEntity.ok(produtoService.preencherFotosFaltantes());
    }

    @GetMapping("/produtos")
    public ResponseEntity<PageResponse<ProdutoDTO>> listar(
            @RequestParam(required = false) String busca,
            @RequestParam(required = false) Long categoriaId,
            @RequestParam(required = false) Boolean ativo,
            @RequestParam(required = false) Boolean estoqueBaixo,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size
    ) {
        return ResponseEntity.ok(produtoService.listarAdmin(busca, categoriaId, ativo, estoqueBaixo, page, size));
    }

    @GetMapping("/categorias")
    public ResponseEntity<List<CategoriaResumoDTO>> listarCategorias() {
        return ResponseEntity.ok(produtoService.listarCategorias());
    }

    @GetMapping("/montadoras")
    public ResponseEntity<List<MontadoraComModelosDTO>> listarMontadoras() {
        return ResponseEntity.ok(produtoService.listarMontadorasComModelos());
    }

    @PostMapping("/montadoras")
    public ResponseEntity<MontadoraComModelosDTO> criarMontadora(@RequestBody Map<String, String> body) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(produtoService.criarMontadora(body.get("nome")));
    }

    @PostMapping("/montadoras/{montadoraId}/modelos")
    public ResponseEntity<MontadoraComModelosDTO.ModeloResumoDTO> criarModelo(
            @PathVariable("montadoraId") Long montadoraId,
            @RequestBody Map<String, String> body
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(produtoService.criarModeloVeiculo(montadoraId, body.get("nome")));
    }

    @GetMapping("/aplicacoes/opcoes")
    public ResponseEntity<OpcoesAplicacaoDTO> listarOpcoesAplicacao() {
        return ResponseEntity.ok(produtoService.listarOpcoesAplicacao());
    }

    @PostMapping("/aplicacoes/opcoes")
    public ResponseEntity<Map<String, String>> criarOpcaoAplicacao(@RequestBody Map<String, String> body) {
        String valor = produtoService.criarOpcaoAplicacao(body.get("tipo"), body.get("valor"));
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("valor", valor));
    }

    @PostMapping("/produtos")
    public ResponseEntity<ProdutoDTO> criar(@Valid @RequestBody ProdutoRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(produtoService.criar(request));
    }

    @PutMapping("/produtos/{id}")
    public ResponseEntity<ProdutoDTO> atualizar(
            @PathVariable("id") Long produtoId,
            @Valid @RequestBody ProdutoRequest request
    ) {
        return ResponseEntity.ok(produtoService.atualizar(produtoId, request));
    }

    @PatchMapping("/produtos/{id}/status")
    public ResponseEntity<ProdutoDTO> alterarStatus(
            @PathVariable("id") Long produtoId,
            @RequestBody Map<String, Boolean> body
    ) {
        boolean ativo = Boolean.TRUE.equals(body.get("ativo"));
        return ResponseEntity.ok(produtoService.alterarStatus(produtoId, ativo));
    }

    @PatchMapping("/produtos/{id}/estoque")
    public ResponseEntity<ProdutoDTO> atualizarEstoque(
            @PathVariable("id") Long produtoId,
            @RequestBody Map<String, Integer> body
    ) {
        int estoque = body.getOrDefault("stock", 0);
        return ResponseEntity.ok(produtoService.atualizarEstoque(produtoId, estoque));
    }

    @DeleteMapping("/produtos/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> remover(@PathVariable("id") Long produtoId) {
        produtoService.remover(produtoId);
        return ResponseEntity.noContent().build();
    }
}
