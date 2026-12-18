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
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.LocalDateTime;

@Entity
@Table(name = "oficina_os_fotos")
public class OrdemServicoFoto {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "ordem_servico_id", nullable = false)
    private OrdemServico ordemServico;

    @Column(nullable = false, length = 500)
    private String url;

    @Column(length = 200)
    private String legenda;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private EtapaFotoOs etapa = EtapaFotoOs.ENTRADA;

    @Column(name = "enviado_por_nome", length = 120)
    private String enviadoPorNome;

    @Column(name = "criado_em", nullable = false, updatable = false)
    private LocalDateTime criadoEm;

    @PrePersist
    protected void aoCriar() {
        this.criadoEm = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public OrdemServico getOrdemServico() { return ordemServico; }
    public void setOrdemServico(OrdemServico ordemServico) { this.ordemServico = ordemServico; }

    public String getUrl() { return url; }
    public void setUrl(String url) { this.url = url; }

    public String getLegenda() { return legenda; }
    public void setLegenda(String legenda) { this.legenda = legenda; }

    public EtapaFotoOs getEtapa() { return etapa; }
    public void setEtapa(EtapaFotoOs etapa) { this.etapa = etapa; }

    public String getEnviadoPorNome() { return enviadoPorNome; }
    public void setEnviadoPorNome(String enviadoPorNome) { this.enviadoPorNome = enviadoPorNome; }

    public LocalDateTime getCriadoEm() { return criadoEm; }
}
