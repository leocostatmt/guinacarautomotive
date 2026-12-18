package guinacar.guinacarautomotive.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Catálogo padronizado de serviços / mão de obra da Oficina Mecânica.
 */
@Entity
@Table(name = "oficina_servicos")
public class OficinaServicoCatalogo {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 150)
    private String nome;

    @Column(nullable = false, length = 50)
    private String categoria = "REVISAO";

    @Column(columnDefinition = "TEXT")
    private String descricao;

    @Column(name = "preco_padrao", nullable = false, precision = 12, scale = 2)
    private BigDecimal precoPadrao = BigDecimal.ZERO;

    @Column(name = "tempo_estimado_min", nullable = false)
    private Integer tempoEstimadoMin = 60;

    @Column(name = "garantia_dias", nullable = false)
    private Integer garantiaDias = 90;

    @Column(nullable = false)
    private boolean ativo = true;

    @Column(name = "criado_em", nullable = false, updatable = false)
    private LocalDateTime criadoEm;

    @Column(name = "atualizado_em", nullable = false)
    private LocalDateTime atualizadoEm;

    public OficinaServicoCatalogo() {}

    public OficinaServicoCatalogo(String nome, String categoria, String descricao,
                                  BigDecimal precoPadrao, Integer tempoEstimadoMin, Integer garantiaDias) {
        this.nome = nome;
        this.categoria = categoria;
        this.descricao = descricao;
        this.precoPadrao = precoPadrao;
        this.tempoEstimadoMin = tempoEstimadoMin;
        this.garantiaDias = garantiaDias;
        this.ativo = true;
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

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getNome() { return nome; }
    public void setNome(String nome) { this.nome = nome; }

    public String getCategoria() { return categoria; }
    public void setCategoria(String categoria) { this.categoria = categoria; }

    public String getDescricao() { return descricao; }
    public void setDescricao(String descricao) { this.descricao = descricao; }

    public BigDecimal getPrecoPadrao() { return precoPadrao; }
    public void setPrecoPadrao(BigDecimal precoPadrao) { this.precoPadrao = precoPadrao; }

    public Integer getTempoEstimadoMin() { return tempoEstimadoMin; }
    public void setTempoEstimadoMin(Integer tempoEstimadoMin) { this.tempoEstimadoMin = tempoEstimadoMin; }

    public Integer getGarantiaDias() { return garantiaDias; }
    public void setGarantiaDias(Integer garantiaDias) { this.garantiaDias = garantiaDias; }

    public boolean isAtivo() { return ativo; }
    public void setAtivo(boolean ativo) { this.ativo = ativo; }

    public LocalDateTime getCriadoEm() { return criadoEm; }
    public LocalDateTime getAtualizadoEm() { return atualizadoEm; }
}
