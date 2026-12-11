package guinacar.guinacarautomotive.repository;

import guinacar.guinacarautomotive.model.PedidoEvento;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface PedidoEventoRepository extends JpaRepository<PedidoEvento, Long> {

    List<PedidoEvento> findByPedidoIdOrderByCriadoEmAsc(Long pedidoId);

    List<PedidoEvento> findByPedidoIdInOrderByCriadoEmAsc(Collection<Long> pedidoIds);
}
