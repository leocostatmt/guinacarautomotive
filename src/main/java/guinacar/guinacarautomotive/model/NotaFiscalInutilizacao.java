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
        name = "notas_fiscais_inutilizacoes",
        indexes = {
                @Index(name = "idx_nf_inut_modelo_serie", columnList = "modelo, serie, ano"),
                @Index(name = "idx_nf_inut_criado", columnList = "criado_em")
        }
)
public class NotaFiscalInutilizacao {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 10)
    private String modelo; // NFCE | NFE

    @Column(nullable = false, length = 10)
    private String serie;

    @Column(nullable = false)
    private Integer ano;

    @Column(name = "numero_inicial", nullable = false)
    private Integer numeroInicial;

    @Column(name = "numero_final", nullable = false)
    private Integer numeroFinal;

    @Column(nullable = false, length = 260)
    private String justificativa;

    @Column(nullable = false, length = 20)
    private String status; // HOMOLOGADA | REJEITADA

    @Column(length = 60)
    private String protocolo;

    @Column(name = "codigo_sefaz", length = 15)
    private String codigoSefaz;

    @Column(name = "mensagem_retorno", length = 500)
    private String mensagemRetorno;

    @Column(nullable = false, length = 20)
    private String ambiente; // SIMULADO | HOMOLOGACAO | PRODUCAO

    @Column(name = "xml_inutilizacao", columnDefinition = "TEXT")
    private String xmlInutilizacao;

    @Column(name = "operador_nome", length = 120)
    private String operadorNome;

    @Column(name = "criado_em", nullable = false, updatable = false)
    private LocalDateTime criadoEm;

    public NotaFiscalInutilizacao() {
    }

    @PrePersist
    protected void aoCriar() {
        if (this.criadoEm == null) {
            this.criadoEm = LocalDateTime.now();
        }
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getModelo() { return modelo; }
    public void setModelo(String modelo) { this.modelo = modelo; }
    public String getSerie() { return serie; }
    public void setSerie(String serie) { this.serie = serie; }
    public Integer getAno() { return ano; }
    public void setAno(Integer ano) { this.ano = ano; }
    public Integer getNumeroInicial() { return numeroInicial; }
    public void setNumeroInicial(Integer numeroInicial) { this.numeroInicial = numeroInicial; }
    public Integer getNumeroFinal() { return numeroFinal; }
    public void setNumeroFinal(Integer numeroFinal) { this.numeroFinal = numeroFinal; }
    public String getJustificativa() { return justificativa; }
    public void setJustificativa(String justificativa) { this.justificativa = justificativa; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getProtocolo() { return protocolo; }
    public void setProtocolo(String protocolo) { this.protocolo = protocolo; }
    public String getCodigoSefaz() { return codigoSefaz; }
    public void setCodigoSefaz(String codigoSefaz) { this.codigoSefaz = codigoSefaz; }
    public String getMensagemRetorno() { return mensagemRetorno; }
    public void setMensagemRetorno(String mensagemRetorno) { this.mensagemRetorno = mensagemRetorno; }
    public String getAmbiente() { return ambiente; }
    public void setAmbiente(String ambiente) { this.ambiente = ambiente; }
    public String getXmlInutilizacao() { return xmlInutilizacao; }
    public void setXmlInutilizacao(String xmlInutilizacao) { this.xmlInutilizacao = xmlInutilizacao; }
    public String getOperadorNome() { return operadorNome; }
    public void setOperadorNome(String operadorNome) { this.operadorNome = operadorNome; }
    public LocalDateTime getCriadoEm() { return criadoEm; }
    public void setCriadoEm(LocalDateTime criadoEm) { this.criadoEm = criadoEm; }
}
