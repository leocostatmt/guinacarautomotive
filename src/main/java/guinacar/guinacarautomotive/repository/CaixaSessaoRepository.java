package guinacar.guinacarautomotive.repository;

import guinacar.guinacarautomotive.model.CaixaSessao;
import guinacar.guinacarautomotive.model.StatusCaixa;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface CaixaSessaoRepository extends JpaRepository<CaixaSessao, Long> {

    @EntityGraph(attributePaths = {"operador", "fechadoPor"})
    Optional<CaixaSessao> findFirstByOperadorIdAndStatusOrderByAbertoEmDesc(Long operadorId, StatusCaixa status);

    @EntityGraph(attributePaths = {"operador", "fechadoPor"})
    Optional<CaixaSessao> findFirstByTerminalCodigoAndStatusOrderByAbertoEmDesc(String terminalCodigo, StatusCaixa status);

    @EntityGraph(attributePaths = {"operador", "fechadoPor"})
    Optional<CaixaSessao> findWithOperadorById(Long id);

    @EntityGraph(attributePaths = {"operador", "fechadoPor"})
    List<CaixaSessao> findTop30ByOrderByAbertoEmDesc();

    @EntityGraph(attributePaths = {"operador", "fechadoPor"})
    List<CaixaSessao> findTop100ByOrderByAbertoEmDesc();

    @EntityGraph(attributePaths = {"operador", "fechadoPor"})
    List<CaixaSessao> findTop20ByOperadorIdOrderByAbertoEmDesc(Long operadorId);

    @EntityGraph(attributePaths = {"operador", "fechadoPor"})
    List<CaixaSessao> findByAbertoEmBetweenOrderByAbertoEmDesc(LocalDateTime inicio, LocalDateTime fim);

    @EntityGraph(attributePaths = {"operador", "fechadoPor"})
    List<CaixaSessao> findByTerminalCodigoAndAbertoEmBetweenOrderByAbertoEmDesc(String terminalCodigo, LocalDateTime inicio, LocalDateTime fim);

    @EntityGraph(attributePaths = {"operador", "fechadoPor"})
    List<CaixaSessao> findByStatusOrderByAbertoEmDesc(StatusCaixa status);
}
