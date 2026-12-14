package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.dto.frete.OpcaoFreteResponse;
import guinacar.guinacarautomotive.dto.pedido.CancelarPedidoRequest;
import guinacar.guinacarautomotive.dto.pedido.EntregaRequest;
import guinacar.guinacarautomotive.dto.pedido.EntregaResponse;
import guinacar.guinacarautomotive.dto.pedido.ItemPedidoRequest;
import guinacar.guinacarautomotive.dto.pedido.ItemPedidoResponse;
import guinacar.guinacarautomotive.dto.pedido.PagamentoRequest;
import guinacar.guinacarautomotive.dto.pedido.PagamentoResponse;
import guinacar.guinacarautomotive.dto.pedido.PedidoEventoResponse;
import guinacar.guinacarautomotive.dto.pedido.PedidoRequest;
import guinacar.guinacarautomotive.dto.pedido.PedidoResponse;
import guinacar.guinacarautomotive.exception.RecursoNaoEncontradoException;
import guinacar.guinacarautomotive.exception.RegraNegocioException;
import guinacar.guinacarautomotive.model.CanalVenda;
import guinacar.guinacarautomotive.model.FormaPagamento;
import guinacar.guinacarautomotive.model.ItemPedido;
import guinacar.guinacarautomotive.model.Pedido;
import guinacar.guinacarautomotive.model.Produto;
import guinacar.guinacarautomotive.model.StatusPagamento;
import guinacar.guinacarautomotive.model.StatusPedido;
import guinacar.guinacarautomotive.model.TipoEntrega;
import guinacar.guinacarautomotive.model.Usuario;
import guinacar.guinacarautomotive.repository.PedidoRepository;
import guinacar.guinacarautomotive.repository.ProdutoRepository;
import guinacar.guinacarautomotive.repository.UsuarioRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class PedidoService {

    private static final BigDecimal DESCONTO_PIX_PERCENTUAL = new BigDecimal("0.05");

    private final PedidoRepository pedidoRepository;
    private final UsuarioRepository usuarioRepository;
    private final ProdutoRepository produtoRepository;
    private final EnderecoService enderecoService;
    private final CupomService cupomService;
    private final PromocaoService promocaoService;
    private final MelhorEnvioService melhorEnvioService;
    private final MercadoPagoService mercadoPagoService;
    private final EmailService emailService;
    private final PedidoEventoService pedidoEventoService;
    private final NotificacaoService notificacaoService;

    public PedidoService(PedidoRepository pedidoRepository,
                         UsuarioRepository usuarioRepository,
                         ProdutoRepository produtoRepository,
                         EnderecoService enderecoService,
                         CupomService cupomService,
                         PromocaoService promocaoService,
                         MelhorEnvioService melhorEnvioService,
                         MercadoPagoService mercadoPagoService,
                         EmailService emailService,
                         PedidoEventoService pedidoEventoService,
                         NotificacaoService notificacaoService) {
        this.pedidoRepository = pedidoRepository;
        this.usuarioRepository = usuarioRepository;
        this.produtoRepository = produtoRepository;
        this.enderecoService = enderecoService;
        this.cupomService = cupomService;
        this.promocaoService = promocaoService;
        this.melhorEnvioService = melhorEnvioService;
        this.mercadoPagoService = mercadoPagoService;
        this.emailService = emailService;
        this.pedidoEventoService = pedidoEventoService;
        this.notificacaoService = notificacaoService;
    }

    @Transactional
    public PedidoResponse criarPedido(Long usuarioId, PedidoRequest request) {
        if (request.getItens() == null || request.getItens().isEmpty()) {
            throw new RegraNegocioException("O pedido deve conter ao menos um item");
        }

        Usuario usuario = usuarioRepository.findById(usuarioId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Usuário não encontrado"));

        // Consolida quantidades por produto para impedir duplicidade no payload
        Map<String, Integer> quantidadesPorSlug = new LinkedHashMap<>();
        for (ItemPedidoRequest itemReq : request.getItens()) {
            if (itemReq == null || isBlank(itemReq.getId())) {
                throw new RegraNegocioException("Item de pedido inválido");
            }
            int qtd = itemReq.getQuantity() != null && itemReq.getQuantity() > 0 ? itemReq.getQuantity() : 0;
            if (qtd <= 0) {
                throw new RegraNegocioException("A quantidade de cada item deve ser maior que zero");
            }
            String slug = itemReq.getId().trim();
            quantidadesPorSlug.merge(slug, qtd, Integer::sum);
        }

        Map<Long, PromocaoService.PromocaoAplicada> promosAtivas = promocaoService.resolverPromocoesAtivas();
        BigDecimal subtotalCalculado = BigDecimal.ZERO;
        Pedido pedido = new Pedido();
        pedido.setUsuario(usuario);

        for (Map.Entry<String, Integer> entry : quantidadesPorSlug.entrySet()) {
            String slug = entry.getKey();
            int qtd = entry.getValue();

            Produto produto = produtoRepository.findBySlug(slug)
                    .orElseThrow(() -> new RegraNegocioException(
                            "O produto '" + slug + "' não foi encontrado no catálogo atual"));

            if (!produto.isActive()) {
                throw new RegraNegocioException(
                        "O produto '" + produto.getName() + "' não está mais disponível para compra");
            }

            int estoqueAtual = produto.getStock() != null ? produto.getStock() : 0;
            if (estoqueAtual < qtd) {
                throw new RegraNegocioException(
                        estoqueAtual == 0
                                ? "O produto '" + produto.getName() + "' está esgotado no momento"
                                : "Estoque insuficiente para '" + produto.getName() + "'. Disponível: " + estoqueAtual + " unidade(s)");
            }

            // Preço calculado EXCLUSIVAMENTE no servidor (com promoção vigente, se houver)
            PromocaoService.PromocaoAplicada promo = promosAtivas.get(produto.getId());
            BigDecimal precoUnitario = (promo != null ? promo.precoFinal() : produto.getPrice())
                    .setScale(2, RoundingMode.HALF_UP);

            // Baixa atômica de estoque (protegida por @Version contra concorrência)
            produto.setStock(estoqueAtual - qtd);
            produtoRepository.save(produto);

            subtotalCalculado = subtotalCalculado.add(precoUnitario.multiply(BigDecimal.valueOf(qtd)));

            ItemPedido item = new ItemPedido();
            item.setProdutoSlug(produto.getSlug());
            item.setNome(produto.getName());
            item.setImagem(produto.getImage());
            item.setQuantidade(qtd);
            item.setPrecoUnitario(precoUnitario);
            pedido.adicionarItem(item);
        }

        // 1. Validação e preenchimento da entrega + cotação oficial de frete (Melhor Envio / fallback)
        EntregaRequest entrega = request.getEntrega();
        TipoEntrega tipoEntregaSolicitado = parseTipoEntrega(entrega != null ? entrega.getTipoEntrega() : null);
        if (entrega != null) {
            validarEntrega(entrega, tipoEntregaSolicitado);
            pedido.setDestinatario(
                    entrega.getDestinatario() != null ? entrega.getDestinatario().trim() : usuario.getNome());
            pedido.setCep(entrega.getCep() != null ? entrega.getCep().replaceAll("\\D", "") : null);
            pedido.setLogradouro(entrega.getLogradouro());
            pedido.setNumero(entrega.getNumero());
            pedido.setComplemento(entrega.getComplemento());
            pedido.setBairro(entrega.getBairro());
            pedido.setCidade(entrega.getCidade());
            pedido.setEstado(entrega.getEstado() != null ? entrega.getEstado().trim().toUpperCase() : null);
        } else {
            pedido.setDestinatario(usuario.getNome());
        }

        OpcaoFreteResponse freteResolvido = melhorEnvioService.resolverFreteParaPedido(
                pedido.getCep(),
                tipoEntregaSolicitado.name(),
                entrega != null ? entrega.getServicoFreteId() : null,
                quantidadesPorSlug,
                subtotalCalculado
        );

        TipoEntrega tipoEntrega = parseTipoEntrega(freteResolvido.tipoEntrega());
        BigDecimal frete = freteResolvido.valor() != null ? freteResolvido.valor() : BigDecimal.ZERO;

        pedido.setTipoEntrega(tipoEntrega);
        pedido.setPrazoEntrega(freteResolvido.prazoTexto());
        pedido.setServicoFreteId(freteResolvido.id());
        pedido.setTransportadora(freteResolvido.transportadora());

        // 2. Validação e aplicação de cupom de desconto (se informado)
        String cupomCodigo = null;
        BigDecimal descontoCupom = BigDecimal.ZERO;
        if (!isBlank(request.getCupomCodigo())) {
            CupomService.CupomAplicado cupomAplicado = cupomService.aplicarParaPedido(
                    request.getCupomCodigo(), subtotalCalculado);
            cupomCodigo = cupomAplicado.codigo();
            descontoCupom = cupomAplicado.desconto();
        }

        // 3. Validação e processamento do pagamento
        PagamentoRequest pagamento = request.getPagamento();
        FormaPagamento formaPagamento = parseFormaPagamento(pagamento != null ? pagamento.getFormaPagamento() : null);
        BigDecimal baseAposCupom = subtotalCalculado.subtract(descontoCupom).max(BigDecimal.ZERO);
        BigDecimal descontoPix = formaPagamento == FormaPagamento.PIX
                ? baseAposCupom.multiply(DESCONTO_PIX_PERCENTUAL).setScale(2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;
        BigDecimal desconto = descontoCupom.add(descontoPix).setScale(2, RoundingMode.HALF_UP);
        BigDecimal totalFinal = subtotalCalculado.add(frete).subtract(desconto).max(BigDecimal.ZERO);

        pedido.setSubtotal(subtotalCalculado.setScale(2, RoundingMode.HALF_UP));
        pedido.setFrete(frete.setScale(2, RoundingMode.HALF_UP));
        pedido.setCupomCodigo(cupomCodigo);
        pedido.setDescontoCupom(descontoCupom.setScale(2, RoundingMode.HALF_UP));
        pedido.setDesconto(desconto);
        pedido.setTotal(totalFinal.setScale(2, RoundingMode.HALF_UP));
        pedido.setFormaPagamento(formaPagamento);

        String codigoTransacao = "GC-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        pedido.setCodigoTransacao(codigoTransacao);

        Pedido salvo;
        if (mercadoPagoService.isAtivo()) {
            // Persiste primeiro para obter o ID como external_reference; em caso de recusa, @Transactional desfaz tudo.
            pedido.setGatewayPagamento("MERCADO_PAGO");
            pedido.setStatus(StatusPedido.AGUARDANDO_PAGAMENTO);
            pedido.setStatusPagamento(StatusPagamento.PENDENTE);
            salvo = pedidoRepository.saveAndFlush(pedido);
            mercadoPagoService.processarCobranca(salvo, usuario, pagamento, totalFinal);
            salvo = pedidoRepository.save(salvo);
        } else {
            pedido.setGatewayPagamento("SIMULADO");
            processarPagamentoSimulado(pedido, pagamento, formaPagamento, totalFinal, codigoTransacao);
            salvo = pedidoRepository.save(pedido);
        }

        // Salva automaticamente o endereço na conta do usuário (ex.: primeira compra ou endereço novo)
        if (tipoEntrega != TipoEntrega.RETIRADA && entrega != null) {
            enderecoService.salvarAutomaticoSeNovo(usuario, entrega);
        }

        emailService.enviarEmailPedidoCriado(salvo);

        String numPedido = String.format("#%04d", salvo.getId());
        pedidoEventoService.registrar(
                salvo,
                StatusPedido.AGUARDANDO_PAGAMENTO,
                "Pedido realizado",
                "Recebemos seu pedido " + numPedido + " com " + salvo.getItens().size() + " item(ns)."
        );
        if (salvo.getStatus() == StatusPedido.CONFIRMADO) {
            pedidoEventoService.registrar(
                    salvo,
                    StatusPedido.CONFIRMADO,
                    "Pagamento aprovado",
                    "Pagamento confirmado na hora! Seu pedido já entrou na fila de separação."
            );
            notificacaoService.notificarStatusPedido(
                    salvo,
                    "Pedido " + numPedido + " confirmado!",
                    "Seu pagamento foi aprovado e já estamos preparando suas peças para envio."
            );
        } else {
            notificacaoService.notificarStatusPedido(
                    salvo,
                    "Pedido " + numPedido + " recebido",
                    "Aguardando confirmação do pagamento (" + formaPagamento.name() + ") para iniciar a preparação."
            );
        }
        return toResponse(salvo);
    }

    @Transactional(readOnly = true)
    public List<PedidoResponse> listarPorUsuario(Long usuarioId) {
        List<Pedido> pedidos = pedidoRepository.findByUsuarioIdOrderByCriadoEmDesc(usuarioId)
                .stream()
                .filter(p -> p.getCanalVenda() != CanalVenda.BALCAO)
                .toList();
        Map<Long, List<PedidoEventoResponse>> eventosMap = pedidoEventoService.listarEmLote(pedidos);
        return pedidos.stream()
                .map(p -> toResponse(p, eventosMap.getOrDefault(p.getId(), List.of())))
                .toList();
    }

    @Transactional(readOnly = true)
    public PedidoResponse buscarPorIdEUsuario(Long usuarioId, Long pedidoId) {
        Pedido pedido = pedidoRepository.findByIdAndUsuarioId(pedidoId, usuarioId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Pedido não encontrado"));
        return toResponse(pedido);
    }

    @Transactional
    public PedidoResponse confirmarPagamento(Long usuarioId, Long pedidoId) {
        Pedido pedido = pedidoRepository.findByIdAndUsuarioId(pedidoId, usuarioId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Pedido não encontrado"));

        if (!mercadoPagoService.isConfirmacaoSimuladaPermitida()
                || "MERCADO_PAGO".equalsIgnoreCase(pedido.getGatewayPagamento())) {
            throw new RegraNegocioException(
                    "A confirmação manual está desabilitada. O pagamento é confirmado automaticamente pelo Mercado Pago.");
        }

        if (pedido.getStatus() == StatusPedido.CANCELADO) {
            throw new RegraNegocioException("Não é possível confirmar o pagamento de um pedido cancelado");
        }
        if (pedido.getStatusPagamento() == StatusPagamento.APROVADO) {
            return toResponse(pedido);
        }

        pedido.setStatusPagamento(StatusPagamento.APROVADO);
        pedido.setStatus(StatusPedido.CONFIRMADO);
        pedido.setPagoEm(LocalDateTime.now());

        Pedido atualizado = pedidoRepository.save(pedido);
        emailService.enviarEmailPagamentoAprovado(atualizado);
        String numPedido = String.format("#%04d", atualizado.getId());
        pedidoEventoService.registrar(
                atualizado,
                StatusPedido.CONFIRMADO,
                "Pagamento aprovado",
                "Seu pagamento foi validado com sucesso. Em breve iniciaremos a separação das peças."
        );
        notificacaoService.notificarStatusPedido(
                atualizado,
                "Pagamento aprovado — Pedido " + numPedido,
                "Ótima notícia! Confirmamos seu pagamento e vamos preparar seu pedido."
        );
        return toResponse(atualizado);
    }

    @Transactional
    public PedidoResponse cancelarPedido(Long usuarioId, Long pedidoId, CancelarPedidoRequest request) {
        Pedido pedido = pedidoRepository.findByIdAndUsuarioId(pedidoId, usuarioId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Pedido não encontrado"));

        if (pedido.getStatus() == StatusPedido.CANCELADO || pedido.getStatus() == StatusPedido.DEVOLVIDO) {
            throw new RegraNegocioException("Este pedido já está cancelado ou devolvido");
        }
        if (pedido.getStatus() == StatusPedido.ENVIADO) {
            throw new RegraNegocioException(
                    "Este pedido já está em trânsito com a transportadora. Recuse a entrega ou solicite devolução gratuita após o recebimento.");
        }
        if (pedido.getStatus() == StatusPedido.ENTREGUE || pedido.getStatus() == StatusPedido.DEVOLUCAO_SOLICITADA) {
            throw new RegraNegocioException(
                    "Este pedido já foi entregue. Utilize a opção 'Solicitar devolução grátis' (prazo de 7 dias corridos).");
        }

        String motivo = (request != null && !isBlank(request.motivo()))
                ? request.motivo().trim()
                : "Cancelado pelo cliente";
        String observacao = (request != null && !isBlank(request.observacao()))
                ? request.observacao().trim()
                : null;

        pedido.setStatus(StatusPedido.CANCELADO);
        pedido.setMotivoCancelamento(motivo.length() > 160 ? motivo.substring(0, 160) : motivo);
        pedido.setObservacaoCancelamento(
                observacao != null && observacao.length() > 500 ? observacao.substring(0, 500) : observacao);
        pedido.setCanceladoPor("CLIENTE");
        pedido.setCanceladoEm(LocalDateTime.now());

        if (pedido.getStatusPagamento() == StatusPagamento.APROVADO) {
            if ("MERCADO_PAGO".equalsIgnoreCase(pedido.getGatewayPagamento()) && !isBlank(pedido.getGatewayPaymentId())) {
                mercadoPagoService.estornarPagamento(pedido.getGatewayPaymentId());
            }
            pedido.setStatusPagamento(StatusPagamento.ESTORNADO);
        } else if (pedido.getCupomCodigo() != null) {
            cupomService.estornarUsoSeAplicavel(pedido.getCupomCodigo());
        }
        estornarEstoquePedido(pedido);
        Pedido salvo = pedidoRepository.save(pedido);
        emailService.enviarEmailPedidoCancelado(salvo);
        String numPedido = String.format("#%04d", salvo.getId());
        String descCancel = "Motivo: " + salvo.getMotivoCancelamento()
                + (salvo.getStatusPagamento() == StatusPagamento.ESTORNADO
                ? " · Estorno solicitado automaticamente no meio de pagamento original."
                : "");
        pedidoEventoService.registrar(salvo, StatusPedido.CANCELADO, "Pedido cancelado por você", descCancel);
        notificacaoService.notificarStatusPedido(
                salvo,
                "Pedido " + numPedido + " cancelado",
                descCancel
        );
        return toResponse(salvo);
    }

    @Transactional
    public PedidoResponse solicitarDevolucao(Long usuarioId, Long pedidoId, CancelarPedidoRequest request) {
        Pedido pedido = pedidoRepository.findByIdAndUsuarioId(pedidoId, usuarioId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Pedido não encontrado"));

        if (pedido.getStatus() == StatusPedido.DEVOLUCAO_SOLICITADA) {
            throw new RegraNegocioException("A devolução deste pedido já foi solicitada e está em análise");
        }
        if (pedido.getStatus() != StatusPedido.ENTREGUE) {
            throw new RegraNegocioException("Só é possível solicitar devolução para pedidos já entregues");
        }

        LocalDateTime referenciaEntrega = pedido.getEntregueEm() != null ? pedido.getEntregueEm() : pedido.getCriadoEm();
        if (referenciaEntrega != null && referenciaEntrega.plusDays(7).isBefore(LocalDateTime.now())) {
            throw new RegraNegocioException(
                    "O prazo de 7 dias corridos para devolução gratuita já expirou. Fale com nossa equipe em Contato para análise de garantia.");
        }

        if (request == null || isBlank(request.motivo())) {
            throw new RegraNegocioException("Selecione o motivo da devolução");
        }

        String motivo = request.motivo().trim();
        String observacao = !isBlank(request.observacao()) ? request.observacao().trim() : null;

        pedido.setStatus(StatusPedido.DEVOLUCAO_SOLICITADA);
        pedido.setMotivoCancelamento(motivo.length() > 160 ? motivo.substring(0, 160) : motivo);
        pedido.setObservacaoCancelamento(
                observacao != null && observacao.length() > 500 ? observacao.substring(0, 500) : observacao);
        pedido.setDevolucaoSolicitadaEm(LocalDateTime.now());
        pedido.setRespostaDevolucao(null);

        Pedido salvo = pedidoRepository.save(pedido);
        emailService.enviarEmailDevolucaoSolicitada(salvo);
        String numPedido = String.format("#%04d", salvo.getId());
        pedidoEventoService.registrar(
                salvo,
                StatusPedido.DEVOLUCAO_SOLICITADA,
                "Devolução gratuita solicitada",
                "Motivo: " + salvo.getMotivoCancelamento() + " · Em análise pela equipe GuinaCar (até 1 dia útil)."
        );
        notificacaoService.notificarStatusPedido(
                salvo,
                "Devolução solicitada — Pedido " + numPedido,
                "Recebemos seu pedido de devolução grátis. Nossa equipe responderá em até 1 dia útil."
        );
        return toResponse(salvo);
    }

    private void estornarEstoquePedido(Pedido pedido) {
        if (pedido.getItens() == null) {
            return;
        }
        for (ItemPedido item : pedido.getItens()) {
            if (isBlank(item.getProdutoSlug()) || item.getQuantidade() == null || item.getQuantidade() <= 0) {
                continue;
            }
            produtoRepository.findBySlug(item.getProdutoSlug()).ifPresent(produto -> {
                int atual = produto.getStock() != null ? produto.getStock() : 0;
                produto.setStock(atual + item.getQuantidade());
                produtoRepository.save(produto);
            });
        }
    }

    private void validarEntrega(EntregaRequest entrega, TipoEntrega tipoEntrega) {
        if (entrega.getDestinatario() == null || entrega.getDestinatario().trim().length() < 3) {
            throw new RegraNegocioException("Informe o nome do destinatário para a entrega");
        }
        if (tipoEntrega == TipoEntrega.RETIRADA) {
            return;
        }
        String cepDigits = entrega.getCep() != null ? entrega.getCep().replaceAll("\\D", "") : "";
        if (cepDigits.length() != 8) {
            throw new RegraNegocioException("Informe um CEP válido com 8 dígitos");
        }
        if (isBlank(entrega.getLogradouro()) || isBlank(entrega.getNumero())
                || isBlank(entrega.getBairro()) || isBlank(entrega.getCidade())
                || isBlank(entrega.getEstado()) || entrega.getEstado().trim().length() != 2) {
            throw new RegraNegocioException("Preencha o endereço completo de entrega");
        }
    }

    private void processarPagamentoSimulado(Pedido pedido,
            PagamentoRequest pagamento,
            FormaPagamento forma,
            BigDecimal totalFinal,
            String codigoTransacao) {
        switch (forma) {
            case CARTAO_CREDITO -> {
                if (pagamento == null) {
                    throw new RegraNegocioException("Informe os dados do cartão de crédito");
                }
                String numeroLimpo = pagamento.getNumeroCartao() != null
                        ? pagamento.getNumeroCartao().replaceAll("\\D", "")
                        : "";
                if (numeroLimpo.length() < 13 || numeroLimpo.length() > 19 || !validarLuhn(numeroLimpo)) {
                    throw new RegraNegocioException("Número do cartão de crédito inválido");
                }
                if (isBlank(pagamento.getNomeTitular()) || pagamento.getNomeTitular().trim().length() < 3) {
                    throw new RegraNegocioException("Informe o nome impresso no cartão");
                }
                validarValidadeCartao(pagamento.getValidade());

                String cvv = pagamento.getCvv() != null ? pagamento.getCvv().replaceAll("\\D", "") : "";
                if (cvv.length() < 3 || cvv.length() > 4) {
                    throw new RegraNegocioException("Código de segurança (CVV) inválido");
                }

                int parcelas = pagamento.getParcelas() != null ? pagamento.getParcelas() : 1;
                if (parcelas < 1 || parcelas > 12) {
                    throw new RegraNegocioException("Número de parcelas inválido (1 a 12x)");
                }

                // Simulação realista: cartões terminados em 0000 são recusados pela operadora
                if (numeroLimpo.endsWith("0000")) {
                    throw new RegraNegocioException(
                            "Pagamento recusado pela operadora do cartão. Verifique o limite ou tente outro cartão.");
                }

                pedido.setParcelas(parcelas);
                pedido.setUltimosDigitosCartao(numeroLimpo.substring(numeroLimpo.length() - 4));
                pedido.setBandeiraCartao(detectarBandeira(numeroLimpo));
                pedido.setStatusPagamento(StatusPagamento.APROVADO);
                pedido.setStatus(StatusPedido.CONFIRMADO);
                pedido.setPagoEm(LocalDateTime.now());
            }
            case PIX -> {
                pedido.setParcelas(1);
                pedido.setStatusPagamento(StatusPagamento.PENDENTE);
                pedido.setStatus(StatusPedido.AGUARDANDO_PAGAMENTO);
                pedido.setCodigoPix(gerarPayloadPix(codigoTransacao, totalFinal));
                pedido.setPagamentoExpiraEm(LocalDateTime.now().plusMinutes(30));
            }
            case BOLETO -> {
                pedido.setParcelas(1);
                pedido.setStatusPagamento(StatusPagamento.PENDENTE);
                pedido.setStatus(StatusPedido.AGUARDANDO_PAGAMENTO);
                pedido.setLinhaDigitavelBoleto(gerarLinhaDigitavel(totalFinal));
                pedido.setPagamentoExpiraEm(LocalDateTime.now().plusDays(3));
            }
            default -> throw new RegraNegocioException("Forma de pagamento exclusiva para vendas presenciais no PDV de balcão.");
        }
    }

    private TipoEntrega parseTipoEntrega(String raw) {
        if (isBlank(raw))
            return TipoEntrega.PADRAO;
        try {
            return TipoEntrega.valueOf(raw.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            return TipoEntrega.PADRAO;
        }
    }

    private FormaPagamento parseFormaPagamento(String raw) {
        if (isBlank(raw))
            return FormaPagamento.PIX;
        try {
            return FormaPagamento.valueOf(raw.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new RegraNegocioException("Forma de pagamento inválida");
        }
    }

    private boolean validarLuhn(String digits) {
        int sum = 0;
        boolean alternate = false;
        for (int i = digits.length() - 1; i >= 0; i--) {
            int n = digits.charAt(i) - '0';
            if (alternate) {
                n *= 2;
                if (n > 9)
                    n -= 9;
            }
            sum += n;
            alternate = !alternate;
        }
        return sum % 10 == 0;
    }

    private void validarValidadeCartao(String validade) {
        if (isBlank(validade) || !validade.matches("^(0[1-9]|1[0-2])/\\d{2}$")) {
            throw new RegraNegocioException("Validade do cartão deve estar no formato MM/AA");
        }
        String[] parts = validade.split("/");
        int mes = Integer.parseInt(parts[0]);
        int ano = 2000 + Integer.parseInt(parts[1]);
        YearMonth expiracao = YearMonth.of(ano, mes);
        if (expiracao.isBefore(YearMonth.now())) {
            throw new RegraNegocioException("O cartão informado está vencido");
        }
    }

    private String detectarBandeira(String digits) {
        if (digits.startsWith("4"))
            return "Visa";
        if (digits.matches("^(5[1-5]|2[2-7]).*"))
            return "Mastercard";
        if (digits.matches("^(34|37).*"))
            return "Amex";
        if (digits.matches("^(4011|4312|4389|4514|4576|5041|5066|509|6277|6362|6363|650|6516|6550).*"))
            return "Elo";
        if (digits.startsWith("6062"))
            return "Hipercard";
        return "Cartão de Crédito";
    }

    private String gerarPayloadPix(String txId, BigDecimal valor) {
        String valorStr = valor.setScale(2, RoundingMode.HALF_UP).toPlainString();
        return "00020126580014BR.GOV.BCB.PIX0136guinacar-autopecas@pix.guinacar.com.br"
                + "52040000530398654" + String.format("%02d", valorStr.length()) + valorStr
                + "5802BR5918GUINACAR AUTOPECAS6009SAO PAULO62150511" + txId + "6304A1B2";
    }

    private String gerarLinhaDigitavel(BigDecimal valor) {
        long centavos = valor.multiply(BigDecimal.valueOf(100)).longValue();
        String valorCampo = String.format("%010d", Math.min(centavos, 9999999999L));
        int rand = (int) (Math.random() * 90000) + 10000;
        return "34191.79001 01043.510047 91020." + rand + "0 8 9876" + valorCampo;
    }

    private boolean isBlank(String value) {
        return value == null || value.trim().isEmpty();
    }

    private PedidoResponse toResponse(Pedido pedido) {
        return toResponse(pedido, pedidoEventoService.listarParaPedido(pedido));
    }

    private PedidoResponse toResponse(Pedido pedido, List<PedidoEventoResponse> eventos) {
        List<ItemPedidoResponse> itens = pedido.getItens().stream()
                .map(item -> new ItemPedidoResponse(
                        item.getId(),
                        item.getProdutoSlug(),
                        item.getNome(),
                        item.getImagem(),
                        item.getQuantidade(),
                        item.getPrecoUnitario(),
                        item.getDescontoItem()))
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
                pedido.getPrazoEntrega());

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
                simulado);

        return new PedidoResponse(
                pedido.getId(),
                pedido.getStatus().name(),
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
                itens,
                eventos != null ? eventos : List.of());
    }
}
