package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.dto.produto.ProdutoAssistenteDTOs.AssistenteCompatibilidadeSugestao;
import guinacar.guinacarautomotive.dto.produto.ProdutoAssistenteDTOs.AssistenteProdutoRequest;
import guinacar.guinacarautomotive.dto.produto.ProdutoAssistenteDTOs.AssistenteProdutoResponse;
import guinacar.guinacarautomotive.dto.produto.ProdutoAssistenteDTOs.NfeConfirmarItemRequest;
import guinacar.guinacarautomotive.dto.produto.ProdutoAssistenteDTOs.NfeConfirmarRequest;
import guinacar.guinacarautomotive.dto.produto.ProdutoAssistenteDTOs.NfeFornecedorPreview;
import guinacar.guinacarautomotive.dto.produto.ProdutoAssistenteDTOs.NfeImportacaoResultadoResponse;
import guinacar.guinacarautomotive.dto.produto.ProdutoAssistenteDTOs.NfeItemPreview;
import guinacar.guinacarautomotive.dto.produto.ProdutoAssistenteDTOs.NfePreviewResponse;
import guinacar.guinacarautomotive.exception.RegraNegocioException;
import guinacar.guinacarautomotive.model.Categoria;
import guinacar.guinacarautomotive.model.Compatibilidade;
import guinacar.guinacarautomotive.model.Fornecedor;
import guinacar.guinacarautomotive.model.ModeloVeiculo;
import guinacar.guinacarautomotive.model.Produto;
import guinacar.guinacarautomotive.model.ProdutoSpec;
import guinacar.guinacarautomotive.repository.CategoriaRepository;
import guinacar.guinacarautomotive.repository.FornecedorRepository;
import guinacar.guinacarautomotive.repository.ModeloVeiculoRepository;
import guinacar.guinacarautomotive.repository.ProdutoRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.Node;
import org.w3c.dom.NodeList;

import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilder;
import javax.xml.parsers.DocumentBuilderFactory;
import java.io.InputStream;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;

@Service
public class NfeImportService {

    private static final Logger log = LoggerFactory.getLogger(NfeImportService.class);
    private static final long MAX_XML_SIZE_BYTES = 5L * 1024 * 1024; // 5 MB máximo
    private static final Set<String> CFOPS_ST = Set.of("5401", "5402", "5403", "5405", "6401", "6402", "6403", "6404");
    private static final Set<String> CSTS_ST = Set.of("10", "30", "60", "70", "500");
    private static final BigDecimal DEFAULT_MARKUP = new BigDecimal("60"); // +60% sobre custo por padrao

    private final ProdutoRepository produtoRepository;
    private final CategoriaRepository categoriaRepository;
    private final FornecedorRepository fornecedorRepository;
    private final ModeloVeiculoRepository modeloVeiculoRepository;
    private final ProdutoAssistenteService assistenteService;

    public NfeImportService(
            ProdutoRepository produtoRepository,
            CategoriaRepository categoriaRepository,
            FornecedorRepository fornecedorRepository,
            ModeloVeiculoRepository modeloVeiculoRepository,
            ProdutoAssistenteService assistenteService
    ) {
        this.produtoRepository = produtoRepository;
        this.categoriaRepository = categoriaRepository;
        this.fornecedorRepository = fornecedorRepository;
        this.modeloVeiculoRepository = modeloVeiculoRepository;
        this.assistenteService = assistenteService;
    }

    @Transactional(readOnly = true)
    public NfePreviewResponse lerXmlNfe(MultipartFile file, BigDecimal markupPercentual) {
        if (file == null || file.isEmpty()) {
            throw new RegraNegocioException("Envie um arquivo XML de NF-e válido.");
        }
        if (file.getSize() > MAX_XML_SIZE_BYTES) {
            throw new RegraNegocioException("O arquivo XML excede o tamanho máximo permitido (5 MB).");
        }
        String originalName = file.getOriginalFilename() != null ? file.getOriginalFilename().toLowerCase(Locale.ROOT) : "";
        if (!originalName.endsWith(".xml")) {
            throw new RegraNegocioException("O arquivo selecionado deve estar no formato .xml (NF-e do fornecedor).");
        }

        BigDecimal markup = (markupPercentual != null && markupPercentual.compareTo(BigDecimal.ZERO) >= 0)
                ? markupPercentual
                : DEFAULT_MARKUP;

        Document doc = parseXmlSeguro(file);
        Element infNFe = firstElement(doc, "infNFe");
        if (infNFe == null) {
            throw new RegraNegocioException("XML inválido: bloco <infNFe> não encontrado. Certifique-se de enviar o XML oficial da NF-e.");
        }

        String idAttr = infNFe.getAttribute("Id");
        String chave = idAttr != null ? idAttr.replaceFirst("^NFe", "").replaceAll("\\D", "") : "";

        Element ide = firstChild(infNFe, "ide");
        String numeroNota = textOf(ide, "nNF");
        String serieNota = textOf(ide, "serie");
        String dataEmissao = firstNonBlank(textOf(ide, "dhEmi"), textOf(ide, "dEmi"));

        Element icmsTot = firstElement(infNFe, "ICMSTot");
        BigDecimal valorTotalNota = parseBigDecimal(textOf(icmsTot, "vNF"), BigDecimal.ZERO);

        // Emitente (Fornecedor)
        Element emit = firstChild(infNFe, "emit");
        NfeFornecedorPreview fornecedorPreview = extrairFornecedor(emit);

        // Itens da NF-e (<det>)
        NodeList detNodes = infNFe.getElementsByTagNameNS("*", "det");
        if (detNodes.getLength() == 0) {
            throw new RegraNegocioException("Nenhum produto (<det>) encontrado neste XML de NF-e.");
        }

        List<NfeItemPreview> itens = new ArrayList<>();
        for (int i = 0; i < detNodes.getLength(); i++) {
            Element det = (Element) detNodes.item(i);
            Element prod = firstChild(det, "prod");
            if (prod == null) continue;

            int numItem = i + 1;
            try {
                String nAttr = det.getAttribute("nItem");
                if (nAttr != null && !nAttr.isBlank()) numItem = Integer.parseInt(nAttr.trim());
            } catch (NumberFormatException ignored) {}

            String sku = truncar(textOf(prod, "cProd"), 60);
            String eanRaw = textOf(prod, "cEAN");
            if (eanRaw.isBlank() || eanRaw.equalsIgnoreCase("SEM GTIN") || !eanRaw.matches("\\d{8,14}")) {
                eanRaw = "";
            }
            String nomeBruto = textOf(prod, "xProd");
            String ncm = limparDigitos(textOf(prod, "NCM"), 8);
            String cest = limparDigitos(textOf(prod, "CEST"), 7);
            String cfopEntrada = limparDigitos(textOf(prod, "CFOP"), 4);
            String uCom = truncar(firstNonBlank(textOf(prod, "uCom"), "UN").toUpperCase(Locale.ROOT), 10);

            BigDecimal qComBd = parseBigDecimal(textOf(prod, "qCom"), BigDecimal.ONE);
            int qtdComprada = Math.max(1, qComBd.setScale(0, RoundingMode.HALF_UP).intValue());
            BigDecimal precoCusto = parseBigDecimal(textOf(prod, "vUnCom"), BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);

            // Extrai origem e ST do bloco imposto/ICMS
            Element imposto = firstChild(det, "imposto");
            String origem = extrairTagRecursiva(imposto, "orig");
            if (origem.isBlank() || !origem.matches("[0-8]")) origem = "0";
            String cst = extrairTagRecursiva(imposto, "CST");
            String csosnEntrada = extrairTagRecursiva(imposto, "CSOSN");
            boolean temSt = CFOPS_ST.contains(cfopEntrada)
                    || CSTS_ST.contains(cst)
                    || CSTS_ST.contains(csosnEntrada)
                    || !extrairTagRecursiva(imposto, "vICMSST").isBlank();

            String cfopSaida = temSt ? "5405" : "5102";
            String csosnSaida = temSt ? "500" : "102";

            // Verifica se já existe produto cadastrado no estoque por EAN ou SKU
            Optional<Produto> existente = Optional.empty();
            if (!eanRaw.isBlank()) {
                existente = produtoRepository.findFirstByCodigoBarrasIgnoreCase(eanRaw);
            }
            if (existente.isEmpty() && !sku.isBlank()) {
                existente = produtoRepository.findFirstBySkuIgnoreCase(sku);
            }

            // Sugestão rápida local de categoria/fabricante/nome limpo
            AssistenteProdutoResponse sugLocal = assistenteService.sugerirSomenteLocal(
                    new AssistenteProdutoRequest(nomeBruto, null, sku, eanRaw, ncm, null)
            );

            BigDecimal fator = BigDecimal.ONE.add(markup.divide(new BigDecimal("100"), 4, RoundingMode.HALF_UP));
            BigDecimal precoVendaSugerido = precoCusto.compareTo(BigDecimal.ZERO) > 0
                    ? precoCusto.multiply(fator).setScale(2, RoundingMode.HALF_UP)
                    : BigDecimal.ZERO;

            if (existente.isPresent()) {
                Produto p = existente.get();
                itens.add(new NfeItemPreview(
                        numItem,
                        "ATUALIZAR_ESTOQUE",
                        p.getId(),
                        p.getName(),
                        p.getStock(),
                        !sku.isBlank() ? sku : p.getSku(),
                        !eanRaw.isBlank() ? eanRaw : p.getCodigoBarras(),
                        p.getName(),
                        p.getManufacturer(),
                        p.getCategory() != null ? p.getCategory().getId() : sugLocal.categoryId(),
                        p.getCategory() != null ? p.getCategory().getName() : sugLocal.categoryName(),
                        !ncm.isBlank() ? ncm : p.getNcm(),
                        !cest.isBlank() ? cest : p.getCest(),
                        cfopEntrada,
                        cfopSaida,
                        csosnSaida,
                        origem,
                        uCom,
                        qtdComprada,
                        precoCusto,
                        p.getPrice() != null ? p.getPrice() : precoVendaSugerido,
                        !isBlank(p.getImage()) ? p.getImage() : sugLocal.imagemSugerida()
                ));
            } else {
                itens.add(new NfeItemPreview(
                        numItem,
                        "CRIAR_NOVO",
                        null,
                        null,
                        0,
                        sku,
                        eanRaw,
                        sugLocal.name(),
                        sugLocal.manufacturer(),
                        sugLocal.categoryId(),
                        sugLocal.categoryName(),
                        !ncm.isBlank() ? ncm : sugLocal.ncm(),
                        !cest.isBlank() ? cest : sugLocal.cest(),
                        cfopEntrada,
                        cfopSaida,
                        csosnSaida,
                        origem,
                        uCom,
                        qtdComprada,
                        precoCusto,
                        precoVendaSugerido,
                        sugLocal.imagemSugerida()
                ));
            }
        }

        return new NfePreviewResponse(
                numeroNota,
                serieNota,
                chave,
                dataEmissao,
                valorTotalNota,
                fornecedorPreview,
                itens
        );
    }

    @Transactional
    public NfeImportacaoResultadoResponse confirmarImportacao(NfeConfirmarRequest request) {
        if (request == null || request.itens() == null || request.itens().isEmpty()) {
            throw new RegraNegocioException("Nenhum item informado para importação.");
        }

        Fornecedor fornecedor = resolverOuCriarFornecedor(request.fornecedor(), request.criarFornecedorSeNaoExistir());
        List<Categoria> todasCategorias = categoriaRepository.findAll();
        if (todasCategorias.isEmpty()) {
            throw new RegraNegocioException("Cadastre ao menos uma categoria antes de importar produtos.");
        }
        Categoria categoriaFallback = todasCategorias.get(0);

        int criados = 0;
        int atualizados = 0;
        int ignorados = 0;
        boolean autoFoto = request.preencherFotoAutomatica() == null || Boolean.TRUE.equals(request.preencherFotoAutomatica());

        for (NfeConfirmarItemRequest item : request.itens()) {
            if (item == null || !item.selecionado()) {
                ignorados++;
                continue;
            }

            if ("ATUALIZAR_ESTOQUE".equalsIgnoreCase(item.acao()) && item.produtoExistenteId() != null) {
                Produto p = produtoRepository.findById(item.produtoExistenteId()).orElse(null);
                if (p == null) {
                    ignorados++;
                    continue;
                }
                int atual = p.getStock() != null ? p.getStock() : 0;
                p.setStock(atual + Math.max(0, item.quantidadeEntrada()));
                if (item.atualizarDadosFiscaisECusto()) {
                    if (item.precoCusto() != null && item.precoCusto().compareTo(BigDecimal.ZERO) > 0) {
                        p.setPrecoCusto(item.precoCusto().setScale(2, RoundingMode.HALF_UP));
                    }
                    if (item.precoVenda() != null && item.precoVenda().compareTo(BigDecimal.ZERO) > 0) {
                        p.setPrice(item.precoVenda().setScale(2, RoundingMode.HALF_UP));
                    }
                    if (!isBlank(item.ncm())) p.setNcm(limparDigitos(item.ncm(), 8));
                    if (!isBlank(item.cest())) p.setCest(limparDigitos(item.cest(), 7));
                    if (!isBlank(item.cfop())) p.setCfop(limparDigitos(item.cfop(), 4));
                    if (!isBlank(item.csosn())) p.setCsosn(limparDigitos(item.csosn(), 4));
                    if (!isBlank(item.origem())) p.setOrigem(limparDigitos(item.origem(), 1));
                    if (!isBlank(item.unidadeComercial())) p.setUnidadeComercial(truncar(item.unidadeComercial().trim().toUpperCase(Locale.ROOT), 10));
                    if (!isBlank(item.codigoBarras()) && isBlank(p.getCodigoBarras())) p.setCodigoBarras(truncar(item.codigoBarras().trim(), 40));
                    if (fornecedor != null && p.getFornecedor() == null) p.setFornecedor(fornecedor);
                }
                if (!isBlank(item.localizacaoEstoque())) {
                    p.setLocalizacaoEstoque(truncar(item.localizacaoEstoque().trim(), 80));
                }
                if (autoFoto && isBlank(p.getImage()) && (p.getImages() == null || p.getImages().isEmpty())) {
                    String imgRef = !isBlank(item.imagemUrl())
                            ? truncar(item.imagemUrl().trim(), 500)
                            : CatalogoImagemReferencia.sugerir(
                                    p.getName(),
                                    p.getNcm(),
                                    p.getCategory() != null ? p.getCategory().getSlug() : null
                            ).url();
                    p.setImage(imgRef);
                    p.getImages().clear();
                    p.getImages().add(imgRef);
                }
                produtoRepository.save(p);
                atualizados++;
            } else {
                // CRIAR_NOVO
                String nome = firstNonBlank(item.name(), "Peça Automotiva");
                BigDecimal precoVenda = (item.precoVenda() != null && item.precoVenda().compareTo(BigDecimal.ZERO) > 0)
                        ? item.precoVenda().setScale(2, RoundingMode.HALF_UP)
                        : (item.precoCusto() != null && item.precoCusto().compareTo(BigDecimal.ZERO) > 0
                                ? item.precoCusto().multiply(new BigDecimal("1.60")).setScale(2, RoundingMode.HALF_UP)
                                : new BigDecimal("1.00"));

                Categoria cat = categoriaFallback;
                if (item.categoryId() != null) {
                    cat = todasCategorias.stream()
                            .filter(c -> item.categoryId().equals(c.getId()))
                            .findFirst()
                            .orElse(categoriaFallback);
                }

                AssistenteProdutoResponse enriq = request.enriquecerNovosComAssistente()
                        ? assistenteService.sugerirSomenteLocal(new AssistenteProdutoRequest(
                                nome, item.manufacturer(), item.sku(), item.codigoBarras(), item.ncm(), null))
                        : null;

                Produto novo = new Produto();
                novo.setSlug(gerarSlugUnico(nome));
                novo.setName(truncar(nome, 150));
                novo.setManufacturer(truncar(firstNonBlank(item.manufacturer(), enriq != null ? enriq.manufacturer() : "Original"), 100));
                novo.setSku(!isBlank(item.sku()) ? truncar(item.sku().trim(), 60) : null);
                novo.setCodigoBarras(!isBlank(item.codigoBarras()) ? truncar(item.codigoBarras().trim(), 40) : null);
                novo.setNcm(!isBlank(item.ncm()) ? limparDigitos(item.ncm(), 8) : (enriq != null ? enriq.ncm() : "87089990"));
                novo.setCest(!isBlank(item.cest()) ? limparDigitos(item.cest(), 7) : (enriq != null && !isBlank(enriq.cest()) ? enriq.cest() : null));
                novo.setCfop(!isBlank(item.cfop()) ? limparDigitos(item.cfop(), 4) : "5102");
                novo.setCsosn(!isBlank(item.csosn()) ? limparDigitos(item.csosn(), 4) : "102");
                novo.setOrigem(!isBlank(item.origem()) ? limparDigitos(item.origem(), 1) : "0");
                novo.setUnidadeComercial(!isBlank(item.unidadeComercial()) ? truncar(item.unidadeComercial().trim().toUpperCase(Locale.ROOT), 10) : "UN");
                novo.setPrecoCusto(item.precoCusto() != null && item.precoCusto().compareTo(BigDecimal.ZERO) >= 0
                        ? item.precoCusto().setScale(2, RoundingMode.HALF_UP)
                        : null);
                novo.setLocalizacaoEstoque(!isBlank(item.localizacaoEstoque()) ? truncar(item.localizacaoEstoque().trim(), 80) : null);
                novo.setPrice(precoVenda);
                novo.setStock(Math.max(0, item.quantidadeEntrada()));
                novo.setActive(true);
                novo.setCategory(cat);
                novo.setFornecedor(fornecedor);

                if (enriq != null) {
                    novo.setDescription(enriq.description());
                    novo.setPesoKg(enriq.pesoKg());
                    novo.setAlturaCm(enriq.alturaCm());
                    novo.setLarguraCm(enriq.larguraCm());
                    novo.setComprimentoCm(enriq.comprimentoCm());
                    if (enriq.specs() != null && !enriq.specs().isEmpty()) {
                        novo.setSpecs(enriq.specs().stream()
                                .map(s -> new ProdutoSpec(s.label(), s.value()))
                                .toList());
                    }
                    if (enriq.compatibilidades() != null) {
                        for (AssistenteCompatibilidadeSugestao cs : enriq.compatibilidades()) {
                            if (cs.modeloId() == null) continue;
                            ModeloVeiculo mod = modeloVeiculoRepository.findById(cs.modeloId()).orElse(null);
                            if (mod == null) continue;
                            Compatibilidade comp = new Compatibilidade();
                            comp.setModelo(mod);
                            comp.setAnoInicio(cs.anoInicio() != null ? cs.anoInicio() : 2015);
                            comp.setAnoFim(cs.anoFim());
                            comp.setMotorizacao(!isBlank(cs.motorizacao()) ? cs.motorizacao() : null);
                            comp.setVersao(!isBlank(cs.versao()) ? cs.versao() : null);
                            novo.adicionarCompatibilidade(comp);
                        }
                    }
                } else {
                    novo.setDescription(nome + " — importado via NF-e de entrada.");
                }

                if (autoFoto) {
                    String imgCapa = !isBlank(item.imagemUrl())
                            ? truncar(item.imagemUrl().trim(), 500)
                            : (enriq != null && !isBlank(enriq.imagemSugerida())
                                    ? enriq.imagemSugerida()
                                    : CatalogoImagemReferencia.sugerir(nome, novo.getNcm(), cat.getSlug()).url());
                    novo.setImage(imgCapa);
                    novo.getImages().clear();
                    novo.getImages().add(imgCapa);
                }

                produtoRepository.save(novo);
                criados++;
            }
        }

        String msg = String.format("Importação concluída: %d produto(s) criado(s) e %d atualizado(s) no estoque!", criados, atualizados);
        return new NfeImportacaoResultadoResponse(
                criados,
                atualizados,
                ignorados,
                fornecedor != null ? fornecedor.getId() : null,
                fornecedor != null ? fornecedor.getNomeExibicao() : null,
                msg
        );
    }

    private NfeFornecedorPreview extrairFornecedor(Element emit) {
        if (emit == null) return null;
        String cnpjDig = limparDigitos(textOf(emit, "CNPJ"), 14);
        String cnpjFmt = formatarCnpj(cnpjDig);
        String razao = truncar(textOf(emit, "xNome"), 160);
        String fantasia = truncar(textOf(emit, "xFant"), 160);
        String ie = truncar(textOf(emit, "IE"), 30);

        Element ender = firstChild(emit, "enderEmit");
        String fone = truncar(textOf(ender, "fone"), 30);
        String cidade = truncar(textOf(ender, "xMun"), 100);
        String uf = truncar(textOf(ender, "UF").toUpperCase(Locale.ROOT), 2);
        String logradouro = textOf(ender, "xLgr");
        String nro = textOf(ender, "nro");
        String bairro = textOf(ender, "xBairro");
        String endereco = truncar(String.join(", ", List.of(logradouro, nro, bairro).stream().filter(s -> !s.isBlank()).toList()), 240);

        Long existenteId = null;
        if (!cnpjDig.isBlank()) {
            existenteId = fornecedorRepository.findByCnpj(cnpjDig)
                    .or(() -> fornecedorRepository.findByCnpj(cnpjFmt))
                    .map(Fornecedor::getId)
                    .orElse(null);
        }

        return new NfeFornecedorPreview(existenteId, razao, fantasia, cnpjDig, ie, fone, cidade, uf, endereco);
    }

    private Fornecedor resolverOuCriarFornecedor(NfeFornecedorPreview prev, boolean criarSeNaoExistir) {
        if (prev == null) return null;
        if (prev.fornecedorExistenteId() != null) {
            return fornecedorRepository.findById(prev.fornecedorExistenteId()).orElse(null);
        }
        String cnpjDig = limparDigitos(prev.cnpj(), 14);
        if (!cnpjDig.isBlank()) {
            Optional<Fornecedor> jaExiste = fornecedorRepository.findByCnpj(cnpjDig)
                    .or(() -> fornecedorRepository.findByCnpj(formatarCnpj(cnpjDig)));
            if (jaExiste.isPresent()) return jaExiste.get();
        }
        if (!criarSeNaoExistir || isBlank(prev.razaoSocial())) {
            return null;
        }
        Fornecedor f = new Fornecedor();
        f.setRazaoSocial(truncar(prev.razaoSocial().trim(), 160));
        f.setNomeFantasia(!isBlank(prev.nomeFantasia()) ? truncar(prev.nomeFantasia().trim(), 160) : null);
        f.setCnpj(!cnpjDig.isBlank() ? cnpjDig : null);
        f.setInscricaoEstadual(!isBlank(prev.inscricaoEstadual()) ? truncar(prev.inscricaoEstadual().trim(), 30) : null);
        f.setTelefone(!isBlank(prev.telefone()) ? truncar(prev.telefone().trim(), 30) : null);
        f.setCidade(!isBlank(prev.cidade()) ? truncar(prev.cidade().trim(), 100) : null);
        f.setEstado(!isBlank(prev.estado()) ? truncar(prev.estado().trim().toUpperCase(Locale.ROOT), 2) : null);
        f.setEndereco(!isBlank(prev.endereco()) ? truncar(prev.endereco().trim(), 240) : null);
        f.setAtivo(true);
        return fornecedorRepository.save(f);
    }

    private Document parseXmlSeguro(MultipartFile file) {
        try (InputStream is = file.getInputStream()) {
            DocumentBuilderFactory factory = DocumentBuilderFactory.newInstance();
            factory.setNamespaceAware(true);
            factory.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
            factory.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
            factory.setFeature("http://xml.org/sax/features/external-general-entities", false);
            factory.setFeature("http://xml.org/sax/features/external-parameter-entities", false);
            factory.setFeature("http://apache.org/xml/features/nonvalidating/load-external-dtd", false);
            factory.setAttribute(XMLConstants.ACCESS_EXTERNAL_DTD, "");
            factory.setAttribute(XMLConstants.ACCESS_EXTERNAL_SCHEMA, "");
            factory.setXIncludeAware(false);
            factory.setExpandEntityReferences(false);
            DocumentBuilder builder = factory.newDocumentBuilder();
            return builder.parse(is);
        } catch (Exception e) {
            log.warn("Falha ou bloqueio de segurança ao ler XML de NF-e: {}", e.getMessage());
            throw new RegraNegocioException(
                    "Não foi possível processar o arquivo XML. Verifique se é um XML oficial de NF-e sem declarações externas.");
        }
    }

    private Element firstElement(Document doc, String localName) {
        NodeList nl = doc.getElementsByTagNameNS("*", localName);
        return nl.getLength() > 0 ? (Element) nl.item(0) : null;
    }

    private Element firstElement(Element parent, String localName) {
        if (parent == null) return null;
        NodeList nl = parent.getElementsByTagNameNS("*", localName);
        return nl.getLength() > 0 ? (Element) nl.item(0) : null;
    }

    private Element firstChild(Element parent, String localName) {
        if (parent == null) return null;
        NodeList children = parent.getChildNodes();
        for (int i = 0; i < children.getLength(); i++) {
            Node n = children.item(i);
            if (n instanceof Element el) {
                String name = el.getLocalName() != null ? el.getLocalName() : el.getTagName();
                if (localName.equals(name)) return el;
            }
        }
        return firstElement(parent, localName);
    }

    private String textOf(Element parent, String localName) {
        Element el = firstChild(parent, localName);
        return el != null && el.getTextContent() != null ? el.getTextContent().trim() : "";
    }

    private String extrairTagRecursiva(Element parent, String localName) {
        Element el = firstElement(parent, localName);
        return el != null && el.getTextContent() != null ? el.getTextContent().trim() : "";
    }

    private String gerarSlugUnico(String nome) {
        String semAcento = Normalizer.normalize(nome.trim().toLowerCase(Locale.ROOT), Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "");
        String base = semAcento.replaceAll("[^a-z0-9]+", "-").replaceAll("^-|-$", "");
        if (base.isBlank()) base = "peca-nfe";
        if (base.length() > 140) base = base.substring(0, 140);
        String candidato = base;
        int seq = 2;
        while (produtoRepository.existsBySlug(candidato)) {
            candidato = base + "-" + seq++;
        }
        return candidato;
    }

    private BigDecimal parseBigDecimal(String raw, BigDecimal fallback) {
        if (raw == null || raw.isBlank()) return fallback;
        try {
            return new BigDecimal(raw.trim().replace(",", "."));
        } catch (Exception e) {
            return fallback;
        }
    }

    private String formatarCnpj(String d) {
        if (d == null || d.length() != 14) return d != null ? d : "";
        return d.substring(0, 2) + "." + d.substring(2, 5) + "." + d.substring(5, 8) + "/" + d.substring(8, 12) + "-" + d.substring(12);
    }

    private String limparDigitos(String s, int maxLen) {
        if (s == null) return "";
        String d = s.replaceAll("\\D", "");
        return d.length() > maxLen ? d.substring(0, maxLen) : d;
    }

    private boolean isBlank(String s) {
        return s == null || s.trim().isEmpty();
    }

    private String firstNonBlank(String... vals) {
        for (String v : vals) {
            if (!isBlank(v)) return v.trim();
        }
        return "";
    }

    private String truncar(String s, int max) {
        if (s == null) return "";
        return s.length() > max ? s.substring(0, max) : s;
    }
}
