package guinacar.guinacarautomotive.model;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(
        name = "orcamentos_pdv",
        indexes = {
                @Index(name = "idx_orcamentos_status_criado", columnList = "status, criado_em")
        }
)
public class OrcamentoPdv {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(length = 40)
    private String codigo;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "operador_id", nullable = false)
    private Usuario operador;

    @Column(name = "cliente_id")
    private Long clienteId;

    @Column(name = "cliente_nome", nullable = false, length = 150)
    private String clienteNome;

    @Column(name = "cliente_telefone", length = 30)
    private String clienteTelefone;

    @Column(name = "cpf_nota", length = 18)
    private String cpfNota;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal subtotal = BigDecimal.ZERO;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal desconto = BigDecimal.ZERO;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal total = BigDecimal.ZERO;

    @Column(length = 400)
    private String observacao;

    @Column(nullable = false, length = 20)
    private String status = "ABERTO"; // ABERTO | CONVERTIDO | CANCELADO

    @Column(name = "pedido_convertido_id")
    private Long pedidoConvertidoId;

    @Column(name = "valido_ate")
    private LocalDateTime validoAte;

    @Column(name = "criado_em", nullable = false, updatable = false)
    private LocalDateTime criadoEm;

    @OneToMany(mappedBy = "orcamento", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<ItemOrcamentoPdv> itens = new ArrayList<>();

    public OrcamentoPdv() {
    }

    @PrePersist
    protected void aoCriar() {
        LocalDateTime agora = LocalDateTime.now();
        if (this.criadoEm == null) this.criadoEm = agora;
        if (this.validoAte == null) this.validoAte = agora.plusDays(7);
    }

    public void adicionarItem(ItemOrcamentoPdv item) {
        item.setOrcamento(this);
        this.itens.add(item);
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getCodigo() { return codigo; }
    public void setCodigo(String codigo) { this.codigo = codigo; }
    public Usuario getOperador() { return operador; }
    public void setOperador(Usuario operador) { this.operador = operador; }
    public Long getClienteId() { return clienteId; }
    public void setClienteId(Long clienteId) { this.clienteId = clienteId; }
    public String getClienteNome() { return clienteNome; }
    public void setClienteNome(String clienteNome) { this.clienteNome = clienteNome; }
    public String getClienteTelefone() { return clienteTelefone; }
    public void setClienteTelefone(String clienteTelefone) { this.clienteTelefone = clienteTelefone; }
    public String getCpfNota() { return cpfNota; }
    public void setCpfNota(String cpfNota) { this.cpfNota = cpfNota; }
    public BigDecimal getSubtotal() { return subtotal; }
    public void setSubtotal(BigDecimal subtotal) { this.subtotal = subtotal; }
    public BigDecimal getDesconto() { return desconto; }
    public void setDesconto(BigDecimal desconto) { this.desconto = desconto; }
    public BigDecimal getTotal() { return total; }
    public void setTotal(BigDecimal total) { this.total = total; }
    public String getObservacao() { return observacao; }
    public void setObservacao(String observacao) { this.observacao = observacao; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public Long getPedidoConvertidoId() { return pedidoConvertidoId; }
    public void setPedidoConvertidoId(Long pedidoConvertidoId) { this.pedidoConvertidoId = pedidoConvertidoId; }
    public LocalDateTime getValidoAte() { return validoAte; }
    public void setValidoAte(LocalDateTime validoAte) { this.validoAte = validoAte; }
    public LocalDateTime getCriadoEm() { return criadoEm; }
    public List<ItemOrcamentoPdv> getItens() { return itens; }
    public void setItens(List<ItemOrcamentoPdv> itens) { this.itens = itens; }
}
