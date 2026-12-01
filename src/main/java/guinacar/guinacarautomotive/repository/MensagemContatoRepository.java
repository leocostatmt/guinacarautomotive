package guinacar.guinacarautomotive.repository;

import guinacar.guinacarautomotive.model.MensagemContato;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MensagemContatoRepository extends JpaRepository<MensagemContato, Long> {
    List<MensagemContato> findAllByOrderByCriadoEmDesc();
}
