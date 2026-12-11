package guinacar.guinacarautomotive.repository;

import guinacar.guinacarautomotive.model.HistoricoBusca;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface HistoricoBuscaRepository extends JpaRepository<HistoricoBusca, Long> {

    List<HistoricoBusca> findTop30ByUsuarioIdOrderByBuscadoEmDesc(Long usuarioId);

    Optional<HistoricoBusca> findFirstByUsuarioIdAndTermoIgnoreCase(Long usuarioId, String termo);

    @Query("""
            SELECT hb FROM HistoricoBusca hb
            JOIN FETCH hb.usuario u
            WHERE hb.buscadoEm >= :desde
              AND u.ativo = true
            ORDER BY hb.buscadoEm DESC
            """)
    List<HistoricoBusca> findRecentesComUsuarioAtivo(@Param("desde") LocalDateTime desde);

    void deleteByIdAndUsuarioId(Long id, Long usuarioId);

    void deleteByUsuarioId(Long usuarioId);
}
