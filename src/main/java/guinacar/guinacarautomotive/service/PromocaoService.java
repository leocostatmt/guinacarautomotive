package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.dto.marketing.PromocaoRequest;
import guinacar.guinacarautomotive.dto.marketing.PromocaoResponse;
import guinacar.guinacarautomotive.exception.RecursoNaoEncontradoException;
import guinacar.guinacarautomotive.exception.RegraNegocioException;
import guinacar.guinacarautomotive.model.Produto;
import guinacar.guinacarautomotive.model.Promocao;
import guinacar.guinacarautomotive.model.TipoDesconto;
import guinacar.guinacarautomotive.repository.ProdutoRepository;
import guinacar.guinacarautomotive.repository.PromocaoRepository;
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
            LocalDateTime terminaEm
    ) {}

    private final PromocaoRepository promocaoRepository;
    private final ProdutoRepository produtoRepository;
    private final NotificacaoService notificacaoService;

    public PromocaoService(PromocaoRepository promocaoRepository,
                           ProdutoRepository produtoRepository,
                           NotificacaoService notificacaoService) {
        this.promocaoRepository = promocaoRepository;
        this.produtoRepository = produtoRepository;
        this.notificacaoService = notificacaoService;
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
        }
        return toResponse(salva, LocalDateTime.now());
    }

    @Transactional
    public PromocaoResponse atualizar(Long id, PromocaoRequest request) {
        Promocao promocao = promocaoRepository.findWithProdutosById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Promoção não encontrada: id " + id));
        aplicarDados(promocao, request);
        Promocao salva = promocaoRepository.save(promocao);
        return toResponse(salva, LocalDateTime.now());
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
     * Faz apenas 1 consulta com EntityGraph, evitando N+1 na listagem de catálogo.
     */
    @Transactional(readOnly = true)
    public Map<Long, PromocaoAplicada> resolverPromocoesAtivas() {
        LocalDateTime agora = LocalDateTime.now();
        List<Promocao> ativas = promocaoRepository.findByAtivaTrue();
        Map<Long, PromocaoAplicada> melhores = new HashMap<>();

        for (Promocao promo : ativas) {
            if (!promo.estaVigente(agora)) {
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

                PromocaoAplicada candidata = new PromocaoAplicada(
                        precoOriginal.setScale(2, RoundingMode.HALF_UP),
                        precoFinal,
                        percentual,
                        promo.getBadge() != null && !promo.getBadge().isBlank() ? promo.getBadge() : "OFERTA",
                        promo.getNome(),
                        promo.getDataFim()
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

        String badgeLimpo = (request.badge() != null && !request.badge().isBlank())
                ? request.badge().trim().toUpperCase()
                : "OFERTA";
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
                calcularStatusVigencia(p, agora),
                p.getCriadoEm(),
                produtos
        );
    }
}
