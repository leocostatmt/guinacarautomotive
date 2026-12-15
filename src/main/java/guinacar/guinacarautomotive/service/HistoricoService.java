package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.dto.historico.HistoricoBuscaResponse;
import guinacar.guinacarautomotive.dto.historico.HistoricoCompraResponse;
import guinacar.guinacarautomotive.dto.historico.HistoricoVisualizacaoResponse;
import guinacar.guinacarautomotive.dto.historico.RecomendacaoProdutoResponse;
import guinacar.guinacarautomotive.dto.historico.RegistrarBuscaRequest;
import guinacar.guinacarautomotive.dto.produto.CategoriaResumoDTO;
import guinacar.guinacarautomotive.dto.produto.FornecedorResumoDTO;
import guinacar.guinacarautomotive.dto.produto.CompatibilidadeDTO;
import guinacar.guinacarautomotive.dto.produto.ProdutoDTO;
import guinacar.guinacarautomotive.dto.produto.ProdutoSpecDTO;
import guinacar.guinacarautomotive.model.Favorito;
import guinacar.guinacarautomotive.model.HistoricoBusca;
import guinacar.guinacarautomotive.model.HistoricoVisualizacao;
import guinacar.guinacarautomotive.model.ItemPedido;
import guinacar.guinacarautomotive.model.Pedido;
import guinacar.guinacarautomotive.model.Produto;
import guinacar.guinacarautomotive.model.StatusPedido;
import guinacar.guinacarautomotive.model.Usuario;
import guinacar.guinacarautomotive.repository.FavoritoRepository;
import guinacar.guinacarautomotive.repository.HistoricoBuscaRepository;
import guinacar.guinacarautomotive.repository.HistoricoVisualizacaoRepository;
import guinacar.guinacarautomotive.repository.PedidoRepository;
import guinacar.guinacarautomotive.repository.ProdutoRepository;
import guinacar.guinacarautomotive.repository.UsuarioRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.text.Normalizer;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

@Service
public class HistoricoService {

    private static final Set<String> STOP_WORDS = Set.of(
            "de", "da", "do", "das", "dos", "para", "com", "sem", "por", "em", "na", "no", "os", "as", "um", "uma", "e", "ou", "kit", "peca", "pecas"
    );

    private final HistoricoVisualizacaoRepository visualizacaoRepository;
    private final HistoricoBuscaRepository buscaRepository;
    private final UsuarioRepository usuarioRepository;
    private final ProdutoRepository produtoRepository;
    private final PedidoRepository pedidoRepository;
    private final FavoritoRepository favoritoRepository;
    private final PromocaoService promocaoService;

    public HistoricoService(HistoricoVisualizacaoRepository visualizacaoRepository,
                            HistoricoBuscaRepository buscaRepository,
                            UsuarioRepository usuarioRepository,
                            ProdutoRepository produtoRepository,
                            PedidoRepository pedidoRepository,
                            FavoritoRepository favoritoRepository,
                            PromocaoService promocaoService) {
        this.visualizacaoRepository = visualizacaoRepository;
        this.buscaRepository = buscaRepository;
        this.usuarioRepository = usuarioRepository;
        this.produtoRepository = produtoRepository;
        this.pedidoRepository = pedidoRepository;
        this.favoritoRepository = favoritoRepository;
        this.promocaoService = promocaoService;
    }

    // ==================== VISUALIZAÇÕES DE PRODUTOS ====================

    @Transactional
    public void registrarVisualizacao(Long usuarioId, String produtoSlug) {
        if (usuarioId == null || produtoSlug == null || produtoSlug.isBlank()) {
            return;
        }
        Optional<Produto> produtoOpt = produtoRepository.findBySlug(produtoSlug.trim());
        if (produtoOpt.isEmpty() || !produtoOpt.get().isActive()) {
            return;
        }
        Produto produto = produtoOpt.get();

        Optional<HistoricoVisualizacao> existenteOpt =
                visualizacaoRepository.findByUsuarioIdAndProdutoId(usuarioId, produto.getId());
        if (existenteOpt.isPresent()) {
            HistoricoVisualizacao hv = existenteOpt.get();
            hv.setVisualizacoes((hv.getVisualizacoes() != null ? hv.getVisualizacoes() : 0) + 1);
            hv.setVisualizadoEm(LocalDateTime.now());
            visualizacaoRepository.save(hv);
            return;
        }

        Usuario usuario = usuarioRepository.findById(usuarioId).orElse(null);
        if (usuario == null) {
            return;
        }
        HistoricoVisualizacao novo = new HistoricoVisualizacao(usuario, produto);
        visualizacaoRepository.save(novo);
    }

    @Transactional(readOnly = true)
    public List<HistoricoVisualizacaoResponse> listarVisualizacoes(Long usuarioId, int limit) {
        int seguro = Math.min(Math.max(limit, 1), 40);
        List<HistoricoVisualizacao> lista = visualizacaoRepository.findTop40ByUsuarioIdOrderByVisualizadoEmDesc(usuarioId);
        Map<Long, PromocaoService.PromocaoAplicada> promos = promocaoService.resolverPromocoesAtivas();

        return lista.stream()
                .filter(hv -> hv.getProduto() != null && hv.getProduto().isActive())
                .limit(seguro)
                .map(hv -> new HistoricoVisualizacaoResponse(
                        hv.getId(),
                        toProdutoDTO(hv.getProduto(), promos),
                        hv.getVisualizacoes(),
                        hv.getVisualizadoEm()
                ))
                .toList();
    }

    @Transactional
    public void removerVisualizacao(Long usuarioId, String produtoSlug) {
        if (produtoSlug == null || produtoSlug.isBlank()) return;
        produtoRepository.findBySlug(produtoSlug.trim())
                .ifPresent(p -> visualizacaoRepository.deleteByUsuarioIdAndProdutoId(usuarioId, p.getId()));
    }

    @Transactional
    public void limparVisualizacoes(Long usuarioId) {
        visualizacaoRepository.deleteByUsuarioId(usuarioId);
    }

    // ==================== HISTÓRICO DE PESQUISAS ====================

    @Transactional
    public void registrarBusca(Long usuarioId, RegistrarBuscaRequest request) {
        if (usuarioId == null || request == null) {
            return;
        }
        String termo = request.termo() != null ? request.termo().trim().replaceAll("\\s+", " ") : "";
        if (termo.length() < 2) {
            return;
        }
        if (termo.length() > 160) {
            termo = termo.substring(0, 160);
        }

        Optional<HistoricoBusca> existente = buscaRepository.findFirstByUsuarioIdAndTermoIgnoreCase(usuarioId, termo);
        if (existente.isPresent()) {
            HistoricoBusca hb = existente.get();
            hb.setTermo(termo);
            hb.setCategoriaSlug(limparSlug(request.categoriaSlug()));
            hb.setMontadoraSlug(limparSlug(request.montadoraSlug()));
            hb.setResultadosCount(request.resultadosCount());
            hb.setBuscadoEm(LocalDateTime.now());
            buscaRepository.save(hb);
            return;
        }

        Usuario usuario = usuarioRepository.findById(usuarioId).orElse(null);
        if (usuario == null) {
            return;
        }
        HistoricoBusca nova = new HistoricoBusca();
        nova.setUsuario(usuario);
        nova.setTermo(termo);
        nova.setCategoriaSlug(limparSlug(request.categoriaSlug()));
        nova.setMontadoraSlug(limparSlug(request.montadoraSlug()));
        nova.setResultadosCount(request.resultadosCount());
        nova.setBuscadoEm(LocalDateTime.now());
        buscaRepository.save(nova);
    }

    @Transactional(readOnly = true)
    public List<HistoricoBuscaResponse> listarBuscas(Long usuarioId, int limit) {
        int seguro = Math.min(Math.max(limit, 1), 30);
        return buscaRepository.findTop30ByUsuarioIdOrderByBuscadoEmDesc(usuarioId)
                .stream()
                .limit(seguro)
                .map(b -> new HistoricoBuscaResponse(
                        b.getId(),
                        b.getTermo(),
                        b.getCategoriaSlug(),
                        b.getMontadoraSlug(),
                        b.getResultadosCount(),
                        b.getBuscadoEm()
                ))
                .toList();
    }

    @Transactional
    public void removerBusca(Long usuarioId, Long buscaId) {
        buscaRepository.deleteByIdAndUsuarioId(buscaId, usuarioId);
    }

    @Transactional
    public void limparBuscas(Long usuarioId) {
        buscaRepository.deleteByUsuarioId(usuarioId);
    }

    // ==================== HISTÓRICO DE COMPRAS ("COMPRAR NOVAMENTE") ====================

    @Transactional(readOnly = true)
    public List<HistoricoCompraResponse> listarHistoricoCompras(Long usuarioId) {
        List<Pedido> pedidos = pedidoRepository.findByUsuarioIdOrderByCriadoEmDesc(usuarioId);
        if (pedidos.isEmpty()) {
            return List.of();
        }

        record Acumulador(
                String slug,
                String nome,
                String imagem,
                BigDecimal ultimoPrecoPago,
                int quantidadeTotal,
                int vezesComprado,
                Long ultimoPedidoId,
                String ultimoPedidoStatus,
                LocalDateTime ultimaCompraEm
        ) {}

        Map<String, Acumulador> mapa = new LinkedHashMap<>();
        for (Pedido pedido : pedidos) {
            if (pedido.getStatus() == StatusPedido.CANCELADO) {
                continue;
            }
            for (ItemPedido item : pedido.getItens()) {
                String slug = item.getProdutoSlug();
                if (slug == null || slug.isBlank()) continue;
                int qtd = item.getQuantidade() != null ? item.getQuantidade() : 1;
                Acumulador atual = mapa.get(slug);
                if (atual == null) {
                    mapa.put(slug, new Acumulador(
                            slug,
                            item.getNome(),
                            item.getImagem(),
                            item.getPrecoUnitario(),
                            qtd,
                            1,
                            pedido.getId(),
                            pedido.getStatus().name(),
                            pedido.getCriadoEm()
                    ));
                } else {
                    mapa.put(slug, new Acumulador(
                            atual.slug(),
                            atual.nome(),
                            atual.imagem(),
                            atual.ultimoPrecoPago(),
                            atual.quantidadeTotal() + qtd,
                            atual.vezesComprado() + 1,
                            atual.ultimoPedidoId(),
                            atual.ultimoPedidoStatus(),
                            atual.ultimaCompraEm()
                    ));
                }
            }
        }

        if (mapa.isEmpty()) {
            return List.of();
        }

        Map<Long, PromocaoService.PromocaoAplicada> promos = promocaoService.resolverPromocoesAtivas();
        Map<String, ProdutoDTO> produtosAtuais = new HashMap<>();
        for (Produto p : produtoRepository.findBySlugIn(mapa.keySet())) {
            if (p.isActive()) {
                produtosAtuais.put(p.getSlug(), toProdutoDTO(p, promos));
            }
        }

        return mapa.values().stream()
                .map(a -> new HistoricoCompraResponse(
                        a.slug(),
                        a.nome(),
                        a.imagem(),
                        a.ultimoPrecoPago(),
                        a.quantidadeTotal(),
                        a.vezesComprado(),
                        a.ultimoPedidoId(),
                        a.ultimoPedidoStatus(),
                        a.ultimaCompraEm(),
                        produtosAtuais.get(a.slug())
                ))
                .toList();
    }

    // ==================== MOTOR DE RECOMENDAÇÕES PERSONALIZADAS ====================

    @Transactional(readOnly = true)
    public List<RecomendacaoProdutoResponse> gerarRecomendacoes(Long usuarioId, int limit) {
        int seguro = Math.min(Math.max(limit, 1), 24);
        List<Produto> catalogo = produtoRepository.findByActiveTrueOrderByCriadoEmDesc();
        if (catalogo.isEmpty()) {
            return List.of();
        }

        Map<Long, PromocaoService.PromocaoAplicada> promos = promocaoService.resolverPromocoesAtivas();
        List<HistoricoBusca> buscas = buscaRepository.findTop30ByUsuarioIdOrderByBuscadoEmDesc(usuarioId);
        List<HistoricoVisualizacao> visualizacoes = visualizacaoRepository.findTop40ByUsuarioIdOrderByVisualizadoEmDesc(usuarioId);
        List<Pedido> pedidos = pedidoRepository.findByUsuarioIdOrderByCriadoEmDesc(usuarioId);
        List<Favorito> favoritos = favoritoRepository.findByUsuarioIdOrderByCriadoEmDesc(usuarioId);

        Set<Long> vistosIds = new HashSet<>();
        Map<Long, String> categoriasVistas = new HashMap<>();
        Set<String> fabricantesVistos = new HashSet<>();
        Set<String> montadorasInteresse = new HashSet<>();

        for (HistoricoVisualizacao hv : visualizacoes) {
            Produto p = hv.getProduto();
            if (p == null) continue;
            vistosIds.add(p.getId());
            if (p.getCategory() != null) {
                categoriasVistas.putIfAbsent(p.getCategory().getId(), p.getCategory().getName());
            }
            if (p.getManufacturer() != null && !p.getManufacturer().isBlank()) {
                fabricantesVistos.add(normalizar(p.getManufacturer()));
            }
            if (p.getCompatibilidades() != null) {
                p.getCompatibilidades().forEach(c -> {
                    if (c.getModelo() != null && c.getModelo().getMontadora() != null) {
                        montadorasInteresse.add(normalizar(c.getModelo().getMontadora().getName()));
                    }
                });
            }
        }

        Set<String> slugsComprados = new HashSet<>();
        for (Pedido ped : pedidos) {
            if (ped.getStatus() == StatusPedido.CANCELADO) continue;
            for (ItemPedido it : ped.getItens()) {
                if (it.getProdutoSlug() != null) slugsComprados.add(it.getProdutoSlug());
            }
        }

        Set<String> slugsFavoritos = new HashSet<>();
        for (Favorito fav : favoritos) {
            if (fav.getProdutoSlug() != null) slugsFavoritos.add(fav.getProdutoSlug());
        }

        // Enriquece categorias/fabricantes de interesse a partir de favoritos e compras
        Set<Long> categoriasFavoritas = new HashSet<>();
        Set<Long> categoriasCompradas = new HashSet<>();
        for (Produto p : catalogo) {
            if (slugsFavoritos.contains(p.getSlug()) && p.getCategory() != null) {
                categoriasFavoritas.add(p.getCategory().getId());
                categoriasVistas.putIfAbsent(p.getCategory().getId(), p.getCategory().getName());
            }
            if (slugsComprados.contains(p.getSlug()) && p.getCategory() != null) {
                categoriasCompradas.add(p.getCategory().getId());
            }
        }

        // Prepara buscas recentes com tokens
        record BuscaTokenizada(String termoOriginal, String termoNorm, List<String> tokens, String catSlug, String marcaSlug) {}
        List<BuscaTokenizada> buscasPrep = new ArrayList<>();
        for (HistoricoBusca hb : buscas.stream().limit(12).toList()) {
            String norm = normalizar(hb.getTermo());
            List<String> tokens = extrairTokens(norm);
            buscasPrep.add(new BuscaTokenizada(hb.getTermo(), norm, tokens, hb.getCategoriaSlug(), hb.getMontadoraSlug()));
            if (hb.getMontadoraSlug() != null && !hb.getMontadoraSlug().isBlank()) {
                montadorasInteresse.add(normalizar(hb.getMontadoraSlug()));
            }
        }

        record Scored(Produto produto, int score, String motivo, String origem) {}
        List<Scored> candidatos = new ArrayList<>();

        for (Produto p : catalogo) {
            if (p.getStock() != null && p.getStock() <= 0) {
                continue;
            }
            int score = 0;
            String melhorMotivo = null;
            String melhorOrigem = "DESTAQUE";
            int pesoMotivo = 0;

            String textoProduto = construirTextoPesquisa(p);
            String fabNorm = normalizar(p.getManufacturer());
            String catSlug = p.getCategory() != null ? p.getCategory().getSlug() : "";
            Long catId = p.getCategory() != null ? p.getCategory().getId() : null;
            String catNome = p.getCategory() != null ? p.getCategory().getName() : "Autopeças";

            // 1. Afinidade com buscas recentes (peso máximo)
            for (int i = 0; i < buscasPrep.size(); i++) {
                BuscaTokenizada b = buscasPrep.get(i);
                int recenciaBonus = Math.max(0, 12 - i * 2);
                int matchPts = 0;
                if (!b.termoNorm().isEmpty() && textoProduto.contains(b.termoNorm())) {
                    matchPts += 45 + recenciaBonus;
                } else if (!b.tokens().isEmpty()) {
                    long hits = b.tokens().stream().filter(textoProduto::contains).count();
                    if (hits > 0) {
                        matchPts += (int) (hits * 22) + recenciaBonus;
                    }
                }
                if (b.catSlug() != null && !b.catSlug().isBlank() && b.catSlug().equalsIgnoreCase(catSlug)) {
                    matchPts += 18;
                }
                if (matchPts > 0) {
                    score += matchPts;
                    if (matchPts > pesoMotivo) {
                        pesoMotivo = matchPts;
                        melhorMotivo = "Baseado na sua busca por \"" + b.termoOriginal() + "\"";
                        melhorOrigem = "BUSCA";
                    }
                    break;
                }
            }

            // 2. Produtos similares aos visualizados (mesma categoria / fabricante / montadora)
            boolean jaVisto = vistosIds.contains(p.getId());
            if (!jaVisto && catId != null && categoriasVistas.containsKey(catId)) {
                score += 28;
                if (28 > pesoMotivo) {
                    pesoMotivo = 28;
                    melhorMotivo = "Similar a peças de " + catNome + " que você visitou";
                    melhorOrigem = "VISUALIZACAO";
                }
            }
            if (!jaVisto && !fabNorm.isEmpty() && fabricantesVistos.contains(fabNorm)) {
                score += 20;
                if (20 > pesoMotivo) {
                    pesoMotivo = 20;
                    melhorMotivo = "Da marca " + p.getManufacturer() + " que você pesquisou";
                    melhorOrigem = "VISUALIZACAO";
                }
            }

            // 3. Compatibilidade veicular semelhante
            if (!montadorasInteresse.isEmpty() && p.getCompatibilidades() != null) {
                for (var comp : p.getCompatibilidades()) {
                    if (comp.getModelo() != null && comp.getModelo().getMontadora() != null) {
                        String mNome = comp.getModelo().getMontadora().getName();
                        if (montadorasInteresse.contains(normalizar(mNome))) {
                            score += 24;
                            if (24 > pesoMotivo) {
                                pesoMotivo = 24;
                                melhorMotivo = "Compatível com veículos " + mNome + " do seu interesse";
                                melhorOrigem = "VEICULO";
                            }
                            break;
                        }
                    }
                }
            }

            // 4. Favoritos e compras anteriores
            if (!slugsFavoritos.contains(p.getSlug()) && catId != null && categoriasFavoritas.contains(catId)) {
                score += 18;
                if (18 > pesoMotivo) {
                    pesoMotivo = 18;
                    melhorMotivo = "Relacionado aos seus favoritos de " + catNome;
                    melhorOrigem = "FAVORITO";
                }
            }
            if (!slugsComprados.contains(p.getSlug()) && catId != null && categoriasCompradas.contains(catId)) {
                score += 16;
                if (16 > pesoMotivo) {
                    pesoMotivo = 16;
                    melhorMotivo = "Combina com suas compras em " + catNome;
                    melhorOrigem = "COMPRA";
                }
            }

            // 5. Promoção ativa sempre impulsiona oferta
            PromocaoService.PromocaoAplicada promo = promos.get(p.getId());
            if (promo != null) {
                score += 18;
                if (melhorMotivo == null) {
                    melhorMotivo = "Oferta imperdível com " + promo.descontoPercentual() + "% OFF";
                    melhorOrigem = "PROMOCAO";
                } else if (score >= 30) {
                    melhorMotivo = melhorMotivo + " · " + promo.descontoPercentual() + "% OFF";
                }
            }

            // Penaliza levemente produtos que o usuário já comprou ou acabou de ver para priorizar descoberta de similares
            if (slugsComprados.contains(p.getSlug())) {
                score = Math.max(0, score - 25);
            } else if (jaVisto) {
                score = Math.max(0, score - 12);
            }

            if (melhorMotivo == null) {
                melhorMotivo = "Destaque em " + catNome + " na GuinaCar";
                melhorOrigem = "DESTAQUE";
            }

            candidatos.add(new Scored(p, score, melhorMotivo, melhorOrigem));
        }

        return candidatos.stream()
                .sorted(Comparator.comparingInt(Scored::score).reversed()
                        .thenComparing(s -> s.produto().getCriadoEm(), Comparator.nullsLast(Comparator.reverseOrder())))
                .limit(seguro)
                .map(s -> new RecomendacaoProdutoResponse(
                        toProdutoDTO(s.produto(), promos),
                        s.motivo(),
                        s.origem(),
                        s.score()
                ))
                .toList();
    }

    // ==================== HELPERS ====================

    private ProdutoDTO toProdutoDTO(Produto p, Map<Long, PromocaoService.PromocaoAplicada> promosAtivas) {
        CategoriaResumoDTO categoriaDTO = new CategoriaResumoDTO(
                p.getCategory().getId(), p.getCategory().getSlug(), p.getCategory().getName());

        List<ProdutoSpecDTO> specsDTO = p.getSpecs().stream()
                .map(s -> new ProdutoSpecDTO(s.getLabel(), s.getValue()))
                .toList();

        List<CompatibilidadeDTO> compatDTO = p.getCompatibilidades().stream()
                .map(c -> new CompatibilidadeDTO(
                        c.getModelo().getId(),
                        c.getModelo().getMontadora().getName(),
                        c.getModelo().getNome(),
                        c.getAnoInicio(),
                        c.getAnoFim(),
                        c.getMotorizacao(),
                        c.getVersao(),
                        c.getObservacoesTecnicas()))
                .toList();

        List<String> imagensDTO = (p.getImages() != null && !p.getImages().isEmpty())
                ? List.copyOf(p.getImages())
                : (p.getImage() != null && !p.getImage().isBlank() ? List.of(p.getImage()) : List.of());

        PromocaoService.PromocaoAplicada promo = promosAtivas != null ? promosAtivas.get(p.getId()) : null;
        BigDecimal precoFinal = promo != null ? promo.precoFinal() : p.getPrice();
        BigDecimal precoOriginal = promo != null ? promo.precoOriginal() : p.getPrice();
        Integer descontoPercentual = promo != null ? promo.descontoPercentual() : null;
        String promoBadge = promo != null ? promo.badge() : null;
        String promoName = promo != null ? promo.nome() : null;
        LocalDateTime promoEndsAt = promo != null ? promo.terminaEm() : null;
        boolean promoClubeExclusiva = promo != null && promo.exclusivaClube();

        FornecedorResumoDTO fornecedorDTO = p.getFornecedor() != null
                ? new FornecedorResumoDTO(
                        p.getFornecedor().getId(),
                        p.getFornecedor().getNomeExibicao(),
                        p.getFornecedor().getCnpj(),
                        p.getFornecedor().getTelefone())
                : null;

        return new ProdutoDTO(
                p.getId(), p.getSlug(), p.getName(), p.getManufacturer(),
                p.getSku(), p.getCodigoBarras(), p.getNcm(),
                p.getCest(),
                p.getCfop() != null ? p.getCfop() : "5102",
                p.getCsosn() != null ? p.getCsosn() : "102",
                p.getOrigem() != null ? p.getOrigem() : "0",
                p.getUnidadeComercial() != null ? p.getUnidadeComercial() : "UN",
                p.getPrecoCusto(), p.getLocalizacaoEstoque(),
                p.getDescription(),
                precoFinal, precoOriginal, descontoPercentual, promoBadge, promoName, promoEndsAt,
                promoClubeExclusiva, null, null,
                p.getStock(),
                p.getPesoKg() != null ? p.getPesoKg() : new BigDecimal("1.000"),
                p.getAlturaCm() != null ? p.getAlturaCm() : 15,
                p.getLarguraCm() != null ? p.getLarguraCm() : 20,
                p.getComprimentoCm() != null ? p.getComprimentoCm() : 25,
                p.isActive(), p.getImage(), imagensDTO,
                categoriaDTO, fornecedorDTO, specsDTO, compatDTO, p.getCriadoEm());
    }

    private String construirTextoPesquisa(Produto p) {
        StringBuilder sb = new StringBuilder();
        if (p.getName() != null) sb.append(p.getName()).append(' ');
        if (p.getManufacturer() != null) sb.append(p.getManufacturer()).append(' ');
        if (p.getCategory() != null) sb.append(p.getCategory().getName()).append(' ');
        if (p.getDescription() != null) sb.append(p.getDescription()).append(' ');
        if (p.getCompatibilidades() != null) {
            p.getCompatibilidades().forEach(c -> {
                if (c.getModelo() != null) {
                    sb.append(c.getModelo().getNome()).append(' ');
                    if (c.getModelo().getMontadora() != null) {
                        sb.append(c.getModelo().getMontadora().getName()).append(' ');
                    }
                }
            });
        }
        return normalizar(sb.toString());
    }

    private List<String> extrairTokens(String norm) {
        if (norm == null || norm.isBlank()) return List.of();
        List<String> out = new ArrayList<>();
        for (String t : norm.split("[^a-z0-9]+")) {
            if (t.length() >= 3 && !STOP_WORDS.contains(t)) {
                out.add(t);
            }
        }
        return out;
    }

    private String normalizar(String s) {
        if (s == null) return "";
        return Normalizer.normalize(s.trim().toLowerCase(), Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "");
    }

    private String limparSlug(String s) {
        if (s == null || s.isBlank()) return null;
        String t = s.trim();
        return t.length() > 80 ? t.substring(0, 80) : t;
    }
}
