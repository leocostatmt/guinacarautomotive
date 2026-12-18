package guinacar.guinacarautomotive.repository;

import guinacar.guinacarautomotive.model.OficinaVeiculo;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface OficinaVeiculoRepository extends JpaRepository<OficinaVeiculo, Long> {

    Optional<OficinaVeiculo> findByPlacaIgnoreCase(String placa);

    boolean existsByPlacaIgnoreCase(String placa);

    @EntityGraph(attributePaths = {"cliente"})
    List<OficinaVeiculo> findByClienteIdOrderByAtualizadoEmDesc(Long clienteId);

    @EntityGraph(attributePaths = {"cliente"})
    @Query("""
            SELECT v FROM OficinaVeiculo v
            WHERE (:ativo IS NULL OR v.ativo = :ativo)
              AND (
                  :busca IS NULL OR :busca = ''
                  OR UPPER(v.placa) LIKE UPPER(CONCAT('%', :busca, '%'))
                  OR LOWER(v.montadora) LIKE LOWER(CONCAT('%', :busca, '%'))
                  OR LOWER(v.modelo) LIKE LOWER(CONCAT('%', :busca, '%'))
                  OR LOWER(v.cor) LIKE LOWER(CONCAT('%', :busca, '%'))
                  OR LOWER(v.cliente.nome) LIKE LOWER(CONCAT('%', :busca, '%'))
                  OR v.cliente.cpf LIKE CONCAT('%', :busca, '%')
                  OR COALESCE(v.cliente.telefone, '') LIKE CONCAT('%', :busca, '%')
              )
            ORDER BY v.atualizadoEm DESC
            """)
    List<OficinaVeiculo> buscar(@Param("busca") String busca, @Param("ativo") Boolean ativo);
}
