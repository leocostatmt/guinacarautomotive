package guinacar.guinacarautomotive.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.Set;

@Entity
@Table(name = "promocoes")
public class Promocao {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 120)
    private String nome;

    @Column(length = 40)
    private String badge = "OFERTA";

    @Enumerated(EnumType.STRING)
    @Column(name = "tipo_desconto", nullable = false, length = 20)
    private TipoDesconto tipoDesconto = TipoDesconto.PERCENTUAL;

    @Column(name = "valor_desconto", nullable = false, precision = 10, scale = 2)
    private BigDecimal valorDesconto;

    @Column(name = "data_inicio")
    private LocalDateTime dataInicio;

    @Column(name = "data_fim")
    private LocalDateTime dataFim;

    @Column(nullable = false)
    private boolean ativa = true;

    @Column(name = "exclusiva_clube", columnDefinition = "boolean default false")
    private Boolean exclusivaClube = Boolean.FALSE;

    @Column(name = "mensagem_email", length = 1000)
    private String mensagemEmail;

    @Column(name = "email_enviado_em")
    private LocalDateTime emailEnviadoEm;

    @Column(name = "total_emails_enviados")
    private Integer totalEmailsEnviados = 0;

    @ManyToMany
    @JoinTable(
            name = "promocao_produtos",
            joinColumns = @JoinColumn(name = "promocao_id"),
            inverseJoinColumns = @JoinColumn(name = "produto_id")
    )
    private Set<Produto> produtos = new HashSet<>();

    @Column(name = "criado_em", nullable = false, updatable = false)
    private LocalDateTime criadoEm;

    public Promocao() {
    }

    @PrePersist
    protected void aoCriar() {
        this.criadoEm = LocalDateTime.now();
    }

    public boolean estaVigente(LocalDateTime agora) {
        if (!ativa) return false;
        if (dataInicio != null && agora.isBefore(dataInicio)) return false;
        if (dataFim != null && agora.isAfter(dataFim)) return false;
        return true;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getNome() { return nome; }
    public void setNome(String nome) { this.nome = nome; }
    public String getBadge() { return badge; }
    public void setBadge(String badge) { this.badge = badge; }
    public TipoDesconto getTipoDesconto() { return tipoDesconto; }
    public void setTipoDesconto(TipoDesconto tipoDesconto) { this.tipoDesconto = tipoDesconto; }
    public BigDecimal getValorDesconto() { return valorDesconto; }
    public void setValorDesconto(BigDecimal valorDesconto) { this.valorDesconto = valorDesconto; }
    public LocalDateTime getDataInicio() { return dataInicio; }
    public void setDataInicio(LocalDateTime dataInicio) { this.dataInicio = dataInicio; }
    public LocalDateTime getDataFim() { return dataFim; }
    public void setDataFim(LocalDateTime dataFim) { this.dataFim = dataFim; }
    public boolean isAtiva() { return ativa; }
    public void setAtiva(boolean ativa) { this.ativa = ativa; }
    public boolean isExclusivaClube() { return Boolean.TRUE.equals(exclusivaClube); }
    public void setExclusivaClube(boolean exclusivaClube) { this.exclusivaClube = exclusivaClube; }
    public String getMensagemEmail() { return mensagemEmail; }
    public void setMensagemEmail(String mensagemEmail) { this.mensagemEmail = mensagemEmail; }
    public LocalDateTime getEmailEnviadoEm() { return emailEnviadoEm; }
    public void setEmailEnviadoEm(LocalDateTime emailEnviadoEm) { this.emailEnviadoEm = emailEnviadoEm; }
    public Integer getTotalEmailsEnviados() { return totalEmailsEnviados; }
    public void setTotalEmailsEnviados(Integer totalEmailsEnviados) { this.totalEmailsEnviados = totalEmailsEnviados; }
    public Set<Produto> getProdutos() { return produtos; }
    public void setProdutos(Set<Produto> produtos) { this.produtos = produtos; }
    public LocalDateTime getCriadoEm() { return criadoEm; }
}
