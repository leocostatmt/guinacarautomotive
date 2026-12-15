package guinacar.guinacarautomotive.repository;

import guinacar.guinacarautomotive.model.PdvDiaOperacional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface PdvDiaOperacionalRepository extends JpaRepository<PdvDiaOperacional, Long> {

    @EntityGraph(attributePaths = {"abertoPor", "reduzidoPor"})
    Optional<PdvDiaOperacional> findByDataOperacional(LocalDate dataOperacional);

    @EntityGraph(attributePaths = {"abertoPor", "reduzidoPor"})
    List<PdvDiaOperacional> findTop60ByOrderByDataOperacionalDesc();

    @EntityGraph(attributePaths = {"abertoPor", "reduzidoPor"})
    List<PdvDiaOperacional> findByStatusOrderByDataOperacionalAsc(String status);
}
