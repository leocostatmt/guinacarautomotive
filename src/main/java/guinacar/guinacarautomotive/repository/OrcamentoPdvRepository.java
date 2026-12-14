package guinacar.guinacarautomotive.repository;

import guinacar.guinacarautomotive.model.OrcamentoPdv;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface OrcamentoPdvRepository extends JpaRepository<OrcamentoPdv, Long> {

    @EntityGraph(attributePaths = {"itens", "operador"})
    Optional<OrcamentoPdv> findWithDetailsById(Long id);

    @EntityGraph(attributePaths = {"itens", "operador"})
    @Query("""
            SELECT o FROM OrcamentoPdv o
            WHERE (:status IS NULL OR :status = '' OR :status = 'TODOS' OR o.status = :status)
              AND (
                  :busca IS NULL OR :busca = ''
                  OR LOWER(COALESCE(o.codigo, '')) LIKE LOWER(CONCAT('%', :busca, '%'))
                  OR LOWER(o.clienteNome) LIKE LOWER(CONCAT('%', :busca, '%'))
                  OR COALESCE(o.cpfNota, '') LIKE CONCAT('%', :busca, '%')
                  OR COALESCE(o.clienteTelefone, '') LIKE CONCAT('%', :busca, '%')
              )
            ORDER BY o.criadoEm DESC
            """)
    List<OrcamentoPdv> buscar(@Param("status") String status, @Param("busca") String busca);
}
