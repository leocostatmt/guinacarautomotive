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
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;

/**
 * Ordem de Serviço / Orçamento do Centro Automotivo (Oficina Mecânica).
 * Compartilha Clientes, Mecânicos (Usuários) e Estoque de Peças com a Autopeças.
 */
@Entity
@Table(name = "oficina_ordens_servico", indexes = {
        @Index(name = "idx_oficina_os_numero", columnList = "numero_os", unique = true),
        @Index(name = "idx_oficina_os_status", columnList = "status"),
        @Index(name = "idx_oficina_os_veiculo", columnList = "veiculo_id"),
        @Index(name = "idx_oficina_os_mecanico", columnList = "mecanico_id"),
        @Index(name = "idx_oficina_os_pagamento", columnList = "status_pagamento"),
        @Index(name = "idx_oficina_os_criado", columnList = "criado_em")
})
public class OrdemServico {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "numero_os", nullable = false, unique = true, length = 30)
    private String numeroOs;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "veiculo_id", nullable = false)
    private OficinaVeiculo veiculo;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "cliente_id", nullable = false)
    private Usuario cliente;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "mecanico_id")
    private Usuario mecanico;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "criado_por_id")
    private Usuario criadoPor;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private StatusOrdemServico status = StatusOrdemServico.ORCAMENTO;

    @Column(name = "km_entrada")
    private Integer kmEntrada;

    @Column(name = "nivel_combustivel", length = 20)
    private String nivelCombustivel = "1/2";

    @Column(name = "queixa_cliente", columnDefinition = "TEXT")
    private String queixaCliente;

    @Column(name = "diagnostico_tecnico", columnDefinition = "TEXT")
    private String diagnosticoTecnico;

    @Column(name = "observacoes_internas", columnDefinition = "TEXT")
    private String observacoesInternas;

    @Column(name = "previsao_entrega")
    private LocalDateTime previsaoEntrega;

    @Column(name = "garantia_dias", nullable = false)
    private Integer garantiaDias = 90;

    @Column(name = "subtotal_pecas", nullable = false, precision = 12, scale = 2)
    private BigDecimal subtotalPecas = BigDecimal.ZERO;

    @Column(name = "subtotal_servicos", nullable = false, precision = 12, scale = 2)
    private BigDecimal subtotalServicos = BigDecimal.ZERO;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal desconto = BigDecimal.ZERO;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal total = BigDecimal.ZERO;

    @Column(name = "estoque_baixado", nullable = false)
    private boolean estoqueBaixado = false;

    @Enumerated(EnumType.STRING)
    @Column(name = "status_pagamento", nullable = false, length = 20)
    private StatusPagamentoOs statusPagamento = StatusPagamentoOs.PENDENTE;

    @Column(name = "forma_pagamento", length = 40)
    private String formaPagamento;

    @Column(name = "detalhes_pagamento", length = 200)
    private String detalhesPagamento;

    @Column(name = "parcelas")
    private Integer parcelas = 1;

    @Column(name = "pago_em")
    private LocalDateTime pagoEm;

    @Column(name = "pedido_pdv_id")
    private Long pedidoPdvId;

    @Column(name = "aprovado_em")
    private LocalDateTime aprovadoEm;

    @Column(name = "iniciado_em")
    private LocalDateTime iniciadoEm;

    @Column(name = "concluido_em")
    private LocalDateTime concluidoEm;

    @Column(name = "cancelado_em")
    private LocalDateTime canceladoEm;

    @Column(name = "motivo_cancelamento", length = 250)
    private String motivoCancelamento;

    @Column(name = "token_publico", unique = true, length = 64)
    private String tokenPublico;

    @Column(name = "box_elevador", length = 40)
    private String boxElevador;

    @Column(name = "checklist_json", columnDefinition = "TEXT")
    private String checklistJson;

    @Column(name = "proxima_revisao_data")
    private LocalDate proximaRevisaoData;

    @Column(name = "proxima_revisao_km")
    private Integer proximaRevisaoKm;

    @Column(name = "aprovado_online_por", length = 120)
    private String aprovadoOnlinePor;

    @Column(name = "criado_em", nullable = false, updatable = false)
    private LocalDateTime criadoEm;

    @Column(name = "atualizado_em", nullable = false)
    private LocalDateTime atualizadoEm;

    @OneToMany(mappedBy = "ordemServico", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("id ASC")
    private List<OrdemServicoItem> itens = new ArrayList<>();

    @OneToMany(mappedBy = "ordemServico", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("criadoEm ASC")
    private List<OrdemServicoFoto> fotos = new ArrayList<>();

    @OneToMany(mappedBy = "ordemServico", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("criadoEm DESC")
    private List<OrdemServicoEvento> eventos = new ArrayList<>();

    private static final SecureRandom TOKEN_RANDOM = new SecureRandom();

    public static String gerarTokenPublicoSeguro() {
        byte[] bytes = new byte[16];
        TOKEN_RANDOM.nextBytes(bytes);
        return HexFormat.of().formatHex(bytes);
    }

    @PrePersist
    protected void aoCriar() {
        LocalDateTime agora = LocalDateTime.now();
        this.criadoEm = agora;
        this.atualizadoEm = agora;
        if (this.tokenPublico == null || this.tokenPublico.isBlank()) {
            this.tokenPublico = gerarTokenPublicoSeguro();
        }
    }

    @PreUpdate
    protected void aoAtualizar() {
        this.atualizadoEm = LocalDateTime.now();
    }

    public void adicionarItem(OrdemServicoItem item) {
        item.setOrdemServico(this);
        this.itens.add(item);
    }

    public void adicionarFoto(OrdemServicoFoto foto) {
        foto.setOrdemServico(this);
        this.fotos.add(foto);
    }

    public void adicionarEvento(String tipo, String descricao, String autorNome) {
        OrdemServicoEvento ev = new OrdemServicoEvento();
        ev.setOrdemServico(this);
        ev.setTipo(tipo);
        ev.setDescricao(descricao);
        ev.setAutorNome(autorNome);
        this.eventos.add(ev);
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getNumeroOs() { return numeroOs; }
    public void setNumeroOs(String numeroOs) { this.numeroOs = numeroOs; }

    public OficinaVeiculo getVeiculo() { return veiculo; }
    public void setVeiculo(OficinaVeiculo veiculo) { this.veiculo = veiculo; }

    public Usuario getCliente() { return cliente; }
    public void setCliente(Usuario cliente) { this.cliente = cliente; }

    public Usuario getMecanico() { return mecanico; }
    public void setMecanico(Usuario mecanico) { this.mecanico = mecanico; }

    public Usuario getCriadoPor() { return criadoPor; }
    public void setCriadoPor(Usuario criadoPor) { this.criadoPor = criadoPor; }

    public StatusOrdemServico getStatus() { return status; }
    public void setStatus(StatusOrdemServico status) { this.status = status; }

    public Integer getKmEntrada() { return kmEntrada; }
    public void setKmEntrada(Integer kmEntrada) { this.kmEntrada = kmEntrada; }

    public String getNivelCombustivel() { return nivelCombustivel; }
    public void setNivelCombustivel(String nivelCombustivel) { this.nivelCombustivel = nivelCombustivel; }

    public String getQueixaCliente() { return queixaCliente; }
    public void setQueixaCliente(String queixaCliente) { this.queixaCliente = queixaCliente; }

    public String getDiagnosticoTecnico() { return diagnosticoTecnico; }
    public void setDiagnosticoTecnico(String diagnosticoTecnico) { this.diagnosticoTecnico = diagnosticoTecnico; }

    public String getObservacoesInternas() { return observacoesInternas; }
    public void setObservacoesInternas(String observacoesInternas) { this.observacoesInternas = observacoesInternas; }

    public LocalDateTime getPrevisaoEntrega() { return previsaoEntrega; }
    public void setPrevisaoEntrega(LocalDateTime previsaoEntrega) { this.previsaoEntrega = previsaoEntrega; }

    public Integer getGarantiaDias() { return garantiaDias; }
    public void setGarantiaDias(Integer garantiaDias) { this.garantiaDias = garantiaDias; }

    public BigDecimal getSubtotalPecas() { return subtotalPecas; }
    public void setSubtotalPecas(BigDecimal subtotalPecas) { this.subtotalPecas = subtotalPecas; }

    public BigDecimal getSubtotalServicos() { return subtotalServicos; }
    public void setSubtotalServicos(BigDecimal subtotalServicos) { this.subtotalServicos = subtotalServicos; }

    public BigDecimal getDesconto() { return desconto; }
    public void setDesconto(BigDecimal desconto) { this.desconto = desconto; }

    public BigDecimal getTotal() { return total; }
    public void setTotal(BigDecimal total) { this.total = total; }

    public boolean isEstoqueBaixado() { return estoqueBaixado; }
    public void setEstoqueBaixado(boolean estoqueBaixado) { this.estoqueBaixado = estoqueBaixado; }

    public StatusPagamentoOs getStatusPagamento() { return statusPagamento; }
    public void setStatusPagamento(StatusPagamentoOs statusPagamento) { this.statusPagamento = statusPagamento; }

    public String getFormaPagamento() { return formaPagamento; }
    public void setFormaPagamento(String formaPagamento) { this.formaPagamento = formaPagamento; }

    public String getDetalhesPagamento() { return detalhesPagamento; }
    public void setDetalhesPagamento(String detalhesPagamento) { this.detalhesPagamento = detalhesPagamento; }

    public Integer getParcelas() { return parcelas; }
    public void setParcelas(Integer parcelas) { this.parcelas = parcelas; }

    public LocalDateTime getPagoEm() { return pagoEm; }
    public void setPagoEm(LocalDateTime pagoEm) { this.pagoEm = pagoEm; }

    public Long getPedidoPdvId() { return pedidoPdvId; }
    public void setPedidoPdvId(Long pedidoPdvId) { this.pedidoPdvId = pedidoPdvId; }

    public LocalDateTime getAprovadoEm() { return aprovadoEm; }
    public void setAprovadoEm(LocalDateTime aprovadoEm) { this.aprovadoEm = aprovadoEm; }

    public LocalDateTime getIniciadoEm() { return iniciadoEm; }
    public void setIniciadoEm(LocalDateTime iniciadoEm) { this.iniciadoEm = iniciadoEm; }

    public LocalDateTime getConcluidoEm() { return concluidoEm; }
    public void setConcluidoEm(LocalDateTime concluidoEm) { this.concluidoEm = concluidoEm; }

    public LocalDateTime getCanceladoEm() { return canceladoEm; }
    public void setCanceladoEm(LocalDateTime canceladoEm) { this.canceladoEm = canceladoEm; }

    public String getMotivoCancelamento() { return motivoCancelamento; }
    public void setMotivoCancelamento(String motivoCancelamento) { this.motivoCancelamento = motivoCancelamento; }

    public String getTokenPublico() { return tokenPublico; }
    public void setTokenPublico(String tokenPublico) { this.tokenPublico = tokenPublico; }

    public String getBoxElevador() { return boxElevador; }
    public void setBoxElevador(String boxElevador) { this.boxElevador = boxElevador; }

    public String getChecklistJson() { return checklistJson; }
    public void setChecklistJson(String checklistJson) { this.checklistJson = checklistJson; }

    public LocalDate getProximaRevisaoData() { return proximaRevisaoData; }
    public void setProximaRevisaoData(LocalDate proximaRevisaoData) { this.proximaRevisaoData = proximaRevisaoData; }

    public Integer getProximaRevisaoKm() { return proximaRevisaoKm; }
    public void setProximaRevisaoKm(Integer proximaRevisaoKm) { this.proximaRevisaoKm = proximaRevisaoKm; }

    public String getAprovadoOnlinePor() { return aprovadoOnlinePor; }
    public void setAprovadoOnlinePor(String aprovadoOnlinePor) { this.aprovadoOnlinePor = aprovadoOnlinePor; }

    public LocalDateTime getCriadoEm() { return criadoEm; }
    public LocalDateTime getAtualizadoEm() { return atualizadoEm; }

    public List<OrdemServicoItem> getItens() { return itens; }
    public void setItens(List<OrdemServicoItem> itens) { this.itens = itens; }

    public List<OrdemServicoFoto> getFotos() { return fotos; }
    public void setFotos(List<OrdemServicoFoto> fotos) { this.fotos = fotos; }

    public List<OrdemServicoEvento> getEventos() { return eventos; }
    public void setEventos(List<OrdemServicoEvento> eventos) { this.eventos = eventos; }
}
