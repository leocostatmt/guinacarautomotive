package guinacar.guinacarautomotive.repository;

import guinacar.guinacarautomotive.model.ChatAutoAtendimentoConfig;
import guinacar.guinacarautomotive.model.TipoContextoChat;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface ChatAutoAtendimentoConfigRepository extends JpaRepository<ChatAutoAtendimentoConfig, Long> {

    Optional<ChatAutoAtendimentoConfig> findByContextoTipo(TipoContextoChat contextoTipo);
}
