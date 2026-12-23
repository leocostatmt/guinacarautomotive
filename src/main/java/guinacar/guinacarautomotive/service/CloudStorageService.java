package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.exception.RegraNegocioException;
import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.multipart.MultipartFile;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.io.IOException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.security.MessageDigest;
import java.time.ZoneOffset;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.UUID;

/**
 * Armazenamento de imagens de produtos com suporte nativo a Cloudflare R2 / AWS S3 (SigV4)
 * e fallback automático para disco local em desenvolvimento.
 */
@Service
public class CloudStorageService {

    private static final Logger log = LoggerFactory.getLogger(CloudStorageService.class);
    private static final DateTimeFormatter AMZ_DATE_FMT = DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss'Z'");
    private static final DateTimeFormatter DATE_STAMP_FMT = DateTimeFormatter.ofPattern("yyyyMMdd");

    private final RestClient restClient;
    private final String r2Endpoint;
    private final String r2Bucket;
    private final String r2AccessKey;
    private final String r2SecretKey;
    private final String r2PublicUrl;
    private final String r2Region;
    private final String uploadDir;
    private final String publicBaseUrl;

    public CloudStorageService(
            @Value("${app.storage.r2.endpoint:}") String r2Endpoint,
            @Value("${app.storage.r2.bucket:}") String r2Bucket,
            @Value("${app.storage.r2.access-key:}") String r2AccessKey,
            @Value("${app.storage.r2.secret-key:}") String r2SecretKey,
            @Value("${app.storage.r2.public-url:}") String r2PublicUrl,
            @Value("${app.storage.r2.region:auto}") String r2Region,
            @Value("${app.upload.dir:uploads}") String uploadDir,
            @Value("${app.public-base-url:}") String publicBaseUrl
    ) {
        this.restClient = RestClient.builder().build();
        this.r2Bucket = r2Bucket != null ? r2Bucket.trim() : "";
        String cleanEndpoint = stripTrailingSlash(r2Endpoint);
        if (!this.r2Bucket.isBlank() && cleanEndpoint.endsWith("/" + this.r2Bucket)) {
            cleanEndpoint = cleanEndpoint.substring(0, cleanEndpoint.length() - (this.r2Bucket.length() + 1));
        }
        this.r2Endpoint = cleanEndpoint;
        this.r2AccessKey = r2AccessKey != null ? r2AccessKey.trim() : "";
        this.r2SecretKey = r2SecretKey != null ? r2SecretKey.trim() : "";
        this.r2PublicUrl = stripTrailingSlash(r2PublicUrl);
        this.r2Region = (r2Region != null && !r2Region.isBlank()) ? r2Region.trim() : "auto";
        this.uploadDir = uploadDir;
        this.publicBaseUrl = stripTrailingSlash(publicBaseUrl);
    }

    public boolean isCloudStorageAtivo() {
        return !r2Endpoint.isBlank() && !r2Bucket.isBlank() && !r2AccessKey.isBlank() && !r2SecretKey.isBlank();
    }

    public String salvarImagemProduto(MultipartFile file, String extensao, String contentType, HttpServletRequest request) {
        return salvarImagem(file, "produtos", extensao, contentType, request);
    }

    private static final java.util.Set<String> PASTAS_PERMITIDAS = java.util.Set.of("produtos", "oficina", "perfis", "chat");

    public String salvarImagem(MultipartFile file, String pasta, String extensao, String contentType, HttpServletRequest request) {
        String normalizada = pasta != null ? pasta.trim().toLowerCase() : "produtos";
        String pastaSegura = PASTAS_PERMITIDAS.contains(normalizada) ? normalizada : "produtos";
        String nomeArquivo = UUID.randomUUID() + extensao;

        if (isCloudStorageAtivo()) {
            return uploadParaS3Compativel(file, pastaSegura + "/" + nomeArquivo, contentType);
        }

        return salvarEmDiscoLocal(file, pastaSegura, nomeArquivo, request);
    }

    private String uploadParaS3Compativel(MultipartFile file, String objectKey, String contentType) {
        try {
            byte[] payload = file.getBytes();
            String payloadHash = sha256Hex(payload);

            String canonicalUri = "/" + r2Bucket + "/" + objectKey;
            URI endpointUri = URI.create(r2Endpoint);
            String host = endpointUri.getHost()
                    + (endpointUri.getPort() > 0 && endpointUri.getPort() != 80 && endpointUri.getPort() != 443
                    ? ":" + endpointUri.getPort() : "");

            ZonedDateTime now = ZonedDateTime.now(ZoneOffset.UTC);
            String amzDate = AMZ_DATE_FMT.format(now);
            String dateStamp = DATE_STAMP_FMT.format(now);

            String canonicalHeaders = "content-type:" + contentType + "\n"
                    + "host:" + host + "\n"
                    + "x-amz-content-sha256:" + payloadHash + "\n"
                    + "x-amz-date:" + amzDate + "\n";
            String signedHeaders = "content-type;host;x-amz-content-sha256;x-amz-date";

            String canonicalRequest = "PUT\n"
                    + canonicalUri + "\n"
                    + "\n"
                    + canonicalHeaders + "\n"
                    + signedHeaders + "\n"
                    + payloadHash;

            String credentialScope = dateStamp + "/" + r2Region + "/s3/aws4_request";
            String stringToSign = "AWS4-HMAC-SHA256\n"
                    + amzDate + "\n"
                    + credentialScope + "\n"
                    + sha256Hex(canonicalRequest.getBytes(StandardCharsets.UTF_8));

            byte[] signingKey = deriveSigningKey(r2SecretKey, dateStamp, r2Region, "s3");
            String signature = toHex(hmacSha256(signingKey, stringToSign));

            String authorization = "AWS4-HMAC-SHA256 Credential=" + r2AccessKey + "/" + credentialScope
                    + ", SignedHeaders=" + signedHeaders
                    + ", Signature=" + signature;

            String uploadUrl = r2Endpoint + canonicalUri;

            restClient.put()
                    .uri(uploadUrl)
                    .header("x-amz-date", amzDate)
                    .header("x-amz-content-sha256", payloadHash)
                    .header("Authorization", authorization)
                    .header("Cache-Control", "public, max-age=31536000, immutable")
                    .contentType(MediaType.parseMediaType(contentType))
                    .body(payload)
                    .retrieve()
                    .toBodilessEntity();

            String finalBase = !r2PublicUrl.isBlank() ? r2PublicUrl : (r2Endpoint + "/" + r2Bucket);
            String finalUrl = finalBase + "/" + objectKey;
            log.info("Imagem enviada para Cloudflare R2/S3: {}", finalUrl);
            return finalUrl;
        } catch (Exception e) {
            log.error("Falha ao enviar imagem para R2/S3: {}", e.getMessage(), e);
            throw new RegraNegocioException("Falha ao enviar a imagem para o armazenamento em nuvem.");
        }
    }

    private String salvarEmDiscoLocal(MultipartFile file, String pastaSegura, String nomeArquivo, HttpServletRequest request) {
        Path pastaDestino = Paths.get(uploadDir, pastaSegura).toAbsolutePath().normalize();
        try {
            Files.createDirectories(pastaDestino);
            Path destino = pastaDestino.resolve(nomeArquivo).normalize();
            if (!destino.startsWith(pastaDestino)) {
                throw new RegraNegocioException("Caminho de destino inválido para o arquivo enviado.");
            }
            Files.copy(file.getInputStream(), destino, StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException e) {
            throw new RegraNegocioException("Falha ao salvar a imagem enviada");
        }

        String baseUrl = resolverBaseUrlPublica(request);
        return baseUrl + "/uploads/" + pastaSegura + "/" + nomeArquivo;
    }

    private String resolverBaseUrlPublica(HttpServletRequest request) {
        if (!publicBaseUrl.isBlank()) {
            return publicBaseUrl;
        }
        String forwardedProto = request.getHeader("X-Forwarded-Proto");
        String forwardedHost = request.getHeader("X-Forwarded-Host");
        if (forwardedProto != null && !forwardedProto.isBlank() && forwardedHost != null && !forwardedHost.isBlank()) {
            String proto = forwardedProto.split(",")[0].trim().toLowerCase();
            String host = forwardedHost.split(",")[0].trim();
            if (("http".equals(proto) || "https".equals(proto))
                    && host.matches("^[a-zA-Z0-9.-]+(:[0-9]{1,5})?$")) {
                return proto + "://" + host;
            }
        }
        return request.getScheme() + "://" + request.getServerName()
                + ((request.getServerPort() == 80 || request.getServerPort() == 443)
                ? "" : ":" + request.getServerPort());
    }

    private byte[] deriveSigningKey(String secretKey, String dateStamp, String region, String service) throws Exception {
        byte[] kDate = hmacSha256(("AWS4" + secretKey).getBytes(StandardCharsets.UTF_8), dateStamp);
        byte[] kRegion = hmacSha256(kDate, region);
        byte[] kService = hmacSha256(kRegion, service);
        return hmacSha256(kService, "aws4_request");
    }

    private byte[] hmacSha256(byte[] key, String data) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(key, "HmacSHA256"));
        return mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
    }

    private String sha256Hex(byte[] data) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        return toHex(digest.digest(data));
    }

    private String toHex(byte[] bytes) {
        StringBuilder sb = new StringBuilder(bytes.length * 2);
        for (byte b : bytes) {
            sb.append(String.format("%02x", b));
        }
        return sb.toString();
    }

    private String stripTrailingSlash(String value) {
        if (value == null) return "";
        String trimmed = value.trim();
        while (trimmed.endsWith("/")) {
            trimmed = trimmed.substring(0, trimmed.length() - 1);
        }
        return trimmed;
    }
}
