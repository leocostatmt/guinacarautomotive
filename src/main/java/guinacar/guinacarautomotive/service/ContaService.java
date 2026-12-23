package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.dto.auth.UsuarioResponse;
import guinacar.guinacarautomotive.dto.conta.AlterarSenhaRequest;
import guinacar.guinacarautomotive.dto.conta.AtualizarPerfilRequest;
import guinacar.guinacarautomotive.exception.RecursoNaoEncontradoException;
import guinacar.guinacarautomotive.exception.RegraNegocioException;
import guinacar.guinacarautomotive.model.Usuario;
import guinacar.guinacarautomotive.repository.UsuarioRepository;
import guinacar.guinacarautomotive.security.ImageMagicBytesValidator;
import guinacar.guinacarautomotive.security.ImageMagicBytesValidator.DetectedImage;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.util.Set;

@Service
public class ContaService {

    private static final long MAX_AVATAR_SIZE_BYTES = 5L * 1024 * 1024; // 5 MB
    private static final Set<String> ALLOWED_AVATAR_CONTENT_TYPES = Set.of(
            "image/jpeg", "image/jpg", "image/png", "image/webp"
    );

    private final UsuarioRepository usuarioRepository;
    private final PasswordEncoder passwordEncoder;
    private final PasswordPolicyValidator passwordPolicyValidator;
    private final CloudStorageService cloudStorageService;

    public ContaService(UsuarioRepository usuarioRepository,
                        PasswordEncoder passwordEncoder,
                        PasswordPolicyValidator passwordPolicyValidator,
                        CloudStorageService cloudStorageService) {
        this.usuarioRepository = usuarioRepository;
        this.passwordEncoder = passwordEncoder;
        this.passwordPolicyValidator = passwordPolicyValidator;
        this.cloudStorageService = cloudStorageService;
    }

    @Transactional
    public UsuarioResponse atualizarPerfil(Long usuarioId, AtualizarPerfilRequest request) {
        Usuario usuario = usuarioRepository.findById(usuarioId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Usuário não encontrado"));

        String nomeLimpo = request.nome().trim();
        if (nomeLimpo.split("\\s+").length < 2) {
            throw new RegraNegocioException("Informe seu nome completo");
        }

        String telefoneNormalizado = request.telefone().replaceAll("\\D", "");
        if (telefoneNormalizado.length() < 10 || telefoneNormalizado.length() > 11) {
            throw new RegraNegocioException("Informe um telefone válido com DDD");
        }

        usuario.setNome(nomeLimpo);
        usuario.setTelefone(telefoneNormalizado);
        Usuario salvo = usuarioRepository.save(usuario);

        return toUsuarioResponse(salvo);
    }

    @Transactional
    public UsuarioResponse atualizarFotoPerfil(Long usuarioId, MultipartFile file, HttpServletRequest request) {
        Usuario usuario = usuarioRepository.findById(usuarioId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Usuário não encontrado"));

        if (file == null || file.isEmpty()) {
            throw new RegraNegocioException("Selecione uma foto de perfil para enviar.");
        }
        if (file.getSize() > MAX_AVATAR_SIZE_BYTES) {
            throw new RegraNegocioException("A foto de perfil deve ter no máximo 5 MB.");
        }
        String contentType = file.getContentType() != null ? file.getContentType().toLowerCase() : "";
        if (!ALLOWED_AVATAR_CONTENT_TYPES.contains(contentType)) {
            throw new RegraNegocioException("Formato inválido. Envie uma imagem JPG, PNG ou WEBP.");
        }

        DetectedImage detected = validarAssinaturaImagem(file);
        String url = cloudStorageService.salvarImagem(
                file, "perfis", detected.extension(), detected.contentType(), request);

        usuario.setFotoPerfilUrl(url);
        Usuario salvo = usuarioRepository.save(usuario);
        return toUsuarioResponse(salvo);
    }

    @Transactional
    public UsuarioResponse removerFotoPerfil(Long usuarioId) {
        Usuario usuario = usuarioRepository.findById(usuarioId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Usuário não encontrado"));
        usuario.setFotoPerfilUrl(null);
        Usuario salvo = usuarioRepository.save(usuario);
        return toUsuarioResponse(salvo);
    }

    private DetectedImage validarAssinaturaImagem(MultipartFile file) {
        byte[] header = new byte[16];
        try (InputStream is = file.getInputStream()) {
            int read = is.read(header);
            if (read < 12) {
                throw new RegraNegocioException("Arquivo de imagem inválido ou corrompido.");
            }
        } catch (IOException e) {
            throw new RegraNegocioException("Não foi possível ler a imagem enviada.");
        }
        DetectedImage detected = ImageMagicBytesValidator.detect(header)
                .orElseThrow(() -> new RegraNegocioException(
                        "O arquivo enviado não é uma imagem válida (JPG, PNG ou WEBP)."));
        if (!ALLOWED_AVATAR_CONTENT_TYPES.contains(detected.contentType().toLowerCase())) {
            throw new RegraNegocioException("Use apenas fotos no formato JPG, PNG ou WEBP.");
        }
        return detected;
    }

    private UsuarioResponse toUsuarioResponse(Usuario salvo) {
        return new UsuarioResponse(
                salvo.getId(),
                salvo.getNome(),
                salvo.getEmail(),
                salvo.getCpf(),
                salvo.getTelefone(),
                salvo.getRole().name(),
                salvo.getFotoPerfilUrl(),
                salvo.isMecanico(),
                salvo.getCargo()
        );
    }

    @Transactional
    public void alterarSenha(Long usuarioId, AlterarSenhaRequest request) {
        Usuario usuario = usuarioRepository.findById(usuarioId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Usuário não encontrado"));

        if (!passwordEncoder.matches(request.senhaAtual(), usuario.getSenha())) {
            throw new RegraNegocioException("A senha atual está incorreta");
        }

        if (!request.novaSenha().equals(request.confirmarNovaSenha())) {
            throw new RegraNegocioException("A nova senha e a confirmação não coincidem");
        }

        if (passwordEncoder.matches(request.novaSenha(), usuario.getSenha())) {
            throw new RegraNegocioException("A nova senha deve ser diferente da senha atual");
        }

        passwordPolicyValidator.validar(request.novaSenha());

        usuario.setSenha(passwordEncoder.encode(request.novaSenha()));
        usuarioRepository.save(usuario);
    }
}
