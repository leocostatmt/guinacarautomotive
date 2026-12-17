package guinacar.guinacarautomotive.security;

import java.util.Optional;

/**
 * Valida a assinatura binária real (magic bytes) de imagens enviadas por upload,
 * impedindo que arquivos HTML, SVG, JavaScript ou executáveis disfarçados com
 * Content-Type/extensão forjada sejam armazenados pelo sistema.
 */
public final class ImageMagicBytesValidator {

    public record DetectedImage(String contentType, String extension) {}

    private ImageMagicBytesValidator() {}

    /**
     * Inspeciona os primeiros bytes do arquivo e retorna o tipo MIME e extensão
     * canônicos se corresponder a JPEG, PNG, GIF ou WEBP real; caso contrário, vazio.
     */
    public static Optional<DetectedImage> detect(byte[] headerBytes) {
        if (headerBytes == null || headerBytes.length < 12) {
            return Optional.empty();
        }

        // JPEG: FF D8 FF
        if ((headerBytes[0] & 0xFF) == 0xFF
                && (headerBytes[1] & 0xFF) == 0xD8
                && (headerBytes[2] & 0xFF) == 0xFF) {
            return Optional.of(new DetectedImage("image/jpeg", ".jpg"));
        }

        // PNG: 89 50 4E 47 0D 0A 1A 0A
        if ((headerBytes[0] & 0xFF) == 0x89
                && headerBytes[1] == 0x50
                && headerBytes[2] == 0x4E
                && headerBytes[3] == 0x47
                && headerBytes[4] == 0x0D
                && headerBytes[5] == 0x0A
                && headerBytes[6] == 0x1A
                && headerBytes[7] == 0x0A) {
            return Optional.of(new DetectedImage("image/png", ".png"));
        }

        // GIF87a ou GIF89a
        if (headerBytes[0] == 'G'
                && headerBytes[1] == 'I'
                && headerBytes[2] == 'F'
                && headerBytes[3] == '8'
                && (headerBytes[4] == '7' || headerBytes[4] == '9')
                && headerBytes[5] == 'a') {
            return Optional.of(new DetectedImage("image/gif", ".gif"));
        }

        // WEBP: RIFF....WEBP
        if (headerBytes[0] == 'R'
                && headerBytes[1] == 'I'
                && headerBytes[2] == 'F'
                && headerBytes[3] == 'F'
                && headerBytes[8] == 'W'
                && headerBytes[9] == 'E'
                && headerBytes[10] == 'B'
                && headerBytes[11] == 'P') {
            return Optional.of(new DetectedImage("image/webp", ".webp"));
        }

        return Optional.empty();
    }
}
