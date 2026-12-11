package guinacar.guinacarautomotive.repository;

import guinacar.guinacarautomotive.model.Notificacao;
import guinacar.guinacarautomotive.model.TipoNotificacao;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface NotificacaoRepository extends JpaRepository<Notificacao, Long> {

    List<Notificacao> findTop60ByUsuarioIdOrderByCriadaEmDesc(Long usuarioId);

    List<Notificacao> findTop60ByUsuarioIdAndTipoOrderByCriadaEmDesc(Long usuarioId, TipoNotificacao tipo);

    long countByUsuarioIdAndLidaFalse(Long usuarioId);

    boolean existsByUsuarioIdAndChaveDeduplicacaoAndCriadaEmAfter(
            Long usuarioId,
            String chaveDeduplicacao,
            LocalDateTime criadaEm
    );

    boolean existsByUsuarioIdAndTipoAndCriadaEmAfter(
            Long usuarioId,
            TipoNotificacao tipo,
            LocalDateTime criadaEm
    );

    Optional<Notificacao> findByIdAndUsuarioId(Long id, Long usuarioId);

    @Modifying
    @Query("UPDATE Notificacao n SET n.lida = true, n.lidaEm = :agora WHERE n.usuario.id = :usuarioId AND n.lida = false")
    int marcarTodasComoLidas(@Param("usuarioId") Long usuarioId, @Param("agora") LocalDateTime agora);

    void deleteByIdAndUsuarioId(Long id, Long usuarioId);

    void deleteByUsuarioIdAndLidaTrue(Long usuarioId);

    void deleteByUsuarioId(Long usuarioId);
}
