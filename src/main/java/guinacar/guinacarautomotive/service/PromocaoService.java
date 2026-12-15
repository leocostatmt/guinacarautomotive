package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.dto.marketing.PromocaoRequest;
import guinacar.guinacarautomotive.dto.marketing.PromocaoResponse;
import guinacar.guinacarautomotive.exception.RecursoNaoEncontradoException;
import guinacar.guinacarautomotive.exception.RegraNegocioException;
import guinacar.guinacarautomotive.model.Produto;
import guinacar.guinacarautomotive.model.Promocao;
import guinacar.guinacarautomotive.model.TipoDesconto;
import guinacar.guinacarautomotive.model.Usuario;
import guinacar.guinacarautomotive.repository.ProdutoRepository;
import guinacar.guinacarautomotive.repository.PromocaoRepository;
import guinacar.guinacarautomotive.repository.UsuarioRepository;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
public class PromocaoService {

    private static final BigDecimal CEM = new BigDecimal("100");
    private static final BigDecimal MAX_PERCENTUAL = new BigDecimal("90");
    private static final BigDecimal PRECO_MINIMO = new BigDecimal("0.01");

    public record PromocaoAplicada(
            BigDecimal precoOriginal,
            BigDecimal precoFinal,
            int descontoPercentual,
            String badge,
            String nome,
            LocalDateTime terminaEm,
            boolean exclusivaClube
    ) {}

    public record DisparoEmailPromocaoResponse(
            Long promocaoId,
            int totalClientesClube,
            boolean smtpConfigurado,
            boolean enviado,
            String mensagem,
            LocalDateTime enviadoEm
    ) {}

    public record ResumoClubeResponse(
            long totalClientesClube,
            long totalPromocoesClube,
            boolean smtpConfigurado
    ) {}

    public record PreviewEmailPromocaoResponse(
            Long promocaoId,
            String assunto,
            String html,
            long totalClientesClube,
            boolean smtpConfigurado
    ) {}

    private final PromocaoRepository promocaoRepository;
    private final ProdutoRepository produtoRepository;
    private final NotificacaoService notificacaoService;
    private final UsuarioRepository usuarioRepository;
    private final EmailService emailService;

    public PromocaoService(PromocaoRepository promocaoRepository,
                           ProdutoRepository produtoRepository,
                           NotificacaoService notificacaoService,
                           UsuarioRepository usuarioRepository,
                           EmailService emailService) {
        this.promocaoRepository = promocaoRepository;
        this.produtoRepository = produtoRepository;
        this.notificacaoService = notificacaoService;
        this.usuarioRepository = usuarioRepository;
        this.emailService = emailService;
    }

    @Transactional(readOnly = true)
    public List<PromocaoResponse> listarTodas() {
        LocalDateTime agora = LocalDateTime.now();
        return promocaoRepository.findAllByOrderByCriadoEmDesc()
                .stream()
                .map(p -> toResponse(p, agora))
                .toList();
    }

    @Transactional
    public PromocaoResponse criar(PromocaoRequest request) {
        Promocao promocao = new Promocao();
        aplicarDados(promocao, request);
        Promocao salva = promocaoRepository.save(promocao);
        if (salva.isAtiva()) {
            notificacaoService.notificarPromocaoAtiva(salva);
            if (Boolean.TRUE.equals(request.enviarEmailAoSalvar())) {
                executarDisparoEmailClube(salva);
            }
        }
        return toResponse(salva, LocalDateTime.now());
    }

    @Transactional
    public PromocaoResponse atualizar(Long id, PromocaoRequest request) {
        Promocao promocao = promocaoRepository.findWithProdutosById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Promoção não encontrada: id " + id));
        aplicarDados(promocao, request);
        Promocao salva = promocaoRepository.save(promocao);
        if (salva.isAtiva() && Boolean.TRUE.equals(request.enviarEmailAoSalvar())) {
            executarDisparoEmailClube(salva);
        }
        return toResponse(salva, LocalDateTime.now());
    }

    @Transactional(readOnly = true)
    public ResumoClubeResponse obterResumoClube() {
        long totalClientes = usuarioRepository.countClientesClubeGuinacar();
        long totalPromosClube = promocaoRepository.findAllByOrderByCriadoEmDesc().stream()
                .filter(Promocao::isExclusivaClube)
                .count();
        return new ResumoClubeResponse(totalClientes, totalPromosClube, emailService.isSmtpConfigurado());
    }

    @Transactional(readOnly = true)
    public PreviewEmailPromocaoResponse gerarPreviewEmail(Long id) {
        Promocao promocao = promocaoRepository.findWithProdutosById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Promoção não encontrada: id " + id));
        List<EmailService.ProdutoEmailOferta> ofertas = montarOfertasEmail(promocao);
        String assunto = emailService.gerarAssuntoPromocaoClube(promocao);
        String html = emailService.gerarHtmlEmailPromocaoClube("Cliente Clube GuinaCar", promocao, ofertas);
        long totalClientes = usuarioRepository.countClientesClubeGuinacar();
        return new PreviewEmailPromocaoResponse(promocao.getId(), assunto, html, totalClientes, emailService.isSmtpConfigurado());
    }

    @Transactional
    public DisparoEmailPromocaoResponse dispararEmailClube(Long id) {
        Promocao promocao = promocaoRepository.findWithProdutosById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Promoção não encontrada: id " + id));
        if (promocao.getProdutos() == null || promocao.getProdutos().isEmpty()) {
            throw new RegraNegocioException("Esta promoção não possui produtos vinculados para enviar por e-mail.");
        }
        return executarDisparoEmailClube(promocao);
    }

    private DisparoEmailPromocaoResponse executarDisparoEmailClube(Promocao promocao) {
        List<Usuario> clientes = usuarioRepository.findClientesClubeGuinacar();
        List<EmailService.ProdutoEmailOferta> ofertas = montarOfertasEmail(promocao);
        boolean smtpOk = emailService.isSmtpConfigurado();

        if (clientes.isEmpty()) {
            return new DisparoEmailPromocaoResponse(
                    promocao.getId(),
                    0,
                    smtpOk,
                    false,
                    "Nenhum cliente cadastrado ativo encontrado no Clube GuinaCar para receber e-mail.",
                    null
            );
        }

        if (!smtpOk) {
            return new DisparoEmailPromocaoResponse(
                    promocao.getId(),
                    clientes.size(),
                    false,
                    false,
                    "Campanha pronta para " + clientes.size() + " cliente(s) do Clube GuinaCar, mas o servidor SMTP (MAIL_USERNAME / MAIL_PASSWORD) ainda não está configurado no backend. As notificações no site já foram disparadas.",
                    null
            );
        }

        int disparados = emailService.enviarEmailPromocaoClubeEmLote(clientes, promocao, ofertas);
        LocalDateTime agora = LocalDateTime.now();
        promocao.setEmailEnviadoEm(agora);
        promocao.setTotalEmailsEnviados((promocao.getTotalEmailsEnviados() != null ? promocao.getTotalEmailsEnviados() : 0) + disparados);
        promocaoRepository.save(promocao);

        return new DisparoEmailPromocaoResponse(
                promocao.getId(),
                disparados,
                true,
                true,
                "E-mail promocional disparado com sucesso para " + disparados + " cliente(s) cadastrado(s) no Clube GuinaCar!",
                agora
        );
    }

    private List<EmailService.ProdutoEmailOferta> montarOfertasEmail(Promocao promocao) {
        return promocao.getProdutos().stream()
                .sorted(Comparator.comparing(Produto::getName, String.CASE_INSENSITIVE_ORDER))
                .map(prod -> {
                    BigDecimal orig = prod.getPrice() != null ? prod.getPrice().setScale(2, RoundingMode.HALF_UP) : BigDecimal.ZERO;
                    BigDecimal fin = calcularPrecoPromocional(orig, promocao.getTipoDesconto(), promocao.getValorDesconto());
                    int pct = calcularPercentualDesconto(orig, fin);
                    String img = prod.getImage();
                    if ((img == null || img.isBlank()) && prod.getImages() != null && !prod.getImages().isEmpty()) {
                        img = prod.getImages().get(0);
                    }
                    return new EmailService.ProdutoEmailOferta(
                            prod.getName(),
                            prod.getManufacturer(),
                            prod.getSlug(),
                            img,
                            orig,
                            fin,
                            pct
                    );
                })
                .toList();
    }

    @Transactional
    public PromocaoResponse alterarStatus(Long id, boolean ativa) {
        Promocao promocao = promocaoRepository.findWithProdutosById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Promoção não encontrada: id " + id));
        boolean eraAtiva = promocao.isAtiva();
        promocao.setAtiva(ativa);
        Promocao salva = promocaoRepository.save(promocao);
        if (!eraAtiva && salva.isAtiva()) {
            notificacaoService.notificarPromocaoAtiva(salva);
        }
        return toResponse(salva, LocalDateTime.now());
    }

    @Transactional
    public void remover(Long id) {
        Promocao promocao = promocaoRepository.findById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Promoção não encontrada: id " + id));
        promocaoRepository.delete(promocao);
    }

    /**
     * Resolve em lote a melhor promoção vigente (menor preço final) para cada produto.
     * Se o usuário estiver autenticado (Cliente Clube GuinaCar), inclui promoções exclusivas do Clube.
     * Visitantes não autenticados recebem apenas promoções abertas.
     */
    @Transactional(readOnly = true)
    public Map<Long, PromocaoAplicada> resolverPromocoesAtivas() {
        return resolverPromocoes(isUsuarioAutenticado(), false);
    }

    /**
     * Resolve promoções exclusivas do Clube GuinaCar vigentes para exibir selo/prévia
     * de preço Clube na vitrine pública (incentivando visitantes a se cadastrarem/logarem).
     */
    @Transactional(readOnly = true)
    public Map<Long, PromocaoAplicada> resolverPromocoesClubeVigentes() {
        return resolverPromocoes(true, true);
    }

    public boolean isUsuarioAutenticado() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return auth != null && auth.isAuthenticated() && !(auth instanceof AnonymousAuthenticationToken);
    }

    private Map<Long, PromocaoAplicada> resolverPromocoes(boolean incluirClube, boolean somenteClube) {
        LocalDateTime agora = LocalDateTime.now();
        List<Promocao> ativas = promocaoRepository.findByAtivaTrue();
        Map<Long, PromocaoAplicada> melhores = new HashMap<>();

        for (Promocao promo : ativas) {
            if (!promo.estaVigente(agora)) {
                continue;
            }
            if (somenteClube && !promo.isExclusivaClube()) {
                continue;
            }
            if (!incluirClube && promo.isExclusivaClube()) {
                continue;
            }
            for (Produto produto : promo.getProdutos()) {
                BigDecimal precoOriginal = produto.getPrice();
                if (precoOriginal == null || precoOriginal.compareTo(BigDecimal.ZERO) <= 0) {
                    continue;
                }
                BigDecimal precoFinal = calcularPrecoPromocional(
                        precoOriginal, promo.getTipoDesconto(), promo.getValorDesconto());
                if (precoFinal.compareTo(precoOriginal) >= 0) {
                    continue;
                }
                int percentual = calcularPercentualDesconto(precoOriginal, precoFinal);
                if (percentual <= 0) {
                    continue;
                }

                String defaultBadge = promo.isExclusivaClube() ? "CLUBE GUINACAR" : "OFERTA";
                PromocaoAplicada candidata = new PromocaoAplicada(
                        precoOriginal.setScale(2, RoundingMode.HALF_UP),
                        precoFinal,
                        percentual,
                        promo.getBadge() != null && !promo.getBadge().isBlank() ? promo.getBadge() : defaultBadge,
                        promo.getNome(),
                        promo.getDataFim(),
                        promo.isExclusivaClube()
                );

                PromocaoAplicada atual = melhores.get(produto.getId());
                if (atual == null || candidata.precoFinal().compareTo(atual.precoFinal()) < 0) {
                    melhores.put(produto.getId(), candidata);
                }
            }
        }
        return melhores;
    }

    public BigDecimal calcularPrecoPromocional(BigDecimal precoBase, TipoDesconto tipo, BigDecimal valorDesconto) {
        if (precoBase == null || valorDesconto == null || tipo == null) {
            return precoBase != null ? precoBase.setScale(2, RoundingMode.HALF_UP) : BigDecimal.ZERO;
        }
        BigDecimal desconto = switch (tipo) {
            case PERCENTUAL -> precoBase.multiply(valorDesconto).divide(CEM, 4, RoundingMode.HALF_UP);
            case VALOR_FIXO -> valorDesconto;
        };
        BigDecimal resultado = precoBase.subtract(desconto).setScale(2, RoundingMode.HALF_UP);
        return resultado.compareTo(PRECO_MINIMO) < 0 ? PRECO_MINIMO : resultado;
    }

    public int calcularPercentualDesconto(BigDecimal precoOriginal, BigDecimal precoFinal) {
        if (precoOriginal == null || precoFinal == null || precoOriginal.compareTo(BigDecimal.ZERO) <= 0) {
            return 0;
        }
        if (precoFinal.compareTo(precoOriginal) >= 0) {
            return 0;
        }
        BigDecimal diferenca = precoOriginal.subtract(precoFinal);
        int pct = diferenca.multiply(CEM)
                .divide(precoOriginal, 0, RoundingMode.HALF_UP)
                .intValue();
        return Math.min(Math.max(pct, 1), 99);
    }

    private void aplicarDados(Promocao promocao, PromocaoRequest request) {
        TipoDesconto tipo = parseTipoDesconto(request.tipoDesconto());
        BigDecimal valor = request.valorDesconto();

        if (valor == null || valor.compareTo(BigDecimal.ZERO) <= 0) {
            throw new RegraNegocioException("O valor do desconto deve ser maior que zero");
        }
        if (tipo == TipoDesconto.PERCENTUAL && valor.compareTo(MAX_PERCENTUAL) > 0) {
            throw new RegraNegocioException("O desconto percentual não pode ultrapassar 90%");
        }
        if (request.dataInicio() != null && request.dataFim() != null
                && request.dataFim().isBefore(request.dataInicio())) {
            throw new RegraNegocioException("A data de término não pode ser anterior à data de início");
        }

        List<Produto> encontrados = produtoRepository.findAllById(request.produtoIds());
        if (encontrados.isEmpty()) {
            throw new RegraNegocioException("Nenhum dos produtos selecionados foi encontrado");
        }

        boolean exclusivaClube = Boolean.TRUE.equals(request.exclusivaClube());
        String badgeLimpo = (request.badge() != null && !request.badge().isBlank())
                ? request.badge().trim().toUpperCase()
                : (exclusivaClube ? "CLUBE GUINACAR" : "OFERTA");
        if (badgeLimpo.length() > 40) {
            badgeLimpo = badgeLimpo.substring(0, 40);
        }

        promocao.setNome(request.nome().trim());
        promocao.setBadge(badgeLimpo);
        promocao.setTipoDesconto(tipo);
        promocao.setValorDesconto(valor.setScale(2, RoundingMode.HALF_UP));
        promocao.setDataInicio(request.dataInicio());
        promocao.setDataFim(request.dataFim());
        promocao.setAtiva(request.ativa() == null || request.ativa());
        promocao.setExclusivaClube(exclusivaClube);
        promocao.setMensagemEmail(request.mensagemEmail() != null && !request.mensagemEmail().isBlank()
                ? request.mensagemEmail().trim()
                : null);

        Set<Produto> conjunto = new HashSet<>(encontrados);
        promocao.setProdutos(conjunto);
    }

    private TipoDesconto parseTipoDesconto(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new RegraNegocioException("Informe o tipo de desconto (PERCENTUAL ou VALOR_FIXO)");
        }
        try {
            return TipoDesconto.valueOf(raw.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new RegraNegocioException("Tipo de desconto inválido: " + raw);
        }
    }

    private String calcularStatusVigencia(Promocao p, LocalDateTime agora) {
        if (!p.isAtiva()) return "PAUSADA";
        if (p.getDataInicio() != null && agora.isBefore(p.getDataInicio())) return "AGENDADA";
        if (p.getDataFim() != null && agora.isAfter(p.getDataFim())) return "EXPIRADA";
        return "ATIVA";
    }

    private PromocaoResponse toResponse(Promocao p, LocalDateTime agora) {
        List<PromocaoResponse.ProdutoResumoPromocao> produtos = p.getProdutos().stream()
                .sorted(Comparator.comparing(Produto::getName, String.CASE_INSENSITIVE_ORDER))
                .map(prod -> {
                    BigDecimal original = prod.getPrice().setScale(2, RoundingMode.HALF_UP);
                    BigDecimal promocional = calcularPrecoPromocional(original, p.getTipoDesconto(), p.getValorDesconto());
                    return new PromocaoResponse.ProdutoResumoPromocao(
                            prod.getId(), prod.getSlug(), prod.getName(), original, promocional);
                })
                .toList();

        return new PromocaoResponse(
                p.getId(),
                p.getNome(),
                p.getBadge(),
                p.getTipoDesconto().name(),
                p.getValorDesconto(),
                p.getDataInicio(),
                p.getDataFim(),
                p.isAtiva(),
                p.isExclusivaClube(),
                p.getMensagemEmail(),
                p.getEmailEnviadoEm(),
                p.getTotalEmailsEnviados() != null ? p.getTotalEmailsEnviados() : 0,
                calcularStatusVigencia(p, agora),
                p.getCriadoEm(),
                produtos
        );
    }
}
