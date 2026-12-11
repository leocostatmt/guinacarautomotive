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

import java.time.LocalDateTime;

@Entity
@Table(
        name = "historico_buscas",
        indexes = {
                @Index(name = "idx_hist_buscas_usuario_data", columnList = "usuario_id, buscado_em")
        }
)
public class HistoricoBusca {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "usuario_id", nullable = false)
    private Usuario usuario;

    @Column(nullable = false, length = 160)
    private String termo;

    @Column(name = "categoria_slug", length = 80)
    private String categoriaSlug;

    @Column(name = "montadora_slug", length = 80)
    private String montadoraSlug;

    @Column(name = "resultados_count")
    private Integer resultadosCount;

    @Column(name = "buscado_em", nullable = false)
    private LocalDateTime buscadoEm;

    public HistoricoBusca() {
    }

    @PrePersist
    protected void aoCriar() {
        if (this.buscadoEm == null) {
            this.buscadoEm = LocalDateTime.now();
        }
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Usuario getUsuario() { return usuario; }
    public void setUsuario(Usuario usuario) { this.usuario = usuario; }
    public String getTermo() { return termo; }
    public void setTermo(String termo) { this.termo = termo; }
    public String getCategoriaSlug() { return categoriaSlug; }
    public void setCategoriaSlug(String categoriaSlug) { this.categoriaSlug = categoriaSlug; }
    public String getMontadoraSlug() { return montadoraSlug; }
    public void setMontadoraSlug(String montadoraSlug) { this.montadoraSlug = montadoraSlug; }
    public Integer getResultadosCount() { return resultadosCount; }
    public void setResultadosCount(Integer resultadosCount) { this.resultadosCount = resultadosCount; }
    public LocalDateTime getBuscadoEm() { return buscadoEm; }
    public void setBuscadoEm(LocalDateTime buscadoEm) { this.buscadoEm = buscadoEm; }
}
