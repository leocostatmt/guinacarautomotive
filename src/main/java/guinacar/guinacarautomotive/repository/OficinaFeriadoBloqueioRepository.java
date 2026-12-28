package guinacar.guinacarautomotive.repository;

import guinacar.guinacarautomotive.model.OficinaFeriadoBloqueio;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;

public interface OficinaFeriadoBloqueioRepository extends JpaRepository<OficinaFeriadoBloqueio, Long> {

    @EntityGraph(attributePaths = {"mecanico"})
    List<OficinaFeriadoBloqueio> findAllByOrderByDataAsc();

    @EntityGraph(attributePaths = {"mecanico"})
    List<OficinaFeriadoBloqueio> findByDataBetweenOrRecorrenteAnualTrueOrderByDataAsc(LocalDate inicio, LocalDate fim);
}
