package guinacar.guinacarautomotive.controller;

import guinacar.guinacarautomotive.exception.RegraNegocioException;
import guinacar.guinacarautomotive.service.CloudStorageService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping("/api/admin/uploads")
@PreAuthorize("hasAnyRole('ADMIN', 'FUNCIONARIO')")
public class AdminUploadController {

    private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of(
            "image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif"
    );

    private static final Map<String, String> EXT_BY_MIME = Map.of(
            "image/jpeg", ".jpg",
            "image/jpg", ".jpg",
            "image/png", ".png",
            "image/webp", ".webp",
            "image/gif", ".gif"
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
        if (files == null || files.length == 0) {
            throw new RegraNegocioException("Selecione ao menos uma imagem para enviar");
        }

        List<String> urls = new ArrayList<>();
        for (MultipartFile file : files) {
            if (file == null || file.isEmpty()) continue;

            String contentType = file.getContentType() != null ? file.getContentType().toLowerCase() : "";
            if (!ALLOWED_CONTENT_TYPES.contains(contentType)) {
                throw new RegraNegocioException("Formato de imagem não suportado. Use JPG, PNG, WEBP ou GIF.");
            }
            if (file.getSize() > 10L * 1024 * 1024) {
                throw new RegraNegocioException("Cada imagem deve ter no máximo 10 MB.");
            }

            String ext = EXT_BY_MIME.getOrDefault(contentType, ".jpg");
            String url = cloudStorageService.salvarImagemProduto(file, ext, contentType, request);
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
}
