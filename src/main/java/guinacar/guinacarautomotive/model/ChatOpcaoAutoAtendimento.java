package guinacar.guinacarautomotive.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

/**
 * Opção clicável de primeiro atendimento exibida ao cliente no chat (estilo Mercado Livre).
 */
@Entity
@Table(name = "chat_auto_atendimento_opcoes")
public class ChatOpcaoAutoAtendimento {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "config_id", nullable = false)
    private ChatAutoAtendimentoConfig config;

    @Column(name = "codigo", nullable = false, length = 60)
    private String codigo;

    @Column(nullable = false)
    private int ordem = 1;

    @Column(nullable = false, length = 140)
    private String titulo;

    @Column(name = "resposta_automatica", nullable = false, columnDefinition = "TEXT")
    private String respostaAutomatica;

    @Column(name = "chamar_atendente", nullable = false)
    private boolean chamarAtendente = true;

    @Column(nullable = false)
    private boolean ativo = true;

    public ChatOpcaoAutoAtendimento() {
    }

    public ChatOpcaoAutoAtendimento(ChatAutoAtendimentoConfig config,
                                    String codigo,
                                    int ordem,
                                    String titulo,
                                    String respostaAutomatica,
                                    boolean chamarAtendente,
                                    boolean ativo) {
        this.config = config;
        this.codigo = codigo;
        this.ordem = ordem;
        this.titulo = titulo;
        this.respostaAutomatica = respostaAutomatica;
        this.chamarAtendente = chamarAtendente;
        this.ativo = ativo;
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public ChatAutoAtendimentoConfig getConfig() {
        return config;
    }

    public void setConfig(ChatAutoAtendimentoConfig config) {
        this.config = config;
    }

    public String getCodigo() {
        return codigo;
    }

    public void setCodigo(String codigo) {
        this.codigo = codigo;
    }

    public int getOrdem() {
        return ordem;
    }

    public void setOrdem(int ordem) {
        this.ordem = ordem;
    }

    public String getTitulo() {
        return titulo;
    }

    public void setTitulo(String titulo) {
        this.titulo = titulo;
    }

    public String getRespostaAutomatica() {
        return respostaAutomatica;
    }

    public void setRespostaAutomatica(String respostaAutomatica) {
        this.respostaAutomatica = respostaAutomatica;
    }

    public boolean isChamarAtendente() {
        return chamarAtendente;
    }

    public void setChamarAtendente(boolean chamarAtendente) {
        this.chamarAtendente = chamarAtendente;
    }

    public boolean isAtivo() {
        return ativo;
    }

    public void setAtivo(boolean ativo) {
        this.ativo = ativo;
    }
}
