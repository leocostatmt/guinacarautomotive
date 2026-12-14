package guinacar.guinacarautomotive.model;

import jakarta.persistence.CascadeType;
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
import jakarta.persistence.OneToMany;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "pedidos")
public class Pedido {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "usuario_id", nullable = false)
    private Usuario usuario;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private StatusPedido status = StatusPedido.AGUARDANDO_PAGAMENTO;

    @Enumerated(EnumType.STRING)
    @Column(name = "canal_venda", length = 20)
    private CanalVenda canalVenda = CanalVenda.ONLINE;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "vendedor_id")
    private Usuario vendedor;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "sessao_caixa_id")
    private CaixaSessao sessaoCaixa;

    @Column(name = "cliente_nome_avulso", length = 150)
    private String clienteNomeAvulso;

    @Column(name = "cpf_nota", length = 18)
    private String cpfNota;

    @Column(name = "valor_recebido", precision = 12, scale = 2)
    private BigDecimal valorRecebido;

    @Column(precision = 12, scale = 2)
    private BigDecimal troco;

    @Column(name = "detalhes_pagamento_pdv", length = 400)
    private String detalhesPagamentoPdv;

    @Column(name = "numero_cupom_fiscal", length = 60)
    private String numeroCupomFiscal;

    @Column(name = "observacao_pdv", length = 400)
    private String observacaoPdv;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal subtotal;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal frete;

    @Column(precision = 12, scale = 2)
    private BigDecimal desconto = BigDecimal.ZERO;

    @Column(name = "cupom_codigo", length = 40)
    private String cupomCodigo;

    @Column(name = "desconto_cupom", precision = 12, scale = 2)
    private BigDecimal descontoCupom = BigDecimal.ZERO;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal total;

    // ---- Dados de Entrega ----
    @Column(length = 150)
    private String destinatario;

    @Column(length = 10)
    private String cep;

    @Column(length = 200)
    private String logradouro;

    @Column(length = 20)
    private String numero;

    @Column(length = 120)
    private String complemento;

    @Column(length = 120)
    private String bairro;

    @Column(length = 120)
    private String cidade;

    @Column(length = 2)
    private String estado;

    @Enumerated(EnumType.STRING)
    @Column(name = "tipo_entrega", length = 20)
    private TipoEntrega tipoEntrega = TipoEntrega.PADRAO;

    @Column(name = "prazo_entrega", length = 60)
    private String prazoEntrega;

    @Column(name = "codigo_rastreio", length = 60)
    private String codigoRastreio;

    @Column(length = 80)
    private String transportadora;

    @Column(name = "servico_frete_id", length = 40)
    private String servicoFreteId;

    @Column(name = "melhor_envio_order_id", length = 80)
    private String melhorEnvioOrderId;

    @Column(name = "enviado_em")
    private LocalDateTime enviadoEm;

    @Column(name = "entregue_em")
    private LocalDateTime entregueEm;

    // ---- Dados de Pagamento ----
    @Enumerated(EnumType.STRING)
    @Column(name = "forma_pagamento", length = 25)
    private FormaPagamento formaPagamento;

    @Enumerated(EnumType.STRING)
    @Column(name = "status_pagamento", length = 25)
    private StatusPagamento statusPagamento = StatusPagamento.PENDENTE;

    @Column(name = "gateway_pagamento", length = 30)
    private String gatewayPagamento = "SIMULADO";

    @Column(name = "gateway_payment_id", length = 80)
    private String gatewayPaymentId;

    private Integer parcelas = 1;

    @Column(name = "ultimos_digitos_cartao", length = 4)
    private String ultimosDigitosCartao;

    @Column(name = "bandeira_cartao", length = 30)
    private String bandeiraCartao;

    @Column(name = "codigo_transacao", length = 64)
    private String codigoTransacao;

    @Column(name = "codigo_pix", length = 512)
    private String codigoPix;

    @Column(name = "pix_qr_code_base64", columnDefinition = "TEXT")
    private String pixQrCodeBase64;

    @Column(name = "linha_digitavel_boleto", length = 80)
    private String linhaDigitavelBoleto;

    @Column(name = "boleto_url", length = 500)
    private String boletoUrl;

    @Column(name = "pagamento_expira_em")
    private LocalDateTime pagamentoExpiraEm;

    @Column(name = "pago_em")
    private LocalDateTime pagoEm;

    // ---- Cancelamento e Devolução (estilo Mercado Livre) ----
    @Column(name = "motivo_cancelamento", length = 160)
    private String motivoCancelamento;

    @Column(name = "observacao_cancelamento", length = 500)
    private String observacaoCancelamento;

    @Column(name = "cancelado_por", length = 30)
    private String canceladoPor;

    @Column(name = "cancelado_em")
    private LocalDateTime canceladoEm;

    @Column(name = "devolucao_solicitada_em")
    private LocalDateTime devolucaoSolicitadaEm;

    @Column(name = "resposta_devolucao", length = 500)
    private String respostaDevolucao;

    @Column(name = "criado_em", nullable = false, updatable = false)
    private LocalDateTime criadoEm;

    @OneToMany(mappedBy = "pedido", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<ItemPedido> itens = new ArrayList<>();

    public Pedido() {
    }

    @PrePersist
    protected void aoCriar() {
        this.criadoEm = LocalDateTime.now();
    }

    public void adicionarItem(ItemPedido item) {
        item.setPedido(this);
        this.itens.add(item);
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Usuario getUsuario() { return usuario; }
    public void setUsuario(Usuario usuario) { this.usuario = usuario; }
    public StatusPedido getStatus() { return status; }
    public void setStatus(StatusPedido status) { this.status = status; }
    public BigDecimal getSubtotal() { return subtotal; }
    public void setSubtotal(BigDecimal subtotal) { this.subtotal = subtotal; }
    public BigDecimal getFrete() { return frete; }
    public void setFrete(BigDecimal frete) { this.frete = frete; }
    public BigDecimal getDesconto() { return desconto; }
    public void setDesconto(BigDecimal desconto) { this.desconto = desconto; }
    public String getCupomCodigo() { return cupomCodigo; }
    public void setCupomCodigo(String cupomCodigo) { this.cupomCodigo = cupomCodigo; }
    public BigDecimal getDescontoCupom() { return descontoCupom; }
    public void setDescontoCupom(BigDecimal descontoCupom) { this.descontoCupom = descontoCupom; }
    public BigDecimal getTotal() { return total; }
    public void setTotal(BigDecimal total) { this.total = total; }
    public String getDestinatario() { return destinatario; }
    public void setDestinatario(String destinatario) { this.destinatario = destinatario; }
    public String getCep() { return cep; }
    public void setCep(String cep) { this.cep = cep; }
    public String getLogradouro() { return logradouro; }
    public void setLogradouro(String logradouro) { this.logradouro = logradouro; }
    public String getNumero() { return numero; }
    public void setNumero(String numero) { this.numero = numero; }
    public String getComplemento() { return complemento; }
    public void setComplemento(String complemento) { this.complemento = complemento; }
    public String getBairro() { return bairro; }
    public void setBairro(String bairro) { this.bairro = bairro; }
    public String getCidade() { return cidade; }
    public void setCidade(String cidade) { this.cidade = cidade; }
    public String getEstado() { return estado; }
    public void setEstado(String estado) { this.estado = estado; }
    public TipoEntrega getTipoEntrega() { return tipoEntrega; }
    public void setTipoEntrega(TipoEntrega tipoEntrega) { this.tipoEntrega = tipoEntrega; }
    public String getPrazoEntrega() { return prazoEntrega; }
    public void setPrazoEntrega(String prazoEntrega) { this.prazoEntrega = prazoEntrega; }
    public String getCodigoRastreio() { return codigoRastreio; }
    public void setCodigoRastreio(String codigoRastreio) { this.codigoRastreio = codigoRastreio; }
    public String getTransportadora() { return transportadora; }
    public void setTransportadora(String transportadora) { this.transportadora = transportadora; }
    public String getServicoFreteId() { return servicoFreteId; }
    public void setServicoFreteId(String servicoFreteId) { this.servicoFreteId = servicoFreteId; }
    public String getMelhorEnvioOrderId() { return melhorEnvioOrderId; }
    public void setMelhorEnvioOrderId(String melhorEnvioOrderId) { this.melhorEnvioOrderId = melhorEnvioOrderId; }
    public LocalDateTime getEnviadoEm() { return enviadoEm; }
    public void setEnviadoEm(LocalDateTime enviadoEm) { this.enviadoEm = enviadoEm; }
    public LocalDateTime getEntregueEm() { return entregueEm; }
    public void setEntregueEm(LocalDateTime entregueEm) { this.entregueEm = entregueEm; }
    public FormaPagamento getFormaPagamento() { return formaPagamento; }
    public void setFormaPagamento(FormaPagamento formaPagamento) { this.formaPagamento = formaPagamento; }
    public StatusPagamento getStatusPagamento() { return statusPagamento; }
    public void setStatusPagamento(StatusPagamento statusPagamento) { this.statusPagamento = statusPagamento; }
    public String getGatewayPagamento() { return gatewayPagamento; }
    public void setGatewayPagamento(String gatewayPagamento) { this.gatewayPagamento = gatewayPagamento; }
    public String getGatewayPaymentId() { return gatewayPaymentId; }
    public void setGatewayPaymentId(String gatewayPaymentId) { this.gatewayPaymentId = gatewayPaymentId; }
    public Integer getParcelas() { return parcelas; }
    public void setParcelas(Integer parcelas) { this.parcelas = parcelas; }
    public String getUltimosDigitosCartao() { return ultimosDigitosCartao; }
    public void setUltimosDigitosCartao(String ultimosDigitosCartao) { this.ultimosDigitosCartao = ultimosDigitosCartao; }
    public String getBandeiraCartao() { return bandeiraCartao; }
    public void setBandeiraCartao(String bandeiraCartao) { this.bandeiraCartao = bandeiraCartao; }
    public String getCodigoTransacao() { return codigoTransacao; }
    public void setCodigoTransacao(String codigoTransacao) { this.codigoTransacao = codigoTransacao; }
    public String getCodigoPix() { return codigoPix; }
    public void setCodigoPix(String codigoPix) { this.codigoPix = codigoPix; }
    public String getPixQrCodeBase64() { return pixQrCodeBase64; }
    public void setPixQrCodeBase64(String pixQrCodeBase64) { this.pixQrCodeBase64 = pixQrCodeBase64; }
    public String getLinhaDigitavelBoleto() { return linhaDigitavelBoleto; }
    public void setLinhaDigitavelBoleto(String linhaDigitavelBoleto) { this.linhaDigitavelBoleto = linhaDigitavelBoleto; }
    public String getBoletoUrl() { return boletoUrl; }
    public void setBoletoUrl(String boletoUrl) { this.boletoUrl = boletoUrl; }
    public LocalDateTime getPagamentoExpiraEm() { return pagamentoExpiraEm; }
    public void setPagamentoExpiraEm(LocalDateTime pagamentoExpiraEm) { this.pagamentoExpiraEm = pagamentoExpiraEm; }
    public LocalDateTime getPagoEm() { return pagoEm; }
    public void setPagoEm(LocalDateTime pagoEm) { this.pagoEm = pagoEm; }
    public String getMotivoCancelamento() { return motivoCancelamento; }
    public void setMotivoCancelamento(String motivoCancelamento) { this.motivoCancelamento = motivoCancelamento; }
    public String getObservacaoCancelamento() { return observacaoCancelamento; }
    public void setObservacaoCancelamento(String observacaoCancelamento) { this.observacaoCancelamento = observacaoCancelamento; }
    public String getCanceladoPor() { return canceladoPor; }
    public void setCanceladoPor(String canceladoPor) { this.canceladoPor = canceladoPor; }
    public LocalDateTime getCanceladoEm() { return canceladoEm; }
    public void setCanceladoEm(LocalDateTime canceladoEm) { this.canceladoEm = canceladoEm; }
    public LocalDateTime getDevolucaoSolicitadaEm() { return devolucaoSolicitadaEm; }
    public void setDevolucaoSolicitadaEm(LocalDateTime devolucaoSolicitadaEm) { this.devolucaoSolicitadaEm = devolucaoSolicitadaEm; }
    public String getRespostaDevolucao() { return respostaDevolucao; }
    public void setRespostaDevolucao(String respostaDevolucao) { this.respostaDevolucao = respostaDevolucao; }
    public LocalDateTime getCriadoEm() { return criadoEm; }
    public List<ItemPedido> getItens() { return itens; }
    public void setItens(List<ItemPedido> itens) { this.itens = itens; }
    public CanalVenda getCanalVenda() { return canalVenda != null ? canalVenda : CanalVenda.ONLINE; }
    public void setCanalVenda(CanalVenda canalVenda) { this.canalVenda = canalVenda; }
    public Usuario getVendedor() { return vendedor; }
    public void setVendedor(Usuario vendedor) { this.vendedor = vendedor; }
    public CaixaSessao getSessaoCaixa() { return sessaoCaixa; }
    public void setSessaoCaixa(CaixaSessao sessaoCaixa) { this.sessaoCaixa = sessaoCaixa; }
    public String getClienteNomeAvulso() { return clienteNomeAvulso; }
    public void setClienteNomeAvulso(String clienteNomeAvulso) { this.clienteNomeAvulso = clienteNomeAvulso; }
    public String getCpfNota() { return cpfNota; }
    public void setCpfNota(String cpfNota) { this.cpfNota = cpfNota; }
    public BigDecimal getValorRecebido() { return valorRecebido; }
    public void setValorRecebido(BigDecimal valorRecebido) { this.valorRecebido = valorRecebido; }
    public BigDecimal getTroco() { return troco; }
    public void setTroco(BigDecimal troco) { this.troco = troco; }
    public String getDetalhesPagamentoPdv() { return detalhesPagamentoPdv; }
    public void setDetalhesPagamentoPdv(String detalhesPagamentoPdv) { this.detalhesPagamentoPdv = detalhesPagamentoPdv; }
    public String getNumeroCupomFiscal() { return numeroCupomFiscal; }
    public void setNumeroCupomFiscal(String numeroCupomFiscal) { this.numeroCupomFiscal = numeroCupomFiscal; }
    public String getObservacaoPdv() { return observacaoPdv; }
    public void setObservacaoPdv(String observacaoPdv) { this.observacaoPdv = observacaoPdv; }
}
