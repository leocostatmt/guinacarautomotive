package guinacar.guinacarautomotive.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.math.BigDecimal;

@Entity
@Table(name = "itens_orcamento_pdv")
public class ItemOrcamentoPdv {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "orcamento_id", nullable = false)
    private OrcamentoPdv orcamento;

    @Column(name = "produto_id")
    private Long produtoId;

    @Column(name = "produto_slug", nullable = false, length = 160)
    private String produtoSlug;

    @Column(nullable = false, length = 180)
    private String nome;

    @Column(length = 500)
    private String imagem;

    @Column(nullable = false)
    private Integer quantidade;

    @Column(name = "preco_unitario", nullable = false, precision = 12, scale = 2)
    private BigDecimal precoUnitario;

    @Column(name = "desconto_item", precision = 12, scale = 2)
    private BigDecimal descontoItem = BigDecimal.ZERO;

    public ItemOrcamentoPdv() {
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public OrcamentoPdv getOrcamento() { return orcamento; }
    public void setOrcamento(OrcamentoPdv orcamento) { this.orcamento = orcamento; }
    public Long getProdutoId() { return produtoId; }
    public void setProdutoId(Long produtoId) { this.produtoId = produtoId; }
    public String getProdutoSlug() { return produtoSlug; }
    public void setProdutoSlug(String produtoSlug) { this.produtoSlug = produtoSlug; }
    public String getNome() { return nome; }
    public void setNome(String nome) { this.nome = nome; }
    public String getImagem() { return imagem; }
    public void setImagem(String imagem) { this.imagem = imagem; }
    public Integer getQuantidade() { return quantidade; }
    public void setQuantidade(Integer quantidade) { this.quantidade = quantidade; }
    public BigDecimal getPrecoUnitario() { return precoUnitario; }
    public void setPrecoUnitario(BigDecimal precoUnitario) { this.precoUnitario = precoUnitario; }
    public BigDecimal getDescontoItem() { return descontoItem != null ? descontoItem : BigDecimal.ZERO; }
    public void setDescontoItem(BigDecimal descontoItem) { this.descontoItem = descontoItem != null ? descontoItem : BigDecimal.ZERO; }
}
