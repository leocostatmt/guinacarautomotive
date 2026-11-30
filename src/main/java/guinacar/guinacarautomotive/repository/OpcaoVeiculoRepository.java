package guinacar.guinacarautomotive.repository;

import guinacar.guinacarautomotive.model.OpcaoVeiculo;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface OpcaoVeiculoRepository extends JpaRepository<OpcaoVeiculo, Long> {

    List<OpcaoVeiculo> findByTipoOrderByValorAsc(String tipo);

    boolean existsByTipoAndValorIgnoreCase(String tipo, String valor);
}
