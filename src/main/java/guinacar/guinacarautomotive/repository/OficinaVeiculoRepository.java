package guinacar.guinacarautomotive.repository;

import guinacar.guinacarautomotive.model.OficinaVeiculo;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface OficinaVeiculoRepository extends JpaRepository<OficinaVeiculo, Long> {

    Optional<OficinaVeiculo> findByPlacaIgnoreCase(String placa);

    boolean existsByPlacaIgnoreCase(String placa);

    @EntityGraph(attributePaths = {"cliente"})
    List<OficinaVeiculo> findByClienteIdOrderByAtualizadoEmDesc(Long clienteId);

    @EntityGraph(attributePaths = {"cliente"})
    List<OficinaVeiculo> findAllByOrderByAtualizadoEmDesc();
}
