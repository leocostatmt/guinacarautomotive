package guinacar.guinacarautomotive.repository;

import guinacar.guinacarautomotive.model.OficinaServicoCatalogo;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface OficinaServicoCatalogoRepository extends JpaRepository<OficinaServicoCatalogo, Long> {

    boolean existsByNomeIgnoreCase(String nome);

    @Query("""
            SELECT s FROM OficinaServicoCatalogo s
            WHERE (:ativo IS NULL OR s.ativo = :ativo)
              AND (:categoria IS NULL OR :categoria = '' OR UPPER(s.categoria) = UPPER(:categoria))
              AND (
                  :busca IS NULL OR :busca = ''
                  OR LOWER(s.nome) LIKE LOWER(CONCAT('%', :busca, '%'))
                  OR LOWER(COALESCE(s.descricao, '')) LIKE LOWER(CONCAT('%', :busca, '%'))
              )
            ORDER BY s.categoria ASC, s.nome ASC
            """)
    List<OficinaServicoCatalogo> buscar(
            @Param("busca") String busca,
            @Param("categoria") String categoria,
            @Param("ativo") Boolean ativo
    );
}
