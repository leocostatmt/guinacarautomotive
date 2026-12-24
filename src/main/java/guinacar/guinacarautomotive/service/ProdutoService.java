package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.dto.common.PageResponse;
import guinacar.guinacarautomotive.dto.produto.CategoriaResumoDTO;
import guinacar.guinacarautomotive.dto.produto.FornecedorResumoDTO;
import guinacar.guinacarautomotive.dto.produto.CompatibilidadeDTO;
import guinacar.guinacarautomotive.dto.produto.CompatibilidadeRequest;
import guinacar.guinacarautomotive.dto.produto.MontadoraComModelosDTO;
import guinacar.guinacarautomotive.dto.produto.OpcoesAplicacaoDTO;
import guinacar.guinacarautomotive.dto.produto.ProdutoDTO;
import guinacar.guinacarautomotive.dto.produto.ProdutoRequest;
import guinacar.guinacarautomotive.dto.produto.ProdutoSpecDTO;
import guinacar.guinacarautomotive.exception.RecursoNaoEncontradoException;
import guinacar.guinacarautomotive.exception.RegraNegocioException;
import guinacar.guinacarautomotive.model.Categoria;
import guinacar.guinacarautomotive.model.Fornecedor;
import guinacar.guinacarautomotive.model.Compatibilidade;
import guinacar.guinacarautomotive.model.ModeloVeiculo;
import guinacar.guinacarautomotive.model.Montadora;
import guinacar.guinacarautomotive.model.OpcaoVeiculo;
import guinacar.guinacarautomotive.model.Produto;
import guinacar.guinacarautomotive.model.ProdutoSpec;
import guinacar.guinacarautomotive.model.Promocao;
import guinacar.guinacarautomotive.repository.CategoriaRepository;
import guinacar.guinacarautomotive.repository.FornecedorRepository;
import guinacar.guinacarautomotive.repository.HistoricoVisualizacaoRepository;
import guinacar.guinacarautomotive.repository.ModeloVeiculoRepository;
import guinacar.guinacarautomotive.repository.MontadoraRepository;
import guinacar.guinacarautomotive.repository.OpcaoVeiculoRepository;
import guinacar.guinacarautomotive.repository.ProdutoRepository;
import guinacar.guinacarautomotive.repository.PromocaoRepository;
import guinacar.guinacarautomotive.repository.spec.ProdutoSpecifications;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.text.Normalizer;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
public class ProdutoService {

    private final ProdutoRepository produtoRepository;
    private final CategoriaRepository categoriaRepository;
    private final ModeloVeiculoRepository modeloVeiculoRepository;
    private final MontadoraRepository montadoraRepository;
    private final OpcaoVeiculoRepository opcaoVeiculoRepository;
    private final PromocaoService promocaoService;
    private final PromocaoRepository promocaoRepository;
    private final NotificacaoService notificacaoService;
    private final HistoricoVisualizacaoRepository historicoVisualizacaoRepository;
    private final FornecedorRepository fornecedorRepository;
    private final FiscalValidationService fiscalValidationService;

    public ProdutoService(ProdutoRepository produtoRepository,
            CategoriaRepository categoriaRepository,
            ModeloVeiculoRepository modeloVeiculoRepository,
            MontadoraRepository montadoraRepository,
            OpcaoVeiculoRepository opcaoVeiculoRepository,
            PromocaoService promocaoService,
            PromocaoRepository promocaoRepository,
            NotificacaoService notificacaoService,
            HistoricoVisualizacaoRepository historicoVisualizacaoRepository,
            FornecedorRepository fornecedorRepository,
            FiscalValidationService fiscalValidationService) {
        this.produtoRepository = produtoRepository;
        this.categoriaRepository = categoriaRepository;
        this.modeloVeiculoRepository = modeloVeiculoRepository;
        this.montadoraRepository = montadoraRepository;
        this.opcaoVeiculoRepository = opcaoVeiculoRepository;
        this.promocaoService = promocaoService;
        this.promocaoRepository = promocaoRepository;
        this.notificacaoService = notificacaoService;
        this.historicoVisualizacaoRepository = historicoVisualizacaoRepository;
        this.fornecedorRepository = fornecedorRepository;
        this.fiscalValidationService = fiscalValidationService;
    }

    @Transactional
    public ProdutoDTO criar(ProdutoRequest request) {
        String slug = normalizarSlug(request.slug(), request.name());
        if (produtoRepository.existsBySlug(slug)) {
            throw new RegraNegocioException("Já existe um produto com o slug '" + slug + "'");
        }

        Categoria categoria = categoriaRepository.findById(request.categoryId())
                .orElseThrow(() -> new RecursoNaoEncontradoException(
                        "Categoria não encontrada: id " + request.categoryId()));

        Produto produto = new Produto();
        aplicarDados(produto, request, slug, categoria);

        Produto salvo = produtoRepository.save(produto);
        if (salvo.isActive()) {
            notificacaoService.notificarNovoProdutoParaInteressados(salvo);
        }
        return toDTO(salvo);
    }

    @Transactional
    public ProdutoDTO atualizar(Long id, ProdutoRequest request) {
        Produto produto = produtoRepository.findById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Produto não encontrado: id " + id));

        String slug = normalizarSlug(request.slug(), request.name());
        if (produtoRepository.existsBySlugAndIdNot(slug, id)) {
            throw new RegraNegocioException("Já existe outro produto com o slug '" + slug + "'");
        }

        Categoria categoria = categoriaRepository.findById(request.categoryId())
                .orElseThrow(() -> new RecursoNaoEncontradoException(
                        "Categoria não encontrada: id " + request.categoryId()));

        aplicarDados(produto, request, slug, categoria);
        return toDTO(produtoRepository.save(produto));
    }

    @Transactional
    public ProdutoDTO alterarStatus(Long id, boolean ativo) {
        Produto produto = produtoRepository.findById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Produto não encontrado: id " + id));
        produto.setActive(ativo);
        return toDTO(produtoRepository.save(produto));
    }

    @Transactional
    public ProdutoDTO atualizarEstoque(Long id, int estoque) {
        if (estoque < 0) {
            throw new RegraNegocioException("O estoque não pode ser negativo");
        }
        Produto produto = produtoRepository.findById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Produto não encontrado: id " + id));
        produto.setStock(estoque);
        return toDTO(produtoRepository.save(produto));
    }

    @Transactional
    public void remover(Long id) {
        Produto produto = produtoRepository.findById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Produto não encontrado: id " + id));
        List<Promocao> promocoesVinculadas = promocaoRepository.findByProdutosId(id);
        for (Promocao promo : promocoesVinculadas) {
            promo.getProdutos().removeIf(p -> p.getId().equals(id));
            promocaoRepository.save(promo);
        }
        historicoVisualizacaoRepository.deleteByProdutoId(id);
        produtoRepository.delete(produto);
    }

    @Transactional(readOnly = true)
    public ProdutoDTO buscarPorSlug(String slug) {
        Produto produto = produtoRepository.findBySlug(slug)
                .filter(Produto::isActive)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Produto não encontrado: " + slug));
        Map<Long, PromocaoService.PromocaoAplicada> promosAtivas = promocaoService.resolverPromocoesAtivas();
        Map<Long, PromocaoService.PromocaoAplicada> promosClube = promocaoService.isUsuarioAutenticado()
                ? Map.of()
                : promocaoService.resolverPromocoesClubeVigentes();
        return toDTO(produto, promosAtivas, promosClube);
    }

    /** Lista produtos ativos para a vitrine pública. */
    @Transactional(readOnly = true)
    public PageResponse<ProdutoDTO> listar(String busca, Long categoriaId, String montadora,
            int page, int size, String ordenar) {
        Specification<Produto> spec = ProdutoSpecifications.ativos();

        if (busca != null && !busca.isBlank()) {
            spec = spec.and(ProdutoSpecifications.comBusca(busca));
        }
        if (categoriaId != null) {
            spec = spec.and(ProdutoSpecifications.comCategoria(categoriaId));
        }
        if (montadora != null && !montadora.isBlank()) {
            spec = spec.and(ProdutoSpecifications.comMontadora(montadora));
        }

        Sort sort = switch (ordenar == null ? "" : ordenar) {
            case "menor-preco" -> Sort.by("price").ascending();
            case "maior-preco" -> Sort.by("price").descending();
            default -> Sort.by("criadoEm").descending();
        };

        int paginaSegura = Math.max(page, 0);
        int tamanhoSeguro = Math.min(Math.max(size, 1), 100);
        Pageable pageable = PageRequest.of(paginaSegura, tamanhoSeguro, sort);

        Page<Produto> resultado = produtoRepository.findAll(spec, pageable);
        Map<Long, PromocaoService.PromocaoAplicada> promosAtivas = promocaoService.resolverPromocoesAtivas();
        Map<Long, PromocaoService.PromocaoAplicada> promosClube = promocaoService.isUsuarioAutenticado()
                ? Map.of()
                : promocaoService.resolverPromocoesClubeVigentes();
        List<ProdutoDTO> conteudo = resultado.getContent().stream()
                .map(p -> toDTO(p, promosAtivas, promosClube))
                .toList();

        return new PageResponse<>(conteudo, resultado.getNumber(), resultado.getSize(),
                resultado.getTotalElements(), resultado.getTotalPages());
    }

    /**
     * Lista todos os produtos (ativos e inativos) para a Central do Administrador.
     */
    @Transactional(readOnly = true)
    public PageResponse<ProdutoDTO> listarAdmin(String busca, Long categoriaId, Boolean ativo,
            Boolean estoqueBaixo, int page, int size) {
        Specification<Produto> spec = (root, query, cb) -> cb.conjunction();

        if (busca != null && !busca.isBlank()) {
            spec = spec.and(ProdutoSpecifications.comBusca(busca));
        }
        if (categoriaId != null) {
            spec = spec.and(ProdutoSpecifications.comCategoria(categoriaId));
        }
        if (ativo != null) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("active"), ativo));
        }
        if (Boolean.TRUE.equals(estoqueBaixo)) {
            spec = spec.and((root, query, cb) -> cb.lessThanOrEqualTo(root.get("stock"), 5));
        }

        int paginaSegura = Math.max(page, 0);
        int tamanhoSeguro = Math.min(Math.max(size, 1), 100);
        Pageable pageable = PageRequest.of(paginaSegura, tamanhoSeguro, Sort.by("criadoEm").descending());

        Page<Produto> resultado = produtoRepository.findAll(spec, pageable);
        Map<Long, PromocaoService.PromocaoAplicada> promosAtivas = promocaoService.resolverPromocoesAtivas();
        Map<Long, PromocaoService.PromocaoAplicada> promosClube = promocaoService.isUsuarioAutenticado()
                ? Map.of()
                : promocaoService.resolverPromocoesClubeVigentes();
        List<ProdutoDTO> conteudo = resultado.getContent().stream()
                .map(p -> toDTO(p, promosAtivas, promosClube))
                .toList();

        return new PageResponse<>(conteudo, resultado.getNumber(), resultado.getSize(),
                resultado.getTotalElements(), resultado.getTotalPages());
    }

    @Transactional(readOnly = true)
    public List<CategoriaResumoDTO> listarCategorias() {
        return categoriaRepository.findAll(Sort.by("name").ascending())
                .stream()
                .map(c -> new CategoriaResumoDTO(c.getId(), c.getSlug(), c.getName()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<MontadoraComModelosDTO> listarMontadorasComModelos() {
        return montadoraRepository.findAll(Sort.by("name").ascending())
                .stream()
                .map(m -> new MontadoraComModelosDTO(
                        m.getId(),
                        m.getSlug(),
                        m.getName(),
                        modeloVeiculoRepository.findByMontadoraId(m.getId())
                                .stream()
                                .sorted((a, b) -> a.getNome().compareToIgnoreCase(b.getNome()))
                                .map(mod -> new MontadoraComModelosDTO.ModeloResumoDTO(mod.getId(), mod.getNome()))
                                .toList()))
                .toList();
    }

    @Transactional
    public MontadoraComModelosDTO criarMontadora(String nomeMontadora) {
        if (nomeMontadora == null || nomeMontadora.trim().length() < 2) {
            throw new RegraNegocioException("Informe o nome da montadora");
        }
        String limpo = nomeMontadora.trim();
        if (montadoraRepository.existsByNameIgnoreCase(limpo)) {
            throw new RegraNegocioException("A montadora '" + limpo + "' já está cadastrada");
        }
        String slug = normalizarSlug(null, limpo);
        if (montadoraRepository.existsBySlug(slug)) {
            throw new RegraNegocioException("Já existe uma montadora cadastrada com esse nome");
        }
        Montadora nova = new Montadora();
        nova.setName(limpo);
        nova.setSlug(slug);
        Montadora salva = montadoraRepository.save(nova);
        return new MontadoraComModelosDTO(salva.getId(), salva.getSlug(), salva.getName(), List.of());
    }

    @Transactional(readOnly = true)
    public OpcoesAplicacaoDTO listarOpcoesAplicacao() {
        List<String> motorizacoes = opcaoVeiculoRepository
                .findByTipoOrderByValorAsc(OpcaoVeiculo.TIPO_MOTORIZACAO)
                .stream()
                .map(OpcaoVeiculo::getValor)
                .toList();
        List<String> versoes = opcaoVeiculoRepository
                .findByTipoOrderByValorAsc(OpcaoVeiculo.TIPO_VERSAO)
                .stream()
                .map(OpcaoVeiculo::getValor)
                .toList();
        List<String> sistemas = opcaoVeiculoRepository
                .findByTipoOrderByValorAsc(OpcaoVeiculo.TIPO_SISTEMA)
                .stream()
                .map(OpcaoVeiculo::getValor)
                .toList();
        return new OpcoesAplicacaoDTO(motorizacoes, versoes, sistemas);
    }

    @Transactional
    public String criarOpcaoAplicacao(String tipoRaw, String valorRaw) {
        if (tipoRaw == null || tipoRaw.isBlank()) {
            throw new RegraNegocioException("Tipo de opção inválido");
        }
        String tipo = tipoRaw.trim().toUpperCase();
        if (!OpcaoVeiculo.TIPO_MOTORIZACAO.equals(tipo)
                && !OpcaoVeiculo.TIPO_VERSAO.equals(tipo)
                && !OpcaoVeiculo.TIPO_SISTEMA.equals(tipo)) {
            throw new RegraNegocioException("Tipo de opção não suportado: " + tipo);
        }
        if (valorRaw == null || valorRaw.trim().length() < 2) {
            throw new RegraNegocioException("Informe um valor válido com pelo menos 2 caracteres");
        }
        String valor = valorRaw.trim();
        if (valor.length() > 120) {
            valor = valor.substring(0, 120);
        }
        if (opcaoVeiculoRepository.existsByTipoAndValorIgnoreCase(tipo, valor)) {
            throw new RegraNegocioException("Esta opção já está cadastrada: " + valor);
        }
        OpcaoVeiculo salva = opcaoVeiculoRepository.save(new OpcaoVeiculo(tipo, valor));
        return salva.getValor();
    }

    @Transactional
    public MontadoraComModelosDTO.ModeloResumoDTO criarModeloVeiculo(Long montadoraId, String nomeModelo) {
        if (nomeModelo == null || nomeModelo.trim().length() < 2) {
            throw new RegraNegocioException("Informe o nome do modelo do veículo");
        }
        Montadora montadora = montadoraRepository.findById(montadoraId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Montadora não encontrada"));
        String limpo = nomeModelo.trim();
        boolean jaExiste = modeloVeiculoRepository.findByMontadoraId(montadoraId)
                .stream()
                .anyMatch(m -> m.getNome().equalsIgnoreCase(limpo));
        if (jaExiste) {
            throw new RegraNegocioException("Este modelo já está cadastrado para " + montadora.getName());
        }
        ModeloVeiculo novo = new ModeloVeiculo();
        novo.setMontadora(montadora);
        novo.setNome(limpo);
        ModeloVeiculo salvo = modeloVeiculoRepository.save(novo);
        return new MontadoraComModelosDTO.ModeloResumoDTO(salvo.getId(), salvo.getNome());
    }

    @Transactional
    public Map<String, Object> preencherFotosFaltantes() {
        List<Produto> todos = produtoRepository.findAll();
        int atualizados = 0;
        for (Produto p : todos) {
            boolean semCapa = p.getImage() == null || p.getImage().isBlank();
            boolean semGaleria = p.getImages() == null || p.getImages().isEmpty();
            if (semCapa && semGaleria) {
                String catSlug = p.getCategory() != null ? p.getCategory().getSlug() : null;
                String url = CatalogoImagemReferencia.sugerir(p.getName(), p.getNcm(), catSlug).url();
                p.setImage(url);
                p.getImages().add(url);
                produtoRepository.save(p);
                atualizados++;
            }
        }
        String msg = atualizados > 0
                ? atualizados + " produto(s) sem foto receberam automaticamente uma imagem de capa de referência!"
                : "Todos os produtos cadastrados já possuem imagem de capa.";
        return Map.of(
                "atualizados", atualizados,
                "totalAvaliados", todos.size(),
                "mensagem", msg
        );
    }

    private void aplicarDados(Produto produto, ProdutoRequest request, String slug, Categoria categoria) {
        produto.setSlug(slug);
        produto.setName(request.name().trim());
        produto.setManufacturer(request.manufacturer().trim());
        String skuLimpo = limparOpcional(request.sku(), 60);
        if (skuLimpo != null) {
            skuLimpo = skuLimpo.toUpperCase();
            boolean duplicado = produto.getId() == null
                    ? produtoRepository.existsBySkuIgnoreCase(skuLimpo)
                    : produtoRepository.existsBySkuIgnoreCaseAndIdNot(skuLimpo, produto.getId());
            if (duplicado) {
                throw new RegraNegocioException("Já existe outro produto cadastrado com o SKU '" + skuLimpo + "'");
            }
        }
        produto.setSku(skuLimpo);
        produto.setCodigoBarras(limparOpcional(request.codigoBarras(), 32));
        produto.setNcm(limparOpcional(request.ncm(), 10));
        produto.setCest(limparOpcional(request.cest(), 10));
        produto.setCfop(limparOpcional(request.cfop(), 6));
        produto.setCsosn(limparOpcional(request.csosn(), 6));
        produto.setOrigem(limparOpcional(request.origem(), 2));
        produto.setUnidadeComercial(limparOpcional(request.unidadeComercial(), 10));
        fiscalValidationService.sanitizarEValidarProdutoParaCadastro(produto, categoria != null ? categoria.getSlug() : "");
        produto.setPrecoCusto(request.precoCusto());
        produto.setLocalizacaoEstoque(limparOpcional(request.localizacaoEstoque(), 80));
        produto.setDescription(request.description());
        produto.setPrice(request.price());
        produto.setStock(request.stock());
        produto.setPesoKg(request.pesoKg() != null ? request.pesoKg() : new BigDecimal("1.000"));
        produto.setAlturaCm(request.alturaCm() != null ? request.alturaCm() : 15);
        produto.setLarguraCm(request.larguraCm() != null ? request.larguraCm() : 20);
        produto.setComprimentoCm(request.comprimentoCm() != null ? request.comprimentoCm() : 25);
        produto.setActive(request.active() == null || request.active());

        List<String> galeria = new ArrayList<>();
        if (request.images() != null) {
            for (String url : request.images()) {
                if (url != null && !url.isBlank() && !galeria.contains(url.trim())) {
                    galeria.add(url.trim());
                }
            }
        }
        String capa = !galeria.isEmpty()
                ? galeria.get(0)
                : (request.image() != null && !request.image().isBlank() ? request.image().trim() : null);
        // Em novos cadastros sem foto manual, atribui automaticamente capa de referência pelo tipo da peça
        if (capa == null && produto.getId() == null) {
            capa = CatalogoImagemReferencia.sugerir(
                    produto.getName(),
                    produto.getNcm(),
                    categoria != null ? categoria.getSlug() : null
            ).url();
        }
        if (capa != null && galeria.isEmpty()) {
            galeria.add(capa);
        }
        produto.setImage(capa);
        produto.getImages().clear();
        produto.getImages().addAll(galeria);
        produto.setCategory(categoria);
        if (request.fornecedorId() != null) {
            Fornecedor fornecedor = fornecedorRepository.findById(request.fornecedorId())
                    .orElseThrow(() -> new RecursoNaoEncontradoException(
                            "Fornecedor não encontrado: id " + request.fornecedorId()));
            produto.setFornecedor(fornecedor);
        } else {
            produto.setFornecedor(null);
        }

        List<ProdutoSpec> novasSpecs = new ArrayList<>();
        if (request.specs() != null) {
            for (ProdutoSpecDTO s : request.specs()) {
                if (s != null && s.label() != null && !s.label().isBlank()
                        && s.value() != null && !s.value().isBlank()) {
                    novasSpecs.add(new ProdutoSpec(s.label().trim(), s.value().trim()));
                }
            }
        }
        produto.getSpecs().clear();
        produto.getSpecs().addAll(novasSpecs);

        if (request.compatibilidades() != null) {
            produto.limparCompatibilidades();
            for (CompatibilidadeRequest c : request.compatibilidades()) {
                if (c == null || c.modeloId() == null || c.anoInicio() == null)
                    continue;
                if (c.anoFim() != null && c.anoFim() < c.anoInicio()) {
                    throw new RegraNegocioException("O ano final não pode ser menor que o ano inicial na aplicação");
                }
                ModeloVeiculo modelo = modeloVeiculoRepository.findById(c.modeloId())
                        .orElseThrow(() -> new RecursoNaoEncontradoException(
                                "Modelo de veículo não encontrado: id " + c.modeloId()));

                Compatibilidade compatibilidade = new Compatibilidade();
                compatibilidade.setModelo(modelo);
                compatibilidade.setAnoInicio(c.anoInicio());
                compatibilidade.setAnoFim(c.anoFim());
                compatibilidade.setMotorizacao(limparOpcional(c.motorizacao(), 120));
                compatibilidade.setVersao(limparOpcional(c.versao(), 120));
                compatibilidade.setObservacoesTecnicas(limparOpcional(c.observacoesTecnicas(), 250));
                produto.adicionarCompatibilidade(compatibilidade);
            }
        }
    }

    private String limparOpcional(String valor, int maxLen) {
        if (valor == null || valor.isBlank()) {
            return null;
        }
        String limpo = valor.trim();
        return limpo.length() > maxLen ? limpo.substring(0, maxLen) : limpo;
    }

    private String normalizarSlug(String slugInformado, String nome) {
        String base = (slugInformado != null && !slugInformado.isBlank()) ? slugInformado : nome;
        String semAcento = Normalizer.normalize(base.trim().toLowerCase(), Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "");
        return semAcento.replaceAll("[^a-z0-9]+", "-").replaceAll("^-|-$", "");
    }

    private ProdutoDTO toDTO(Produto p) {
        return toDTO(p, promocaoService.resolverPromocoesAtivas(), Map.of());
    }

    private ProdutoDTO toDTO(Produto p,
                             Map<Long, PromocaoService.PromocaoAplicada> promosAtivas,
                             Map<Long, PromocaoService.PromocaoAplicada> promosClube) {
        CategoriaResumoDTO categoriaDTO = new CategoriaResumoDTO(
                p.getCategory().getId(), p.getCategory().getSlug(), p.getCategory().getName());

        FornecedorResumoDTO fornecedorDTO = p.getFornecedor() != null
                ? new FornecedorResumoDTO(
                        p.getFornecedor().getId(),
                        p.getFornecedor().getNomeExibicao(),
                        p.getFornecedor().getCnpj(),
                        p.getFornecedor().getTelefone())
                : null;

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
        PromocaoService.PromocaoAplicada clubePromo = promosClube != null ? promosClube.get(p.getId()) : null;
        BigDecimal precoFinal = promo != null ? promo.precoFinal() : p.getPrice();
        BigDecimal precoOriginal = promo != null ? promo.precoOriginal() : p.getPrice();
        Integer descontoPercentual = promo != null ? promo.descontoPercentual() : null;
        String promoBadge = promo != null ? promo.badge() : null;
        String promoName = promo != null ? promo.nome() : null;
        LocalDateTime promoEndsAt = promo != null ? promo.terminaEm() : null;
        boolean promoClubeExclusiva = promo != null && promo.exclusivaClube();
        BigDecimal clubePrice = (clubePromo != null && clubePromo.precoFinal().compareTo(precoFinal) < 0)
                ? clubePromo.precoFinal()
                : null;
        Integer clubeDiscountPercent = clubePrice != null ? clubePromo.descontoPercentual() : null;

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
                promoClubeExclusiva, clubePrice, clubeDiscountPercent,
                p.getStock(),
                p.getPesoKg() != null ? p.getPesoKg() : new BigDecimal("1.000"),
                p.getAlturaCm() != null ? p.getAlturaCm() : 15,
                p.getLarguraCm() != null ? p.getLarguraCm() : 20,
                p.getComprimentoCm() != null ? p.getComprimentoCm() : 25,
                p.isActive(), p.getImage(), imagensDTO,
                categoriaDTO, fornecedorDTO, specsDTO, compatDTO, p.getCriadoEm());
    }
}
