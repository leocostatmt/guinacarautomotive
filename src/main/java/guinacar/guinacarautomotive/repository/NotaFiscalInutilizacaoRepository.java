package guinacar.guinacarautomotive.repository;

import guinacar.guinacarautomotive.model.NotaFiscalInutilizacao;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;

public interface NotaFiscalInutilizacaoRepository extends JpaRepository<NotaFiscalInutilizacao, Long> {

    List<NotaFiscalInutilizacao> findAllByOrderByCriadoEmDesc();

    List<NotaFiscalInutilizacao> findByModeloAndSerieAndAnoOrderByNumeroInicialAsc(String modelo, String serie, Integer ano);

    List<NotaFiscalInutilizacao> findByCriadoEmBetweenOrderByCriadoEmDesc(LocalDateTime inicio, LocalDateTime fim);
}
