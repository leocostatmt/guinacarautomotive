package guinacar.guinacarautomotive.config;

import guinacar.guinacarautomotive.security.JwtAuthenticationFilter;
import guinacar.guinacarautomotive.security.RateLimitFilter;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter;
import org.springframework.security.web.header.writers.StaticHeadersWriter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.io.IOException;
import java.time.Instant;
import java.util.List;

/**
 * Configuração de segurança com JWT.
 * <p>
 * Rotas GET de catálogo (produtos/categorias/marcas) e /api/auth/** são
 * públicas; escrita em catálogo exige ROLE_ADMIN (reforçado também via
 * @PreAuthorize nos controllers, ver ProdutoController); qualquer outra
 * rota exige apenas estar autenticado.
 */
@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    @Value("${app.cors.allowed-origins}")
    private String allowedOrigins;

    private final JwtAuthenticationFilter jwtAuthenticationFilter;
    private final RateLimitFilter rateLimitFilter;

    public SecurityConfig(JwtAuthenticationFilter jwtAuthenticationFilter, RateLimitFilter rateLimitFilter) {
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
        this.rateLimitFilter = rateLimitFilter;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .csrf(csrf -> csrf.disable())
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))
                .headers(headers -> headers
                        .contentTypeOptions(cto -> {})
                        .frameOptions(frame -> frame.deny())
                        .referrerPolicy(ref -> ref.policy(
                                ReferrerPolicyHeaderWriter.ReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN))
                        .httpStrictTransportSecurity(hsts -> hsts
                                .includeSubDomains(true)
                                .maxAgeInSeconds(31536000))
                        .contentSecurityPolicy(csp -> csp
                                .policyDirectives("default-src 'none'; img-src 'self' data:; frame-ancestors 'none'"))
                        .addHeaderWriter(new StaticHeadersWriter(
                                "Permissions-Policy",
                                "camera=(), microphone=(), geolocation=(), payment=()"))
                )
                .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers("/error").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/health", "/api/veiculos/**").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/contato", "/api/newsletter").permitAll()
                        // Apenas rotas públicas de autenticação ficam abertas; /api/auth/me exige JWT válido
                        .requestMatchers(HttpMethod.POST,
                                "/api/auth/login",
                                "/api/auth/cadastro",
                                "/api/auth/recuperar-senha",
                                "/api/auth/redefinir-senha").permitAll()
                        .requestMatchers(HttpMethod.GET, "/uploads/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/produtos/**", "/api/categorias/**", "/api/marcas/**").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/cupons/validar", "/api/frete/cotar").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/pagamentos/config").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/public/oficina/os/**", "/api/oficina-cliente/**", "/api/chat/opcoes-publicas").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/public/oficina/os/*/aprovar").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/webhooks/**").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/produtos/**", "/api/categorias/**", "/api/marcas/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/api/produtos/**", "/api/categorias/**", "/api/marcas/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.DELETE, "/api/produtos/**", "/api/categorias/**", "/api/marcas/**").hasRole("ADMIN")
                        // Rotas sensíveis estritamente ADMIN (reforçadas em profundidade além do @PreAuthorize)
                        .requestMatchers(
                                "/api/admin/dashboard/**",
                                "/api/admin/relatorios/**",
                                "/api/admin/usuarios/**",
                                "/api/admin/exportar/**",
                                "/api/admin/oficina/relatorios/**",
                                "/api/admin/oficina/exportar/**",
                                "/api/admin/notas-fiscais/*/cancelar",
                                "/api/admin/notas-fiscais/inutilizar",
                                "/api/admin/notas-fiscais/xml-lote",
                                "/api/admin/notas-fiscais/auditoria-catalogo/corrigir-todos",
                                "/api/pdv/auditoria",
                                "/api/pdv/relatorio-diario",
                                "/api/pdv/rotina/consistencia"
                        ).hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/api/admin/chat/config/**").hasRole("ADMIN")
                        // Rotas operacionais permitidas para ADMIN e FUNCIONARIO
                        .requestMatchers(
                                "/api/admin/chat/**",
                                "/api/admin/pedidos/**",
                                "/api/admin/produtos/**",
                                "/api/admin/categorias/**",
                                "/api/admin/montadoras/**",
                                "/api/admin/aplicacoes/**",
                                "/api/admin/uploads/**",
                                "/api/admin/fornecedores/resumo",
                                "/api/admin/oficina/**",
                                "/api/admin/notas-fiscais",
                                "/api/admin/notas-fiscais/status-integracao",
                                "/api/admin/notas-fiscais/monitor",
                                "/api/admin/notas-fiscais/vendas-sem-nota",
                                "/api/admin/notas-fiscais/pedido/**",
                                "/api/admin/notas-fiscais/pre-validar/**",
                                "/api/admin/notas-fiscais/emitir",
                                "/api/admin/notas-fiscais/*/reemitir",
                                "/api/admin/notas-fiscais/*/consultar",
                                "/api/admin/notas-fiscais/*/eventos",
                                "/api/admin/notas-fiscais/*/xml",
                                "/api/admin/notas-fiscais/sincronizar-processando",
                                "/api/admin/notas-fiscais/corrigir-produto/**",
                                "/api/admin/notas-fiscais/corrigir-pedido/**",
                                "/api/admin/notas-fiscais/auditoria-catalogo",
                                "/api/admin/notas-fiscais/inutilizacoes"
                        ).hasAnyRole("ADMIN", "FUNCIONARIO")
                        .requestMatchers("/api/pdv/**").hasAnyRole("ADMIN", "FUNCIONARIO")
                        .requestMatchers("/api/admin/**").hasRole("ADMIN")
                        .anyRequest().authenticated()
                )
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint(this::responderNaoAutenticado)
                        .accessDeniedHandler((request, response, deniedException) ->
                                escreverErro(response, HttpServletResponse.SC_FORBIDDEN, "Acesso negado", request.getRequestURI()))
                )
                .addFilterBefore(rateLimitFilter, UsernamePasswordAuthenticationFilter.class)
                .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }

    private void responderNaoAutenticado(HttpServletRequest request,
                                          HttpServletResponse response,
                                          AuthenticationException authException) throws IOException {
        escreverErro(response, HttpServletResponse.SC_UNAUTHORIZED, "Autenticação necessária", request.getRequestURI());
    }

    private void escreverErro(HttpServletResponse response, int status, String mensagem, String path) throws IOException {
        response.setStatus(status);
        response.setCharacterEncoding("UTF-8");
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        String corpo = String.format(
                "{\"timestamp\":\"%s\",\"status\":%d,\"message\":\"%s\",\"path\":\"%s\"}",
                Instant.now().toString(),
                status,
                escapeJson(mensagem),
                escapeJson(path)
        );
        response.getWriter().write(corpo);
    }

    private String escapeJson(String value) {
        if (value == null) {
            return "";
        }
        return value.replace("\\", "\\\\")
                .replace("\"", "\\\"")
                .replace("\r", "")
                .replace("\n", "")
                .replace("\t", "");
    }

    private CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        List<String> origins = java.util.Arrays.stream(allowedOrigins.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();
        config.setAllowedOriginPatterns(origins);
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of(
                "Authorization",
                "Content-Type",
                "Accept",
                "Origin",
                "X-Requested-With",
                "Cache-Control",
                "Pragma",
                "If-Modified-Since",
                "If-None-Match"
        ));
        config.setExposedHeaders(List.of(
                "Content-Disposition",
                "Retry-After"
        ));
        config.setAllowCredentials(true);
        config.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }
}
