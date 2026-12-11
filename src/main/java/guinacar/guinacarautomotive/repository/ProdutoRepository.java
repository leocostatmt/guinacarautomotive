package guinacar.guinacarautomotive.repository;

import guinacar.guinacarautomotive.model.Produto;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

/**
 * JpaSpecificationExecutor permite compor filtros dinâmicos (busca textual +
 * categoria + montadora, todos opcionais) sem precisar de um método de
 * consulta derivado para cada combinação possível — ver
 * {@link guinacar.guinacarautomotive.repository.spec.ProdutoSpecifications}.
 */
public interface ProdutoRepository extends JpaRepository<Produto, Long>, JpaSpecificationExecutor<Produto> {

    Optional<Produto> findBySlug(String slug);

    @EntityGraph(attributePaths = {"category"})
    List<Produto> findByActiveTrueOrderByCriadoEmDesc();

    @EntityGraph(attributePaths = {"category"})
    List<Produto> findBySlugIn(Collection<String> slugs);

    boolean existsBySlug(String slug);

    boolean existsBySlugAndIdNot(String slug, Long id);

    long countByActiveTrue();

    long countByActiveTrueAndStockLessThanEqual(Integer stock);
}
