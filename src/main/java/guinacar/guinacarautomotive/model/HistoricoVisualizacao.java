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
import jakarta.persistence.UniqueConstraint;

import java.time.LocalDateTime;

@Entity
@Table(
        name = "historico_visualizacoes",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_hist_vis_usuario_produto", columnNames = {"usuario_id", "produto_id"})
        },
        indexes = {
                @Index(name = "idx_hist_vis_usuario_data", columnList = "usuario_id, visualizado_em"),
                @Index(name = "idx_hist_vis_produto", columnList = "produto_id")
        }
)
public class HistoricoVisualizacao {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "usuario_id", nullable = false)
    private Usuario usuario;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "produto_id", nullable = false)
    private Produto produto;

    @Column(nullable = false)
    private Integer visualizacoes = 1;

    @Column(name = "visualizado_em", nullable = false)
    private LocalDateTime visualizadoEm;

    public HistoricoVisualizacao() {
    }

    public HistoricoVisualizacao(Usuario usuario, Produto produto) {
        this.usuario = usuario;
        this.produto = produto;
        this.visualizacoes = 1;
        this.visualizadoEm = LocalDateTime.now();
    }

    @PrePersist
    protected void aoCriar() {
        if (this.visualizadoEm == null) {
            this.visualizadoEm = LocalDateTime.now();
        }
        if (this.visualizacoes == null || this.visualizacoes < 1) {
            this.visualizacoes = 1;
        }
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Usuario getUsuario() { return usuario; }
    public void setUsuario(Usuario usuario) { this.usuario = usuario; }
    public Produto getProduto() { return produto; }
    public void setProduto(Produto produto) { this.produto = produto; }
    public Integer getVisualizacoes() { return visualizacoes; }
    public void setVisualizacoes(Integer visualizacoes) { this.visualizacoes = visualizacoes; }
    public LocalDateTime getVisualizadoEm() { return visualizadoEm; }
    public void setVisualizadoEm(LocalDateTime visualizadoEm) { this.visualizadoEm = visualizadoEm; }
}
