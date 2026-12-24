package guinacar.guinacarautomotive.repository;

import guinacar.guinacarautomotive.model.OrdemServico;
import guinacar.guinacarautomotive.model.StatusOrdemServico;
import guinacar.guinacarautomotive.model.StatusPagamentoOs;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface OrdemServicoRepository extends JpaRepository<OrdemServico, Long> {

    @EntityGraph(attributePaths = {"veiculo", "cliente", "mecanico", "criadoPor"})
    Optional<OrdemServico> findDetailedById(Long id);

    @EntityGraph(attributePaths = {"veiculo", "cliente", "mecanico"})
    Optional<OrdemServico> findDetailedByTokenPublico(String tokenPublico);

    @EntityGraph(attributePaths = {"veiculo", "cliente", "mecanico"})
    List<OrdemServico> findByStatusOrderByConcluidoEmDesc(StatusOrdemServico status);

    @EntityGraph(attributePaths = {"veiculo", "cliente", "mecanico"})
    List<OrdemServico> findAllByOrderByCriadoEmDesc();

    @EntityGraph(attributePaths = {"veiculo", "cliente", "mecanico"})
    List<OrdemServico> findByStatusInOrderByAtualizadoEmDesc(Collection<StatusOrdemServico> statuses);

    @EntityGraph(attributePaths = {"veiculo", "cliente", "mecanico"})
    List<OrdemServico> findByStatusPagamentoOrderByAtualizadoEmDesc(StatusPagamentoOs statusPagamento);

    @EntityGraph(attributePaths = {"veiculo", "cliente", "mecanico"})
    List<OrdemServico> findByVeiculoIdOrderByCriadoEmDesc(Long veiculoId);

    @EntityGraph(attributePaths = {"veiculo", "cliente", "mecanico"})
    List<OrdemServico> findByClienteIdOrderByCriadoEmDesc(Long clienteId);

    long countByVeiculoId(Long veiculoId);

    boolean existsByNumeroOs(String numeroOs);

    @Query("SELECT COALESCE(MAX(o.id), 0) FROM OrdemServico o")
    long findMaxId();

    @EntityGraph(attributePaths = {"veiculo", "cliente", "mecanico"})
    @Query("""
            SELECT o FROM OrdemServico o
            WHERE o.criadoEm >= :inicio AND o.criadoEm <= :fim
            ORDER BY o.criadoEm DESC
            """)
    List<OrdemServico> findPeriodo(@Param("inicio") LocalDateTime inicio, @Param("fim") LocalDateTime fim);
}
