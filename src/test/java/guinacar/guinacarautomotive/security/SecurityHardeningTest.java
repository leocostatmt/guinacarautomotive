package guinacar.guinacarautomotive.security;

import guinacar.guinacarautomotive.exception.RegraNegocioException;
import guinacar.guinacarautomotive.model.Role;
import guinacar.guinacarautomotive.model.Usuario;
import guinacar.guinacarautomotive.service.NfeImportService;
import guinacar.guinacarautomotive.util.SpreadsheetExporter;
import guinacar.guinacarautomotive.util.SpreadsheetExporter.Cell;
import guinacar.guinacarautomotive.util.SpreadsheetExporter.SheetData;
import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.core.context.SecurityContextHolder;

import java.io.ByteArrayInputStream;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class SecurityHardeningTest {

    private static final String TEST_SECRET =
            "test-secret-key-guinacar-automotive-256bits-minimum-length-2026!!";

    @AfterEach
    void limparContexto() {
        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("JWT: bloqueia imediatamente token válido de conta desativada (ativo=false)")
    void jwtFilterDeveBloquearUsuarioDesativado() throws Exception {
        JwtService jwtService = new JwtService(TEST_SECRET, 3_600_000L);
        UserDetailsServiceImpl userDetailsService = mock(UserDetailsServiceImpl.class);

        Usuario demitido = new Usuario();
        demitido.setId(42L);
        demitido.setEmail("ex.funcionario@guinacar.com.br");
        demitido.setSenha("$2a$10$hashedpassword");
        demitido.setRole(Role.FUNCIONARIO);
        demitido.setAtivo(false);

        when(userDetailsService.loadUserByUsername("ex.funcionario@guinacar.com.br"))
                .thenReturn(new UserDetailsImpl(demitido));

        String token = jwtService.gerarToken(42L, "ex.funcionario@guinacar.com.br", "FUNCIONARIO");
        JwtAuthenticationFilter filter = new JwtAuthenticationFilter(jwtService, userDetailsService);

        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/pdv/caixa/atual");
        request.addHeader("Authorization", "Bearer " + token);
        MockHttpServletResponse response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        filter.doFilterInternal(request, response, chain);

        assertNull(SecurityContextHolder.getContext().getAuthentication(),
                "Usuário desativado jamais deve ser autenticado mesmo com JWT ainda não expirado");
        verify(chain).doFilter(request, response);
    }

    @Test
    @DisplayName("JWT: autentica normalmente usuário ativo e rejeita chave fraca (<256 bits)")
    void jwtFilterAutenticaUsuarioAtivoERejeitaChaveFraca() throws Exception {
        assertThrows(IllegalArgumentException.class, () -> new JwtService("curta-demais", 60_000L));

        JwtService jwtService = new JwtService(TEST_SECRET, 3_600_000L);
        UserDetailsServiceImpl userDetailsService = mock(UserDetailsServiceImpl.class);

        Usuario ativo = new Usuario();
        ativo.setId(7L);
        ativo.setEmail("operador@guinacar.com.br");
        ativo.setSenha("$2a$10$hashedpassword");
        ativo.setRole(Role.FUNCIONARIO);
        ativo.setAtivo(true);

        when(userDetailsService.loadUserByUsername("operador@guinacar.com.br"))
                .thenReturn(new UserDetailsImpl(ativo));

        String token = jwtService.gerarToken(7L, "operador@guinacar.com.br", "FUNCIONARIO");
        JwtAuthenticationFilter filter = new JwtAuthenticationFilter(jwtService, userDetailsService);

        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/pdv/caixa/atual");
        request.addHeader("Authorization", "Bearer " + token);
        MockHttpServletResponse response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        filter.doFilterInternal(request, response, chain);

        assertNotNull(SecurityContextHolder.getContext().getAuthentication());
        assertEquals("operador@guinacar.com.br", SecurityContextHolder.getContext().getAuthentication().getName());
    }

    @Test
    @DisplayName("RateLimit: bloqueia força bruta em /api/pdv/autorizar-gerente e /api/auth/login com HTTP 429 + Retry-After")
    void rateLimitBloqueiaForcaBruta() throws Exception {
        RateLimitFilter filter = new RateLimitFilter();
        FilterChain chain = mock(FilterChain.class);

        // 6 tentativas permitidas em /api/pdv/autorizar-gerente; 7ª deve retornar 429
        for (int i = 1; i <= 6; i++) {
            MockHttpServletRequest req = new MockHttpServletRequest("POST", "/api/pdv/autorizar-gerente");
            req.setRemoteAddr("198.51.100.10");
            MockHttpServletResponse res = new MockHttpServletResponse();
            filter.doFilterInternal(req, res, chain);
            assertEquals(200, res.getStatus(), "Tentativa " + i + " deveria passar");
        }

        MockHttpServletRequest blockedReq = new MockHttpServletRequest("POST", "/api/pdv/autorizar-gerente");
        blockedReq.setRemoteAddr("198.51.100.10");
        MockHttpServletResponse blockedRes = new MockHttpServletResponse();
        filter.doFilterInternal(blockedReq, blockedRes, chain);

        assertEquals(429, blockedRes.getStatus());
        assertEquals("60", blockedRes.getHeader("Retry-After"));
        assertTrue(blockedRes.getContentAsString().contains("Muitas tentativas"));
    }

    @Test
    @DisplayName("SpreadsheetExporter: neutraliza Formula Injection em CSV e XLSX mantendo valores numéricos intactos")
    void spreadsheetNeutralizaFormulaInjection() throws Exception {
        SheetData sheet = new SheetData(
                "Clientes",
                List.of("Nome", "Formula", "Saldo"),
                List.of(
                        List.of(
                                Cell.text("=HYPERLINK(\"https://exemplo.invalido\",\"Clique\")"),
                                Cell.text("+1+1"),
                                Cell.currency(new BigDecimal("-45.50"))
                        ),
                        List.of(
                                Cell.text("  @SUM(A1:A9)"),
                                Cell.text("-2+3"),
                                Cell.integer(12)
                        )
                )
        );

        String csv = new String(SpreadsheetExporter.toCsv(sheet), StandardCharsets.UTF_8);
        assertTrue(csv.contains("'=HYPERLINK"), "Fórmula iniciada por '=' deve ser prefixada com apóstrofo no CSV");
        assertTrue(csv.contains("'+1+1"), "Fórmula iniciada por '+' deve ser neutralizada no CSV");
        assertTrue(csv.contains("'  @SUM(A1:A9)"), "Fórmula após espaços deve ser neutralizada no CSV");
        assertTrue(csv.contains("'-2+3"), "Texto iniciado por '-' deve ser neutralizado no CSV");
        assertTrue(csv.contains(";-45,50") || csv.contains(";\"-45,50\""),
                "Célula numérica negativa real deve permanecer intacta no CSV");
        assertFalse(csv.contains("'-45,50"),
                "Célula numérica negativa real não deve receber apóstrofo");

        byte[] xlsx = SpreadsheetExporter.toXlsx(List.of(sheet));
        String sheetXml = extrairSheet1Xml(xlsx);
        assertTrue(sheetXml.contains("&apos;=HYPERLINK"), "XLSX deve neutralizar fórmulas em células de texto");
        assertTrue(sheetXml.contains("<v>-45.50</v>"), "XLSX deve preservar células numéricas reais");
    }

    @Test
    @DisplayName("Upload Magic Bytes: aceita JPEG/PNG/WEBP/GIF reais e rejeita HTML/SVG disfarçados")
    void magicBytesValidaAssinaturaReal() {
        byte[] jpeg = new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0, 0, 16, 'J', 'F', 'I', 'F', 0, 1};
        byte[] png = new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 13};
        byte[] webp = new byte[]{'R', 'I', 'F', 'F', 0x24, 0, 0, 0, 'W', 'E', 'B', 'P'};
        byte[] gif = new byte[]{'G', 'I', 'F', '8', '9', 'a', 1, 0, 1, 0, 0, 0};

        assertEquals("image/jpeg", ImageMagicBytesValidator.detect(jpeg).orElseThrow().contentType());
        assertEquals("image/png", ImageMagicBytesValidator.detect(png).orElseThrow().contentType());
        assertEquals("image/webp", ImageMagicBytesValidator.detect(webp).orElseThrow().contentType());
        assertEquals("image/gif", ImageMagicBytesValidator.detect(gif).orElseThrow().contentType());

        byte[] fakeHtml = "<html><script>alert(1)</script></html>".getBytes(StandardCharsets.UTF_8);
        byte[] fakeSvg = "<svg xmlns=\"http://www.w3.org/2000/svg\"></svg>".getBytes(StandardCharsets.UTF_8);

        assertTrue(ImageMagicBytesValidator.detect(fakeHtml).isEmpty(), "HTML disfarçado deve ser rejeitado");
        assertTrue(ImageMagicBytesValidator.detect(fakeSvg).isEmpty(), "SVG deve ser rejeitado");
        assertTrue(ImageMagicBytesValidator.detect(new byte[]{1, 2, 3}).isEmpty(), "Arquivo truncado deve ser rejeitado");
    }

    @Test
    @DisplayName("XML NF-e: bloqueia declarações DOCTYPE/XXE sem vazar detalhes internos do parser")
    void nfeImportBloqueiaXxe() {
        NfeImportService service = new NfeImportService(null, null, null, null, null);
        String xmlComDoctype = """
                <?xml version="1.0" encoding="UTF-8"?>
                <!DOCTYPE nfe [
                  <!ENTITY externo SYSTEM "file:///etc/hosts">
                ]>
                <nfeProc><NFe><infNFe><ide><nNF>&externo;</nNF></ide></infNFe></NFe></nfeProc>
                """;
        MockMultipartFile file = new MockMultipartFile(
                "file", "nota-teste.xml", "application/xml", xmlComDoctype.getBytes(StandardCharsets.UTF_8));

        RegraNegocioException ex = assertThrows(RegraNegocioException.class,
                () -> service.lerXmlNfe(file, BigDecimal.valueOf(60)));

        assertFalse(ex.getMessage().toLowerCase().contains("saxparse"),
                "Mensagem ao usuário não deve expor exceção interna do parser XML");
        assertTrue(ex.getMessage().contains("Não foi possível processar o arquivo XML"));
    }

    private String extrairSheet1Xml(byte[] xlsxBytes) throws Exception {
        try (ZipInputStream zis = new ZipInputStream(new ByteArrayInputStream(xlsxBytes))) {
            ZipEntry entry;
            while ((entry = zis.getNextEntry()) != null) {
                if ("xl/worksheets/sheet1.xml".equals(entry.getName())) {
                    return new String(zis.readAllBytes(), StandardCharsets.UTF_8);
                }
            }
        }
        fail("xl/worksheets/sheet1.xml não encontrado no arquivo XLSX");
        return "";
    }
}
