package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.dto.admin.AdminPedidoResponse;
import guinacar.guinacarautomotive.dto.admin.AtualizarStatusPedidoRequest;
import guinacar.guinacarautomotive.dto.admin.DespacharPedidoRequest;
import guinacar.guinacarautomotive.dto.common.PageResponse;
import guinacar.guinacarautomotive.dto.pedido.EntregaResponse;
import guinacar.guinacarautomotive.dto.pedido.ItemPedidoResponse;
import guinacar.guinacarautomotive.dto.pedido.PagamentoResponse;
import guinacar.guinacarautomotive.exception.RecursoNaoEncontradoException;
import guinacar.guinacarautomotive.exception.RegraNegocioException;
import guinacar.guinacarautomotive.model.CaixaSessao;
import guinacar.guinacarautomotive.model.CanalVenda;
import guinacar.guinacarautomotive.model.ItemPedido;
import guinacar.guinacarautomotive.model.Pedido;
import guinacar.guinacarautomotive.model.StatusPagamento;
import guinacar.guinacarautomotive.model.StatusPedido;
import guinacar.guinacarautomotive.model.Usuario;
import guinacar.guinacarautomotive.repository.PedidoRepository;
import guinacar.guinacarautomotive.repository.ProdutoRepository;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
public class AdminPedidoService {

    private final PedidoRepository pedidoRepository;
    private final ProdutoRepository produtoRepository;
    private final CupomService cupomService;
    private final MercadoPagoService mercadoPagoService;
    private final EmailService emailService;
    private final PedidoEventoService pedidoEventoService;
    private final NotificacaoService notificacaoService;

    public AdminPedidoService(PedidoRepository pedidoRepository,
                              ProdutoRepository produtoRepository,
                              CupomService cupomService,
                              MercadoPagoService mercadoPagoService,
                              EmailService emailService,
                              PedidoEventoService pedidoEventoService,
                              NotificacaoService notificacaoService) {
        this.pedidoRepository = pedidoRepository;
        this.produtoRepository = produtoRepository;
        this.cupomService = cupomService;
        this.mercadoPagoService = mercadoPagoService;
        this.emailService = emailService;
        this.pedidoEventoService = pedidoEventoService;
        this.notificacaoService = notificacaoService;
    }

    @Transactional(readOnly = true)
    public PageResponse<AdminPedidoResponse> listar(String statusRaw, String canalRaw, boolean apenasEnvios, String busca, int page, int size) {
        return listar(statusRaw, canalRaw, apenasEnvios, busca, null, null, null, page, size);
    }

    @Transactional(readOnly = true)
    public PageResponse<AdminPedidoResponse> listar(String statusRaw,
                                                    String canalRaw,
                                                    boolean apenasEnvios,
                                                    String busca,
                                                    String terminalRaw,
                                                    LocalDate dataInicio,
                                                    LocalDate dataFim,
                                                    int page,
                                                    int size) {
        StatusPedido status = null;
        if (statusRaw != null && !statusRaw.isBlank() && !"TODOS".equalsIgnoreCase(statusRaw)) {
            try {
                status = StatusPedido.valueOf(statusRaw.trim().toUpperCase());
            } catch (IllegalArgumentException e) {
                throw new RegraNegocioException("Status de pedido inválido: " + statusRaw);
            }
        }

        CanalVenda canal = CanalVenda.ONLINE;
        if (canalRaw != null && !canalRaw.isBlank()) {
            String c = canalRaw.trim().toUpperCase();
            if ("TODOS".equals(c)) {
                canal = null;
            } else {
                try {
                    canal = CanalVenda.valueOf(c);
                } catch (IllegalArgumentException e) {
                    throw new RegraNegocioException("Canal de venda inválido: " + canalRaw);
                }
            }
        }

        String terminalFiltro = null;
        if (terminalRaw != null && !terminalRaw.isBlank() && !"TODOS".equalsIgnoreCase(terminalRaw.trim())) {
            String u = terminalRaw.trim().toUpperCase(Locale.ROOT).replace(" ", "-");
            terminalFiltro = (u.equals("2") || u.equals("PDV2") || u.equals("PDV-2") || u.equals("PDV-02")) ? "PDV-02" : "PDV-01";
        }

        LocalDate ini = dataInicio;
        LocalDate fim = dataFim;
        if (ini != null && fim != null && ini.isAfter(fim)) {
            LocalDate tmp = ini;
            ini = fim;
            fim = tmp;
        }
        final LocalDateTime dtIni = ini != null ? ini.atStartOfDay() : null;
        final LocalDateTime dtFim = fim != null ? fim.atTime(LocalTime.of(23, 59, 59, 999_000_000)) : null;

        int paginaSegura = Math.max(page, 0);
        int tamanhoSeguro = Math.min(Math.max(size, 1), 100);
        Pageable pageable = PageRequest.of(paginaSegura, tamanhoSeguro, Sort.by("criadoEm").descending());

        final StatusPedido statusFinal = status;
        final CanalVenda canalFinal = canal;
        final String terminalFinal = terminalFiltro;
        final String termo = busca != null ? busca.trim() : "";

        Specification<Pedido> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (statusFinal != null) {
                predicates.add(cb.equal(root.get("status"), statusFinal));
            }

            if (canalFinal != null) {
                if (canalFinal == CanalVenda.BALCAO) {
                    predicates.add(cb.equal(root.get("canalVenda"), CanalVenda.BALCAO));
                } else {
                    predicates.add(cb.or(
                            cb.isNull(root.get("canalVenda")),
                            cb.notEqual(root.get("canalVenda"), CanalVenda.BALCAO)
                    ));
                }
            }

            if (terminalFinal != null) {
                Join<Pedido, CaixaSessao> cx = root.join("sessaoCaixa", JoinType.LEFT);
                if ("PDV-01".equals(terminalFinal)) {
                    predicates.add(cb.or(
                            cb.equal(cx.get("terminalCodigo"), "PDV-01"),
                            cb.isNull(cx.get("terminalCodigo"))
                    ));
                } else {
                    predicates.add(cb.equal(cx.get("terminalCodigo"), terminalFinal));
                }
            }

            if (dtIni != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("criadoEm"), dtIni));
            }
            if (dtFim != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("criadoEm"), dtFim));
            }

            if (apenasEnvios) {
                predicates.add(root.get("status").in(StatusPedido.CONFIRMADO, StatusPedido.EM_SEPARACAO));
            }

            if (!termo.isEmpty()) {
                Join<Pedido, Usuario> u = root.join("usuario", JoinType.LEFT);
                String like = "%" + termo.toLowerCase(Locale.ROOT) + "%";
                List<Predicate> orPreds = new ArrayList<>();
                orPreds.add(cb.like(cb.lower(cb.coalesce(u.get("nome"), "")), like));
                orPreds.add(cb.like(cb.lower(cb.coalesce(u.get("email"), "")), like));
                orPreds.add(cb.like(cb.lower(cb.coalesce(root.get("clienteNomeAvulso"), "")), like));
                orPreds.add(cb.like(cb.lower(cb.coalesce(root.get("numeroCupomFiscal"), "")), like));
                orPreds.add(cb.like(cb.lower(cb.coalesce(root.get("destinatario"), "")), like));
                orPreds.add(cb.like(cb.lower(cb.coalesce(root.get("codigoRastreio"), "")), like));
                String digitos = termo.replaceAll("\\D", "");
                if (!digitos.isEmpty()) {
                    try {
                        orPreds.add(cb.equal(root.get("id"), Long.parseLong(digitos)));
                    } catch (NumberFormatException ignored) {
                    }
                }
                predicates.add(cb.or(orPreds.toArray(new Predicate[0])));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };

        Page<Pedido> resultado = pedidoRepository.findAll(spec, pageable);

        return new PageResponse<>(
                resultado.getContent().stream().map(this::toResponse).toList(),
                resultado.getNumber(),
                resultado.getSize(),
                resultado.getTotalElements(),
                resultado.getTotalPages()
        );
    }

    @Transactional
    public AdminPedidoResponse atualizarStatus(Long pedidoId, AtualizarStatusPedidoRequest request) {
        Pedido pedido = pedidoRepository.findWithDetailsById(pedidoId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Pedido não encontrado"));

        StatusPedido novoStatus;
        try {
            novoStatus = StatusPedido.valueOf(request.status().trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new RegraNegocioException("Status inválido: " + request.status());
        }

        StatusPedido statusAnterior = pedido.getStatus();
        pedido.setStatus(novoStatus);

        if (request.codigoRastreio() != null && !request.codigoRastreio().isBlank()) {
            pedido.setCodigoRastreio(request.codigoRastreio().trim().toUpperCase());
        }
        if (request.transportadora() != null && !request.transportadora().isBlank()) {
            pedido.setTransportadora(request.transportadora().trim());
        }

        if (novoStatus == StatusPedido.CONFIRMADO && pedido.getStatusPagamento() == StatusPagamento.PENDENTE) {
            pedido.setStatusPagamento(StatusPagamento.APROVADO);
            pedido.setPagoEm(LocalDateTime.now());
        } else if (novoStatus == StatusPedido.ENVIADO) {
            if (pedido.getCodigoRastreio() == null || pedido.getCodigoRastreio().isBlank()) {
                pedido.setCodigoRastreio(gerarCodigoRastreio());
            }
            if (pedido.getTransportadora() == null || pedido.getTransportadora().isBlank()) {
                pedido.setTransportadora("GuinaCar Express");
            }
            if (pedido.getEnviadoEm() == null) {
                pedido.setEnviadoEm(LocalDateTime.now());
            }
        } else if (novoStatus == StatusPedido.ENTREGUE) {
            if (pedido.getEnviadoEm() == null) {
                pedido.setEnviadoEm(LocalDateTime.now());
            }
            pedido.setEntregueEm(LocalDateTime.now());
        } else if (novoStatus == StatusPedido.CANCELADO && statusAnterior != StatusPedido.CANCELADO) {
            if (pedido.getCanceladoPor() == null || pedido.getCanceladoPor().isBlank()) {
                pedido.setCanceladoPor("LOJA");
            }
            if (pedido.getCanceladoEm() == null) {
                pedido.setCanceladoEm(LocalDateTime.now());
            }
            if (pedido.getMotivoCancelamento() == null || pedido.getMotivoCancelamento().isBlank()) {
                pedido.setMotivoCancelamento("Cancelado pela loja GuinaCar");
            }
            if (pedido.getStatusPagamento() == StatusPagamento.APROVADO) {
                if ("MERCADO_PAGO".equalsIgnoreCase(pedido.getGatewayPagamento())
                        && pedido.getGatewayPaymentId() != null && !pedido.getGatewayPaymentId().isBlank()) {
                    mercadoPagoService.estornarPagamento(pedido.getGatewayPaymentId());
                }
                pedido.setStatusPagamento(StatusPagamento.ESTORNADO);
            } else if (pedido.getCupomCodigo() != null) {
                cupomService.estornarUsoSeAplicavel(pedido.getCupomCodigo());
            }
            estornarEstoque(pedido);
        }

        Pedido salvo = pedidoRepository.save(pedido);
        if (novoStatus != statusAnterior) {
            String numPedido = String.format("#%04d", salvo.getId());
            if (novoStatus == StatusPedido.CONFIRMADO) {
                emailService.enviarEmailPagamentoAprovado(salvo);
                pedidoEventoService.registrar(salvo, StatusPedido.CONFIRMADO, "Pagamento aprovado",
                        "Pagamento confirmado pela equipe GuinaCar. Seu pedido seguirá para separação.");
                notificacaoService.notificarStatusPedido(salvo, "Pagamento aprovado — Pedido " + numPedido,
                        "Seu pedido foi confirmado e em breve será separado no estoque.");
            } else if (novoStatus == StatusPedido.EM_SEPARACAO) {
                pedidoEventoService.registrar(salvo, StatusPedido.EM_SEPARACAO, "Em separação no estoque",
                        "Nossa equipe está separando e conferindo suas peças com embalagem reforçada.");
                notificacaoService.notificarStatusPedido(salvo, "Pedido " + numPedido + " em separação",
                        "Estamos conferindo e embalando suas peças para o envio!");
            } else if (novoStatus == StatusPedido.ENVIADO) {
                emailService.enviarEmailPedidoEnviado(salvo);
                String descEnvio = "Despachado via "
                        + (salvo.getTransportadora() != null ? salvo.getTransportadora() : "GuinaCar Express")
                        + (salvo.getCodigoRastreio() != null ? " · Rastreio: " + salvo.getCodigoRastreio() : "") + ".";
                pedidoEventoService.registrar(salvo, StatusPedido.ENVIADO, "Pedido enviado", descEnvio);
                notificacaoService.notificarStatusPedido(salvo, "Pedido " + numPedido + " a caminho!", descEnvio);
            } else if (novoStatus == StatusPedido.ENTREGUE) {
                emailService.enviarEmailPedidoEntregue(salvo);
                pedidoEventoService.registrar(salvo, StatusPedido.ENTREGUE, "Pedido entregue",
                        "Seu pedido foi entregue! Você tem garantia e devolução grátis em até 7 dias corridos.");
                notificacaoService.notificarStatusPedido(salvo, "Pedido " + numPedido + " entregue!",
                        "Esperamos que você aproveite suas peças. Conte com nossa garantia de 7 dias para devolução grátis.");
            } else if (novoStatus == StatusPedido.CANCELADO) {
                emailService.enviarEmailPedidoCancelado(salvo);
                String descCanc = "Motivo: " + salvo.getMotivoCancelamento();
                pedidoEventoService.registrar(salvo, StatusPedido.CANCELADO, "Pedido cancelado pela loja", descCanc);
                notificacaoService.notificarStatusPedido(salvo, "Pedido " + numPedido + " cancelado", descCanc);
            }
        }
        return toResponse(salvo);
    }

    @Transactional
    public AdminPedidoResponse despachar(Long pedidoId, DespacharPedidoRequest request) {
        Pedido pedido = pedidoRepository.findWithDetailsById(pedidoId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Pedido não encontrado"));

        if (pedido.getStatus() == StatusPedido.CANCELADO) {
            throw new RegraNegocioException("Não é possível despachar um pedido cancelado");
        }
        if (pedido.getStatus() == StatusPedido.AGUARDANDO_PAGAMENTO) {
            throw new RegraNegocioException("O pagamento do pedido ainda está pendente");
        }

        String rastreio = (request != null && request.codigoRastreio() != null && !request.codigoRastreio().isBlank())
                ? request.codigoRastreio().trim().toUpperCase()
                : gerarCodigoRastreio();
        String transportadora = (request != null && request.transportadora() != null && !request.transportadora().isBlank())
                ? request.transportadora().trim()
                : "GuinaCar Full Logística";

        pedido.setCodigoRastreio(rastreio);
        pedido.setTransportadora(transportadora);
        pedido.setStatus(StatusPedido.ENVIADO);
        pedido.setEnviadoEm(LocalDateTime.now());

        Pedido despachado = pedidoRepository.save(pedido);
        emailService.enviarEmailPedidoEnviado(despachado);
        String numPedido = String.format("#%04d", despachado.getId());
        String descDespacho = "Pacote despachado via " + transportadora + " · Código de rastreio: " + rastreio + ".";
        pedidoEventoService.registrar(despachado, StatusPedido.ENVIADO, "Pedido despachado", descDespacho);
        notificacaoService.notificarStatusPedido(despachado, "Pedido " + numPedido + " enviado!", descDespacho);
        return toResponse(despachado);
    }

    @Transactional
    public AdminPedidoResponse aprovarDevolucao(Long pedidoId, String resposta) {
        Pedido pedido = pedidoRepository.findWithDetailsById(pedidoId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Pedido não encontrado"));

        if (pedido.getStatus() != StatusPedido.DEVOLUCAO_SOLICITADA) {
            throw new RegraNegocioException("Este pedido não possui solicitação de devolução pendente");
        }

        pedido.setStatus(StatusPedido.DEVOLVIDO);
        pedido.setCanceladoPor("DEVOLUCAO_APROVADA");
        pedido.setCanceladoEm(LocalDateTime.now());
        if (resposta != null && !resposta.isBlank()) {
            String clean = resposta.trim();
            pedido.setRespostaDevolucao(clean.length() > 500 ? clean.substring(0, 500) : clean);
        }

        if (pedido.getStatusPagamento() == StatusPagamento.APROVADO) {
            if ("MERCADO_PAGO".equalsIgnoreCase(pedido.getGatewayPagamento())
                    && pedido.getGatewayPaymentId() != null && !pedido.getGatewayPaymentId().isBlank()) {
                mercadoPagoService.estornarPagamento(pedido.getGatewayPaymentId());
            }
            pedido.setStatusPagamento(StatusPagamento.ESTORNADO);
        }

        estornarEstoque(pedido);
        Pedido salvo = pedidoRepository.save(pedido);
        emailService.enviarEmailDevolucaoAprovada(salvo);
        String numPedido = String.format("#%04d", salvo.getId());
        String descDev = salvo.getRespostaDevolucao() != null
                ? salvo.getRespostaDevolucao()
                : "Devolução aprovada e estorno integral solicitado no meio de pagamento original.";
        pedidoEventoService.registrar(salvo, StatusPedido.DEVOLVIDO, "Devolução aprovada e estornada", descDev);
        notificacaoService.notificarStatusPedido(salvo, "Devolução aprovada — Pedido " + numPedido, descDev);
        return toResponse(salvo);
    }

    @Transactional
    public AdminPedidoResponse recusarDevolucao(Long pedidoId, String resposta) {
        Pedido pedido = pedidoRepository.findWithDetailsById(pedidoId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Pedido não encontrado"));

        if (pedido.getStatus() != StatusPedido.DEVOLUCAO_SOLICITADA) {
            throw new RegraNegocioException("Este pedido não possui solicitação de devolução pendente");
        }

        pedido.setStatus(StatusPedido.ENTREGUE);
        if (resposta != null && !resposta.isBlank()) {
            String clean = resposta.trim();
            pedido.setRespostaDevolucao(clean.length() > 500 ? clean.substring(0, 500) : clean);
        } else {
            pedido.setRespostaDevolucao("Solicitação de devolução recusada após análise técnica.");
        }

        Pedido salvo = pedidoRepository.save(pedido);
        emailService.enviarEmailDevolucaoRecusada(salvo);
        String numPedido = String.format("#%04d", salvo.getId());
        pedidoEventoService.registrar(salvo, StatusPedido.ENTREGUE, "Solicitação de devolução recusada",
                salvo.getRespostaDevolucao());
        notificacaoService.notificarStatusPedido(salvo, "Atualização sobre devolução — Pedido " + numPedido,
                salvo.getRespostaDevolucao());
        return toResponse(salvo);
    }

    private void estornarEstoque(Pedido pedido) {
        if (pedido.getItens() == null) return;
        for (ItemPedido item : pedido.getItens()) {
            if (item.getProdutoSlug() == null || item.getQuantidade() == null || item.getQuantidade() <= 0) {
                continue;
            }
            produtoRepository.findBySlug(item.getProdutoSlug()).ifPresent(produto -> {
                int atual = produto.getStock() != null ? produto.getStock() : 0;
                produto.setStock(atual + item.getQuantidade());
                produtoRepository.save(produto);
            });
        }
    }

    private String gerarCodigoRastreio() {
        return "GC" + UUID.randomUUID().toString().replace("-", "").substring(0, 9).toUpperCase() + "BR";
    }

    public AdminPedidoResponse toResponse(Pedido pedido) {
        List<ItemPedidoResponse> itens = (pedido.getItens() != null ? pedido.getItens() : List.<ItemPedido>of()).stream()
                .map(item -> new ItemPedidoResponse(
                        item.getId(),
                        item.getProdutoSlug(),
                        item.getNome(),
                        item.getImagem(),
                        item.getQuantidade(),
                        item.getPrecoUnitario(),
                        item.getDescontoItem()
                ))
                .toList();

        EntregaResponse entregaResp = new EntregaResponse(
                pedido.getDestinatario(),
                pedido.getCep(),
                pedido.getLogradouro(),
                pedido.getNumero(),
                pedido.getComplemento(),
                pedido.getBairro(),
                pedido.getCidade(),
                pedido.getEstado(),
                pedido.getTipoEntrega() != null ? pedido.getTipoEntrega().name() : null,
                pedido.getPrazoEntrega()
        );

        boolean simulado = !"MERCADO_PAGO".equalsIgnoreCase(pedido.getGatewayPagamento())
                && mercadoPagoService.isConfirmacaoSimuladaPermitida();

        PagamentoResponse pagamentoResp = new PagamentoResponse(
                pedido.getFormaPagamento() != null ? pedido.getFormaPagamento().name() : null,
                pedido.getStatusPagamento() != null ? pedido.getStatusPagamento().name() : null,
                pedido.getParcelas(),
                pedido.getUltimosDigitosCartao(),
                pedido.getBandeiraCartao(),
                pedido.getCodigoTransacao(),
                pedido.getCodigoPix(),
                pedido.getLinhaDigitavelBoleto(),
                pedido.getPagoEm(),
                pedido.getGatewayPagamento(),
                pedido.getGatewayPaymentId(),
                pedido.getPixQrCodeBase64(),
                pedido.getBoletoUrl(),
                pedido.getPagamentoExpiraEm(),
                simulado
        );

        String clienteNomeExibicao = pedido.getClienteNomeAvulso() != null && !pedido.getClienteNomeAvulso().isBlank()
                ? pedido.getClienteNomeAvulso()
                : (pedido.getUsuario() != null ? pedido.getUsuario().getNome() : "Cliente");

        return new AdminPedidoResponse(
                pedido.getId(),
                pedido.getUsuario() != null ? pedido.getUsuario().getId() : null,
                clienteNomeExibicao,
                pedido.getUsuario() != null ? pedido.getUsuario().getEmail() : null,
                pedido.getUsuario() != null ? pedido.getUsuario().getTelefone() : null,
                pedido.getStatus() != null ? pedido.getStatus().name() : StatusPedido.AGUARDANDO_PAGAMENTO.name(),
                pedido.getCanalVenda() != null ? pedido.getCanalVenda().name() : CanalVenda.ONLINE.name(),
                pedido.getSessaoCaixa() != null ? pedido.getSessaoCaixa().getTerminalCodigo() : null,
                pedido.getVendedor() != null ? pedido.getVendedor().getNome() : null,
                pedido.getNumeroCupomFiscal(),
                pedido.getDetalhesPagamentoPdv(),
                pedido.getSubtotal(),
                pedido.getFrete(),
                pedido.getDesconto() != null ? pedido.getDesconto() : BigDecimal.ZERO,
                pedido.getCupomCodigo(),
                pedido.getDescontoCupom() != null ? pedido.getDescontoCupom() : BigDecimal.ZERO,
                pedido.getTotal(),
                pedido.getCodigoRastreio(),
                pedido.getTransportadora(),
                pedido.getEnviadoEm(),
                pedido.getEntregueEm(),
                pedido.getCriadoEm(),
                pedido.getMotivoCancelamento(),
                pedido.getObservacaoCancelamento(),
                pedido.getCanceladoPor(),
                pedido.getCanceladoEm(),
                pedido.getDevolucaoSolicitadaEm(),
                pedido.getRespostaDevolucao(),
                entregaResp,
                pagamentoResp,
                itens
        );
    }
}
