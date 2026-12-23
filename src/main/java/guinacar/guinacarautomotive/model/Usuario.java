package guinacar.guinacarautomotive.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Usuário da loja (cliente ou administrador).
 * <p>
 * Os nomes de campo (nome, cpf, telefone, email, senha) seguem exatamente
 * os mesmos nomes já usados no formulário de src/pages/Register.jsx no
 * front-end. cpf e telefone são armazenados só com dígitos (normalizados
 * no AuthService antes de salvar).
 */
@Entity
@Table(name = "usuarios")
public class Usuario {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 150)
    private String nome;

    @Column(unique = true, length = 150)
    private String email;

    @Column(nullable = false)
    private String senha;

    @Column(unique = true, length = 11)
    private String cpf;

    @Column(name = "tipo_pessoa", length = 4, columnDefinition = "varchar(4) default 'PF'")
    private String tipoPessoa = "PF";

    @Column(name = "cnpj", unique = true, length = 14)
    private String cnpj;

    @Column(name = "razao_social", length = 180)
    private String razaoSocial;

    @Column(name = "inscricao_estadual", length = 30)
    private String inscricaoEstadual;

    @Column(length = 20)
    private String telefone;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Role role = Role.USER;

    @Column(length = 80)
    private String cargo;

    @Column(length = 80)
    private String departamento;

    @Column(nullable = false)
    private boolean ativo = true;

    @Column(name = "mecanico", nullable = false, columnDefinition = "boolean not null default false")
    private boolean mecanico = false;

    @Column(name = "comissao_mecanico_pct", precision = 5, scale = 2, columnDefinition = "numeric(5,2) default 0")
    private BigDecimal comissaoMecanicoPct = BigDecimal.ZERO;

    @Column(name = "foto_perfil_url", length = 500)
    private String fotoPerfilUrl;

    @Column(name = "token_recuperacao_senha", length = 255)
    private String tokenRecuperacaoSenha;

    @Column(name = "token_recuperacao_expiracao")
    private LocalDateTime tokenRecuperacaoExpiracao;

    @Column(name = "criado_em", nullable = false, updatable = false)
    private LocalDateTime criadoEm;

    @Column(name = "atualizado_em", nullable = false)
    private LocalDateTime atualizadoEm;

    public Usuario() {
    }

    @PrePersist
    protected void aoCriar() {
        LocalDateTime agora = LocalDateTime.now();
        this.criadoEm = agora;
        this.atualizadoEm = agora;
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

    public String getNome() {
        return nome;
    }

    public void setNome(String nome) {
        this.nome = nome;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getSenha() {
        return senha;
    }

    public void setSenha(String senha) {
        this.senha = senha;
    }

    public String getCpf() {
        return cpf;
    }

    public void setCpf(String cpf) {
        this.cpf = cpf;
    }

    public String getTipoPessoa() {
        return tipoPessoa != null && !tipoPessoa.isBlank() ? tipoPessoa : (cnpj != null && !cnpj.isBlank() ? "PJ" : "PF");
    }

    public void setTipoPessoa(String tipoPessoa) {
        this.tipoPessoa = tipoPessoa;
    }

    public String getCnpj() {
        return cnpj;
    }

    public void setCnpj(String cnpj) {
        this.cnpj = cnpj;
    }

    public String getRazaoSocial() {
        return razaoSocial;
    }

    public void setRazaoSocial(String razaoSocial) {
        this.razaoSocial = razaoSocial;
    }

    public String getInscricaoEstadual() {
        return inscricaoEstadual;
    }

    public void setInscricaoEstadual(String inscricaoEstadual) {
        this.inscricaoEstadual = inscricaoEstadual;
    }

    public boolean isPessoaJuridica() {
        return "PJ".equalsIgnoreCase(tipoPessoa) || (cnpj != null && !cnpj.isBlank());
    }

    /**
     * Retorna o CNPJ (14 dígitos) quando cadastrado, ou o CPF (11 dígitos), ou null.
     */
    public String getDocumentoPrincipal() {
        if (cnpj != null && !cnpj.isBlank()) {
            return cnpj;
        }
        return cpf;
    }

    public String getTelefone() {
        return telefone;
    }

    public void setTelefone(String telefone) {
        this.telefone = telefone;
    }

    public Role getRole() {
        return role;
    }

    public void setRole(Role role) {
        this.role = role;
    }

    public String getCargo() {
        return cargo;
    }

    public void setCargo(String cargo) {
        this.cargo = cargo;
    }

    public String getDepartamento() {
        return departamento;
    }

    public void setDepartamento(String departamento) {
        this.departamento = departamento;
    }

    public boolean isAtivo() {
        return ativo;
    }

    public void setAtivo(boolean ativo) {
        this.ativo = ativo;
    }

    public boolean isMecanico() {
        return mecanico;
    }

    public void setMecanico(boolean mecanico) {
        this.mecanico = mecanico;
    }

    public BigDecimal getComissaoMecanicoPct() {
        return comissaoMecanicoPct;
    }

    public void setComissaoMecanicoPct(BigDecimal comissaoMecanicoPct) {
        this.comissaoMecanicoPct = comissaoMecanicoPct;
    }

    public String getFotoPerfilUrl() {
        return fotoPerfilUrl;
    }

    public void setFotoPerfilUrl(String fotoPerfilUrl) {
        this.fotoPerfilUrl = fotoPerfilUrl;
    }

    public String getTokenRecuperacaoSenha() {
        return tokenRecuperacaoSenha;
    }

    public void setTokenRecuperacaoSenha(String tokenRecuperacaoSenha) {
        this.tokenRecuperacaoSenha = tokenRecuperacaoSenha;
    }

    public LocalDateTime getTokenRecuperacaoExpiracao() {
        return tokenRecuperacaoExpiracao;
    }

    public void setTokenRecuperacaoExpiracao(LocalDateTime tokenRecuperacaoExpiracao) {
        this.tokenRecuperacaoExpiracao = tokenRecuperacaoExpiracao;
    }

    public LocalDateTime getCriadoEm() {
        return criadoEm;
    }

    public LocalDateTime getAtualizadoEm() {
        return atualizadoEm;
    }
}
