package guinacar.guinacarautomotive.repository;

import guinacar.guinacarautomotive.model.ConversaChat;
import guinacar.guinacarautomotive.model.TipoContextoChat;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ConversaChatRepository extends JpaRepository<ConversaChat, Long> {

    Optional<ConversaChat> findByContextoTipoAndContextoId(TipoContextoChat contextoTipo, Long contextoId);

    @Query("""
            SELECT c FROM ConversaChat c
            JOIN FETCH c.cliente
            WHERE c.cliente.id = :clienteId
              AND c.contextoTipo = :tipo
              AND c.status <> guinacar.guinacarautomotive.model.StatusConversaChat.ENCERRADA
            ORDER BY c.ultimaMensagemEm DESC
            """)
    List<ConversaChat> findAbertasClientePorTipo(
            @Param("clienteId") Long clienteId,
            @Param("tipo") TipoContextoChat tipo
    );

    @Query("SELECT COALESCE(MAX(c.contextoId), 0) FROM ConversaChat c WHERE c.contextoTipo = :tipo")
    long findMaxContextoIdByTipo(@Param("tipo") TipoContextoChat tipo);

    @Query("""
            SELECT c FROM ConversaChat c
            JOIN FETCH c.cliente
            WHERE c.cliente.id = :clienteId
            ORDER BY c.ultimaMensagemEm DESC
            """)
    List<ConversaChat> findByClienteIdOrderByUltimaMensagemEmDesc(@Param("clienteId") Long clienteId);

    @Query("""
            SELECT c FROM ConversaChat c
            JOIN FETCH c.cliente
            ORDER BY c.naoLidasEquipe DESC, c.ultimaMensagemEm DESC
            """)
    List<ConversaChat> findAllComClienteOrderByPrioridade();

    @Query("SELECT COALESCE(SUM(c.naoLidasCliente), 0) FROM ConversaChat c WHERE c.cliente.id = :clienteId")
    long sumNaoLidasCliente(@Param("clienteId") Long clienteId);

    @Query("SELECT COALESCE(SUM(c.naoLidasEquipe), 0) FROM ConversaChat c")
    long sumNaoLidasEquipe();

    @Query("SELECT COALESCE(SUM(c.naoLidasEquipe), 0) FROM ConversaChat c WHERE c.contextoTipo IN :tipos")
    long sumNaoLidasEquipePorTipos(@Param("tipos") java.util.Collection<TipoContextoChat> tipos);

    @Query("SELECT COALESCE(SUM(c.naoLidasEquipe), 0) FROM ConversaChat c WHERE c.contextoTipo = :tipo")
    long sumNaoLidasEquipePorTipo(@Param("tipo") TipoContextoChat tipo);
}
