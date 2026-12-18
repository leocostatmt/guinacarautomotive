package guinacar.guinacarautomotive.repository;

import guinacar.guinacarautomotive.model.OficinaServicoCatalogo;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface OficinaServicoCatalogoRepository extends JpaRepository<OficinaServicoCatalogo, Long> {

    boolean existsByNomeIgnoreCase(String nome);

    List<OficinaServicoCatalogo> findAllByOrderByCategoriaAscNomeAsc();
}
