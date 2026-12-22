package guinacar.guinacarautomotive.model;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * Agendamento online de serviços no Centro Automotivo (Oficina Mecânica) realizado
 * pelo cliente através do site e gerenciado pelos administradores/equipe da GuinaCar.
 */
@Entity
@Table(
        name = "oficina_agendamentos",
        indexes = {
                @Index(name = "idx_ofc_agend_cliente", columnList = "cliente_id, data_agendada"),
                @Index(name = "idx_ofc_agend_data_status", columnList = "data_agendada, status"),
                @Index(name = "idx_ofc_agend_protocolo", columnList = "protocolo", unique = true)
        }
)
public class OficinaAgendamento {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 30)
    private String protocolo;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "cliente_id", nullable = false)
    private Usuario cliente;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "veiculo_id")
    private OficinaVeiculo veiculo;

    @Column(name = "placa_informada", nullable = false, length = 12)
    private String placaInformada;

    @Column(name = "montadora_informada", nullable = false, length = 80)
    private String montadoraInformada;

    @Column(name = "modelo_informado", nullable = false, length = 100)
    private String modeloInformado;

    @Column(name = "ano_informado")
    private Integer anoInformado;

    @Column(name = "cor_informada", length = 30)
    private String corInformada = "PRATA";

    @Column(name = "carroceria_informada", length = 24)
    private String carroceriaInformada = "HATCH";

    @Column(name = "telefone_contato", length = 20)
    private String telefoneContato;

    @Column(name = "data_agendada", nullable = false)
    private LocalDate dataAgendada;

    @Column(nullable = false, length = 20)
    private String periodo; // MANHA | TARDE

    @Column(name = "horario_preferencial", nullable = false, length = 10)
    private String horarioPreferencial; // ex: 08:00, 09:30, 11:00, 13:30, 15:00, 16:30

    @Column(name = "servicos_ids_csv", length = 400)
    private String servicosIdsCsv;

    @Column(name = "servicos_resumo", length = 1000)
    private String servicosResumo;

    @Column(name = "valor_estimado", nullable = false, precision = 12, scale = 2)
    private BigDecimal valorEstimado = BigDecimal.ZERO;

    @Column(name = "descricao_problema", length = 2000)
    private String descricaoProblema;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 24)
    private StatusAgendamentoOficina status = StatusAgendamentoOficina.PENDENTE;

    @Column(name = "observacao_oficina", length = 1000)
    private String observacaoOficina;

    @Column(name = "motivo_cancelamento", length = 500)
    private String motivoCancelamento;

    @Column(name = "ordem_servico_id")
    private Long ordemServicoId;

    @Column(name = "numero_os_gerada", length = 30)
    private String numeroOsGerada;

    @Column(name = "confirmado_em")
    private LocalDateTime confirmadoEm;

    @Column(name = "cancelado_em")
    private LocalDateTime canceladoEm;

    @Column(name = "criado_em", nullable = false, updatable = false)
    private LocalDateTime criadoEm;

    @Column(name = "atualizado_em", nullable = false)
    private LocalDateTime atualizadoEm;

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

    public String getProtocolo() { return protocolo; }
    public void setProtocolo(String protocolo) { this.protocolo = protocolo; }

    public Usuario getCliente() { return cliente; }
    public void setCliente(Usuario cliente) { this.cliente = cliente; }

    public OficinaVeiculo getVeiculo() { return veiculo; }
    public void setVeiculo(OficinaVeiculo veiculo) { this.veiculo = veiculo; }

    public String getPlacaInformada() { return placaInformada; }
    public void setPlacaInformada(String placaInformada) { this.placaInformada = placaInformada; }

    public String getMontadoraInformada() { return montadoraInformada; }
    public void setMontadoraInformada(String montadoraInformada) { this.montadoraInformada = montadoraInformada; }

    public String getModeloInformado() { return modeloInformado; }
    public void setModeloInformado(String modeloInformado) { this.modeloInformado = modeloInformado; }

    public Integer getAnoInformado() { return anoInformado; }
    public void setAnoInformado(Integer anoInformado) { this.anoInformado = anoInformado; }

    public String getCorInformada() { return corInformada; }
    public void setCorInformada(String corInformada) { this.corInformada = corInformada; }

    public String getCarroceriaInformada() { return carroceriaInformada; }
    public void setCarroceriaInformada(String carroceriaInformada) { this.carroceriaInformada = carroceriaInformada; }

    public String getTelefoneContato() { return telefoneContato; }
    public void setTelefoneContato(String telefoneContato) { this.telefoneContato = telefoneContato; }

    public LocalDate getDataAgendada() { return dataAgendada; }
    public void setDataAgendada(LocalDate dataAgendada) { this.dataAgendada = dataAgendada; }

    public String getPeriodo() { return periodo; }
    public void setPeriodo(String periodo) { this.periodo = periodo; }

    public String getHorarioPreferencial() { return horarioPreferencial; }
    public void setHorarioPreferencial(String horarioPreferencial) { this.horarioPreferencial = horarioPreferencial; }

    public String getServicosIdsCsv() { return servicosIdsCsv; }
    public void setServicosIdsCsv(String servicosIdsCsv) { this.servicosIdsCsv = servicosIdsCsv; }

    public String getServicosResumo() { return servicosResumo; }
    public void setServicosResumo(String servicosResumo) { this.servicosResumo = servicosResumo; }

    public BigDecimal getValorEstimado() { return valorEstimado; }
    public void setValorEstimado(BigDecimal valorEstimado) { this.valorEstimado = valorEstimado; }

    public String getDescricaoProblema() { return descricaoProblema; }
    public void setDescricaoProblema(String descricaoProblema) { this.descricaoProblema = descricaoProblema; }

    public StatusAgendamentoOficina getStatus() { return status; }
    public void setStatus(StatusAgendamentoOficina status) { this.status = status; }

    public String getObservacaoOficina() { return observacaoOficina; }
    public void setObservacaoOficina(String observacaoOficina) { this.observacaoOficina = observacaoOficina; }

    public String getMotivoCancelamento() { return motivoCancelamento; }
    public void setMotivoCancelamento(String motivoCancelamento) { this.motivoCancelamento = motivoCancelamento; }

    public Long getOrdemServicoId() { return ordemServicoId; }
    public void setOrdemServicoId(Long ordemServicoId) { this.ordemServicoId = ordemServicoId; }

    public String getNumeroOsGerada() { return numeroOsGerada; }
    public void setNumeroOsGerada(String numeroOsGerada) { this.numeroOsGerada = numeroOsGerada; }

    public LocalDateTime getConfirmadoEm() { return confirmadoEm; }
    public void setConfirmadoEm(LocalDateTime confirmadoEm) { this.confirmadoEm = confirmadoEm; }

    public LocalDateTime getCanceladoEm() { return canceladoEm; }
    public void setCanceladoEm(LocalDateTime canceladoEm) { this.canceladoEm = canceladoEm; }

    public LocalDateTime getCriadoEm() { return criadoEm; }
    public LocalDateTime getAtualizadoEm() { return atualizadoEm; }
}
