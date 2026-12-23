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
import jakarta.persistence.Table;

import java.time.LocalDateTime;

@Entity
@Table(
        name = "chat_mensagens",
        indexes = {
                @Index(name = "idx_chat_msg_conversa_criada", columnList = "conversa_id, criada_em")
        }
)
public class MensagemChat {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "conversa_id", nullable = false)
    private ConversaChat conversa;

    @Enumerated(EnumType.STRING)
    @Column(name = "remetente_tipo", nullable = false, length = 16)
    private RemetenteTipoChat remetenteTipo;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "remetente_id")
    private Usuario remetente;

    @Column(name = "remetente_nome", nullable = false, length = 150)
    private String remetenteNome;

    @Column(name = "remetente_cargo", length = 80)
    private String remetenteCargo;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String conteudo;

    @Column(name = "anexo_url", length = 500)
    private String anexoUrl;

    @Column(name = "opcao_selecionada_titulo", length = 160)
    private String opcaoSelecionadaTitulo;

    @Column(nullable = false)
    private boolean lida = false;

    @Column(name = "criada_em", nullable = false, updatable = false)
    private LocalDateTime criadaEm;

    public MensagemChat() {
    }

    @PrePersist
    protected void aoCriar() {
        if (this.criadaEm == null) {
            this.criadaEm = LocalDateTime.now();
        }
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public ConversaChat getConversa() {
        return conversa;
    }

    public void setConversa(ConversaChat conversa) {
        this.conversa = conversa;
    }

    public RemetenteTipoChat getRemetenteTipo() {
        return remetenteTipo;
    }

    public void setRemetenteTipo(RemetenteTipoChat remetenteTipo) {
        this.remetenteTipo = remetenteTipo;
    }

    public Usuario getRemetente() {
        return remetente;
    }

    public void setRemetente(Usuario remetente) {
        this.remetente = remetente;
    }

    public String getRemetenteNome() {
        return remetenteNome;
    }

    public void setRemetenteNome(String remetenteNome) {
        this.remetenteNome = remetenteNome;
    }

    public String getRemetenteCargo() {
        return remetenteCargo;
    }

    public void setRemetenteCargo(String remetenteCargo) {
        this.remetenteCargo = remetenteCargo;
    }

    public String getConteudo() {
        return conteudo;
    }

    public void setConteudo(String conteudo) {
        this.conteudo = conteudo;
    }

    public String getAnexoUrl() {
        return anexoUrl;
    }

    public void setAnexoUrl(String anexoUrl) {
        this.anexoUrl = anexoUrl;
    }

    public String getOpcaoSelecionadaTitulo() {
        return opcaoSelecionadaTitulo;
    }

    public void setOpcaoSelecionadaTitulo(String opcaoSelecionadaTitulo) {
        this.opcaoSelecionadaTitulo = opcaoSelecionadaTitulo;
    }

    public boolean isLida() {
        return lida;
    }

    public void setLida(boolean lida) {
        this.lida = lida;
    }

    public LocalDateTime getCriadaEm() {
        return criadaEm;
    }

    public void setCriadaEm(LocalDateTime criadaEm) {
        this.criadaEm = criadaEm;
    }
}
