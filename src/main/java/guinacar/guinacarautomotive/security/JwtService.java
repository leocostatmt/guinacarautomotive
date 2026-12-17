package guinacar.guinacarautomotive.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.Locale;
import java.util.UUID;

/**
 * Geração e leitura de tokens JWT assinados com HMAC-SHA256.
 * O segredo (app.jwt.secret) precisa ter pelo menos 256 bits; o valor de
 * desenvolvimento em application.properties já atende isso, mas troque-o
 * em produção via variável de ambiente JWT_SECRET.
 */
@Component
public class JwtService {

    private static final Logger log = LoggerFactory.getLogger(JwtService.class);
    private static final String DEFAULT_DEV_SECRET =
            "9a3f2c5d8b7e4a1f6c9d2b5e8a3f1c4d7b0e9a2f5c8b1d4e7a0f3c6d9b2e5a8";
    private static final String ISSUER = "guinacar-automotive";

    private final SecretKey chave;
    private final long expiracaoMs;

    public JwtService(@Value("${app.jwt.secret}") String segredo,
                       @Value("${app.jwt.expiration-ms}") long expiracaoMs) {
        if (segredo == null || segredo.getBytes(StandardCharsets.UTF_8).length < 32) {
            throw new IllegalArgumentException("app.jwt.secret deve ter pelo menos 32 bytes (256 bits).");
        }
        if (DEFAULT_DEV_SECRET.equals(segredo.trim())) {
            log.warn("[SEGURANÇA] app.jwt.secret está usando o segredo padrão de desenvolvimento. "
                    + "Configure a variável de ambiente JWT_SECRET com uma chave aleatória forte em produção.");
        }
        this.chave = Keys.hmacShaKeyFor(segredo.getBytes(StandardCharsets.UTF_8));
        this.expiracaoMs = expiracaoMs;
    }

    public String gerarToken(Long usuarioId, String email, String role) {
        Date agora = new Date();
        Date expiracao = new Date(agora.getTime() + expiracaoMs);
        String emailNormalizado = email != null ? email.trim().toLowerCase(Locale.ROOT) : "";

        return Jwts.builder()
                .id(UUID.randomUUID().toString())
                .issuer(ISSUER)
                .subject(emailNormalizado)
                .claim("userId", usuarioId)
                .claim("role", role)
                .issuedAt(agora)
                .expiration(expiracao)
                .signWith(chave)
                .compact();
    }

    public String extrairEmail(String token) {
        return extrairTodosClaims(token).getSubject();
    }

    public Long extrairUsuarioId(String token) {
        Object valor = extrairTodosClaims(token).get("userId");
        return valor instanceof Number numero ? numero.longValue() : null;
    }

    public boolean tokenValido(String token, String email) {
        try {
            Claims claims = extrairTodosClaims(token);
            String subject = claims.getSubject();
            boolean mesmoUsuario = email != null && subject != null && email.equalsIgnoreCase(subject);
            boolean naoExpirado = claims.getExpiration() != null && claims.getExpiration().after(new Date());
            String iss = claims.getIssuer();
            boolean emissorValido = (iss == null || ISSUER.equals(iss));
            return mesmoUsuario && naoExpirado && emissorValido;
        } catch (Exception e) {
            return false;
        }
    }

    private Claims extrairTodosClaims(String token) {
        return Jwts.parser()
                .verifyWith(chave)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }
}
