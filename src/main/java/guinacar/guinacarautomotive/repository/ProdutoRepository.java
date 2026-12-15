package guinacar.guinacarautomotive.repository;

import guinacar.guinacarautomotive.model.Produto;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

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
    Optional<Produto> findFirstByCodigoBarrasIgnoreCaseAndActiveTrue(String codigoBarras);

    @EntityGraph(attributePaths = {"category"})
    Optional<Produto> findFirstBySkuIgnoreCaseAndActiveTrue(String sku);

    @EntityGraph(attributePaths = {"category"})
    Optional<Produto> findFirstByCodigoBarrasIgnoreCase(String codigoBarras);

    @EntityGraph(attributePaths = {"category"})
    Optional<Produto> findFirstBySkuIgnoreCase(String sku);

    boolean existsBySkuIgnoreCase(String sku);

    boolean existsBySkuIgnoreCaseAndIdNot(String sku, Long id);

    @EntityGraph(attributePaths = {"category"})
    @Query("""
            SELECT DISTINCT p FROM Produto p
            LEFT JOIN p.specs spec
            WHERE p.active = true
              AND (
                  :termo IS NULL OR :termo = ''
                  OR LOWER(p.name) LIKE LOWER(CONCAT('%', :termo, '%'))
                  OR LOWER(p.manufacturer) LIKE LOWER(CONCAT('%', :termo, '%'))
                  OR LOWER(COALESCE(p.sku, '')) LIKE LOWER(CONCAT('%', :termo, '%'))
                  OR LOWER(COALESCE(p.codigoBarras, '')) LIKE LOWER(CONCAT('%', :termo, '%'))
                  OR LOWER(COALESCE(p.localizacaoEstoque, '')) LIKE LOWER(CONCAT('%', :termo, '%'))
                  OR LOWER(COALESCE(spec.value, '')) LIKE LOWER(CONCAT('%', :termo, '%'))
                  OR LOWER(p.slug) LIKE LOWER(CONCAT('%', :termo, '%'))
              )
            ORDER BY p.name ASC
            """)
    List<Produto> buscarPdv(@Param("termo") String termo, Pageable pageable);

    @EntityGraph(attributePaths = {"category"})
    @Query("""
            SELECT DISTINCT p FROM Produto p
            LEFT JOIN p.specs spec
            LEFT JOIN p.compatibilidades comp
            LEFT JOIN comp.modelo mod
            LEFT JOIN mod.montadora mont
            WHERE (
                  :termo IS NULL OR :termo = ''
                  OR LOWER(p.name) LIKE LOWER(CONCAT('%', :termo, '%'))
                  OR LOWER(p.manufacturer) LIKE LOWER(CONCAT('%', :termo, '%'))
                  OR LOWER(COALESCE(p.sku, '')) LIKE LOWER(CONCAT('%', :termo, '%'))
                  OR LOWER(COALESCE(p.codigoBarras, '')) LIKE LOWER(CONCAT('%', :termo, '%'))
                  OR LOWER(COALESCE(p.ncm, '')) LIKE LOWER(CONCAT('%', :termo, '%'))
                  OR LOWER(COALESCE(p.cest, '')) LIKE LOWER(CONCAT('%', :termo, '%'))
                  OR LOWER(COALESCE(p.localizacaoEstoque, '')) LIKE LOWER(CONCAT('%', :termo, '%'))
                  OR LOWER(COALESCE(spec.value, '')) LIKE LOWER(CONCAT('%', :termo, '%'))
                  OR LOWER(p.slug) LIKE LOWER(CONCAT('%', :termo, '%'))
                  OR LOWER(COALESCE(mod.nome, '')) LIKE LOWER(CONCAT('%', :termo, '%'))
                  OR LOWER(COALESCE(mont.name, '')) LIKE LOWER(CONCAT('%', :termo, '%'))
            )
            ORDER BY p.name ASC
            """)
    List<Produto> buscarConsultaScannerPdv(@Param("termo") String termo, Pageable pageable);

    @EntityGraph(attributePaths = {"category"})
    @Query("""
            SELECT DISTINCT p FROM Produto p
            LEFT JOIN p.compatibilidades comp
            LEFT JOIN comp.modelo mod
            LEFT JOIN mod.montadora mont
            WHERE (
                  :termo IS NULL OR :termo = ''
                  OR LOWER(p.name) LIKE LOWER(CONCAT('%', :termo, '%'))
                  OR LOWER(p.manufacturer) LIKE LOWER(CONCAT('%', :termo, '%'))
                  OR LOWER(COALESCE(p.sku, '')) LIKE LOWER(CONCAT('%', :termo, '%'))
                  OR LOWER(COALESCE(p.codigoBarras, '')) LIKE LOWER(CONCAT('%', :termo, '%'))
                  OR LOWER(COALESCE(p.ncm, '')) LIKE LOWER(CONCAT('%', :termo, '%'))
                  OR LOWER(COALESCE(p.localizacaoEstoque, '')) LIKE LOWER(CONCAT('%', :termo, '%'))
                  OR LOWER(p.slug) LIKE LOWER(CONCAT('%', :termo, '%'))
                  OR LOWER(COALESCE(mod.nome, '')) LIKE LOWER(CONCAT('%', :termo, '%'))
                  OR LOWER(COALESCE(mont.name, '')) LIKE LOWER(CONCAT('%', :termo, '%'))
            )
              AND (
                  :filtro IS NULL OR :filtro = '' OR :filtro = 'TODOS'
                  OR (:filtro = 'DISPONIVEIS' AND p.active = true AND p.stock > 0)
                  OR (:filtro = 'BAIXO' AND p.active = true AND p.stock > 0 AND p.stock <= 5)
                  OR (:filtro = 'ESGOTADOS' AND p.stock <= 0)
                  OR (:filtro = 'INATIVOS' AND p.active = false)
              )
            ORDER BY p.name ASC
            """)
    List<Produto> buscarEstoquePdv(
            @Param("termo") String termo,
            @Param("filtro") String filtro,
            Pageable pageable
    );

    @EntityGraph(attributePaths = {"category"})
    List<Produto> findByActiveTrueOrderByCriadoEmDesc();

    @EntityGraph(attributePaths = {"category"})
    List<Produto> findBySlugIn(Collection<String> slugs);

    boolean existsBySlug(String slug);

    boolean existsBySlugAndIdNot(String slug, Long id);

    long countByActiveTrue();

    long countByActiveTrueAndStockLessThanEqual(Integer stock);

    long countByFornecedorId(Long fornecedorId);
}
