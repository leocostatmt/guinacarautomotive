package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.dto.auth.AuthResponse;
import guinacar.guinacarautomotive.dto.auth.CadastroRequest;
import guinacar.guinacarautomotive.dto.auth.LoginRequest;
import guinacar.guinacarautomotive.dto.auth.RecuperarSenhaRequest;
import guinacar.guinacarautomotive.dto.auth.RedefinirSenhaRequest;
import guinacar.guinacarautomotive.dto.auth.UsuarioResponse;
import guinacar.guinacarautomotive.exception.CredenciaisInvalidasException;
import guinacar.guinacarautomotive.exception.RecursoNaoEncontradoException;
import guinacar.guinacarautomotive.exception.RegraNegocioException;
import guinacar.guinacarautomotive.model.Role;
import guinacar.guinacarautomotive.model.Usuario;
import guinacar.guinacarautomotive.repository.UsuarioRepository;
import guinacar.guinacarautomotive.security.JwtService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.Locale;

@Service
public class AuthService {

    private static final int TOKEN_RECUPERACAO_VALIDADE_MINUTOS = 30;
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final UsuarioRepository usuarioRepository;
    private final PasswordEncoder passwordEncoder;
    private final PasswordPolicyValidator passwordPolicyValidator;
    private final CpfValidator cpfValidator;
    private final JwtService jwtService;
    private final EmailService emailService;

    public AuthService(UsuarioRepository usuarioRepository,
                        PasswordEncoder passwordEncoder,
                        PasswordPolicyValidator passwordPolicyValidator,
                        CpfValidator cpfValidator,
                        JwtService jwtService,
                        EmailService emailService) {
        this.usuarioRepository = usuarioRepository;
        this.passwordEncoder = passwordEncoder;
        this.passwordPolicyValidator = passwordPolicyValidator;
        this.cpfValidator = cpfValidator;
        this.jwtService = jwtService;
        this.emailService = emailService;
    }

    @Transactional
    public UsuarioResponse cadastrar(CadastroRequest request) {
        if (!request.senha().equals(request.confirmarSenha())) {
            throw new RegraNegocioException("As senhas não coincidem");
        }

        String emailNormalizado = normalizarEmail(request.email());
        String cpfNormalizado = request.cpf().replaceAll("\\D", "");
        String telefoneNormalizado = request.telefone().replaceAll("\\D", "");

        cpfValidator.validarOuLancar(cpfNormalizado);

        if (usuarioRepository.existsByEmailIgnoreCase(emailNormalizado)) {
            throw new RegraNegocioException("Este e-mail já está cadastrado");
        }
        passwordPolicyValidator.validar(request.senha());

        // Se o cliente já foi atendido presencialmente na oficina/balcão com este CPF (sem e-mail de login),
        // vincula e ativa a conta existente para preservar automaticamente todos os veículos e histórico de OS!
        Usuario usuario = usuarioRepository.findByCpf(cpfNormalizado).orElse(null);
        if (usuario != null) {
            if (usuario.getEmail() != null && !usuario.getEmail().isBlank()) {
                throw new RegraNegocioException("Este CPF já está cadastrado. Faça login ou recupere sua senha.");
            }
            if (usuario.getRole() != Role.USER) {
                throw new RegraNegocioException("Este CPF já está cadastrado");
            }
            usuario.setNome(request.nome().trim());
            usuario.setEmail(emailNormalizado);
            usuario.setSenha(passwordEncoder.encode(request.senha()));
            if (!telefoneNormalizado.isEmpty()) {
                usuario.setTelefone(telefoneNormalizado);
            }
            usuario.setAtivo(true);
            return toUsuarioResponse(usuarioRepository.save(usuario));
        }

        usuario = new Usuario();
        usuario.setNome(request.nome().trim());
        usuario.setEmail(emailNormalizado);
        usuario.setSenha(passwordEncoder.encode(request.senha()));
        usuario.setCpf(cpfNormalizado);
        usuario.setTelefone(telefoneNormalizado);
        usuario.setRole(Role.USER);
        usuario.setAtivo(true);

        return toUsuarioResponse(usuarioRepository.save(usuario));
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        String emailNormalizado = normalizarEmail(request.email());
        Usuario usuario = usuarioRepository.findByEmailIgnoreCase(emailNormalizado)
                .orElseThrow(CredenciaisInvalidasException::new);

        if (!usuario.isAtivo() || !passwordEncoder.matches(request.senha(), usuario.getSenha())) {
            throw new CredenciaisInvalidasException();
        }

        String token = jwtService.gerarToken(usuario.getId(), usuario.getEmail(), usuario.getRole().name());
        return new AuthResponse(token, "Bearer", toUsuarioResponse(usuario));
    }

    @Transactional
    public void recuperarSenha(RecuperarSenhaRequest request) {
        // Sempre "sucede" silenciosamente mesmo se o e-mail não existir ou estiver inativo,
        // pra não revelar quais contas estão cadastradas ou bloqueadas.
        String emailNormalizado = normalizarEmail(request.email());
        usuarioRepository.findByEmailIgnoreCase(emailNormalizado).ifPresent(usuario -> {
            if (!usuario.isAtivo()) {
                return;
            }
            String token = gerarTokenSeguro();
            usuario.setTokenRecuperacaoSenha(token);
            usuario.setTokenRecuperacaoExpiracao(LocalDateTime.now().plusMinutes(TOKEN_RECUPERACAO_VALIDADE_MINUTOS));
            usuarioRepository.save(usuario);
            emailService.enviarEmailRecuperacaoSenha(usuario, token);
        });
    }

    @Transactional
    public void redefinirSenha(RedefinirSenhaRequest request) {
        Usuario usuario = usuarioRepository.findByTokenRecuperacaoSenha(request.token())
                .orElseThrow(() -> new RegraNegocioException("Token de recuperação inválido"));

        if (!usuario.isAtivo()) {
            throw new RegraNegocioException("Conta desativada. Entre em contato com o suporte.");
        }

        if (usuario.getTokenRecuperacaoExpiracao() == null
                || usuario.getTokenRecuperacaoExpiracao().isBefore(LocalDateTime.now())) {
            throw new RegraNegocioException("Token de recuperação expirado. Solicite um novo.");
        }

        passwordPolicyValidator.validar(request.novaSenha());

        usuario.setSenha(passwordEncoder.encode(request.novaSenha()));
        usuario.setTokenRecuperacaoSenha(null);
        usuario.setTokenRecuperacaoExpiracao(null);
        usuarioRepository.save(usuario);
    }

    @Transactional(readOnly = true)
    public UsuarioResponse buscarPorEmail(String email) {
        Usuario usuario = usuarioRepository.findByEmailIgnoreCase(normalizarEmail(email))
                .orElseThrow(() -> new RecursoNaoEncontradoException("Usuário não encontrado"));
        return toUsuarioResponse(usuario);
    }

    private String normalizarEmail(String email) {
        return email != null ? email.trim().toLowerCase(Locale.ROOT) : "";
    }

    private String gerarTokenSeguro() {
        byte[] bytes = new byte[32];
        SECURE_RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private UsuarioResponse toUsuarioResponse(Usuario usuario) {
        return new UsuarioResponse(
                usuario.getId(),
                usuario.getNome(),
                usuario.getEmail(),
                usuario.getCpf(),
                usuario.getTelefone(),
                usuario.getRole().name(),
                usuario.getFotoPerfilUrl(),
                usuario.isMecanico(),
                usuario.getCargo());
    }
}
