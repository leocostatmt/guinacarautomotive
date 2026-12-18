package guinacar.guinacarautomotive.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.math.BigDecimal;

/**
 * Item de uma Ordem de Serviço: pode ser uma Peça do Estoque da GuinaCar,
 * uma Peça Avulsa/Externa ou um Serviço / Mão de Obra.
 */
@Entity
@Table(name = "oficina_os_itens")
public class OrdemServicoItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "ordem_servico_id", nullable = false)
    private OrdemServico ordemServico;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 24)
    private TipoItemOrdemServico tipo;

    @Column(name = "produto_id")
    private Long produtoId;

    @Column(name = "servico_catalogo_id")
    private Long servicoCatalogoId;

    @Column(name = "codigo_referencia", length = 60)
    private String codigoReferencia;

    @Column(nullable = false, length = 200)
    private String descricao;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal quantidade = BigDecimal.ONE;

    @Column(name = "valor_unitario", nullable = false, precision = 12, scale = 2)
    private BigDecimal valorUnitario = BigDecimal.ZERO;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal desconto = BigDecimal.ZERO;

    @Column(name = "valor_total", nullable = false, precision = 12, scale = 2)
    private BigDecimal valorTotal = BigDecimal.ZERO;

    /**
     * Quantidade efetivamente baixada do estoque da tabela produtos para este item
     * (garante reserva exata e estorno seguro em cancelamentos ou edições).
     */
    @Column(name = "estoque_baixado_qtd", nullable = false)
    private Integer estoqueBaixadoQtd = 0;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "mecanico_executor_id")
    private Usuario mecanicoExecutor;

    @Column(length = 250)
    private String observacao;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public OrdemServico getOrdemServico() { return ordemServico; }
    public void setOrdemServico(OrdemServico ordemServico) { this.ordemServico = ordemServico; }

    public TipoItemOrdemServico getTipo() { return tipo; }
    public void setTipo(TipoItemOrdemServico tipo) { this.tipo = tipo; }

    public Long getProdutoId() { return produtoId; }
    public void setProdutoId(Long produtoId) { this.produtoId = produtoId; }

    public Long getServicoCatalogoId() { return servicoCatalogoId; }
    public void setServicoCatalogoId(Long servicoCatalogoId) { this.servicoCatalogoId = servicoCatalogoId; }

    public String getCodigoReferencia() { return codigoReferencia; }
    public void setCodigoReferencia(String codigoReferencia) { this.codigoReferencia = codigoReferencia; }

    public String getDescricao() { return descricao; }
    public void setDescricao(String descricao) { this.descricao = descricao; }

    public BigDecimal getQuantidade() { return quantidade; }
    public void setQuantidade(BigDecimal quantidade) { this.quantidade = quantidade; }

    public BigDecimal getValorUnitario() { return valorUnitario; }
    public void setValorUnitario(BigDecimal valorUnitario) { this.valorUnitario = valorUnitario; }

    public BigDecimal getDesconto() { return desconto; }
    public void setDesconto(BigDecimal desconto) { this.desconto = desconto; }

    public BigDecimal getValorTotal() { return valorTotal; }
    public void setValorTotal(BigDecimal valorTotal) { this.valorTotal = valorTotal; }

    public Integer getEstoqueBaixadoQtd() { return estoqueBaixadoQtd; }
    public void setEstoqueBaixadoQtd(Integer estoqueBaixadoQtd) { this.estoqueBaixadoQtd = estoqueBaixadoQtd; }

    public Usuario getMecanicoExecutor() { return mecanicoExecutor; }
    public void setMecanicoExecutor(Usuario mecanicoExecutor) { this.mecanicoExecutor = mecanicoExecutor; }

    public String getObservacao() { return observacao; }
    public void setObservacao(String observacao) { this.observacao = observacao; }
}
