package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.dto.pedido.PedidoEventoResponse;
import guinacar.guinacarautomotive.model.Pedido;
import guinacar.guinacarautomotive.model.PedidoEvento;
import guinacar.guinacarautomotive.model.StatusPagamento;
import guinacar.guinacarautomotive.model.StatusPedido;
import guinacar.guinacarautomotive.model.TipoEntrega;
import guinacar.guinacarautomotive.repository.PedidoEventoRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class PedidoEventoService {

    private final PedidoEventoRepository pedidoEventoRepository;

    public PedidoEventoService(PedidoEventoRepository pedidoEventoRepository) {
        this.pedidoEventoRepository = pedidoEventoRepository;
    }

    @Transactional
    public PedidoEvento registrar(Pedido pedido, StatusPedido status, String titulo, String descricao) {
        if (pedido == null || pedido.getId() == null) {
            return null;
        }
        String tituloLimpo = truncar(titulo != null ? titulo.trim() : status.name(), 140);
        String descricaoLimpa = descricao != null ? truncar(descricao.trim(), 400) : null;
        PedidoEvento evento = new PedidoEvento(pedido, status, tituloLimpo, descricaoLimpa);
        return pedidoEventoRepository.save(evento);
    }

    @Transactional(readOnly = true)
    public List<PedidoEventoResponse> listarParaPedido(Pedido pedido) {
        List<PedidoEvento> salvos = pedidoEventoRepository.findByPedidoIdOrderByCriadoEmAsc(pedido.getId());
        return montarResposta(pedido, salvos);
    }

    @Transactional(readOnly = true)
    public Map<Long, List<PedidoEventoResponse>> listarEmLote(Collection<Pedido> pedidos) {
        if (pedidos == null || pedidos.isEmpty()) {
            return Collections.emptyMap();
        }
        List<Long> ids = pedidos.stream().map(Pedido::getId).toList();
        List<PedidoEvento> todos = pedidoEventoRepository.findByPedidoIdInOrderByCriadoEmAsc(ids);
        Map<Long, List<PedidoEvento>> agrupados = new LinkedHashMap<>();
        for (PedidoEvento ev : todos) {
            agrupados.computeIfAbsent(ev.getPedido().getId(), k -> new ArrayList<>()).add(ev);
        }

        Map<Long, List<PedidoEventoResponse>> resultado = new LinkedHashMap<>();
        for (Pedido pedido : pedidos) {
            List<PedidoEvento> salvos = agrupados.getOrDefault(pedido.getId(), Collections.emptyList());
            resultado.put(pedido.getId(), montarResposta(pedido, salvos));
        }
        return resultado;
    }

    private List<PedidoEventoResponse> montarResposta(Pedido pedido, List<PedidoEvento> salvos) {
        if (salvos != null && !salvos.isEmpty()) {
            return salvos.stream()
                    .map(e -> new PedidoEventoResponse(
                            e.getId(),
                            e.getStatus().name(),
                            e.getTitulo(),
                            e.getDescricao(),
                            e.getCriadoEm()
                    ))
                    .toList();
        }
        // Fallback inteligente para pedidos antigos criados antes da tabela pedido_eventos
        return sintetizarHistoricoLegado(pedido);
    }

    private List<PedidoEventoResponse> sintetizarHistoricoLegado(Pedido pedido) {
        List<PedidoEventoResponse> lista = new ArrayList<>();
        LocalDateTime criado = pedido.getCriadoEm() != null ? pedido.getCriadoEm() : LocalDateTime.now();

        lista.add(new PedidoEventoResponse(
                null,
                StatusPedido.AGUARDANDO_PAGAMENTO.name(),
                "Pedido realizado",
                "Recebemos seu pedido #" + String.format("%04d", pedido.getId()) + " na GuinaCar Autopeças.",
                criado
        ));

        StatusPedido st = pedido.getStatus();
        boolean passouConfirmado = pedido.getPagoEm() != null
                || pedido.getStatusPagamento() == StatusPagamento.APROVADO
                || st == StatusPedido.CONFIRMADO
                || st == StatusPedido.EM_SEPARACAO
                || st == StatusPedido.ENVIADO
                || st == StatusPedido.ENTREGUE
                || st == StatusPedido.DEVOLUCAO_SOLICITADA
                || st == StatusPedido.DEVOLVIDO;

        if (passouConfirmado) {
            LocalDateTime dtPago = pedido.getPagoEm() != null ? pedido.getPagoEm() : criado.plusMinutes(2);
            lista.add(new PedidoEventoResponse(
                    null,
                    StatusPedido.CONFIRMADO.name(),
                    "Pagamento aprovado",
                    "Seu pagamento foi confirmado e o pedido entrou na fila de preparação.",
                    dtPago
            ));
        }

        if (st == StatusPedido.EM_SEPARACAO || st == StatusPedido.ENVIADO || st == StatusPedido.ENTREGUE
                || st == StatusPedido.DEVOLUCAO_SOLICITADA || st == StatusPedido.DEVOLVIDO) {
            LocalDateTime base = pedido.getPagoEm() != null ? pedido.getPagoEm() : criado;
            lista.add(new PedidoEventoResponse(
                    null,
                    StatusPedido.EM_SEPARACAO.name(),
                    "Em separação no estoque",
                    "Nossa equipe está conferindo e embalando suas peças com proteção reforçada.",
                    base.plusMinutes(30)
            ));
        }

        if (st == StatusPedido.ENVIADO || st == StatusPedido.ENTREGUE
                || st == StatusPedido.DEVOLUCAO_SOLICITADA || st == StatusPedido.DEVOLVIDO) {
            String descEnvio = pedido.getTipoEntrega() == TipoEntrega.RETIRADA
                    ? "Seu pedido está pronto para retirada na loja física GuinaCar."
                    : "Despachado via "
                        + (pedido.getTransportadora() != null ? pedido.getTransportadora() : "Transportadora GuinaCar")
                        + (pedido.getCodigoRastreio() != null ? " · Rastreio: " + pedido.getCodigoRastreio() : "") + ".";
            lista.add(new PedidoEventoResponse(
                    null,
                    StatusPedido.ENVIADO.name(),
                    pedido.getTipoEntrega() == TipoEntrega.RETIRADA ? "Pronto para retirada" : "Pedido em transporte",
                    descEnvio,
                    pedido.getEnviadoEm() != null ? pedido.getEnviadoEm() : criado.plusHours(4)
            ));
        }

        if (st == StatusPedido.ENTREGUE || st == StatusPedido.DEVOLUCAO_SOLICITADA || st == StatusPedido.DEVOLVIDO) {
            lista.add(new PedidoEventoResponse(
                    null,
                    StatusPedido.ENTREGUE.name(),
                    "Pedido entregue",
                    "Entrega concluída com sucesso! Você conta com garantia e devolução grátis em até 7 dias.",
                    pedido.getEntregueEm() != null ? pedido.getEntregueEm() : criado.plusDays(2)
            ));
        }

        if (st == StatusPedido.DEVOLUCAO_SOLICITADA || st == StatusPedido.DEVOLVIDO) {
            String motivo = pedido.getMotivoCancelamento() != null ? "Motivo: " + pedido.getMotivoCancelamento() : "Solicitação aberta pelo cliente.";
            lista.add(new PedidoEventoResponse(
                    null,
                    StatusPedido.DEVOLUCAO_SOLICITADA.name(),
                    "Devolução gratuita solicitada",
                    motivo,
                    pedido.getDevolucaoSolicitadaEm() != null ? pedido.getDevolucaoSolicitadaEm() : LocalDateTime.now()
            ));
        }

        if (st == StatusPedido.DEVOLVIDO) {
            String resp = pedido.getRespostaDevolucao() != null
                    ? pedido.getRespostaDevolucao()
                    : "Devolução aprovada e estorno solicitado no meio de pagamento original.";
            lista.add(new PedidoEventoResponse(
                    null,
                    StatusPedido.DEVOLVIDO.name(),
                    "Devolução aprovada e estornada",
                    resp,
                    pedido.getCanceladoEm() != null ? pedido.getCanceladoEm() : LocalDateTime.now()
            ));
        }

        if (st == StatusPedido.CANCELADO) {
            String motivo = pedido.getMotivoCancelamento() != null
                    ? "Motivo: " + pedido.getMotivoCancelamento()
                    : "Pedido cancelado.";
            lista.add(new PedidoEventoResponse(
                    null,
                    StatusPedido.CANCELADO.name(),
                    "Pedido cancelado",
                    motivo,
                    pedido.getCanceladoEm() != null ? pedido.getCanceladoEm() : LocalDateTime.now()
            ));
        }

        return lista;
    }

    private String truncar(String s, int max) {
        if (s == null) return null;
        return s.length() > max ? s.substring(0, max) : s;
    }
}
