package guinacar.guinacarautomotive.repository;

import guinacar.guinacarautomotive.model.MensagemChat;
import guinacar.guinacarautomotive.model.RemetenteTipoChat;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface MensagemChatRepository extends JpaRepository<MensagemChat, Long> {

    @Query("""
            SELECT m FROM MensagemChat m
            LEFT JOIN FETCH m.remetente
            WHERE m.conversa.id = :conversaId
            ORDER BY m.criadaEm ASC, m.id ASC
            """)
    List<MensagemChat> findByConversaIdComRemetente(@Param("conversaId") Long conversaId);

    boolean existsByConversaIdAndRemetenteTipo(Long conversaId, RemetenteTipoChat remetenteTipo);

    @Modifying
    @Query("""
            UPDATE MensagemChat m
            SET m.lida = true
            WHERE m.conversa.id = :conversaId
              AND m.lida = false
              AND m.remetenteTipo IN :tipos
            """)
    int marcarComoLidasPorTipos(@Param("conversaId") Long conversaId,
                                @Param("tipos") List<RemetenteTipoChat> tipos);
}
