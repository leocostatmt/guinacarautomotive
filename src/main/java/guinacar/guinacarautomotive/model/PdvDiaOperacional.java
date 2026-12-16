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
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(
        name = "pdv_dias_operacionais",
        indexes = {
                @Index(name = "idx_pdv_dia_data_terminal", columnList = "data_operacional, terminal_codigo", unique = true),
                @Index(name = "idx_pdv_dia_status", columnList = "status")
        }
)
public class PdvDiaOperacional {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "data_operacional", nullable = false)
    private LocalDate dataOperacional;

    @Column(name = "terminal_codigo", nullable = false, length = 20, columnDefinition = "varchar(20) default 'PDV-01'")
    private String terminalCodigo = "PDV-01";

    @Column(nullable = false, length = 20)
    private String status = "ABERTO"; // ABERTO | REDUZIDO

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "aberto_por_id")
    private Usuario abertoPor;

    @Column(name = "aberto_em", nullable = false)
    private LocalDateTime abertoEm;

    @Column(name = "observacao_abertura", length = 400)
    private String observacaoAbertura;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reduzido_por_id")
    private Usuario reduzidoPor;

    @Column(name = "reduzido_em")
    private LocalDateTime reduzidoEm;

    @Column(name = "codigo_reducao", length = 40)
    private String codigoReducao;

    @Column(name = "observacao_reducao", length = 500)
    private String observacaoReducao;

    // Snapshot consolidado gravado no momento da Redução Z
    @Column(name = "quantidade_vendas")
    private Integer quantidadeVendas = 0;

    @Column(name = "quantidade_cancelamentos")
    private Integer quantidadeCancelamentos = 0;

    @Column(name = "quantidade_devolucoes")
    private Integer quantidadeDevolucoes = 0;

    @Column(name = "quantidade_notas_emitidas")
    private Integer quantidadeNotasEmitidas = 0;

    @Column(name = "quantidade_sessoes_caixa")
    private Integer quantidadeSessoesCaixa = 0;

    @Column(name = "total_vendas_bruto", precision = 12, scale = 2)
    private BigDecimal totalVendasBruto = BigDecimal.ZERO;

    @Column(name = "total_descontos", precision = 12, scale = 2)
    private BigDecimal totalDescontos = BigDecimal.ZERO;

    @Column(name = "total_liquido", precision = 12, scale = 2)
    private BigDecimal totalLiquido = BigDecimal.ZERO;

    @Column(name = "total_dinheiro", precision = 12, scale = 2)
    private BigDecimal totalDinheiro = BigDecimal.ZERO;

    @Column(name = "total_pix", precision = 12, scale = 2)
    private BigDecimal totalPix = BigDecimal.ZERO;

    @Column(name = "total_debito", precision = 12, scale = 2)
    private BigDecimal totalDebito = BigDecimal.ZERO;

    @Column(name = "total_credito", precision = 12, scale = 2)
    private BigDecimal totalCredito = BigDecimal.ZERO;

    @Column(name = "total_sangrias", precision = 12, scale = 2)
    private BigDecimal totalSangrias = BigDecimal.ZERO;

    @Column(name = "total_suprimentos", precision = 12, scale = 2)
    private BigDecimal totalSuprimentos = BigDecimal.ZERO;

    @Column(name = "total_diferenca_caixas", precision = 12, scale = 2)
    private BigDecimal totalDiferencaCaixas = BigDecimal.ZERO;

    public PdvDiaOperacional() {
    }

    @PrePersist
    protected void aoCriar() {
        if (this.abertoEm == null) {
            this.abertoEm = LocalDateTime.now();
        }
        if (this.dataOperacional == null) {
            this.dataOperacional = LocalDate.now();
        }
        if (this.terminalCodigo == null || this.terminalCodigo.isBlank()) {
            this.terminalCodigo = "PDV-01";
        }
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public LocalDate getDataOperacional() { return dataOperacional; }
    public void setDataOperacional(LocalDate dataOperacional) { this.dataOperacional = dataOperacional; }
    public String getTerminalCodigo() { return terminalCodigo; }
    public void setTerminalCodigo(String terminalCodigo) { this.terminalCodigo = terminalCodigo; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public Usuario getAbertoPor() { return abertoPor; }
    public void setAbertoPor(Usuario abertoPor) { this.abertoPor = abertoPor; }
    public LocalDateTime getAbertoEm() { return abertoEm; }
    public void setAbertoEm(LocalDateTime abertoEm) { this.abertoEm = abertoEm; }
    public String getObservacaoAbertura() { return observacaoAbertura; }
    public void setObservacaoAbertura(String observacaoAbertura) { this.observacaoAbertura = observacaoAbertura; }
    public Usuario getReduzidoPor() { return reduzidoPor; }
    public void setReduzidoPor(Usuario reduzidoPor) { this.reduzidoPor = reduzidoPor; }
    public LocalDateTime getReduzidoEm() { return reduzidoEm; }
    public void setReduzidoEm(LocalDateTime reduzidoEm) { this.reduzidoEm = reduzidoEm; }
    public String getCodigoReducao() { return codigoReducao; }
    public void setCodigoReducao(String codigoReducao) { this.codigoReducao = codigoReducao; }
    public String getObservacaoReducao() { return observacaoReducao; }
    public void setObservacaoReducao(String observacaoReducao) { this.observacaoReducao = observacaoReducao; }
    public Integer getQuantidadeVendas() { return quantidadeVendas; }
    public void setQuantidadeVendas(Integer quantidadeVendas) { this.quantidadeVendas = quantidadeVendas; }
    public Integer getQuantidadeCancelamentos() { return quantidadeCancelamentos; }
    public void setQuantidadeCancelamentos(Integer quantidadeCancelamentos) { this.quantidadeCancelamentos = quantidadeCancelamentos; }
    public Integer getQuantidadeDevolucoes() { return quantidadeDevolucoes; }
    public void setQuantidadeDevolucoes(Integer quantidadeDevolucoes) { this.quantidadeDevolucoes = quantidadeDevolucoes; }
    public Integer getQuantidadeNotasEmitidas() { return quantidadeNotasEmitidas; }
    public void setQuantidadeNotasEmitidas(Integer quantidadeNotasEmitidas) { this.quantidadeNotasEmitidas = quantidadeNotasEmitidas; }
    public Integer getQuantidadeSessoesCaixa() { return quantidadeSessoesCaixa; }
    public void setQuantidadeSessoesCaixa(Integer quantidadeSessoesCaixa) { this.quantidadeSessoesCaixa = quantidadeSessoesCaixa; }
    public BigDecimal getTotalVendasBruto() { return totalVendasBruto; }
    public void setTotalVendasBruto(BigDecimal totalVendasBruto) { this.totalVendasBruto = totalVendasBruto; }
    public BigDecimal getTotalDescontos() { return totalDescontos; }
    public void setTotalDescontos(BigDecimal totalDescontos) { this.totalDescontos = totalDescontos; }
    public BigDecimal getTotalLiquido() { return totalLiquido; }
    public void setTotalLiquido(BigDecimal totalLiquido) { this.totalLiquido = totalLiquido; }
    public BigDecimal getTotalDinheiro() { return totalDinheiro; }
    public void setTotalDinheiro(BigDecimal totalDinheiro) { this.totalDinheiro = totalDinheiro; }
    public BigDecimal getTotalPix() { return totalPix; }
    public void setTotalPix(BigDecimal totalPix) { this.totalPix = totalPix; }
    public BigDecimal getTotalDebito() { return totalDebito; }
    public void setTotalDebito(BigDecimal totalDebito) { this.totalDebito = totalDebito; }
    public BigDecimal getTotalCredito() { return totalCredito; }
    public void setTotalCredito(BigDecimal totalCredito) { this.totalCredito = totalCredito; }
    public BigDecimal getTotalSangrias() { return totalSangrias; }
    public void setTotalSangrias(BigDecimal totalSangrias) { this.totalSangrias = totalSangrias; }
    public BigDecimal getTotalSuprimentos() { return totalSuprimentos; }
    public void setTotalSuprimentos(BigDecimal totalSuprimentos) { this.totalSuprimentos = totalSuprimentos; }
    public BigDecimal getTotalDiferencaCaixas() { return totalDiferencaCaixas; }
    public void setTotalDiferencaCaixas(BigDecimal totalDiferencaCaixas) { this.totalDiferencaCaixas = totalDiferencaCaixas; }
}
