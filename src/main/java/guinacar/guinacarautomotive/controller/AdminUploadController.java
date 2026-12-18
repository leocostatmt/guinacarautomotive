package guinacar.guinacarautomotive.controller;

import guinacar.guinacarautomotive.exception.RegraNegocioException;
import guinacar.guinacarautomotive.security.ImageMagicBytesValidator;
import guinacar.guinacarautomotive.security.ImageMagicBytesValidator.DetectedImage;
import guinacar.guinacarautomotive.service.CloudStorageService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping("/api/admin/uploads")
@PreAuthorize("hasAnyRole('ADMIN', 'FUNCIONARIO')")
public class AdminUploadController {

    private static final int MAX_FILES_PER_REQUEST = 10;
    private static final long MAX_FILE_SIZE_BYTES = 10L * 1024 * 1024;

    private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of(
            "image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif"
    );

    private final CloudStorageService cloudStorageService;

    public AdminUploadController(CloudStorageService cloudStorageService) {
        this.cloudStorageService = cloudStorageService;
    }

    @PostMapping("/produtos")
    public ResponseEntity<Map<String, Object>> uploadFotosProduto(
            @RequestParam("files") MultipartFile[] files,
            HttpServletRequest request
    ) {
        return processarUploadImagens(files, "produtos", request);
    }

    @PostMapping("/oficina")
    public ResponseEntity<Map<String, Object>> uploadFotosOficina(
            @RequestParam("files") MultipartFile[] files,
            HttpServletRequest request
    ) {
        return processarUploadImagens(files, "oficina", request);
    }

    private ResponseEntity<Map<String, Object>> processarUploadImagens(
            MultipartFile[] files,
            String pasta,
            HttpServletRequest request
    ) {
        if (files == null || files.length == 0) {
            throw new RegraNegocioException("Selecione ao menos uma imagem para enviar");
        }
        if (files.length > MAX_FILES_PER_REQUEST) {
            throw new RegraNegocioException("Envie no máximo " + MAX_FILES_PER_REQUEST + " imagens por vez.");
        }

        List<String> urls = new ArrayList<>();
        for (MultipartFile file : files) {
            if (file == null || file.isEmpty()) continue;

            String contentType = file.getContentType() != null ? file.getContentType().toLowerCase() : "";
            if (!ALLOWED_CONTENT_TYPES.contains(contentType)) {
                throw new RegraNegocioException("Formato de imagem não suportado. Use JPG, PNG, WEBP ou GIF.");
            }
            if (file.getSize() > MAX_FILE_SIZE_BYTES) {
                throw new RegraNegocioException("Cada imagem deve ter no máximo 10 MB.");
            }

            // Validação de assinatura binária real (magic bytes): bloqueia HTML/SVG/JS disfarçados de imagem
            DetectedImage detected = validarAssinaturaBinaria(file);
            String url = cloudStorageService.salvarImagem(
                    file, pasta, detected.extension(), detected.contentType(), request);
            urls.add(url);
        }

        if (urls.isEmpty()) {
            throw new RegraNegocioException("Nenhuma imagem válida foi enviada");
        }

        return ResponseEntity.ok(Map.of(
                "urls", urls,
                "url", urls.get(0),
                "storage", cloudStorageService.isCloudStorageAtivo() ? "CLOUD_R2_S3" : "LOCAL"
        ));
    }

    private DetectedImage validarAssinaturaBinaria(MultipartFile file) {
        byte[] header = new byte[16];
        try (InputStream is = file.getInputStream()) {
            int read = is.read(header);
            if (read < 12) {
                throw new RegraNegocioException("Arquivo de imagem corrompido ou inválido.");
            }
        } catch (IOException e) {
            throw new RegraNegocioException("Não foi possível ler o arquivo enviado.");
        }
        return ImageMagicBytesValidator.detect(header)
                .orElseThrow(() -> new RegraNegocioException(
                        "Conteúdo do arquivo não corresponde a uma imagem válida (JPG, PNG, WEBP ou GIF)."));
    }
}
