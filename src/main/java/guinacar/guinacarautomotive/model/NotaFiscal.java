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
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(
        name = "notas_fiscais",
        indexes = {
                @Index(name = "idx_nf_pedido_id", columnList = "pedido_id"),
                @Index(name = "idx_nf_status_modelo", columnList = "status, modelo")
        }
)
public class NotaFiscal {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "pedido_id", nullable = false)
    private Pedido pedido;

    @Column(nullable = false, length = 10)
    private String modelo; // NFCE (65) | NFE (55)

    @Column(nullable = false, length = 25)
    private String status; // AUTORIZADA | PROCESSANDO | CANCELADA | REJEITADA | CONTINGENCIA

    @Column(nullable = false, unique = true, length = 80)
    private String referencia;

    @Column(length = 20)
    private String numero;

    @Column(length = 10)
    private String serie;

    @Column(name = "chave_acesso", length = 60)
    private String chaveAcesso;

    @Column(length = 60)
    private String protocolo;

    @Column(name = "qrcode_url", length = 600)
    private String qrcodeUrl;

    @Column(name = "danfe_url", length = 600)
    private String danfeUrl;

    @Column(name = "xml_url", length = 600)
    private String xmlUrl;

    @Column(name = "valor_total", precision = 12, scale = 2)
    private BigDecimal valorTotal;

    @Column(name = "valor_tributos_aprox", precision = 12, scale = 2)
    private BigDecimal valorTributosAprox;

    @Column(nullable = false, length = 20)
    private String ambiente; // SIMULADO | HOMOLOGACAO | PRODUCAO

    @Column(name = "mensagem_retorno", length = 500)
    private String mensagemRetorno;

    @Column(name = "codigo_sefaz", length = 15)
    private String codigoSefaz;

    @Column(name = "tentativas_emissao")
    private Integer tentativasEmissao = 1;

    @Column(name = "xml_autorizado", columnDefinition = "TEXT")
    private String xmlAutorizado;

    @Column(name = "xml_cancelamento", columnDefinition = "TEXT")
    private String xmlCancelamento;

    @Column(name = "motivo_cancelamento", length = 260)
    private String motivoCancelamento;

    @Column(name = "emitida_por", length = 120)
    private String emitidaPor;

    @Column(name = "emitida_em")
    private LocalDateTime emitidaEm;

    @Column(name = "cancelada_em")
    private LocalDateTime canceladaEm;

    @Column(name = "criado_em", nullable = false, updatable = false)
    private LocalDateTime criadoEm;

    @Column(name = "atualizado_em")
    private LocalDateTime atualizadoEm;

    public NotaFiscal() {
    }

    @PrePersist
    protected void aoCriar() {
        LocalDateTime agora = LocalDateTime.now();
        this.criadoEm = agora;
        this.atualizadoEm = agora;
        if (this.tentativasEmissao == null || this.tentativasEmissao < 1) {
            this.tentativasEmissao = 1;
        }
    }

    @PreUpdate
    protected void aoAtualizar() {
        this.atualizadoEm = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Pedido getPedido() { return pedido; }
    public void setPedido(Pedido pedido) { this.pedido = pedido; }
    public String getModelo() { return modelo; }
    public void setModelo(String modelo) { this.modelo = modelo; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getReferencia() { return referencia; }
    public void setReferencia(String referencia) { this.referencia = referencia; }
    public String getNumero() { return numero; }
    public void setNumero(String numero) { this.numero = numero; }
    public String getSerie() { return serie; }
    public void setSerie(String serie) { this.serie = serie; }
    public String getChaveAcesso() { return chaveAcesso; }
    public void setChaveAcesso(String chaveAcesso) { this.chaveAcesso = chaveAcesso; }
    public String getProtocolo() { return protocolo; }
    public void setProtocolo(String protocolo) { this.protocolo = protocolo; }
    public String getQrcodeUrl() { return qrcodeUrl; }
    public void setQrcodeUrl(String qrcodeUrl) { this.qrcodeUrl = qrcodeUrl; }
    public String getDanfeUrl() { return danfeUrl; }
    public void setDanfeUrl(String danfeUrl) { this.danfeUrl = danfeUrl; }
    public String getXmlUrl() { return xmlUrl; }
    public void setXmlUrl(String xmlUrl) { this.xmlUrl = xmlUrl; }
    public BigDecimal getValorTotal() { return valorTotal; }
    public void setValorTotal(BigDecimal valorTotal) { this.valorTotal = valorTotal; }
    public BigDecimal getValorTributosAprox() { return valorTributosAprox; }
    public void setValorTributosAprox(BigDecimal valorTributosAprox) { this.valorTributosAprox = valorTributosAprox; }
    public String getAmbiente() { return ambiente; }
    public void setAmbiente(String ambiente) { this.ambiente = ambiente; }
    public String getMensagemRetorno() { return mensagemRetorno; }
    public void setMensagemRetorno(String mensagemRetorno) { this.mensagemRetorno = mensagemRetorno; }
    public String getCodigoSefaz() { return codigoSefaz; }
    public void setCodigoSefaz(String codigoSefaz) { this.codigoSefaz = codigoSefaz; }
    public Integer getTentativasEmissao() { return tentativasEmissao != null ? tentativasEmissao : 1; }
    public void setTentativasEmissao(Integer tentativasEmissao) { this.tentativasEmissao = tentativasEmissao; }
    public String getXmlAutorizado() { return xmlAutorizado; }
    public void setXmlAutorizado(String xmlAutorizado) { this.xmlAutorizado = xmlAutorizado; }
    public String getXmlCancelamento() { return xmlCancelamento; }
    public void setXmlCancelamento(String xmlCancelamento) { this.xmlCancelamento = xmlCancelamento; }
    public String getMotivoCancelamento() { return motivoCancelamento; }
    public void setMotivoCancelamento(String motivoCancelamento) { this.motivoCancelamento = motivoCancelamento; }
    public String getEmitidaPor() { return emitidaPor; }
    public void setEmitidaPor(String emitidaPor) { this.emitidaPor = emitidaPor; }
    public LocalDateTime getEmitidaEm() { return emitidaEm; }
    public void setEmitidaEm(LocalDateTime emitidaEm) { this.emitidaEm = emitidaEm; }
    public LocalDateTime getCanceladaEm() { return canceladaEm; }
    public void setCanceladaEm(LocalDateTime canceladaEm) { this.canceladaEm = canceladaEm; }
    public LocalDateTime getCriadoEm() { return criadoEm; }
    public LocalDateTime getAtualizadoEm() { return atualizadoEm; }
    public void setAtualizadoEm(LocalDateTime atualizadoEm) { this.atualizadoEm = atualizadoEm; }
}
