package guinacar.guinacarautomotive.model;

import jakarta.persistence.*;

import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * Feriados customizados (municipais/pontos facultativos), bloqueios de dia/horário,
 * folgas individuais de mecânicos ou exceções de abertura em feriados.
 */
@Entity
@Table(
        name = "oficina_feriados_bloqueios",
        indexes = {
                @Index(name = "idx_ofc_bloqueio_data", columnList = "data"),
                @Index(name = "idx_ofc_bloqueio_mecanico", columnList = "mecanico_id, data")
        }
)
public class OficinaFeriadoBloqueio {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private LocalDate data;

    @Column(name = "recorrente_anual", nullable = false)
    private boolean recorrenteAnual = false;

    /**
     * FERIADO | BLOQUEIO_DIA | BLOQUEIO_HORARIOS | FOLGA_MECANICO | ABERTO_EXCECAO
     */
    @Column(nullable = false, length = 30)
    private String tipo = "FERIADO";

    /** Quando null, aplica-se à oficina inteira; quando preenchido, apenas ao profissional. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "mecanico_id")
    private Usuario mecanico;

    /** Horários específicos bloqueados (ex.: "14:00,15:00,16:00,17:00"); null = dia inteiro. */
    @Column(name = "horarios_bloqueados_csv", length = 200)
    private String horariosBloqueadosCsv;

    @Column(nullable = false, length = 140)
    private String descricao;

    @Column(name = "criado_em", nullable = false, updatable = false)
    private LocalDateTime criadoEm;

    @PrePersist
    protected void aoCriar() {
        this.criadoEm = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public LocalDate getData() { return data; }
    public void setData(LocalDate data) { this.data = data; }

    public boolean isRecorrenteAnual() { return recorrenteAnual; }
    public void setRecorrenteAnual(boolean recorrenteAnual) { this.recorrenteAnual = recorrenteAnual; }

    public String getTipo() { return tipo; }
    public void setTipo(String tipo) { this.tipo = tipo; }

    public Usuario getMecanico() { return mecanico; }
    public void setMecanico(Usuario mecanico) { this.mecanico = mecanico; }

    public String getHorariosBloqueadosCsv() { return horariosBloqueadosCsv; }
    public void setHorariosBloqueadosCsv(String horariosBloqueadosCsv) { this.horariosBloqueadosCsv = horariosBloqueadosCsv; }

    public String getDescricao() { return descricao; }
    public void setDescricao(String descricao) { this.descricao = descricao; }

    public LocalDateTime getCriadoEm() { return criadoEm; }
}
