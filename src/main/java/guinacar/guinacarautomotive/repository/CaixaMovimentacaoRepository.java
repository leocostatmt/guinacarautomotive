package guinacar.guinacarautomotive.repository;

import guinacar.guinacarautomotive.model.CaixaMovimentacao;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CaixaMovimentacaoRepository extends JpaRepository<CaixaMovimentacao, Long> {

    @EntityGraph(attributePaths = {"operador"})
    List<CaixaMovimentacao> findBySessaoCaixaIdOrderByCriadoEmDesc(Long sessaoCaixaId);
}
