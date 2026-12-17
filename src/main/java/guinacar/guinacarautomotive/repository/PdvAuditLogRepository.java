package guinacar.guinacarautomotive.repository;

import guinacar.guinacarautomotive.model.PdvAuditLog;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

public interface PdvAuditLogRepository extends JpaRepository<PdvAuditLog, Long>, JpaSpecificationExecutor<PdvAuditLog> {

    List<PdvAuditLog> findTop100BySessaoCaixaIdOrderByCriadoEmDesc(Long sessaoCaixaId);

    List<PdvAuditLog> findByCriadoEmBetweenOrderByCriadoEmAsc(LocalDateTime inicio, LocalDateTime fim);

    List<PdvAuditLog> findByTerminalCodigoAndCriadoEmBetweenOrderByCriadoEmAsc(String terminalCodigo, LocalDateTime inicio, LocalDateTime fim);

    @Query("""
            SELECT l FROM PdvAuditLog l
            WHERE (:acao IS NULL OR :acao = '' OR l.acao = :acao)
              AND (:sessaoId IS NULL OR l.sessaoCaixaId = :sessaoId)
              AND (
                  :busca IS NULL OR :busca = ''
                  OR LOWER(l.operadorNome) LIKE LOWER(CONCAT('%', :busca, '%'))
                  OR LOWER(COALESCE(l.detalhes, '')) LIKE LOWER(CONCAT('%', :busca, '%'))
                  OR CAST(COALESCE(l.pedidoId, 0) AS string) LIKE CONCAT('%', :busca, '%')
              )
            ORDER BY l.criadoEm DESC
            """)
    Page<PdvAuditLog> buscarLogs(
            @Param("acao") String acao,
            @Param("sessaoId") Long sessaoId,
            @Param("busca") String busca,
            Pageable pageable
    );
}
