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
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Proteção contra força bruta, enumeração e spam em endpoints sensíveis
 * (login, cadastro, recuperação de senha, override de gerente PDV, cupons,
 * cotação de frete e formulários públicos), com limite de memória contra
 * exaustão por IPs forjados.
 */
@Component
public class RateLimitFilter extends OncePerRequestFilter {

    private static final long WINDOW_MS = 60_000L;     // Janela deslizante de 1 minuto
    private static final int LIMIT_LOGIN = 10;         // 10 tentativas/min por IP
    private static final int LIMIT_AUTH = 10;          // 10 req/min por IP (cadastro/recuperação)
    private static final int LIMIT_PDV_MANAGER = 6;    // 6 tentativas/min por IP (senha de gerente)
    private static final int LIMIT_CUPOM = 20;         // 20 validações/min por IP (anti-enumeração)
    private static final int LIMIT_FRETE = 30;         // 30 cotações/min por IP (protege cota externa)
    private static final int LIMIT_CONTACT = 6;        // 6 envios/min por IP (anti-spam)
    private static final int LIMIT_PUBLIC_OS = 25;     // 25 consultas/aprovações/min por IP (link público OS)
    static final int MAX_BUCKETS = 10_000;             // Teto de memória anti-DoS

    private record Rule(String group, int limit) {}

    private final Map<String, Deque<Long>> buckets = new ConcurrentHashMap<>();
    private final AtomicInteger requestCounter = new AtomicInteger();

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        String path = request.getRequestURI();
        boolean isPublicOsGet = "GET".equalsIgnoreCase(request.getMethod()) && path != null && path.startsWith("/api/public/oficina/os/");
        if (!"POST".equalsIgnoreCase(request.getMethod()) && !isPublicOsGet) {
            filterChain.doFilter(request, response);
            return;
        }

        Rule rule = resolverRegra(path);
        if (rule == null) {
            filterChain.doFilter(request, response);
            return;
        }

        String ip = resolverIp(request);
        String bucketKey = ip + ":" + rule.group();

        if (!permitirRequisicao(bucketKey, rule.limit())) {
            response.setStatus(429);
            response.setHeader("Retry-After", "60");
            response.setCharacterEncoding("UTF-8");
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            String json = String.format(
                    "{\"timestamp\":\"%s\",\"status\":429,\"message\":\"Muitas tentativas em sequência. Aguarde 1 minuto e tente novamente.\",\"path\":\"%s\"}",
                    Instant.now(),
                    escapeJson(path)
            );
            response.getWriter().write(json);
            return;
        }

        filterChain.doFilter(request, response);
    }

    private Rule resolverRegra(String path) {
        if (path == null) return null;
        if (path.startsWith("/api/public/oficina/os/")) {
            return new Rule("PUBLIC_OS", LIMIT_PUBLIC_OS);
        }
        return switch (path) {
            case "/api/auth/login" -> new Rule("AUTH_LOGIN", LIMIT_LOGIN);
            case "/api/auth/cadastro", "/api/auth/recuperar-senha", "/api/auth/redefinir-senha" ->
                    new Rule("AUTH_SENSITIVE", LIMIT_AUTH);
            case "/api/pdv/autorizar-gerente" -> new Rule("PDV_MANAGER", LIMIT_PDV_MANAGER);
            case "/api/cupons/validar" -> new Rule("CUPOM", LIMIT_CUPOM);
            case "/api/frete/cotar" -> new Rule("FRETE", LIMIT_FRETE);
            case "/api/contato", "/api/newsletter" -> new Rule("CONTACT", LIMIT_CONTACT);
            default -> null;
        };
    }

    private boolean permitirRequisicao(String key, int limit) {
        long now = System.currentTimeMillis();

        // Limpeza periódica e proteção contra crescimento ilimitado do mapa em memória
        if (requestCounter.incrementAndGet() % 256 == 0 || buckets.size() >= MAX_BUCKETS) {
            limparBucketsExpirados(now);
        }
        if (buckets.size() >= MAX_BUCKETS && !buckets.containsKey(key)) {
            // Sob ataque massivo de IPs aleatórios, limpa metade expirada/antiga para proteger RAM
            buckets.clear();
        }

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

    private void limparBucketsExpirados(long now) {
        buckets.entrySet().removeIf(entry -> {
            Deque<Long> q = entry.getValue();
            synchronized (q) {
                while (!q.isEmpty() && now - q.peekFirst() > WINDOW_MS) {
                    q.pollFirst();
                }
                return q.isEmpty();
            }
        });
    }

    int getActiveBucketCount() {
        return buckets.size();
    }

    private String resolverIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            String first = forwarded.split(",")[0].trim();
            if (!first.isEmpty() && first.length() <= 64) {
                return first;
            }
        }
        String remote = request.getRemoteAddr();
        return (remote != null && !remote.isBlank()) ? remote : "unknown";
    }

    private String escapeJson(String value) {
        if (value == null) return "";
        return value.replace("\\", "\\\\")
                .replace("\"", "\\\"")
                .replace("\r", "")
                .replace("\n", "")
                .replace("\t", "");
    }
}
