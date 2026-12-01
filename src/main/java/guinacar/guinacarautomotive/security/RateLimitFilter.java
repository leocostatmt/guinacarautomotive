package guinacar.guinacarautomotive.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Proteção leve contra força bruta e spam em endpoints públicos sensíveis
 * (login, cadastro, recuperação de senha e formulário de contato).
 */
@Component
public class RateLimitFilter extends OncePerRequestFilter {

    private static final long WINDOW_MS = 60_000L; // 1 minuto
    private static final int LIMIT_AUTH = 20;      // 20 req/min por IP
    private static final int LIMIT_CONTACT = 6;    // 6 req/min por IP

    private final Map<String, Deque<Long>> buckets = new ConcurrentHashMap<>();

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        if (!"POST".equalsIgnoreCase(request.getMethod())) {
            filterChain.doFilter(request, response);
            return;
        }

        String path = request.getRequestURI();
        int limit = resolverLimite(path);
        if (limit <= 0) {
            filterChain.doFilter(request, response);
            return;
        }

        String ip = resolverIp(request);
        String bucketKey = ip + ":" + (path.startsWith("/api/auth/") ? "AUTH" : "CONTACT");

        if (!permitirRequisicao(bucketKey, limit)) {
            response.setStatus(429);
            response.setCharacterEncoding("UTF-8");
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            String json = String.format(
                    "{\"timestamp\":\"%s\",\"status\":429,\"message\":\"Muitas tentativas em sequência. Aguarde 1 minuto e tente novamente.\",\"path\":\"%s\"}",
                    Instant.now(),
                    path.replace("\"", "\\\"")
            );
            response.getWriter().write(json);
            return;
        }

        filterChain.doFilter(request, response);
    }

    private int resolverLimite(String path) {
        if ("/api/auth/login".equals(path)
                || "/api/auth/cadastro".equals(path)
                || "/api/auth/recuperar-senha".equals(path)
                || "/api/auth/redefinir-senha".equals(path)) {
            return LIMIT_AUTH;
        }
        if ("/api/contato".equals(path) || "/api/newsletter".equals(path)) {
            return LIMIT_CONTACT;
        }
        return 0;
    }

    private boolean permitirRequisicao(String key, int limit) {
        long now = System.currentTimeMillis();
        Deque<Long> timestamps = buckets.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (timestamps) {
            while (!timestamps.isEmpty() && now - timestamps.peekFirst() > WINDOW_MS) {
                timestamps.pollFirst();
            }
            if (timestamps.size() >= limit) {
                return false;
            }
            timestamps.addLast(now);
            return true;
        }
    }

    private String resolverIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr() != null ? request.getRemoteAddr() : "unknown";
    }
}
