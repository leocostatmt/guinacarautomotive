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
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.time.LocalDateTime;

/**
 * Veículo cadastrado na Garagem da Oficina Mecânica, vinculado a um Cliente
 * da mesma base de dados da GuinaCar.
 */
@Entity
@Table(name = "oficina_veiculos", indexes = {
        @Index(name = "idx_oficina_veiculo_placa", columnList = "placa", unique = true),
        @Index(name = "idx_oficina_veiculo_cliente", columnList = "cliente_id")
})
public class OficinaVeiculo {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "cliente_id", nullable = false)
    private Usuario cliente;

    @Column(nullable = false, unique = true, length = 12)
    private String placa;

    @Column(nullable = false, length = 80)
    private String montadora;

    @Column(nullable = false, length = 100)
    private String modelo;

    @Column(name = "modelo_veiculo_id")
    private Long modeloVeiculoId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 24)
    private CarroceriaVeiculo carroceria = CarroceriaVeiculo.HATCH;

    @Column(nullable = false, length = 30)
    private String cor = "PRATA";

    @Column(name = "ano_fabricacao")
    private Integer anoFabricacao;

    @Column(name = "ano_modelo")
    private Integer anoModelo;

    @Column(length = 80)
    private String motorizacao;

    @Column(length = 30)
    private String combustivel = "FLEX";

    @Column(name = "km_atual")
    private Integer kmAtual = 0;

    @Column(length = 30)
    private String chassi;

    @Column(name = "foto_url", length = 500)
    private String fotoUrl;

    @Column(columnDefinition = "TEXT")
    private String observacoes;

    @Column(nullable = false)
    private boolean ativo = true;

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

    public Usuario getCliente() { return cliente; }
    public void setCliente(Usuario cliente) { this.cliente = cliente; }

    public String getPlaca() { return placa; }
    public void setPlaca(String placa) { this.placa = placa; }

    public String getMontadora() { return montadora; }
    public void setMontadora(String montadora) { this.montadora = montadora; }

    public String getModelo() { return modelo; }
    public void setModelo(String modelo) { this.modelo = modelo; }

    public Long getModeloVeiculoId() { return modeloVeiculoId; }
    public void setModeloVeiculoId(Long modeloVeiculoId) { this.modeloVeiculoId = modeloVeiculoId; }

    public CarroceriaVeiculo getCarroceria() { return carroceria; }
    public void setCarroceria(CarroceriaVeiculo carroceria) { this.carroceria = carroceria; }

    public String getCor() { return cor; }
    public void setCor(String cor) { this.cor = cor; }

    public Integer getAnoFabricacao() { return anoFabricacao; }
    public void setAnoFabricacao(Integer anoFabricacao) { this.anoFabricacao = anoFabricacao; }

    public Integer getAnoModelo() { return anoModelo; }
    public void setAnoModelo(Integer anoModelo) { this.anoModelo = anoModelo; }

    public String getMotorizacao() { return motorizacao; }
    public void setMotorizacao(String motorizacao) { this.motorizacao = motorizacao; }

    public String getCombustivel() { return combustivel; }
    public void setCombustivel(String combustivel) { this.combustivel = combustivel; }

    public Integer getKmAtual() { return kmAtual; }
    public void setKmAtual(Integer kmAtual) { this.kmAtual = kmAtual; }

    public String getChassi() { return chassi; }
    public void setChassi(String chassi) { this.chassi = chassi; }

    public String getFotoUrl() { return fotoUrl; }
    public void setFotoUrl(String fotoUrl) { this.fotoUrl = fotoUrl; }

    public String getObservacoes() { return observacoes; }
    public void setObservacoes(String observacoes) { this.observacoes = observacoes; }

    public boolean isAtivo() { return ativo; }
    public void setAtivo(boolean ativo) { this.ativo = ativo; }

    public LocalDateTime getCriadoEm() { return criadoEm; }
    public LocalDateTime getAtualizadoEm() { return atualizadoEm; }
}
