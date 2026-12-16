package guinacar.guinacarautomotive.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(
        name = "pdv_audit_logs",
        indexes = {
                @Index(name = "idx_pdv_audit_criado", columnList = "criado_em"),
                @Index(name = "idx_pdv_audit_sessao", columnList = "sessao_caixa_id"),
                @Index(name = "idx_pdv_audit_acao", columnList = "acao")
        }
)
public class PdvAuditLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "sessao_caixa_id")
    private Long sessaoCaixaId;

    @Column(name = "terminal_codigo", length = 20)
    private String terminalCodigo = "PDV-01";

    @Column(name = "pedido_id")
    private Long pedidoId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "operador_id")
    private Usuario operador;

    @Column(name = "operador_nome", nullable = false, length = 150)
    private String operadorNome;

    @Column(name = "operador_role", length = 30)
    private String operadorRole;

    @Column(nullable = false, length = 40)
    private String acao;

    @Column(precision = 12, scale = 2)
    private BigDecimal valor;

    @Column(length = 600)
    private String detalhes;

    @Column(name = "criado_em", nullable = false, updatable = false)
    private LocalDateTime criadoEm;

    public PdvAuditLog() {
    }

    @PrePersist
    protected void aoCriar() {
        if (this.criadoEm == null) {
            this.criadoEm = LocalDateTime.now();
        }
        if (this.terminalCodigo == null || this.terminalCodigo.isBlank()) {
            this.terminalCodigo = "PDV-01";
        }
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Long getSessaoCaixaId() { return sessaoCaixaId; }
    public void setSessaoCaixaId(Long sessaoCaixaId) { this.sessaoCaixaId = sessaoCaixaId; }
    public String getTerminalCodigo() { return terminalCodigo; }
    public void setTerminalCodigo(String terminalCodigo) { this.terminalCodigo = terminalCodigo; }
    public Long getPedidoId() { return pedidoId; }
    public void setPedidoId(Long pedidoId) { this.pedidoId = pedidoId; }
    public Usuario getOperador() { return operador; }
    public void setOperador(Usuario operador) { this.operador = operador; }
    public String getOperadorNome() { return operadorNome; }
    public void setOperadorNome(String operadorNome) { this.operadorNome = operadorNome; }
    public String getOperadorRole() { return operadorRole; }
    public void setOperadorRole(String operadorRole) { this.operadorRole = operadorRole; }
    public String getAcao() { return acao; }
    public void setAcao(String acao) { this.acao = acao; }
    public BigDecimal getValor() { return valor; }
    public void setValor(BigDecimal valor) { this.valor = valor; }
    public String getDetalhes() { return detalhes; }
    public void setDetalhes(String detalhes) { this.detalhes = detalhes; }
    public LocalDateTime getCriadoEm() { return criadoEm; }
    public void setCriadoEm(LocalDateTime criadoEm) { this.criadoEm = criadoEm; }
}
