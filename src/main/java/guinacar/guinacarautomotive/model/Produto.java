package guinacar.guinacarautomotive.model;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/**
 * Produto (peça) à venda no catálogo.
 * <p>
 * Os campos de "vitrine" (name, manufacturer, price, image, description)
 * usam os mesmos nomes já usados em src/data/products.js no front-end.
 * <p>
 * {@code version} habilita bloqueio otimista do JPA: em alta concorrência
 * (dois pedidos baixando o mesmo estoque ao mesmo tempo), a segunda escrita
 * que tentar salvar uma versão desatualizada falha com
 * {@link jakarta.persistence.OptimisticLockException} em vez de
 * silenciosamente sobrescrever o estoque — a base para o controle de
 * estoque em tempo real do módulo de Pedidos (próxima etapa).
 */
@Entity
@Table(
        name = "produtos",
        indexes = {
                @Index(name = "idx_produtos_codigo_barras", columnList = "codigo_barras"),
                @Index(name = "idx_produtos_sku", columnList = "sku")
        }
)
public class Produto {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 160)
    private String slug;

    @Column(nullable = false, length = 150)
    private String name;

    @Column(nullable = false, length = 100)
    private String manufacturer;

    @Column(unique = true, length = 60)
    private String sku;

    @Column(name = "codigo_barras", length = 32)
    private String codigoBarras;

    @Column(length = 10)
    private String ncm;

    @Column(length = 10)
    private String cest;

    @Column(length = 6)
    private String cfop = "5102";

    @Column(length = 6)
    private String csosn = "102";

    @Column(length = 2)
    private String origem = "0";

    @Column(name = "unidade_comercial", length = 10)
    private String unidadeComercial = "UN";

    @Column(name = "preco_custo", precision = 10, scale = 2)
    private BigDecimal precoCusto;

    @Column(name = "localizacao_estoque", length = 80)
    private String localizacaoEstoque;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal price;

    @Column(nullable = false)
    private Integer stock = 0;

    // Dimensões e peso para cálculo real de frete (Melhor Envio / Correios / Transportadoras)
    @Column(name = "peso_kg", precision = 8, scale = 3)
    private BigDecimal pesoKg = new BigDecimal("1.000");

    @Column(name = "altura_cm")
    private Integer alturaCm = 15;

    @Column(name = "largura_cm")
    private Integer larguraCm = 20;

    @Column(name = "comprimento_cm")
    private Integer comprimentoCm = 25;

    @Column(nullable = false)
    private boolean active = true;

    @Column(length = 500)
    private String image;

    @ElementCollection
    @CollectionTable(name = "produto_imagens", joinColumns = @JoinColumn(name = "produto_id"))
    @OrderColumn(name = "posicao")
    @Column(name = "url", length = 500, nullable = false)
    private List<String> images = new ArrayList<>();

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "categoria_id", nullable = false)
    private Categoria category;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "fornecedor_id")
    private Fornecedor fornecedor;

    @ElementCollection
    @CollectionTable(name = "produto_specs", joinColumns = @JoinColumn(name = "produto_id"))
    @OrderColumn(name = "posicao")
    private List<ProdutoSpec> specs = new ArrayList<>();

    @OneToMany(mappedBy = "produto", cascade = jakarta.persistence.CascadeType.ALL, orphanRemoval = true)
    private List<Compatibilidade> compatibilidades = new ArrayList<>();

    @Version
    private Long version;

    @Column(name = "criado_em", nullable = false, updatable = false)
    private LocalDateTime criadoEm;

    @Column(name = "atualizado_em", nullable = false)
    private LocalDateTime atualizadoEm;

    public Produto() {
    }

    @PrePersist
    protected void aoCriar() {
        LocalDateTime agora = LocalDateTime.now();
        this.criadoEm = agora;
        this.atualizadoEm = agora;
    }

    @PreUpdate
    protected void aoAtualizar() {
        this.atualizadoEm = LocalDateTime.now();
    }

    /** Mantém os dois lados da relação Produto <-> Compatibilidade sincronizados. */
    public void adicionarCompatibilidade(Compatibilidade compatibilidade) {
        compatibilidade.setProduto(this);
        this.compatibilidades.add(compatibilidade);
    }

    public void limparCompatibilidades() {
        this.compatibilidades.clear();
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getSlug() {
        return slug;
    }

    public void setSlug(String slug) {
        this.slug = slug;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getManufacturer() {
        return manufacturer;
    }

    public void setManufacturer(String manufacturer) {
        this.manufacturer = manufacturer;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public BigDecimal getPrice() {
        return price;
    }

    public void setPrice(BigDecimal price) {
        this.price = price;
    }

    public Integer getStock() {
        return stock;
    }

    public void setStock(Integer stock) {
        this.stock = stock;
    }

    public BigDecimal getPesoKg() {
        return pesoKg;
    }

    public void setPesoKg(BigDecimal pesoKg) {
        this.pesoKg = pesoKg;
    }

    public Integer getAlturaCm() {
        return alturaCm;
    }

    public void setAlturaCm(Integer alturaCm) {
        this.alturaCm = alturaCm;
    }

    public Integer getLarguraCm() {
        return larguraCm;
    }

    public void setLarguraCm(Integer larguraCm) {
        this.larguraCm = larguraCm;
    }

    public Integer getComprimentoCm() {
        return comprimentoCm;
    }

    public void setComprimentoCm(Integer comprimentoCm) {
        this.comprimentoCm = comprimentoCm;
    }

    public boolean isActive() {
        return active;
    }

    public void setActive(boolean active) {
        this.active = active;
    }

    public String getImage() {
        return image;
    }

    public void setImage(String image) {
        this.image = image;
    }

    public List<String> getImages() {
        return images;
    }

    public void setImages(List<String> images) {
        this.images = images;
    }

    public Categoria getCategory() {
        return category;
    }

    public void setCategory(Categoria category) {
        this.category = category;
    }

    public List<ProdutoSpec> getSpecs() {
        return specs;
    }

    public void setSpecs(List<ProdutoSpec> specs) {
        this.specs = specs;
    }

    public List<Compatibilidade> getCompatibilidades() {
        return compatibilidades;
    }

    public void setCompatibilidades(List<Compatibilidade> compatibilidades) {
        this.compatibilidades = compatibilidades;
    }

    public Long getVersion() {
        return version;
    }

    public LocalDateTime getCriadoEm() {
        return criadoEm;
    }

    public LocalDateTime getAtualizadoEm() {
        return atualizadoEm;
    }

    public String getSku() { return sku; }
    public void setSku(String sku) { this.sku = sku; }
    public String getCodigoBarras() { return codigoBarras; }
    public void setCodigoBarras(String codigoBarras) { this.codigoBarras = codigoBarras; }
    public String getNcm() { return ncm; }
    public void setNcm(String ncm) { this.ncm = ncm; }
    public String getCest() { return cest; }
    public void setCest(String cest) { this.cest = cest; }
    public String getCfop() { return cfop; }
    public void setCfop(String cfop) { this.cfop = cfop; }
    public String getCsosn() { return csosn; }
    public void setCsosn(String csosn) { this.csosn = csosn; }
    public String getOrigem() { return origem; }
    public void setOrigem(String origem) { this.origem = origem; }
    public String getUnidadeComercial() { return unidadeComercial; }
    public void setUnidadeComercial(String unidadeComercial) { this.unidadeComercial = unidadeComercial; }
    public BigDecimal getPrecoCusto() { return precoCusto; }
    public void setPrecoCusto(BigDecimal precoCusto) { this.precoCusto = precoCusto; }
    public String getLocalizacaoEstoque() { return localizacaoEstoque; }
    public void setLocalizacaoEstoque(String localizacaoEstoque) { this.localizacaoEstoque = localizacaoEstoque; }
    public Fornecedor getFornecedor() { return fornecedor; }
    public void setFornecedor(Fornecedor fornecedor) { this.fornecedor = fornecedor; }
}
