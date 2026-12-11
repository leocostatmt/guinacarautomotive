package guinacar.guinacarautomotive.repository;

import guinacar.guinacarautomotive.model.HistoricoVisualizacao;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface HistoricoVisualizacaoRepository extends JpaRepository<HistoricoVisualizacao, Long> {

    Optional<HistoricoVisualizacao> findByUsuarioIdAndProdutoId(Long usuarioId, Long produtoId);

    @EntityGraph(attributePaths = {"produto", "produto.category"})
    List<HistoricoVisualizacao> findTop40ByUsuarioIdOrderByVisualizadoEmDesc(Long usuarioId);

    @Query("""
            SELECT DISTINCT hv.usuario.id FROM HistoricoVisualizacao hv
            WHERE hv.visualizadoEm >= :desde
              AND (
                  hv.produto.category.id = :categoriaId
                  OR LOWER(hv.produto.manufacturer) = LOWER(:manufacturer)
              )
            """)
    List<Long> findUsuariosInteressadosPorCategoriaOuFabricante(
            @Param("categoriaId") Long categoriaId,
            @Param("manufacturer") String manufacturer,
            @Param("desde") LocalDateTime desde
    );

    void deleteByUsuarioIdAndProdutoId(Long usuarioId, Long produtoId);

    void deleteByUsuarioId(Long usuarioId);

    void deleteByProdutoId(Long produtoId);
}
