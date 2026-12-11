package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.model.ItemPedido;
import guinacar.guinacarautomotive.model.Pedido;
import guinacar.guinacarautomotive.model.StatusPagamento;
import guinacar.guinacarautomotive.model.StatusPedido;
import guinacar.guinacarautomotive.repository.PedidoRepository;
import guinacar.guinacarautomotive.repository.ProdutoRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Cancela automaticamente pedidos PIX / Boleto expirados e devolve estoque e uso de cupom.
 */
@Component
public class PedidoExpiracaoScheduler {

    private static final Logger log = LoggerFactory.getLogger(PedidoExpiracaoScheduler.class);

    private final PedidoRepository pedidoRepository;
    private final ProdutoRepository produtoRepository;
    private final CupomService cupomService;
    private final PedidoEventoService pedidoEventoService;
    private final NotificacaoService notificacaoService;

    public PedidoExpiracaoScheduler(
            PedidoRepository pedidoRepository,
            ProdutoRepository produtoRepository,
            CupomService cupomService,
            PedidoEventoService pedidoEventoService,
            NotificacaoService notificacaoService
    ) {
        this.pedidoRepository = pedidoRepository;
        this.produtoRepository = produtoRepository;
        this.cupomService = cupomService;
        this.pedidoEventoService = pedidoEventoService;
        this.notificacaoService = notificacaoService;
    }

    @Scheduled(fixedDelay = 300_000, initialDelay = 60_000)
    @Transactional
    public void cancelarPedidosExpirados() {
        List<Pedido> expirados = pedidoRepository.findByStatusAndStatusPagamentoAndPagamentoExpiraEmBefore(
                StatusPedido.AGUARDANDO_PAGAMENTO,
                StatusPagamento.PENDENTE,
                LocalDateTime.now()
        );

        if (expirados.isEmpty()) {
            return;
        }

        for (Pedido pedido : expirados) {
            pedido.setStatus(StatusPedido.CANCELADO);
            pedido.setStatusPagamento(StatusPagamento.RECUSADO);
            pedido.setCanceladoPor("SISTEMA");
            pedido.setCanceladoEm(LocalDateTime.now());
            pedido.setMotivoCancelamento("Pagamento não confirmado dentro do prazo (expirado automaticamente)");

            if (pedido.getCupomCodigo() != null) {
                cupomService.estornarUsoSeAplicavel(pedido.getCupomCodigo());
            }

            if (pedido.getItens() != null) {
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
            Pedido salvo = pedidoRepository.save(pedido);
            String numPedido = String.format("#%04d", salvo.getId());
            pedidoEventoService.registrar(salvo, StatusPedido.CANCELADO, "Cancelado por expiração do pagamento",
                    salvo.getMotivoCancelamento());
            notificacaoService.notificarStatusPedido(salvo, "Pedido " + numPedido + " expirou",
                    "O prazo de pagamento encerrou e o pedido foi cancelado automaticamente. Você pode refazer a compra quando quiser!");
            log.info("Pedido #{} cancelado automaticamente por expiração de pagamento (estoque estornado)", pedido.getId());
        }
    }
}
