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
    List<OrdemServico> findByStatusInOrderByAtualizadoEmDesc(Collection<StatusOrdemServico> statuses);

    @EntityGraph(attributePaths = {"veiculo", "cliente", "mecanico"})
    List<OrdemServico> findByStatusPagamentoOrderByAtualizadoEmDesc(StatusPagamentoOs statusPagamento);

    @EntityGraph(attributePaths = {"veiculo", "cliente", "mecanico"})
    List<OrdemServico> findByVeiculoIdOrderByCriadoEmDesc(Long veiculoId);

    long countByVeiculoId(Long veiculoId);

    @Query("SELECT COALESCE(MAX(o.id), 0) FROM OrdemServico o")
    long findMaxId();

    @EntityGraph(attributePaths = {"veiculo", "cliente", "mecanico"})
    @Query("""
            SELECT o FROM OrdemServico o
            WHERE (:status IS NULL OR o.status = :status)
              AND (:mecanicoId IS NULL OR o.mecanico.id = :mecanicoId)
              AND (:statusPagamento IS NULL OR o.statusPagamento = :statusPagamento)
              AND (:inicio IS NULL OR o.criadoEm >= :inicio)
              AND (:fim IS NULL OR o.criadoEm <= :fim)
              AND (
                  :busca IS NULL OR :busca = ''
                  OR UPPER(o.numeroOs) LIKE UPPER(CONCAT('%', :busca, '%'))
                  OR UPPER(o.veiculo.placa) LIKE UPPER(CONCAT('%', :busca, '%'))
                  OR LOWER(o.veiculo.montadora) LIKE LOWER(CONCAT('%', :busca, '%'))
                  OR LOWER(o.veiculo.modelo) LIKE LOWER(CONCAT('%', :busca, '%'))
                  OR LOWER(o.cliente.nome) LIKE LOWER(CONCAT('%', :busca, '%'))
                  OR o.cliente.cpf LIKE CONCAT('%', :busca, '%')
                  OR LOWER(COALESCE(o.queixaCliente, '')) LIKE LOWER(CONCAT('%', :busca, '%'))
              )
            ORDER BY o.criadoEm DESC
            """)
    List<OrdemServico> buscarAdmin(
            @Param("status") StatusOrdemServico status,
            @Param("mecanicoId") Long mecanicoId,
            @Param("statusPagamento") StatusPagamentoOs statusPagamento,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim,
            @Param("busca") String busca
    );

    @EntityGraph(attributePaths = {"veiculo", "cliente", "mecanico"})
    @Query("""
            SELECT o FROM OrdemServico o
            WHERE o.criadoEm >= :inicio AND o.criadoEm <= :fim
            ORDER BY o.criadoEm DESC
            """)
    List<OrdemServico> findPeriodo(@Param("inicio") LocalDateTime inicio, @Param("fim") LocalDateTime fim);
}
