package guinacar.guinacarautomotive.model;

import jakarta.persistence.*;

import java.time.LocalDateTime;

/**
 * Regra de disponibilidade semanal de horários para agendamentos online da oficina.
 * Quando {@code mecanico} é {@code null}, representa o Horário Padrão Global da Oficina
 * (aplicado automaticamente a todos os mecânicos e funcionários sem personalização).
 */
@Entity
@Table(
        name = "oficina_disponibilidade_mecanicos",
        indexes = {
                @Index(name = "idx_ofc_disp_mecanico_dia", columnList = "mecanico_id, dia_semana")
        }
)
public class OficinaDisponibilidadeMecanico {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "mecanico_id")
    private Usuario mecanico;

    /** Dia da semana ISO-8601: 1 = Segunda ... 6 = Sábado, 7 = Domingo. */
    @Column(name = "dia_semana", nullable = false)
    private int diaSemana;

    @Column(nullable = false)
    private boolean ativo = true;

    /** Horários habilitados separados por vírgula (ex.: "08:00,09:00,10:00,11:00,14:00,15:00,16:00,17:00"). */
    @Column(name = "horarios_csv", length = 200)
    private String horariosCsv;

    @Column(name = "atualizado_em", nullable = false)
    private LocalDateTime atualizadoEm;

    @PrePersist
    @PreUpdate
    protected void aoSalvar() {
        this.atualizadoEm = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Usuario getMecanico() { return mecanico; }
    public void setMecanico(Usuario mecanico) { this.mecanico = mecanico; }

    public int getDiaSemana() { return diaSemana; }
    public void setDiaSemana(int diaSemana) { this.diaSemana = diaSemana; }

    public boolean isAtivo() { return ativo; }
    public void setAtivo(boolean ativo) { this.ativo = ativo; }

    public String getHorariosCsv() { return horariosCsv; }
    public void setHorariosCsv(String horariosCsv) { this.horariosCsv = horariosCsv; }

    public LocalDateTime getAtualizadoEm() { return atualizadoEm; }
    public void setAtualizadoEm(LocalDateTime atualizadoEm) { this.atualizadoEm = atualizadoEm; }
}
