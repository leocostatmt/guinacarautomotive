package guinacar.guinacarautomotive.model;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/**
 * Configuração editável pelo Administrador para mensagens automáticas de primeiro atendimento
 * e respostas rápidas da equipe, separadas por canal (PEDIDO da Loja e ORDEM_SERVICO da Oficina).
 */
@Entity
@Table(name = "chat_auto_atendimento_config")
public class ChatAutoAtendimentoConfig {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    @Column(name = "contexto_tipo", nullable = false, unique = true, length = 24)
    private TipoContextoChat contextoTipo;

    @Column(nullable = false)
    private boolean ativo = true;

    @Column(name = "nome_assistente", nullable = false, length = 80)
    private String nomeAssistente = "Assistente GuinaCar";

    @Column(name = "horario_atendimento", length = 180)
    private String horarioAtendimento;

    @Column(name = "mensagem_boas_vindas", nullable = false, columnDefinition = "TEXT")
    private String mensagemBoasVindas;

    @Column(name = "mensagem_fallback", columnDefinition = "TEXT")
    private String mensagemFallback;

    @OneToMany(mappedBy = "config", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("ordem ASC, id ASC")
    private List<ChatOpcaoAutoAtendimento> opcoes = new ArrayList<>();

    @OneToMany(mappedBy = "config", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("ordem ASC, id ASC")
    private List<ChatRespostaRapida> respostasRapidas = new ArrayList<>();

    @Column(name = "atualizado_em", nullable = false)
    private LocalDateTime atualizadoEm;

    public ChatAutoAtendimentoConfig() {
    }

    @PrePersist
    @PreUpdate
    protected void aoSalvar() {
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

    public boolean isAtivo() {
        return ativo;
    }

    public void setAtivo(boolean ativo) {
        this.ativo = ativo;
    }

    public String getNomeAssistente() {
        return nomeAssistente;
    }

    public void setNomeAssistente(String nomeAssistente) {
        this.nomeAssistente = nomeAssistente;
    }

    public String getHorarioAtendimento() {
        return horarioAtendimento;
    }

    public void setHorarioAtendimento(String horarioAtendimento) {
        this.horarioAtendimento = horarioAtendimento;
    }

    public String getMensagemBoasVindas() {
        return mensagemBoasVindas;
    }

    public void setMensagemBoasVindas(String mensagemBoasVindas) {
        this.mensagemBoasVindas = mensagemBoasVindas;
    }

    public String getMensagemFallback() {
        return mensagemFallback;
    }

    public void setMensagemFallback(String mensagemFallback) {
        this.mensagemFallback = mensagemFallback;
    }

    public List<ChatOpcaoAutoAtendimento> getOpcoes() {
        return opcoes;
    }

    public void setOpcoes(List<ChatOpcaoAutoAtendimento> opcoes) {
        this.opcoes = opcoes;
    }

    public List<ChatRespostaRapida> getRespostasRapidas() {
        return respostasRapidas;
    }

    public void setRespostasRapidas(List<ChatRespostaRapida> respostasRapidas) {
        this.respostasRapidas = respostasRapidas;
    }

    public LocalDateTime getAtualizadoEm() {
        return atualizadoEm;
    }
}
