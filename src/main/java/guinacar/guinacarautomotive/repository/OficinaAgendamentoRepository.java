package guinacar.guinacarautomotive.repository;

import guinacar.guinacarautomotive.model.OficinaAgendamento;
import guinacar.guinacarautomotive.model.StatusAgendamentoOficina;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface OficinaAgendamentoRepository extends JpaRepository<OficinaAgendamento, Long> {

    @EntityGraph(attributePaths = {"cliente", "veiculo"})
    Optional<OficinaAgendamento> findDetailedById(Long id);

    @EntityGraph(attributePaths = {"cliente", "veiculo"})
    List<OficinaAgendamento> findByClienteIdOrderByDataAgendadaDescCriadoEmDesc(Long clienteId);

    @EntityGraph(attributePaths = {"cliente", "veiculo"})
    List<OficinaAgendamento> findAllByOrderByDataAgendadaAscHorarioPreferencialAscCriadoEmDesc();

    @EntityGraph(attributePaths = {"cliente", "veiculo"})
    List<OficinaAgendamento> findByDataAgendadaAndStatusNot(LocalDate dataAgendada, StatusAgendamentoOficina statusExcluido);

    @EntityGraph(attributePaths = {"cliente", "veiculo"})
    List<OficinaAgendamento> findByDataAgendadaBetweenOrderByDataAgendadaAscHorarioPreferencialAscCriadoEmAsc(
            LocalDate inicio,
            LocalDate fim
    );

    long countByStatusIn(Collection<StatusAgendamentoOficina> statuses);

    boolean existsByPlacaInformadaIgnoreCaseAndDataAgendadaAndStatusIn(
            String placaInformada,
            LocalDate dataAgendada,
            Collection<StatusAgendamentoOficina> statuses
    );

    @Query("SELECT COALESCE(MAX(a.id), 0) FROM OficinaAgendamento a")
    long findMaxId();
}
