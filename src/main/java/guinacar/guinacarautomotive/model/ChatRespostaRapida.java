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
 * Resposta rápida pré-configurada (1 clique) para a equipe responder clientes no chat.
 */
@Entity
@Table(name = "chat_respostas_rapidas")
public class ChatRespostaRapida {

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

    @Column(nullable = false, length = 100)
    private String titulo;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String texto;

    public ChatRespostaRapida() {
    }

    public ChatRespostaRapida(ChatAutoAtendimentoConfig config,
                              String codigo,
                              int ordem,
                              String titulo,
                              String texto) {
        this.config = config;
        this.codigo = codigo;
        this.ordem = ordem;
        this.titulo = titulo;
        this.texto = texto;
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

    public String getTexto() {
        return texto;
    }

    public void setTexto(String texto) {
        this.texto = texto;
    }
}
