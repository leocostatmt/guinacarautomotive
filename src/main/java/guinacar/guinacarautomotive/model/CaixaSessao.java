package guinacar.guinacarautomotive.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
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
        name = "caixas_sessoes",
        indexes = {
                @Index(name = "idx_caixa_operador_status", columnList = "operador_id, status"),
                @Index(name = "idx_caixa_aberto_em", columnList = "aberto_em")
        }
)
public class CaixaSessao {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "terminal_codigo", nullable = false, length = 20, columnDefinition = "varchar(20) default 'PDV-01'")
    private String terminalCodigo = "PDV-01";

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "operador_id", nullable = false)
    private Usuario operador;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private StatusCaixa status = StatusCaixa.ABERTO;

    @Column(name = "saldo_inicial", nullable = false, precision = 12, scale = 2)
    private BigDecimal saldoInicial = BigDecimal.ZERO;

    @Column(name = "total_vendas_dinheiro", nullable = false, precision = 12, scale = 2)
    private BigDecimal totalVendasDinheiro = BigDecimal.ZERO;

    @Column(name = "total_vendas_pix", nullable = false, precision = 12, scale = 2)
    private BigDecimal totalVendasPix = BigDecimal.ZERO;

    @Column(name = "total_vendas_debito", nullable = false, precision = 12, scale = 2)
    private BigDecimal totalVendasDebito = BigDecimal.ZERO;

    @Column(name = "total_vendas_credito", nullable = false, precision = 12, scale = 2)
    private BigDecimal totalVendasCredito = BigDecimal.ZERO;

    @Column(name = "total_suprimentos", nullable = false, precision = 12, scale = 2)
    private BigDecimal totalSuprimentos = BigDecimal.ZERO;

    @Column(name = "total_sangrias", nullable = false, precision = 12, scale = 2)
    private BigDecimal totalSangrias = BigDecimal.ZERO;

    @Column(name = "total_estornos_dinheiro", nullable = false, precision = 12, scale = 2)
    private BigDecimal totalEstornosDinheiro = BigDecimal.ZERO;

    @Column(name = "saldo_esperado_dinheiro", precision = 12, scale = 2)
    private BigDecimal saldoEsperadoDinheiro = BigDecimal.ZERO;

    @Column(name = "saldo_informado_fechamento", precision = 12, scale = 2)
    private BigDecimal saldoInformadoFechamento;

    @Column(name = "diferenca_fechamento", precision = 12, scale = 2)
    private BigDecimal diferencaFechamento;

    @Column(name = "quantidade_vendas", nullable = false)
    private Integer quantidadeVendas = 0;

    @Column(name = "quantidade_cancelamentos", nullable = false)
    private Integer quantidadeCancelamentos = 0;

    @Column(name = "observacao_abertura", length = 300)
    private String observacaoAbertura;

    @Column(name = "observacao_fechamento", length = 400)
    private String observacaoFechamento;

    @Column(name = "motivo_fechamento", length = 30)
    private String motivoFechamento; // ENCERRAMENTO_TURNO | TROCA_TURNO

    @Column(name = "aberto_em", nullable = false, updatable = false)
    private LocalDateTime abertoEm;

    @Column(name = "fechado_em")
    private LocalDateTime fechadoEm;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "fechado_por_id")
    private Usuario fechadoPor;

    public CaixaSessao() {
    }

    @PrePersist
    protected void aoCriar() {
        if (this.abertoEm == null) {
            this.abertoEm = LocalDateTime.now();
        }
        if (this.terminalCodigo == null || this.terminalCodigo.isBlank()) {
            this.terminalCodigo = "PDV-01";
        }
        recalcularSaldoEsperadoDinheiro();
    }

    public void recalcularSaldoEsperadoDinheiro() {
        BigDecimal ini = saldoInicial != null ? saldoInicial : BigDecimal.ZERO;
        BigDecimal din = totalVendasDinheiro != null ? totalVendasDinheiro : BigDecimal.ZERO;
        BigDecimal sup = totalSuprimentos != null ? totalSuprimentos : BigDecimal.ZERO;
        BigDecimal san = totalSangrias != null ? totalSangrias : BigDecimal.ZERO;
        BigDecimal est = totalEstornosDinheiro != null ? totalEstornosDinheiro : BigDecimal.ZERO;
        this.saldoEsperadoDinheiro = ini.add(din).add(sup).subtract(san).subtract(est);
    }

    public BigDecimal getTotalVendidoBruto() {
        return (totalVendasDinheiro != null ? totalVendasDinheiro : BigDecimal.ZERO)
                .add(totalVendasPix != null ? totalVendasPix : BigDecimal.ZERO)
                .add(totalVendasDebito != null ? totalVendasDebito : BigDecimal.ZERO)
                .add(totalVendasCredito != null ? totalVendasCredito : BigDecimal.ZERO);
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getTerminalCodigo() { return terminalCodigo; }
    public void setTerminalCodigo(String terminalCodigo) { this.terminalCodigo = terminalCodigo; }
    public Usuario getOperador() { return operador; }
    public void setOperador(Usuario operador) { this.operador = operador; }
    public StatusCaixa getStatus() { return status; }
    public void setStatus(StatusCaixa status) { this.status = status; }
    public BigDecimal getSaldoInicial() { return saldoInicial; }
    public void setSaldoInicial(BigDecimal saldoInicial) { this.saldoInicial = saldoInicial; }
    public BigDecimal getTotalVendasDinheiro() { return totalVendasDinheiro; }
    public void setTotalVendasDinheiro(BigDecimal totalVendasDinheiro) { this.totalVendasDinheiro = totalVendasDinheiro; }
    public BigDecimal getTotalVendasPix() { return totalVendasPix; }
    public void setTotalVendasPix(BigDecimal totalVendasPix) { this.totalVendasPix = totalVendasPix; }
    public BigDecimal getTotalVendasDebito() { return totalVendasDebito; }
    public void setTotalVendasDebito(BigDecimal totalVendasDebito) { this.totalVendasDebito = totalVendasDebito; }
    public BigDecimal getTotalVendasCredito() { return totalVendasCredito; }
    public void setTotalVendasCredito(BigDecimal totalVendasCredito) { this.totalVendasCredito = totalVendasCredito; }
    public BigDecimal getTotalSuprimentos() { return totalSuprimentos; }
    public void setTotalSuprimentos(BigDecimal totalSuprimentos) { this.totalSuprimentos = totalSuprimentos; }
    public BigDecimal getTotalSangrias() { return totalSangrias; }
    public void setTotalSangrias(BigDecimal totalSangrias) { this.totalSangrias = totalSangrias; }
    public BigDecimal getTotalEstornosDinheiro() { return totalEstornosDinheiro; }
    public void setTotalEstornosDinheiro(BigDecimal totalEstornosDinheiro) { this.totalEstornosDinheiro = totalEstornosDinheiro; }
    public BigDecimal getSaldoEsperadoDinheiro() { return saldoEsperadoDinheiro; }
    public void setSaldoEsperadoDinheiro(BigDecimal saldoEsperadoDinheiro) { this.saldoEsperadoDinheiro = saldoEsperadoDinheiro; }
    public BigDecimal getSaldoInformadoFechamento() { return saldoInformadoFechamento; }
    public void setSaldoInformadoFechamento(BigDecimal saldoInformadoFechamento) { this.saldoInformadoFechamento = saldoInformadoFechamento; }
    public BigDecimal getDiferencaFechamento() { return diferencaFechamento; }
    public void setDiferencaFechamento(BigDecimal diferencaFechamento) { this.diferencaFechamento = diferencaFechamento; }
    public Integer getQuantidadeVendas() { return quantidadeVendas; }
    public void setQuantidadeVendas(Integer quantidadeVendas) { this.quantidadeVendas = quantidadeVendas; }
    public Integer getQuantidadeCancelamentos() { return quantidadeCancelamentos; }
    public void setQuantidadeCancelamentos(Integer quantidadeCancelamentos) { this.quantidadeCancelamentos = quantidadeCancelamentos; }
    public String getObservacaoAbertura() { return observacaoAbertura; }
    public void setObservacaoAbertura(String observacaoAbertura) { this.observacaoAbertura = observacaoAbertura; }
    public String getObservacaoFechamento() { return observacaoFechamento; }
    public void setObservacaoFechamento(String observacaoFechamento) { this.observacaoFechamento = observacaoFechamento; }
    public String getMotivoFechamento() { return motivoFechamento; }
    public void setMotivoFechamento(String motivoFechamento) { this.motivoFechamento = motivoFechamento; }
    public LocalDateTime getAbertoEm() { return abertoEm; }
    public void setAbertoEm(LocalDateTime abertoEm) { this.abertoEm = abertoEm; }
    public LocalDateTime getFechadoEm() { return fechadoEm; }
    public void setFechadoEm(LocalDateTime fechadoEm) { this.fechadoEm = fechadoEm; }
    public Usuario getFechadoPor() { return fechadoPor; }
    public void setFechadoPor(Usuario fechadoPor) { this.fechadoPor = fechadoPor; }
}
