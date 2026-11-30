package guinacar.guinacarautomotive.repository;

import guinacar.guinacarautomotive.model.Promocao;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PromocaoRepository extends JpaRepository<Promocao, Long> {

    @EntityGraph(attributePaths = "produtos")
    List<Promocao> findAllByOrderByCriadoEmDesc();

    @EntityGraph(attributePaths = "produtos")
    List<Promocao> findByAtivaTrue();

    @EntityGraph(attributePaths = "produtos")
    Optional<Promocao> findWithProdutosById(Long id);

    @EntityGraph(attributePaths = "produtos")
    List<Promocao> findByProdutosId(Long produtoId);
}
