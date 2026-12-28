package guinacar.guinacarautomotive.controller;

import guinacar.guinacarautomotive.dto.oficina.ClienteOficinaDTOs.*;
import guinacar.guinacarautomotive.dto.oficina.OficinaDTOs.AprovarOsPublicaRequest;
import guinacar.guinacarautomotive.dto.oficina.OficinaDTOs.OrdemServicoDetalheDTO;
import guinacar.guinacarautomotive.dto.oficina.OficinaDTOs.ServicoCatalogoDTO;
import guinacar.guinacarautomotive.dto.oficina.OficinaDTOs.VeiculoDTO;
import guinacar.guinacarautomotive.security.UserDetailsImpl;
import guinacar.guinacarautomotive.service.ClienteOficinaService;
import guinacar.guinacarautomotive.service.OficinaAgendaService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

/**
 * Endpoints REST do Centro Automotivo para:
 *  1) Visitantes / Público (/api/oficina-cliente/**) — Tabela de Serviços & Horários disponíveis
 *  2) Clientes autenticados (/api/minha-oficina/**) — Minha Garagem, Agendamentos, Acompanhamento e Pagamento de OS
 *  3) Donos / Equipe (/api/admin/oficina/agendamentos/**) — Gestão e conversão de agendamentos em OS
 */
@RestController
public class ClienteOficinaController {

    private final ClienteOficinaService clienteOficinaService;
    private final OficinaAgendaService oficinaAgendaService;

    public ClienteOficinaController(
            ClienteOficinaService clienteOficinaService,
            OficinaAgendaService oficinaAgendaService
    ) {
        this.clienteOficinaService = clienteOficinaService;
        this.oficinaAgendaService = oficinaAgendaService;
    }

    // ==================== 1. PÚBLICO: TABELA DE PREÇOS & DISPONIBILIDADE ====================

    @GetMapping("/api/oficina-cliente/servicos")
    public ResponseEntity<List<ServicoCatalogoDTO>> listarTabelaServicos(
            @RequestParam(required = false) String busca,
            @RequestParam(required = false) String categoria
    ) {
        return ResponseEntity.ok(clienteOficinaService.listarTabelaServicosPublica(busca, categoria));
    }

    @GetMapping("/api/oficina-cliente/disponibilidade")
    public ResponseEntity<DisponibilidadeDiaDTO> consultarDisponibilidade(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate data
    ) {
        return ResponseEntity.ok(clienteOficinaService.consultarDisponibilidade(data));
    }

    @GetMapping("/api/oficina-cliente/calendario")
    public ResponseEntity<CalendarioMesPublicoDTO> consultarCalendarioPublico(
            @RequestParam(required = false) Integer ano,
            @RequestParam(required = false) Integer mes
    ) {
        return ResponseEntity.ok(oficinaAgendaService.consultarCalendarioPublico(ano, mes));
    }

    // ==================== 2. ÁREA DO CLIENTE AUTENTICADO (MINHA GARAGEM & SERVIÇOS) ====================

    @GetMapping("/api/minha-oficina/resumo")
    public ResponseEntity<MinhaOficinaResumoDTO> obterResumo(
            @AuthenticationPrincipal UserDetailsImpl usuario
    ) {
        return ResponseEntity.ok(clienteOficinaService.obterResumoCliente(usuario.getId()));
    }

    @GetMapping("/api/minha-oficina/veiculos")
    public ResponseEntity<List<VeiculoDTO>> listarMeusVeiculos(
            @AuthenticationPrincipal UserDetailsImpl usuario
    ) {
        return ResponseEntity.ok(clienteOficinaService.listarMeusVeiculos(usuario.getId()));
    }

    @PostMapping("/api/minha-oficina/veiculos")
    public ResponseEntity<VeiculoDTO> cadastrarMeuVeiculo(
            @RequestBody ClienteVeiculoRequest request,
            @AuthenticationPrincipal UserDetailsImpl usuario
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(clienteOficinaService.cadastrarMeuVeiculo(usuario.getId(), request));
    }

    @PutMapping("/api/minha-oficina/veiculos/{id}")
    public ResponseEntity<VeiculoDTO> atualizarMeuVeiculo(
            @PathVariable Long id,
            @RequestBody ClienteVeiculoRequest request,
            @AuthenticationPrincipal UserDetailsImpl usuario
    ) {
        return ResponseEntity.ok(clienteOficinaService.atualizarMeuVeiculo(usuario.getId(), id, request));
    }

    @DeleteMapping("/api/minha-oficina/veiculos/{id}")
    public ResponseEntity<Void> removerMeuVeiculo(
            @PathVariable Long id,
            @AuthenticationPrincipal UserDetailsImpl usuario
    ) {
        clienteOficinaService.removerMeuVeiculo(usuario.getId(), id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/api/minha-oficina/agendamentos")
    public ResponseEntity<AgendamentoOficinaDTO> criarAgendamento(
            @RequestBody CriarAgendamentoRequest request,
            @AuthenticationPrincipal UserDetailsImpl usuario
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(clienteOficinaService.criarAgendamento(usuario.getId(), request));
    }

    @PatchMapping("/api/minha-oficina/agendamentos/{id}/cancelar")
    public ResponseEntity<AgendamentoOficinaDTO> cancelarMeuAgendamento(
            @PathVariable Long id,
            @RequestBody(required = false) CancelarAgendamentoRequest request,
            @AuthenticationPrincipal UserDetailsImpl usuario
    ) {
        return ResponseEntity.ok(clienteOficinaService.cancelarMeuAgendamento(
                usuario.getId(), id, request != null ? request.motivo() : null));
    }

    @PostMapping("/api/minha-oficina/ordens/{id}/aprovar")
    public ResponseEntity<OrdemServicoDetalheDTO> aprovarMinhaOs(
            @PathVariable Long id,
            @RequestBody(required = false) AprovarOsPublicaRequest request,
            @AuthenticationPrincipal UserDetailsImpl usuario
    ) {
        return ResponseEntity.ok(clienteOficinaService.aprovarMinhaOs(usuario.getId(), id, request));
    }

    @PostMapping("/api/minha-oficina/ordens/{id}/pagar")
    public ResponseEntity<OrdemServicoDetalheDTO> pagarMinhaOs(
            @PathVariable Long id,
            @RequestBody(required = false) PagarOsOnlineRequest request,
            @AuthenticationPrincipal UserDetailsImpl usuario
    ) {
        return ResponseEntity.ok(clienteOficinaService.pagarMinhaOsOnline(usuario.getId(), id, request));
    }

    // ==================== 3. PAINEL ADMIN / DONO: AGENDAMENTOS ONLINE ====================

    @GetMapping("/api/admin/oficina/agendamentos")
    @PreAuthorize("hasAnyRole('ADMIN', 'FUNCIONARIO')")
    public ResponseEntity<AdminAgendamentosResumoDTO> listarAgendamentosAdmin(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate data,
            @RequestParam(required = false) String busca
    ) {
        return ResponseEntity.ok(clienteOficinaService.listarAgendamentosAdmin(status, data, busca));
    }

    @RequestMapping(value = "/api/admin/oficina/agendamentos/{id}", method = {RequestMethod.PATCH, RequestMethod.PUT})
    @PreAuthorize("hasAnyRole('ADMIN', 'FUNCIONARIO')")
    public ResponseEntity<AgendamentoOficinaDTO> atualizarAgendamentoAdmin(
            @PathVariable Long id,
            @RequestBody AdminAtualizarAgendamentoRequest request,
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        return ResponseEntity.ok(clienteOficinaService.atualizarAgendamentoAdmin(
                id, request, operador != null ? operador.getId() : null));
    }

    @PostMapping("/api/admin/oficina/agendamentos/{id}/converter-os")
    @PreAuthorize("hasAnyRole('ADMIN', 'FUNCIONARIO')")
    public ResponseEntity<OrdemServicoDetalheDTO> converterEmOs(
            @PathVariable Long id,
            @AuthenticationPrincipal UserDetailsImpl operador
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(clienteOficinaService.converterAgendamentoEmOs(id, operador != null ? operador.getId() : null));
    }

    // ==================== 4. CALENDÁRIO & DISPONIBILIDADE DOS MECÂNICOS (ADMIN / FUNCIONÁRIO) ====================

    @GetMapping("/api/admin/oficina/agendamentos/calendario")
    @PreAuthorize("hasAnyRole('ADMIN', 'FUNCIONARIO')")
    public ResponseEntity<CalendarioMesAdminDTO> obterCalendarioAdmin(
            @RequestParam(required = false) Integer ano,
            @RequestParam(required = false) Integer mes
    ) {
        return ResponseEntity.ok(clienteOficinaService.obterCalendarioMesAdmin(ano, mes));
    }

    @GetMapping("/api/admin/oficina/agenda/config")
    @PreAuthorize("hasAnyRole('ADMIN', 'FUNCIONARIO')")
    public ResponseEntity<AgendaConfigDTO> obterConfiguracaoAgenda() {
        return ResponseEntity.ok(oficinaAgendaService.obterConfiguracaoAgenda());
    }

    @PutMapping("/api/admin/oficina/agenda/padrao")
    @PreAuthorize("hasAnyRole('ADMIN', 'FUNCIONARIO')")
    public ResponseEntity<AgendaConfigDTO> salvarPadraoAgenda(
            @RequestBody SalvarAgendaPadraoRequest request
    ) {
        return ResponseEntity.ok(oficinaAgendaService.salvarPadraoOficina(request));
    }

    @PostMapping("/api/admin/oficina/agenda/padrao/restaurar")
    @PreAuthorize("hasAnyRole('ADMIN', 'FUNCIONARIO')")
    public ResponseEntity<AgendaConfigDTO> restaurarPadraoAgenda() {
        return ResponseEntity.ok(oficinaAgendaService.restaurarPadraoGuinacar());
    }

    @PutMapping("/api/admin/oficina/agenda/profissionais/{usuarioId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'FUNCIONARIO')")
    public ResponseEntity<AgendaConfigDTO> salvarAgendaProfissional(
            @PathVariable Long usuarioId,
            @RequestBody SalvarAgendaProfissionalRequest request
    ) {
        return ResponseEntity.ok(oficinaAgendaService.salvarAgendaProfissional(usuarioId, request));
    }

    @PostMapping("/api/admin/oficina/agenda/bloqueios")
    @PreAuthorize("hasAnyRole('ADMIN', 'FUNCIONARIO')")
    public ResponseEntity<FeriadoBloqueioDTO> criarBloqueioAgenda(
            @RequestBody CriarBloqueioAgendaRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(oficinaAgendaService.criarBloqueioOuFeriado(request));
    }

    @DeleteMapping("/api/admin/oficina/agenda/bloqueios/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'FUNCIONARIO')")
    public ResponseEntity<Void> removerBloqueioAgenda(@PathVariable Long id) {
        oficinaAgendaService.removerBloqueioOuFeriado(id);
        return ResponseEntity.noContent().build();
    }
}
