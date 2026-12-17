package guinacar.guinacarautomotive.repository;

import guinacar.guinacarautomotive.model.NotaFiscalEvento;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface NotaFiscalEventoRepository extends JpaRepository<NotaFiscalEvento, Long> {

    List<NotaFiscalEvento> findByNotaFiscalIdOrderByCriadoEmDesc(Long notaFiscalId);

    List<NotaFiscalEvento> findTop40ByOrderByCriadoEmDesc();
}
