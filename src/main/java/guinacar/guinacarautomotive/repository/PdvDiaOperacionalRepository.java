package guinacar.guinacarautomotive.repository;

import guinacar.guinacarautomotive.model.PdvDiaOperacional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface PdvDiaOperacionalRepository extends JpaRepository<PdvDiaOperacional, Long> {

    @EntityGraph(attributePaths = {"abertoPor", "reduzidoPor"})
    Optional<PdvDiaOperacional> findByDataOperacionalAndTerminalCodigo(LocalDate dataOperacional, String terminalCodigo);

    @EntityGraph(attributePaths = {"abertoPor", "reduzidoPor"})
    List<PdvDiaOperacional> findByDataOperacionalOrderByTerminalCodigoAsc(LocalDate dataOperacional);

    @EntityGraph(attributePaths = {"abertoPor", "reduzidoPor"})
    List<PdvDiaOperacional> findTop60ByOrderByDataOperacionalDescTerminalCodigoAsc();

    @EntityGraph(attributePaths = {"abertoPor", "reduzidoPor"})
    List<PdvDiaOperacional> findTop60ByTerminalCodigoOrderByDataOperacionalDesc(String terminalCodigo);

    @EntityGraph(attributePaths = {"abertoPor", "reduzidoPor"})
    List<PdvDiaOperacional> findByStatusOrderByDataOperacionalAsc(String status);

    @EntityGraph(attributePaths = {"abertoPor", "reduzidoPor"})
    List<PdvDiaOperacional> findByTerminalCodigoAndStatusOrderByDataOperacionalAsc(String terminalCodigo, String status);
}
