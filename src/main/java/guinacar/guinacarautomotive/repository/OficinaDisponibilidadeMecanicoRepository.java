package guinacar.guinacarautomotive.repository;

import guinacar.guinacarautomotive.model.OficinaDisponibilidadeMecanico;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface OficinaDisponibilidadeMecanicoRepository extends JpaRepository<OficinaDisponibilidadeMecanico, Long> {

    List<OficinaDisponibilidadeMecanico> findByMecanicoIsNullOrderByDiaSemanaAsc();

    @EntityGraph(attributePaths = {"mecanico"})
    List<OficinaDisponibilidadeMecanico> findByMecanicoIdOrderByDiaSemanaAsc(Long mecanicoId);

    @EntityGraph(attributePaths = {"mecanico"})
    List<OficinaDisponibilidadeMecanico> findAllByOrderByDiaSemanaAsc();

    void deleteByMecanicoIsNull();

    void deleteByMecanicoId(Long mecanicoId);
}
