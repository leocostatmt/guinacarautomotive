package guinacar.guinacarautomotive.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.LocalDateTime;

/**
 * Conversa de atendimento estilo Mercado Livre vinculada a um Pedido da Loja
 * ou a uma Ordem de Serviço da Oficina Mecânica.
 */
@Entity
@Table(
        name = "chat_conversas",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_chat_conversa_contexto", columnNames = {"contexto_tipo", "contexto_id"})
        },
        indexes = {
                @Index(name = "idx_chat_conversa_cliente", columnList = "cliente_id"),
                @Index(name = "idx_chat_conversa_status", columnList = "status"),
                @Index(name = "idx_chat_conversa_ultima_msg", columnList = "ultima_mensagem_em")
        }
)
public class ConversaChat {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    @Column(name = "contexto_tipo", nullable = false, length = 24)
    private TipoContextoChat contextoTipo;

    @Column(name = "contexto_id", nullable = false)
    private Long contextoId;

    @Column(name = "referencia_codigo", nullable = false, length = 80)
    private String referenciaCodigo;

    @Column(name = "referencia_resumo", length = 220)
    private String referenciaResumo;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "cliente_id", nullable = false)
    private Usuario cliente;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 24)
    private StatusConversaChat status = StatusConversaChat.ABERTA;

    @Column(name = "atendimento_humano_solicitado", nullable = false)
    private boolean atendimentoHumanoSolicitado = false;

    @Column(name = "nao_lidas_cliente", nullable = false)
    private int naoLidasCliente = 0;

    @Column(name = "nao_lidas_equipe", nullable = false)
    private int naoLidasEquipe = 0;

    @Column(name = "ultima_mensagem_resumo", length = 260)
    private String ultimaMensagemResumo;

    @Column(name = "ultima_mensagem_em", nullable = false)
    private LocalDateTime ultimaMensagemEm;

    @Column(name = "criado_em", nullable = false, updatable = false)
    private LocalDateTime criadoEm;

    @Column(name = "atualizado_em", nullable = false)
    private LocalDateTime atualizadoEm;

    public ConversaChat() {
    }

    @PrePersist
    protected void aoCriar() {
        LocalDateTime agora = LocalDateTime.now();
        this.criadoEm = agora;
        this.atualizadoEm = agora;
        if (this.ultimaMensagemEm == null) {
            this.ultimaMensagemEm = agora;
        }
    }

    @PreUpdate
    protected void aoAtualizar() {
        this.atualizadoEm = LocalDateTime.now();
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public TipoContextoChat getContextoTipo() {
        return contextoTipo;
    }

    public void setContextoTipo(TipoContextoChat contextoTipo) {
        this.contextoTipo = contextoTipo;
    }

    public Long getContextoId() {
        return contextoId;
    }

    public void setContextoId(Long contextoId) {
        this.contextoId = contextoId;
    }

    public String getReferenciaCodigo() {
        return referenciaCodigo;
    }

    public void setReferenciaCodigo(String referenciaCodigo) {
        this.referenciaCodigo = referenciaCodigo;
    }

    public String getReferenciaResumo() {
        return referenciaResumo;
    }

    public void setReferenciaResumo(String referenciaResumo) {
        this.referenciaResumo = referenciaResumo;
    }

    public Usuario getCliente() {
        return cliente;
    }

    public void setCliente(Usuario cliente) {
        this.cliente = cliente;
    }

    public StatusConversaChat getStatus() {
        return status;
    }

    public void setStatus(StatusConversaChat status) {
        this.status = status;
    }

    public boolean isAtendimentoHumanoSolicitado() {
        return atendimentoHumanoSolicitado;
    }

    public void setAtendimentoHumanoSolicitado(boolean atendimentoHumanoSolicitado) {
        this.atendimentoHumanoSolicitado = atendimentoHumanoSolicitado;
    }

    public int getNaoLidasCliente() {
        return naoLidasCliente;
    }

    public void setNaoLidasCliente(int naoLidasCliente) {
        this.naoLidasCliente = Math.max(0, naoLidasCliente);
    }

    public int getNaoLidasEquipe() {
        return naoLidasEquipe;
    }

    public void setNaoLidasEquipe(int naoLidasEquipe) {
        this.naoLidasEquipe = Math.max(0, naoLidasEquipe);
    }

    public String getUltimaMensagemResumo() {
        return ultimaMensagemResumo;
    }

    public void setUltimaMensagemResumo(String ultimaMensagemResumo) {
        this.ultimaMensagemResumo = ultimaMensagemResumo;
    }

    public LocalDateTime getUltimaMensagemEm() {
        return ultimaMensagemEm;
    }

    public void setUltimaMensagemEm(LocalDateTime ultimaMensagemEm) {
        this.ultimaMensagemEm = ultimaMensagemEm;
    }

    public LocalDateTime getCriadoEm() {
        return criadoEm;
    }

    public LocalDateTime getAtualizadoEm() {
        return atualizadoEm;
    }
}
