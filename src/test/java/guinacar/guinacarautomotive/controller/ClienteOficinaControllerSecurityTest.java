package guinacar.guinacarautomotive.controller;

import guinacar.guinacarautomotive.dto.oficina.ClienteOficinaDTOs.AdminAgendamentosResumoDTO;
import guinacar.guinacarautomotive.dto.oficina.ClienteOficinaDTOs.AdminAtualizarAgendamentoRequest;
import guinacar.guinacarautomotive.dto.oficina.ClienteOficinaDTOs.AgendamentoOficinaDTO;
import guinacar.guinacarautomotive.dto.oficina.ClienteOficinaDTOs.CalendarioMesPublicoDTO;
import guinacar.guinacarautomotive.dto.oficina.OficinaDTOs.OrdemServicoDetalheDTO;
import guinacar.guinacarautomotive.model.Role;
import guinacar.guinacarautomotive.model.Usuario;
import guinacar.guinacarautomotive.repository.OficinaAgendamentoRepository;
import guinacar.guinacarautomotive.security.UserDetailsImpl;
import guinacar.guinacarautomotive.service.ClienteOficinaService;
import guinacar.guinacarautomotive.service.OficinaAgendaService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
        "app.cors.allowed-origins=https://guinacarautomotive.vercel.app,http://localhost:5174,http://localhost:5175"
})
class ClienteOficinaControllerSecurityTest {

    private static final String ORIGIN_PROD = "https://guinacarautomotive.vercel.app";

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private OficinaAgendamentoRepository agendamentoRepository;

    @MockitoBean
    private ClienteOficinaService clienteOficinaService;

    @MockitoBean
    private OficinaAgendaService oficinaAgendaService;

    private MockMvc mockMvc;

    @BeforeEach
    void setup() {
        this.mockMvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(springSecurity())
                .build();
    }

    private UsernamePasswordAuthenticationToken authAs(Long id, String email, Role role) {
        Usuario u = new Usuario();
        u.setId(id);
        u.setEmail(email);
        u.setSenha("noop");
        u.setRole(role);
        u.setAtivo(true);
        UserDetailsImpl principal = new UserDetailsImpl(u);
        return new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities());
    }

    private AgendamentoOficinaDTO sampleAgendamento(String status) {
        return new AgendamentoOficinaDTO(
                1L, "AGD-2026-0001", status,
                10L, "Cliente Teste", "11999999999", "cliente@teste.com", "12345678901",
                20L, "ENC7C49", "Honda", "Civic", 2010, "PRATA", "SEDAN",
                LocalDate.of(2026, 12, 26), "MANHA", "09:30",
                List.of(1L), "Higienização e Troca de Filtro de Cabine", new BigDecimal("90.00"),
                null, "Horário reservado no box!", null, null, null,
                LocalDateTime.now(), null, LocalDateTime.now(), LocalDateTime.now()
        );
    }

    private OrdemServicoDetalheDTO sampleOs() {
        return new OrdemServicoDetalheDTO(
                55L, "OS-2026-0055", "ORCAMENTO", "PENDENTE", null, null, null, null, null,
                null, 10L, "Cliente Teste", "cliente@teste.com", "11999999999", null, "PF", null, null,
                null, null, BigDecimal.ZERO, "Admin", 80000, "1/2", "Queixa", null, null, null, 90,
                BigDecimal.ZERO, new BigDecimal("90.00"), BigDecimal.ZERO, new BigDecimal("90.00"),
                false, "tok123", null, null, null, null, null, null, null, null, null, null, null, null,
                List.of(), List.of(), List.of()
        );
    }

    @Test
    @DisplayName("CORS + Security: preflight OPTIONS, PATCH confirmar e POST converter-os funcionam para ADMIN e FUNCIONARIO")
    void devePermitirConfirmarEConverterParaAdminEFuncionarioComCors() throws Exception {
        when(clienteOficinaService.listarAgendamentosAdmin(any(), any(), any()))
                .thenReturn(new AdminAgendamentosResumoDTO(1, 0, 1, List.of(sampleAgendamento("PENDENTE"))));
        when(clienteOficinaService.atualizarAgendamentoAdmin(eq(1L), any(AdminAtualizarAgendamentoRequest.class), any()))
                .thenReturn(sampleAgendamento("CONFIRMADO"));
        when(clienteOficinaService.converterAgendamentoEmOs(eq(1L), any()))
                .thenReturn(sampleOs());

        // 1. Preflight OPTIONS para PATCH, PUT e POST (inclusive com Cache-Control enviado por navegadores/DevTools)
        mockMvc.perform(options("/api/admin/oficina/agendamentos/1")
                        .header("Origin", ORIGIN_PROD)
                        .header("Access-Control-Request-Method", "PATCH")
                        .header("Access-Control-Request-Headers", "authorization,content-type,cache-control"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", ORIGIN_PROD))
                .andExpect(header().string("Access-Control-Allow-Headers", org.hamcrest.Matchers.containsStringIgnoringCase("cache-control")));

        mockMvc.perform(options("/api/admin/oficina/agendamentos/1")
                        .header("Origin", ORIGIN_PROD)
                        .header("Access-Control-Request-Method", "PUT")
                        .header("Access-Control-Request-Headers", "authorization,content-type"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", ORIGIN_PROD));

        mockMvc.perform(options("/api/admin/oficina/agendamentos/1/converter-os")
                        .header("Origin", ORIGIN_PROD)
                        .header("Access-Control-Request-Method", "POST")
                        .header("Access-Control-Request-Headers", "authorization,content-type"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", ORIGIN_PROD));

        // 2. ADMIN e FUNCIONARIO podem listar, confirmar (PATCH e PUT) e converter em OS (POST com ou sem body)
        for (Role role : List.of(Role.ADMIN, Role.FUNCIONARIO)) {
            var auth = authAs(1L, role.name().toLowerCase() + "@guinacar.com.br", role);

            mockMvc.perform(get("/api/admin/oficina/agendamentos")
                            .param("status", "ATIVOS")
                            .header("Origin", ORIGIN_PROD)
                            .with(authentication(auth)))
                    .andExpect(status().isOk())
                    .andExpect(header().string("Access-Control-Allow-Origin", ORIGIN_PROD))
                    .andExpect(jsonPath("$.agendamentos[0].protocolo").value("AGD-2026-0001"));

            mockMvc.perform(patch("/api/admin/oficina/agendamentos/1")
                            .header("Origin", ORIGIN_PROD)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"status\":\"CONFIRMADO\",\"observacaoOficina\":\"Horário reservado no box!\"}")
                            .with(authentication(auth)))
                    .andExpect(status().isOk())
                    .andExpect(header().string("Access-Control-Allow-Origin", ORIGIN_PROD))
                    .andExpect(jsonPath("$.status").value("CONFIRMADO"));

            mockMvc.perform(put("/api/admin/oficina/agendamentos/1")
                            .header("Origin", ORIGIN_PROD)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"status\":\"CONFIRMADO\",\"observacaoOficina\":\"Horário reservado via PUT!\"}")
                            .with(authentication(auth)))
                    .andExpect(status().isOk())
                    .andExpect(header().string("Access-Control-Allow-Origin", ORIGIN_PROD))
                    .andExpect(jsonPath("$.status").value("CONFIRMADO"));

            mockMvc.perform(post("/api/admin/oficina/agendamentos/1/converter-os")
                            .header("Origin", ORIGIN_PROD)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{}")
                            .with(authentication(auth)))
                    .andExpect(status().isCreated())
                    .andExpect(header().string("Access-Control-Allow-Origin", ORIGIN_PROD))
                    .andExpect(jsonPath("$.numeroOs").value("OS-2026-0055"));

            mockMvc.perform(post("/api/admin/oficina/agendamentos/1/converter-os")
                            .header("Origin", ORIGIN_PROD)
                            .with(authentication(auth)))
                    .andExpect(status().isCreated())
                    .andExpect(header().string("Access-Control-Allow-Origin", ORIGIN_PROD))
                    .andExpect(jsonPath("$.numeroOs").value("OS-2026-0055"));
        }

        // 3. Cliente comum (USER) recebe 403 mantendo cabeçalho CORS
        mockMvc.perform(put("/api/admin/oficina/agendamentos/1")
                        .header("Origin", ORIGIN_PROD)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"CONFIRMADO\"}")
                        .with(authentication(authAs(99L, "cliente@teste.com", Role.USER))))
                .andExpect(status().isForbidden())
                .andExpect(header().string("Access-Control-Allow-Origin", ORIGIN_PROD));

        // 4. Calendário público de disponibilidade acessível sem login
        when(oficinaAgendaService.consultarCalendarioPublico(2026, 12))
                .thenReturn(new CalendarioMesPublicoDTO(2026, 12, List.of()));
        mockMvc.perform(get("/api/oficina-cliente/calendario")
                        .param("ano", "2026")
                        .param("mes", "12")
                        .header("Origin", ORIGIN_PROD))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", ORIGIN_PROD))
                .andExpect(jsonPath("$.ano").value(2026))
                .andExpect(jsonPath("$.mes").value(12));
    }

    @Test
    @DisplayName("Repository: findDetailedById executa consulta JPA com EntityGraph sem erros no Hibernate")
    void deveExecutarFindDetailedByIdSemErroJpa() {
        assertDoesNotThrow(() -> agendamentoRepository.findDetailedById(-1L));
    }
}
