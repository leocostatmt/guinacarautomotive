package guinacar.guinacarautomotive.repository;

import guinacar.guinacarautomotive.model.NotaFiscal;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface NotaFiscalRepository extends JpaRepository<NotaFiscal, Long> {

    @EntityGraph(attributePaths = {"pedido", "pedido.usuario"})
    List<NotaFiscal> findByPedidoIdOrderByCriadoEmDesc(Long pedidoId);

    @EntityGraph(attributePaths = {"pedido", "pedido.usuario"})
    Optional<NotaFiscal> findFirstByPedidoIdOrderByCriadoEmDesc(Long pedidoId);

    List<NotaFiscal> findByPedidoIdInOrderByCriadoEmDesc(Collection<Long> pedidoIds);

    @EntityGraph(attributePaths = {"pedido", "pedido.usuario"})
    List<NotaFiscal> findByStatusOrderByCriadoEmDesc(String status);

    @EntityGraph(attributePaths = {"pedido", "pedido.usuario"})
    List<NotaFiscal> findTop25ByStatusOrderByCriadoEmDesc(String status);

    long countByStatus(String status);

    long countByCriadoEmBetween(LocalDateTime inicio, LocalDateTime fim);

    @Query("""
            SELECT COALESCE(SUM(n.valorTotal), 0) FROM NotaFiscal n
            WHERE n.status = 'AUTORIZADA'
              AND n.emitidaEm >= :inicio
              AND n.emitidaEm <= :fim
            """)
    BigDecimal somarValorAutorizadoNoPeriodo(@Param("inicio") LocalDateTime inicio, @Param("fim") LocalDateTime fim);

    @EntityGraph(attributePaths = {"pedido", "pedido.usuario"})
    List<NotaFiscal> findByCriadoEmBetweenOrderByCriadoEmDesc(LocalDateTime inicio, LocalDateTime fim);

    @Query("""
            SELECT DISTINCT n.pedido.id FROM NotaFiscal n
            WHERE n.status IN ('AUTORIZADA', 'PROCESSANDO')
            """)
    List<Long> findPedidoIdsComNotaAtiva();

    @EntityGraph(attributePaths = {"pedido", "pedido.usuario"})
    @Query("""
            SELECT n FROM NotaFiscal n
            JOIN n.pedido p
            JOIN p.usuario u
            WHERE (:modelo IS NULL OR :modelo = '' OR n.modelo = :modelo)
              AND (:status IS NULL OR :status = '' OR n.status = :status)
              AND (
                  :busca IS NULL OR :busca = ''
                  OR LOWER(COALESCE(n.numero, '')) LIKE LOWER(CONCAT('%', :busca, '%'))
                  OR LOWER(COALESCE(n.chaveAcesso, '')) LIKE LOWER(CONCAT('%', :busca, '%'))
                  OR LOWER(COALESCE(n.referencia, '')) LIKE LOWER(CONCAT('%', :busca, '%'))
                  OR LOWER(COALESCE(n.codigoSefaz, '')) LIKE LOWER(CONCAT('%', :busca, '%'))
                  OR LOWER(u.nome) LIKE LOWER(CONCAT('%', :busca, '%'))
                  OR LOWER(COALESCE(p.clienteNomeAvulso, '')) LIKE LOWER(CONCAT('%', :busca, '%'))
                  OR CAST(p.id AS string) LIKE CONCAT('%', :busca, '%')
              )
            ORDER BY n.criadoEm DESC
            """)
    Page<NotaFiscal> buscarAdmin(
            @Param("modelo") String modelo,
            @Param("status") String status,
            @Param("busca") String busca,
            Pageable pageable
    );
}
