package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.dto.notificacao.NotificacaoResponse;
import guinacar.guinacarautomotive.dto.notificacao.NotificacaoResumoResponse;
import guinacar.guinacarautomotive.exception.RecursoNaoEncontradoException;
import guinacar.guinacarautomotive.model.HistoricoBusca;
import guinacar.guinacarautomotive.model.HistoricoVisualizacao;
import guinacar.guinacarautomotive.model.Notificacao;
import guinacar.guinacarautomotive.model.Pedido;
import guinacar.guinacarautomotive.model.Produto;
import guinacar.guinacarautomotive.model.Promocao;
import guinacar.guinacarautomotive.model.TipoDesconto;
import guinacar.guinacarautomotive.model.TipoNotificacao;
import guinacar.guinacarautomotive.model.Usuario;
import guinacar.guinacarautomotive.repository.HistoricoBuscaRepository;
import guinacar.guinacarautomotive.repository.HistoricoVisualizacaoRepository;
import guinacar.guinacarautomotive.repository.NotificacaoRepository;
import guinacar.guinacarautomotive.repository.ProdutoRepository;
import guinacar.guinacarautomotive.repository.PromocaoRepository;
import guinacar.guinacarautomotive.repository.UsuarioRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.NumberFormat;
import java.text.Normalizer;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

@Service
public class NotificacaoService {

    private static final Logger log = LoggerFactory.getLogger(NotificacaoService.class);
    private static final Locale PT_BR = Locale.forLanguageTag("pt-BR");
    private static final Set<String> STOP_WORDS = Set.of(
            "de", "da", "do", "das", "dos", "para", "com", "sem", "por", "em", "na", "no", "os", "as", "um", "uma", "e", "ou", "kit", "peca", "pecas"
    );

    private final NotificacaoRepository notificacaoRepository;
    private final UsuarioRepository usuarioRepository;
    private final HistoricoVisualizacaoRepository visualizacaoRepository;
    private final HistoricoBuscaRepository buscaRepository;
    private final ProdutoRepository produtoRepository;
    private final PromocaoRepository promocaoRepository;

    public NotificacaoService(NotificacaoRepository notificacaoRepository,
                              UsuarioRepository usuarioRepository,
                              HistoricoVisualizacaoRepository visualizacaoRepository,
                              HistoricoBuscaRepository buscaRepository,
                              ProdutoRepository produtoRepository,
                              PromocaoRepository promocaoRepository) {
        this.notificacaoRepository = notificacaoRepository;
        this.usuarioRepository = usuarioRepository;
        this.visualizacaoRepository = visualizacaoRepository;
        this.buscaRepository = buscaRepository;
        this.produtoRepository = produtoRepository;
        this.promocaoRepository = promocaoRepository;
    }

    // ==================== LEITURA E GESTÃO DO USUÁRIO ====================

    @Transactional
    public NotificacaoResumoResponse listarDoUsuario(Long usuarioId, String tipoRaw) {
        // Gera ofertas inteligentes sob demanda (respeitando cooldown de 12h + deduplicação por produto)
        gerarOfertasPersonalizadasSeElegivel(usuarioId, false);

        List<Notificacao> lista;
        if (tipoRaw != null && !tipoRaw.isBlank() && !"TODAS".equalsIgnoreCase(tipoRaw)) {
            try {
                TipoNotificacao tipo = TipoNotificacao.valueOf(tipoRaw.trim().toUpperCase());
                lista = notificacaoRepository.findTop60ByUsuarioIdAndTipoOrderByCriadaEmDesc(usuarioId, tipo);
            } catch (IllegalArgumentException e) {
                lista = notificacaoRepository.findTop60ByUsuarioIdOrderByCriadaEmDesc(usuarioId);
            }
        } else {
            lista = notificacaoRepository.findTop60ByUsuarioIdOrderByCriadaEmDesc(usuarioId);
        }

        long naoLidas = notificacaoRepository.countByUsuarioIdAndLidaFalse(usuarioId);
        return new NotificacaoResumoResponse(naoLidas, lista.stream().map(this::toResponse).toList());
    }

    @Transactional(readOnly = true)
    public long contarNaoLidas(Long usuarioId) {
        return notificacaoRepository.countByUsuarioIdAndLidaFalse(usuarioId);
    }

    @Transactional
    public NotificacaoResponse marcarComoLida(Long usuarioId, Long notificacaoId) {
        Notificacao notif = notificacaoRepository.findByIdAndUsuarioId(notificacaoId, usuarioId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Notificação não encontrada"));
        if (!notif.isLida()) {
            notif.setLida(true);
            notif.setLidaEm(LocalDateTime.now());
            notif = notificacaoRepository.save(notif);
        }
        return toResponse(notif);
    }

    @Transactional
    public int marcarTodasComoLidas(Long usuarioId) {
        return notificacaoRepository.marcarTodasComoLidas(usuarioId, LocalDateTime.now());
    }

    @Transactional
    public void remover(Long usuarioId, Long notificacaoId) {
        notificacaoRepository.deleteByIdAndUsuarioId(notificacaoId, usuarioId);
    }

    @Transactional
    public void limparLidas(Long usuarioId) {
        notificacaoRepository.deleteByUsuarioIdAndLidaTrue(usuarioId);
    }

    // ==================== GATILHOS DA OFICINA / CENTRO AUTOMOTIVO ====================

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void notificarClienteOficina(Usuario cliente, String titulo, String mensagem, String linkUrl, String referenciaId) {
        if (cliente == null || cliente.getId() == null) return;
        try {
            Usuario destino = usuarioRepository.findById(cliente.getId()).orElse(null);
            if (destino == null || !destino.isAtivo()) return;
            // Só gera notificação na central do site para clientes que possuem conta/e-mail ativo
            if (destino.getEmail() == null || destino.getEmail().isBlank()) return;
            criarSeNaoDuplicada(
                    destino,
                    TipoNotificacao.SISTEMA,
                    titulo,
                    mensagem,
                    linkUrl != null ? linkUrl : "/minha-oficina",
                    null,
                    referenciaId,
                    null,
                    null
            );
        } catch (Exception ex) {
            log.warn("Falha ao notificar cliente da oficina #{}: {}", cliente.getId(), ex.getMessage());
        }
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void notificarEquipeOficina(String titulo, String mensagem, String linkUrl, String referenciaId) {
        try {
            List<Usuario> equipe = usuarioRepository.findEquipeOficinaAtiva();
            for (Usuario membro : equipe) {
                criarSeNaoDuplicada(
                        membro,
                        TipoNotificacao.SISTEMA,
                        titulo,
                        mensagem,
                        linkUrl != null ? linkUrl : "/admin/oficina?aba=AGENDAMENTOS",
                        null,
                        referenciaId,
                        null,
                        null
                );
            }
        } catch (Exception ex) {
            log.warn("Falha ao notificar equipe da oficina: {}", ex.getMessage());
        }
    }

    @Transactional
    public void notificarMensagemChatCliente(Usuario cliente, String titulo, String mensagem, String linkUrl, String referenciaId) {
        if (cliente == null || !cliente.isAtivo()) return;
        if (cliente.getEmail() == null || cliente.getEmail().isBlank()) return;
        try {
            criarSeNaoDuplicada(
                    cliente,
                    TipoNotificacao.SISTEMA,
                    titulo,
                    mensagem,
                    linkUrl != null ? linkUrl : "/minhas-mensagens",
                    null,
                    referenciaId,
                    null,
                    null
            );
        } catch (Exception ex) {
            log.warn("Falha ao notificar mensagem de chat para cliente #{}: {}", cliente.getId(), ex.getMessage());
        }
    }

    @Transactional
    public void notificarMensagemChatEquipe(String titulo, String mensagem, String linkUrl, String referenciaId) {
        try {
            List<Usuario> equipe = usuarioRepository.findEquipeOficinaAtiva();
            for (Usuario membro : equipe) {
                criarSeNaoDuplicada(
                        membro,
                        TipoNotificacao.SISTEMA,
                        titulo,
                        mensagem,
                        linkUrl != null ? linkUrl : "/admin/atendimento",
                        null,
                        referenciaId,
                        null,
                        null
                );
            }
        } catch (Exception ex) {
            log.warn("Falha ao notificar equipe sobre mensagem de chat: {}", ex.getMessage());
        }
    }

    // ==================== GATILHOS AUTOMÁTICOS DE PEDIDOS ====================

    @Transactional
    public void notificarStatusPedido(Pedido pedido, String titulo, String mensagem) {
        if (pedido == null || pedido.getUsuario() == null) return;
        String imagem = (pedido.getItens() != null && !pedido.getItens().isEmpty())
                ? pedido.getItens().get(0).getImagem()
                : null;
        criarSeNaoDuplicada(
                pedido.getUsuario(),
                TipoNotificacao.PEDIDO,
                titulo,
                mensagem,
                "/meus-pedidos?pedido=" + pedido.getId(),
                imagem,
                String.valueOf(pedido.getId()),
                null,
                null
        );
    }

    // ==================== GATILHO DE PROMOÇÕES ====================

    @Transactional
    public void notificarPromocaoAtiva(Promocao promocao) {
        if (promocao == null || !promocao.isAtiva()) return;
        try {
            LocalDateTime agora = LocalDateTime.now();
            if (!promocao.estaVigente(agora) && (promocao.getDataFim() != null && promocao.getDataFim().isBefore(agora))) {
                return;
            }

            List<Usuario> usuarios = usuarioRepository.findByAtivoTrue();
            if (usuarios.isEmpty()) return;

            Produto produtoDestaque = promocao.getProdutos().stream().findFirst().orElse(null);
            String imagem = produtoDestaque != null ? produtoDestaque.getImage() : null;
            String link = (promocao.getProdutos().size() == 1 && produtoDestaque != null)
                    ? "/produto/" + produtoDestaque.getSlug()
                    : "/catalogo";

            String descDesconto = promocao.getTipoDesconto() == TipoDesconto.PERCENTUAL
                    ? promocao.getValorDesconto().stripTrailingZeros().toPlainString() + "% OFF"
                    : formatarMoeda(promocao.getValorDesconto()) + " de desconto";

            // Descobre usuários que têm afinidade com os produtos desta promoção
            Set<Long> usuariosAfinidade = new HashSet<>();
            LocalDateTime janela = agora.minusDays(60);
            for (Produto prod : promocao.getProdutos()) {
                if (prod.getCategory() != null) {
                    usuariosAfinidade.addAll(
                            visualizacaoRepository.findUsuariosInteressadosPorCategoriaOuFabricante(
                                    prod.getCategory().getId(), prod.getManufacturer(), janela));
                }
            }

            String chave = "PROMO:" + promocao.getId();
            LocalDateTime dedupJanela = agora.minusDays(7);

            for (Usuario usuario : usuarios) {
                boolean personalizado = usuariosAfinidade.contains(usuario.getId());
                String titulo;
                if (promocao.isExclusivaClube()) {
                    titulo = "★ Clube GuinaCar: " + promocao.getNome();
                } else {
                    titulo = personalizado
                            ? "Oferta no que você procurou: " + promocao.getNome()
                            : "Nova promoção: " + promocao.getNome();
                }
                String mensagem = promocao.isExclusivaClube()
                        ? "Benefício exclusivo para clientes cadastrados no Clube GuinaCar: " + descDesconto
                          + (produtoDestaque != null ? " (ex.: " + produtoDestaque.getName() + ")." : " em peças selecionadas!")
                        : (personalizado && produtoDestaque != null
                                ? "Peças relacionadas às suas visitas estão com " + descDesconto + " (ex.: " + produtoDestaque.getName() + "). Aproveite enquanto durar!"
                                : "Aproveite " + descDesconto + " em peças selecionadas na campanha " + promocao.getNome() + "!");

                criarSeNaoDuplicada(
                        usuario,
                        personalizado ? TipoNotificacao.OFERTA_PERSONALIZADA : TipoNotificacao.PROMOCAO,
                        titulo,
                        mensagem,
                        link,
                        imagem,
                        String.valueOf(promocao.getId()),
                        chave,
                        dedupJanela
                );
            }
        } catch (Exception ex) {
            log.warn("Falha ao disparar notificações da promoção #{}: {}", promocao.getId(), ex.getMessage());
        }
    }

    // ==================== GATILHO DE NOVO PRODUTO CADASTRADO ====================

    @Transactional
    public void notificarNovoProdutoParaInteressados(Produto produto) {
        if (produto == null || !produto.isActive()) return;
        try {
            LocalDateTime agora = LocalDateTime.now();
            LocalDateTime janela = agora.minusDays(60);
            String textoProduto = construirTextoProduto(produto);

            // 1. Usuários que pesquisaram termos compatíveis com este produto
            Map<Long, String> motivoPorUsuario = new HashMap<>();
            Map<Long, Usuario> usuarioMap = new HashMap<>();

            List<HistoricoBusca> buscasRecentes = buscaRepository.findRecentesComUsuarioAtivo(janela);
            for (HistoricoBusca hb : buscasRecentes) {
                Long uid = hb.getUsuario().getId();
                if (motivoPorUsuario.containsKey(uid)) continue;
                String termoNorm = normalizar(hb.getTermo());
                List<String> tokens = extrairTokens(termoNorm);
                boolean casou = (!termoNorm.isEmpty() && textoProduto.contains(termoNorm))
                        || (!tokens.isEmpty() && tokens.stream().anyMatch(textoProduto::contains))
                        || (hb.getCategoriaSlug() != null && produto.getCategory() != null
                            && hb.getCategoriaSlug().equalsIgnoreCase(produto.getCategory().getSlug()));
                if (casou) {
                    motivoPorUsuario.put(uid, "Combina com sua busca recente por \"" + hb.getTermo() + "\"");
                    usuarioMap.put(uid, hb.getUsuario());
                }
            }

            // 2. Usuários que visitaram produtos da mesma categoria ou fabricante
            if (produto.getCategory() != null) {
                List<Long> interessadosVis = visualizacaoRepository.findUsuariosInteressadosPorCategoriaOuFabricante(
                        produto.getCategory().getId(), produto.getManufacturer(), janela);
                for (Long uid : interessadosVis) {
                    if (!motivoPorUsuario.containsKey(uid)) {
                        usuarioRepository.findById(uid).filter(Usuario::isAtivo).ifPresent(u -> {
                            motivoPorUsuario.put(uid, "Similar a peças de " + produto.getCategory().getName() + " que você visitou");
                            usuarioMap.put(uid, u);
                        });
                    }
                }
            }

            String chave = "NOVO_PROD:" + produto.getId();
            LocalDateTime dedupJanela = agora.minusDays(14);

            for (Map.Entry<Long, String> entry : motivoPorUsuario.entrySet()) {
                Usuario u = usuarioMap.get(entry.getKey());
                if (u == null) continue;
                String titulo = "Novidade para você: " + produto.getName();
                String mensagem = entry.getValue() + ". Confira agora por " + formatarMoeda(produto.getPrice()) + "!";
                criarSeNaoDuplicada(
                        u,
                        TipoNotificacao.NOVIDADE_PRODUTO,
                        titulo,
                        mensagem,
                        "/produto/" + produto.getSlug(),
                        produto.getImage(),
                        produto.getSlug(),
                        chave,
                        dedupJanela
                );
            }
        } catch (Exception ex) {
            log.warn("Falha ao notificar interessados no novo produto {}: {}", produto.getSlug(), ex.getMessage());
        }
    }

    // ==================== MOTOR DE ALERTAS PERSONALIZADOS (ESTILO MERCADO LIVRE) ====================

    @Transactional
    public int gerarOfertasPersonalizadasSeElegivel(Long usuarioId, boolean forcar) {
        if (usuarioId == null) return 0;
        LocalDateTime agora = LocalDateTime.now();

        if (!forcar) {
            boolean recente = notificacaoRepository.existsByUsuarioIdAndTipoAndCriadaEmAfter(
                    usuarioId, TipoNotificacao.OFERTA_PERSONALIZADA, agora.minusHours(12));
            if (recente) {
                return 0;
            }
        }

        List<HistoricoBusca> buscas = buscaRepository.findTop30ByUsuarioIdOrderByBuscadoEmDesc(usuarioId);
        List<HistoricoVisualizacao> visualizacoes = visualizacaoRepository.findTop40ByUsuarioIdOrderByVisualizadoEmDesc(usuarioId);
        if (buscas.isEmpty() && visualizacoes.isEmpty()) {
            return 0;
        }

        Usuario usuario = usuarioRepository.findById(usuarioId).filter(Usuario::isAtivo).orElse(null);
        if (usuario == null) return 0;

        List<Produto> catalogo = produtoRepository.findByActiveTrueOrderByCriadoEmDesc();
        if (catalogo.isEmpty()) return 0;

        // Mapa rápido de descontos vigentes
        Map<Long, BigDecimal> precoPromoMap = new HashMap<>();
        Map<Long, Integer> descontoPctMap = new HashMap<>();
        for (Promocao promo : promocaoRepository.findByAtivaTrue()) {
            if (!promo.estaVigente(agora)) continue;
            for (Produto prod : promo.getProdutos()) {
                BigDecimal orig = prod.getPrice();
                if (orig == null || orig.compareTo(BigDecimal.ZERO) <= 0) continue;
                BigDecimal fin = calcularPrecoPromocional(orig, promo.getTipoDesconto(), promo.getValorDesconto());
                if (fin.compareTo(orig) < 0) {
                    int pct = orig.subtract(fin).multiply(new BigDecimal("100"))
                            .divide(orig, 0, RoundingMode.HALF_UP).intValue();
                    if (pct > 0 && (!precoPromoMap.containsKey(prod.getId()) || fin.compareTo(precoPromoMap.get(prod.getId())) < 0)) {
                        precoPromoMap.put(prod.getId(), fin);
                        descontoPctMap.put(prod.getId(), pct);
                    }
                }
            }
        }

        Set<Long> vistosIds = new HashSet<>();
        Set<Long> categoriasVistas = new HashSet<>();
        Set<String> fabricantesVistos = new HashSet<>();
        for (HistoricoVisualizacao hv : visualizacoes) {
            Produto p = hv.getProduto();
            if (p == null) continue;
            vistosIds.add(p.getId());
            if (p.getCategory() != null) categoriasVistas.add(p.getCategory().getId());
            if (p.getManufacturer() != null) fabricantesVistos.add(normalizar(p.getManufacturer()));
        }

        record Match(Produto produto, int score, String motivo) {}
        List<Match> matches = new ArrayList<>();

        for (Produto p : catalogo) {
            if (p.getStock() != null && p.getStock() <= 0) continue;
            String texto = construirTextoProduto(p);
            int score = 0;
            String motivo = null;

            for (HistoricoBusca hb : buscas.stream().limit(8).toList()) {
                String termoNorm = normalizar(hb.getTermo());
                List<String> tokens = extrairTokens(termoNorm);
                if (!termoNorm.isEmpty() && texto.contains(termoNorm)) {
                    score += 50;
                    motivo = "Baseado na sua busca por \"" + hb.getTermo() + "\"";
                    break;
                } else if (!tokens.isEmpty() && tokens.stream().anyMatch(texto::contains)) {
                    score += 32;
                    motivo = "Relacionado à sua busca por \"" + hb.getTermo() + "\"";
                    break;
                }
            }

            if (!vistosIds.contains(p.getId()) && p.getCategory() != null && categoriasVistas.contains(p.getCategory().getId())) {
                score += 26;
                if (motivo == null) {
                    motivo = "Similar às peças de " + p.getCategory().getName() + " que você visitou";
                }
            }
            if (!vistosIds.contains(p.getId()) && p.getManufacturer() != null && fabricantesVistos.contains(normalizar(p.getManufacturer()))) {
                score += 18;
                if (motivo == null) {
                    motivo = "Da marca " + p.getManufacturer() + " que você demonstrou interesse";
                }
            }

            if (score > 0) {
                if (descontoPctMap.containsKey(p.getId())) {
                    score += 22;
                }
                if (vistosIds.contains(p.getId())) {
                    score -= 15;
                }
                if (score > 0 && motivo != null) {
                    matches.add(new Match(p, score, motivo));
                }
            }
        }

        matches.sort(Comparator.comparingInt(Match::score).reversed());

        int criadas = 0;
        LocalDateTime dedupJanela = agora.minusDays(7);
        for (Match m : matches) {
            if (criadas >= 2) break;
            Produto prod = m.produto();
            String chave = "OFERTA_REC:" + prod.getId();
            if (notificacaoRepository.existsByUsuarioIdAndChaveDeduplicacaoAndCriadaEmAfter(usuarioId, chave, dedupJanela)) {
                continue;
            }
            Integer pct = descontoPctMap.get(prod.getId());
            BigDecimal preco = precoPromoMap.getOrDefault(prod.getId(), prod.getPrice());
            String titulo = pct != null
                    ? pct + "% OFF para você: " + prod.getName()
                    : "Oferta selecionada: " + prod.getName();
            String mensagem = m.motivo() + " — disponível por " + formatarMoeda(preco)
                    + (pct != null ? " (com " + pct + "% de desconto)." : ".");

            criarSeNaoDuplicada(
                    usuario,
                    TipoNotificacao.OFERTA_PERSONALIZADA,
                    titulo,
                    mensagem,
                    "/produto/" + prod.getSlug(),
                    prod.getImage(),
                    prod.getSlug(),
                    chave,
                    dedupJanela
            );
            criadas++;
        }

        return criadas;
    }

    /**
     * Rotina periódica (a cada 6h) que envia recomendações de ofertas personalizadas
     * para usuários ativos que possuem buscas ou visualizações recentes.
     */
    @Scheduled(fixedDelay = 21_600_000, initialDelay = 180_000)
    @Transactional
    public void dispararOfertasPeriodicas() {
        List<Usuario> ativos = usuarioRepository.findByAtivoTrue();
        int total = 0;
        for (Usuario u : ativos) {
            try {
                total += gerarOfertasPersonalizadasSeElegivel(u.getId(), false);
            } catch (Exception ex) {
                log.debug("Ignorando erro ao gerar oferta para usuário #{}: {}", u.getId(), ex.getMessage());
            }
        }
        if (total > 0) {
            log.info("Notificações de ofertas personalizadas geradas automaticamente: {}", total);
        }
    }

    // ==================== HELPERS ====================

    private void criarSeNaoDuplicada(Usuario usuario,
                                     TipoNotificacao tipo,
                                     String titulo,
                                     String mensagem,
                                     String linkUrl,
                                     String imagemUrl,
                                     String referenciaId,
                                     String chaveDeduplicacao,
                                     LocalDateTime dedupDesde) {
        if (chaveDeduplicacao != null && dedupDesde != null) {
            boolean existe = notificacaoRepository.existsByUsuarioIdAndChaveDeduplicacaoAndCriadaEmAfter(
                    usuario.getId(), chaveDeduplicacao, dedupDesde);
            if (existe) {
                return;
            }
        }
        Notificacao n = new Notificacao();
        n.setUsuario(usuario);
        n.setTipo(tipo);
        n.setTitulo(truncar(titulo, 160));
        n.setMensagem(truncar(mensagem, 500));
        n.setLinkUrl(truncar(linkUrl, 300));
        n.setImagemUrl(truncar(imagemUrl, 500));
        n.setReferenciaId(truncar(referenciaId, 80));
        n.setChaveDeduplicacao(truncar(chaveDeduplicacao, 120));
        notificacaoRepository.save(n);
    }

    private NotificacaoResponse toResponse(Notificacao n) {
        return new NotificacaoResponse(
                n.getId(),
                n.getTipo().name(),
                n.getTitulo(),
                n.getMensagem(),
                n.getLinkUrl(),
                n.getImagemUrl(),
                n.getReferenciaId(),
                n.isLida(),
                n.getCriadaEm(),
                n.getLidaEm()
        );
    }

    private String construirTextoProduto(Produto p) {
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

    private BigDecimal calcularPrecoPromocional(BigDecimal original, TipoDesconto tipo, BigDecimal valor) {
        if (tipo == TipoDesconto.PERCENTUAL) {
            BigDecimal fator = BigDecimal.ONE.subtract(valor.divide(new BigDecimal("100"), 6, RoundingMode.HALF_UP));
            return original.multiply(fator).setScale(2, RoundingMode.HALF_UP).max(new BigDecimal("0.01"));
        }
        return original.subtract(valor).setScale(2, RoundingMode.HALF_UP).max(new BigDecimal("0.01"));
    }

    private String formatarMoeda(BigDecimal valor) {
        if (valor == null) return "R$ 0,00";
        return NumberFormat.getCurrencyInstance(PT_BR).format(valor);
    }

    private String truncar(String s, int max) {
        if (s == null) return null;
        return s.length() > max ? s.substring(0, max) : s;
    }
}
