package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.dto.auth.UsuarioResponse;
import guinacar.guinacarautomotive.exception.RegraNegocioException;
import guinacar.guinacarautomotive.model.Role;
import guinacar.guinacarautomotive.model.Usuario;
import guinacar.guinacarautomotive.repository.UsuarioRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.nio.charset.StandardCharsets;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ContaFotoPerfilTest {

    @Mock private UsuarioRepository usuarioRepository;
    @Mock private PasswordEncoder passwordEncoder;
    @Mock private PasswordPolicyValidator passwordPolicyValidator;
    @Mock private CloudStorageService cloudStorageService;
    @Mock private HttpServletRequest httpRequest;

    private ContaService contaService;

    private static final byte[] VALID_PNG_BYTES = new byte[]{
            (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
            0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52
    };

    @BeforeEach
    void setup() {
        contaService = new ContaService(
                usuarioRepository,
                passwordEncoder,
                passwordPolicyValidator,
                cloudStorageService
        );
    }

    @Test
    @DisplayName("Deve permitir upload de foto de perfil válida para Cliente, Mecânico e Admin")
    void devePermitirUploadFotoParaQualquerPerfil() {
        Usuario mecanico = new Usuario();
        mecanico.setId(7L);
        mecanico.setNome("Roberto Mecânico");
        mecanico.setEmail("roberto@guinacar.com.br");
        mecanico.setRole(Role.FUNCIONARIO);
        mecanico.setMecanico(true);
        mecanico.setCargo("Mecânico Chefe");

        when(usuarioRepository.findById(7L)).thenReturn(Optional.of(mecanico));
        when(cloudStorageService.salvarImagem(any(), eq("perfis"), eq(".png"), eq("image/png"), eq(httpRequest)))
                .thenReturn("https://cdn.guinacar.com.br/perfis/roberto.png");
        when(usuarioRepository.save(any(Usuario.class))).thenAnswer(inv -> inv.getArgument(0));

        MockMultipartFile file = new MockMultipartFile("file", "avatar.png", "image/png", VALID_PNG_BYTES);

        UsuarioResponse resp = contaService.atualizarFotoPerfil(7L, file, httpRequest);

        assertEquals("https://cdn.guinacar.com.br/perfis/roberto.png", resp.fotoPerfilUrl());
        assertTrue(resp.mecanico());
        assertEquals("Mecânico Chefe", resp.cargo());
        verify(cloudStorageService).salvarImagem(any(), eq("perfis"), eq(".png"), eq("image/png"), eq(httpRequest));
    }

    @Test
    @DisplayName("Deve bloquear arquivo HTML/SVG disfarçado de image/png pela validação de magic bytes")
    void deveBloquearArquivoFalsoDisfarcadoDeImagem() {
        Usuario cliente = new Usuario();
        cliente.setId(10L);
        cliente.setNome("João Silva");
        cliente.setRole(Role.USER);

        when(usuarioRepository.findById(10L)).thenReturn(Optional.of(cliente));

        byte[] svgMalicioso = "<svg onload=alert(1)></svg>".getBytes(StandardCharsets.UTF_8);
        MockMultipartFile fakePng = new MockMultipartFile("file", "evil.png", "image/png", svgMalicioso);

        assertThrows(RegraNegocioException.class,
                () -> contaService.atualizarFotoPerfil(10L, fakePng, httpRequest));
        verifyNoInteractions(cloudStorageService);
    }

    @Test
    @DisplayName("Deve rejeitar foto maior que 5 MB")
    void deveRejeitarFotoAcimaDe5Mb() {
        Usuario admin = new Usuario();
        admin.setId(1L);
        admin.setNome("Admin GuinaCar");
        admin.setRole(Role.ADMIN);

        when(usuarioRepository.findById(1L)).thenReturn(Optional.of(admin));

        byte[] grande = new byte[5 * 1024 * 1024 + 10];
        System.arraycopy(VALID_PNG_BYTES, 0, grande, 0, VALID_PNG_BYTES.length);
        MockMultipartFile bigFile = new MockMultipartFile("file", "big.png", "image/png", grande);

        RegraNegocioException ex = assertThrows(RegraNegocioException.class,
                () -> contaService.atualizarFotoPerfil(1L, bigFile, httpRequest));
        assertTrue(ex.getMessage().contains("5 MB"));
        verifyNoInteractions(cloudStorageService);
    }

    @Test
    @DisplayName("Deve remover foto de perfil limpando o campo fotoPerfilUrl")
    void deveRemoverFotoPerfil() {
        Usuario cliente = new Usuario();
        cliente.setId(10L);
        cliente.setNome("Maria Oliveira");
        cliente.setRole(Role.USER);
        cliente.setFotoPerfilUrl("https://cdn.guinacar.com.br/perfis/maria.png");

        when(usuarioRepository.findById(10L)).thenReturn(Optional.of(cliente));
        when(usuarioRepository.save(any(Usuario.class))).thenAnswer(inv -> inv.getArgument(0));

        UsuarioResponse resp = contaService.removerFotoPerfil(10L);

        assertNull(resp.fotoPerfilUrl());
        assertNull(cliente.getFotoPerfilUrl());
    }
}
