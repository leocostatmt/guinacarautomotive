package guinacar.guinacarautomotive.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.LocalDateTime;

@Entity
@Table(
        name = "notas_fiscais_eventos",
        indexes = {
                @Index(name = "idx_nf_evento_nota", columnList = "nota_fiscal_id, criado_em"),
                @Index(name = "idx_nf_evento_criado", columnList = "criado_em")
        }
)
public class NotaFiscalEvento {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "nota_fiscal_id")
    private Long notaFiscalId;

    @Column(name = "pedido_id")
    private Long pedidoId;

    @Column(length = 10)
    private String modelo;

    @Column(name = "tipo_evento", nullable = false, length = 40)
    private String tipoEvento;

    @Column(name = "codigo_sefaz", length = 15)
    private String codigoSefaz;

    @Column(nullable = false, length = 600)
    private String mensagem;

    @Column(name = "operador_nome", length = 120)
    private String operadorNome;

    @Column(name = "criado_em", nullable = false, updatable = false)
    private LocalDateTime criadoEm;

    public NotaFiscalEvento() {
    }

    @PrePersist
    protected void aoCriar() {
        if (this.criadoEm == null) {
            this.criadoEm = LocalDateTime.now();
        }
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Long getNotaFiscalId() { return notaFiscalId; }
    public void setNotaFiscalId(Long notaFiscalId) { this.notaFiscalId = notaFiscalId; }
    public Long getPedidoId() { return pedidoId; }
    public void setPedidoId(Long pedidoId) { this.pedidoId = pedidoId; }
    public String getModelo() { return modelo; }
    public void setModelo(String modelo) { this.modelo = modelo; }
    public String getTipoEvento() { return tipoEvento; }
    public void setTipoEvento(String tipoEvento) { this.tipoEvento = tipoEvento; }
    public String getCodigoSefaz() { return codigoSefaz; }
    public void setCodigoSefaz(String codigoSefaz) { this.codigoSefaz = codigoSefaz; }
    public String getMensagem() { return mensagem; }
    public void setMensagem(String mensagem) { this.mensagem = mensagem; }
    public String getOperadorNome() { return operadorNome; }
    public void setOperadorNome(String operadorNome) { this.operadorNome = operadorNome; }
    public LocalDateTime getCriadoEm() { return criadoEm; }
    public void setCriadoEm(LocalDateTime criadoEm) { this.criadoEm = criadoEm; }
}
