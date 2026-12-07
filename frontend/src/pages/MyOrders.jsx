import { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  FaBoxOpen,
  FaRedo,
  FaTimesCircle,
  FaWrench,
  FaCheckCircle,
  FaTruck,
  FaCopy,
  FaExternalLinkAlt,
  FaCheck,
  FaTicketAlt,
  FaUndoAlt,
  FaInfoCircle,
  FaShieldAlt,
  FaTimes,
} from 'react-icons/fa'
import AccountLayout from '../components/AccountLayout'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { API_BASE_URL } from '../services/api'
import { formatCurrency } from '../utils/formatCurrency'

const STATUS_LABELS = {
  TODOS: 'Todos',
  AGUARDANDO_PAGAMENTO: 'Aguardando pagamento',
  CONFIRMADO: 'Confirmado',
  EM_SEPARACAO: 'Em separação',
  ENVIADO: 'Enviado',
  ENTREGUE: 'Entregue',
  DEVOLUCAO_SOLICITADA: 'Devolução solicitada',
  DEVOLVIDO: 'Devolvido',
  CANCELADO: 'Cancelado',
}

const PAYMENT_LABELS = {
  PIX: 'PIX',
  CARTAO_CREDITO: 'Cartão de Crédito',
  BOLETO: 'Boleto Bancário',
}

const CANCEL_REASONS = [
  'Comprei por engano ou mudei de ideia',
  'A peça não serve no meu veículo',
  'Encontrei mais barato em outro lugar',
  'Prazo de entrega muito longo',
  'Quero alterar o endereço ou forma de pagamento',
  'Outro motivo',
]

const RETURN_REASONS = [
  'A peça não serviu no meu veículo',
  'Chegou com defeito ou avaria',
  'Recebi uma peça diferente da anunciada',
  'Me arrependi da compra (Direito de Arrependimento - 7 dias)',
  'Embalagem violada ou faltando itens',
  'Outro motivo',
]

const TIMELINE_STEPS = [
  { key: 'AGUARDANDO_PAGAMENTO', label: 'Pedido criado' },
  { key: 'CONFIRMADO', label: 'Pagamento aprovado' },
  { key: 'EM_SEPARACAO', label: 'Em separação' },
  { key: 'ENVIADO', label: 'Enviado' },
  { key: 'ENTREGUE', label: 'Entregue' },
]

const STATUS_STEP_INDEX = {
  AGUARDANDO_PAGAMENTO: 0,
  CONFIRMADO: 1,
  EM_SEPARACAO: 2,
  ENVIADO: 3,
  ENTREGUE: 4,
}

function formatDateTime(isoString) {
  if (!isoString) return ''
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return isoString
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function isWithinReturnWindow(order) {
  if (order.status !== 'ENTREGUE') return false
  const refDate = new Date(order.entregueEm || order.criadoEm)
  if (Number.isNaN(refDate.getTime())) return true
  const diffDays = (Date.now() - refDate.getTime()) / (1000 * 60 * 60 * 24)
  return diffDays <= 7
}

function formatCanceledBy(canceladoPor) {
  if (canceladoPor === 'CLIENTE') return 'Cancelado por você'
  if (canceladoPor === 'LOJA') return 'Cancelado pela GuinaCar'
  if (canceladoPor === 'SISTEMA') return 'Cancelado automaticamente por expiração'
  if (canceladoPor === 'DEVOLUCAO_APROVADA') return 'Devolução concluída e estornada'
  return 'Pedido cancelado'
}

export default function MyOrders() {
  const { logout } = useAuth()
  const { addToCart } = useCart()
  const navigate = useNavigate()

  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState('TODOS')
  const [confirmingId, setConfirmingId] = useState(null)

  // Modal estilo Mercado Livre (mode: 'CANCEL' | 'RETURN')
  const [actionModal, setActionModal] = useState(null)
  const [selectedReason, setSelectedReason] = useState('')
  const [actionObs, setActionObs] = useState('')
  const [submittingAction, setSubmittingAction] = useState(false)

  const fetchOrders = useCallback(async () => {
    setLoading(true)
    try {
      const token = localStorage.getItem('token')
      const res = await fetch(`${API_BASE_URL}/api/pedidos`, {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (res.status === 401 || res.status === 403) {
        logout()
        toast.error('Sua sessão expirou. Faça login novamente.')
        navigate('/login')
        return
      }

      if (res.ok) {
        const data = await res.json()
        setOrders(Array.isArray(data) ? data : [])
      } else {
        toast.error('Não foi possível carregar seus pedidos.')
      }
    } catch (err) {
      console.error('Erro ao buscar pedidos:', err)
      toast.error('Erro ao conectar com o servidor.')
    } finally {
      setLoading(false)
    }
  }, [logout, navigate])

  useEffect(() => {
    fetchOrders()
  }, [fetchOrders])

  const handleReorder = (order) => {
    order.itens.forEach((item) => {
      addToCart(
        {
          id: item.produtoSlug,
          name: item.nome,
          price: Number(item.precoUnitario),
          image: item.imagem || '',
        },
        item.quantidade
      )
    })
    toast.success('Itens adicionados ao carrinho!')
    navigate('/carrinho')
  }

  const handleConfirmPayment = async (orderId) => {
    setConfirmingId(orderId)
    try {
      const token = localStorage.getItem('token')
      const res = await fetch(`${API_BASE_URL}/api/pedidos/${orderId}/confirmar-pagamento`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        const updated = await res.json()
        setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)))
        toast.success(`Pagamento do pedido #${String(orderId).padStart(4, '0')} validado!`)
      } else {
        const errData = await res.json().catch(() => ({}))
        toast.error(errData.message || 'Não foi possível validar o pagamento.')
      }
    } catch {
      toast.error('Erro ao conectar com o servidor.')
    } finally {
      setConfirmingId(null)
    }
  }

  const openActionModal = (order, mode) => {
    setActionModal({ order, mode })
    setSelectedReason(mode === 'CANCEL' ? CANCEL_REASONS[0] : RETURN_REASONS[0])
    setActionObs('')
  }

  const closeActionModal = () => {
    if (submittingAction) return
    setActionModal(null)
    setSelectedReason('')
    setActionObs('')
  }

  const handleSubmitAction = async (e) => {
    e.preventDefault()
    if (!actionModal) return
    if (!selectedReason) {
      toast.error('Selecione um motivo para continuar.')
      return
    }

    const { order, mode } = actionModal
    setSubmittingAction(true)
    try {
      const token = localStorage.getItem('token')
      const endpoint =
        mode === 'CANCEL'
          ? `${API_BASE_URL}/api/pedidos/${order.id}/cancelar`
          : `${API_BASE_URL}/api/pedidos/${order.id}/solicitar-devolucao`

      const res = await fetch(endpoint, {
        method: mode === 'CANCEL' ? 'PATCH' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          motivo: selectedReason,
          observacao: actionObs.trim() || null,
        }),
      })

      if (res.ok) {
        const updated = await res.json()
        setOrders((prev) => prev.map((o) => (o.id === order.id ? updated : o)))
        toast.success(
          mode === 'CANCEL'
            ? `Pedido #${String(order.id).padStart(4, '0')} cancelado com sucesso.`
            : `Devolução do pedido #${String(order.id).padStart(4, '0')} solicitada! Nossa equipe analisará em até 1 dia útil.`
        )
        setActionModal(null)
      } else {
        const errData = await res.json().catch(() => ({}))
        toast.error(errData.message || 'Não foi possível concluir a solicitação.')
      }
    } catch (err) {
      console.error(err)
      toast.error('Erro ao conectar com o servidor.')
    } finally {
      setSubmittingAction(false)
    }
  }

  const handleCopyTracking = (code) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(code)
      toast.success(`Código ${code} copiado!`)
    }
  }

  const filteredOrders =
    statusFilter === 'TODOS'
      ? orders
      : orders.filter((order) => order.status === statusFilter)

  return (
    <AccountLayout
      eyebrow="Histórico de compras"
      title="Meus Pedidos"
      subtitle="Acompanhe o status das suas compras, pagamentos, rastreamento e solicitações de cancelamento ou devolução."
      breadcrumbLabel="Meus Pedidos"
    >
      <div className="orders-filters">
        {Object.entries(STATUS_LABELS).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`orders-filter-pill ${statusFilter === key ? 'is-active' : ''}`}
            onClick={() => setStatusFilter(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="orders-list">
          <div className="skeleton" style={{ height: 180 }} />
          <div className="skeleton" style={{ height: 180 }} />
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="account-empty panel">
          <FaBoxOpen />
          <h3>
            {orders.length === 0
              ? 'Você ainda não fez nenhum pedido'
              : 'Nenhum pedido com este status'}
          </h3>
          <p>
            {orders.length === 0
              ? 'Explore nosso catálogo de autopeças originais e homologadas para fazer sua primeira compra.'
              : 'Tente selecionar outro filtro acima para visualizar seus demais pedidos.'}
          </p>
          {orders.length === 0 ? (
            <Link to="/catalogo" className="btn btn-primary">
              Ver Catálogo
            </Link>
          ) : (
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setStatusFilter('TODOS')}
            >
              Mostrar todos
            </button>
          )}
        </div>
      ) : (
        <div className="orders-list">
          {filteredOrders.map((order) => {
            const canCancel =
              order.status === 'AGUARDANDO_PAGAMENTO' ||
              order.status === 'CONFIRMADO' ||
              order.status === 'EM_SEPARACAO'
            const canRequestReturn = isWithinReturnWindow(order)
            const isPendingSimulatedPayment =
              order.status === 'AGUARDANDO_PAGAMENTO' &&
              order.pagamento?.statusPagamento === 'PENDENTE' &&
              order.pagamento?.simulado === true
            const isCanceledOrReturned =
              order.status === 'CANCELADO' ||
              order.status === 'DEVOLUCAO_SOLICITADA' ||
              order.status === 'DEVOLVIDO'
            const currentStepIdx = STATUS_STEP_INDEX[order.status] ?? 0

            return (
              <article key={order.id} className="order-card panel">
                <div className="order-card-header">
                  <div className="order-card-id">
                    <strong>Pedido #{String(order.id).padStart(4, '0')}</strong>
                    <span className="mono">
                      {formatDateTime(order.criadoEm)}
                      {order.pagamento?.formaPagamento
                        ? ` · ${PAYMENT_LABELS[order.pagamento.formaPagamento] || order.pagamento.formaPagamento}`
                        : ''}
                      {order.pagamento?.ultimosDigitosCartao
                        ? ` (final ${order.pagamento.ultimosDigitosCartao})`
                        : ''}
                    </span>
                  </div>
                  <span className={`order-status-badge order-status-${order.status}`}>
                    {STATUS_LABELS[order.status] || order.status}
                  </span>
                </div>

                {/* Linha do tempo visual de entrega */}
                {!isCanceledOrReturned && (
                  <div className="order-timeline" aria-label="Andamento do pedido">
                    {TIMELINE_STEPS.map((st, idx) => {
                      const isDone = idx < currentStepIdx || order.status === 'ENTREGUE'
                      const isCurrent = idx === currentStepIdx && order.status !== 'ENTREGUE'
                      return (
                        <div
                          key={st.key}
                          className={`order-timeline-step ${isDone ? 'is-done' : ''} ${isCurrent ? 'is-current' : ''}`}
                        >
                          <span className="order-timeline-dot">
                            {isDone ? <FaCheck size={9} /> : idx + 1}
                          </span>
                          <span className="order-timeline-label">{st.label}</span>
                        </div>
                      )
                    })}
                  </div>
                )}

                {/* Avisos estilo Mercado Livre para Cancelado / Devolução / Em Trânsito */}
                {order.status === 'CANCELADO' && (
                  <div className="order-notice-box is-canceled">
                    <FaTimesCircle className="order-notice-icon" />
                    <div className="order-notice-body">
                      <strong>
                        {formatCanceledBy(order.canceladoPor)}
                        {order.canceladoEm ? ` em ${formatDateTime(order.canceladoEm)}` : ''}
                      </strong>
                      {order.motivoCancelamento && (
                        <span>Motivo: {order.motivoCancelamento}</span>
                      )}
                      {order.observacaoCancelamento && (
                        <span className="order-notice-obs">"{order.observacaoCancelamento}"</span>
                      )}
                      <span className="order-notice-refund mono">
                        {order.pagamento?.statusPagamento === 'ESTORNADO'
                          ? 'Reembolso: estorno solicitado automaticamente no mesmo meio de pagamento.'
                          : 'Reembolso: nenhuma cobrança foi efetivada neste pedido.'}
                      </span>
                    </div>
                  </div>
                )}

                {order.status === 'DEVOLUCAO_SOLICITADA' && (
                  <div className="order-notice-box is-return-pending">
                    <FaUndoAlt className="order-notice-icon" />
                    <div className="order-notice-body">
                      <strong>
                        Devolução gratuita solicitada
                        {order.devolucaoSolicitadaEm
                          ? ` em ${formatDateTime(order.devolucaoSolicitadaEm)}`
                          : ''}
                      </strong>
                      {order.motivoCancelamento && <span>Motivo: {order.motivoCancelamento}</span>}
                      {order.observacaoCancelamento && (
                        <span className="order-notice-obs">"{order.observacaoCancelamento}"</span>
                      )}
                      <span className="order-notice-refund mono">
                        Em análise pela equipe GuinaCar (prazo de resposta: até 1 dia útil).
                      </span>
                    </div>
                  </div>
                )}

                {order.status === 'DEVOLVIDO' && (
                  <div className="order-notice-box is-returned">
                    <FaCheckCircle className="order-notice-icon" />
                    <div className="order-notice-body">
                      <strong>
                        Devolução aprovada e concluída
                        {order.canceladoEm ? ` em ${formatDateTime(order.canceladoEm)}` : ''}
                      </strong>
                      {order.respostaDevolucao && <span>Mensagem da loja: {order.respostaDevolucao}</span>}
                      <span className="order-notice-refund mono">
                        Reembolso integral de {formatCurrency(Number(order.total))} solicitado no meio de pagamento original.
                      </span>
                    </div>
                  </div>
                )}

                {order.status === 'ENTREGUE' && order.respostaDevolucao && (
                  <div className="order-notice-box is-info">
                    <FaInfoCircle className="order-notice-icon" />
                    <div className="order-notice-body">
                      <strong>Resposta sobre sua solicitação de devolução</strong>
                      <span>{order.respostaDevolucao}</span>
                      <span className="order-notice-refund">
                        Precisa de ajuda?{' '}
                        <Link to="/contato" style={{ color: '#fff', textDecoration: 'underline' }}>
                          Fale com nossa equipe
                        </Link>
                      </span>
                    </div>
                  </div>
                )}

                {order.status === 'ENVIADO' && (
                  <div className="order-notice-box is-info">
                    <FaInfoCircle className="order-notice-icon" />
                    <div className="order-notice-body">
                      <strong>Pedido já está a caminho</strong>
                      <span>
                        Não é possível cancelar enquanto o pacote está em trânsito. Se mudou de
                        ideia, você pode recusar a entrega ou solicitar <strong>devolução grátis</strong>{' '}
                        em até 7 dias corridos após o recebimento.
                      </span>
                    </div>
                  </div>
                )}

                {/* Card de Rastreamento de Entrega */}
                {(order.codigoRastreio || order.transportadora) && (
                  <div className="order-tracking-box">
                    <div className="order-tracking-left">
                      <FaTruck className="order-tracking-icon" />
                      <div>
                        <span className="order-tracking-carrier mono">
                          {order.transportadora || 'Transportadora GuinaCar'}
                          {order.enviadoEm && ` · Enviado em ${formatDateTime(order.enviadoEm)}`}
                          {order.entregueEm && ` · Entregue em ${formatDateTime(order.entregueEm)}`}
                        </span>
                        {order.codigoRastreio && (
                          <strong className="order-tracking-code mono">
                            Rastreio: {order.codigoRastreio}
                          </strong>
                        )}
                      </div>
                    </div>
                    {order.codigoRastreio && (
                      <div className="order-tracking-actions">
                        <button
                          type="button"
                          className="order-tracking-btn mono"
                          onClick={() => handleCopyTracking(order.codigoRastreio)}
                        >
                          <FaCopy /> Copiar
                        </button>
                        <a
                          href={`https://www.linkcorreios.com.br/?id=${encodeURIComponent(order.codigoRastreio)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="order-tracking-btn is-primary mono"
                        >
                          Rastrear <FaExternalLinkAlt size={10} />
                        </a>
                      </div>
                    )}
                  </div>
                )}

                {order.entrega?.logradouro && (
                  <div className="order-meta-bar mono">
                    <span>
                      Entrega: {order.entrega.logradouro}, {order.entrega.numero} —{' '}
                      {order.entrega.cidade}/{order.entrega.estado}
                    </span>
                    {order.entrega.prazoEntrega && <span>{order.entrega.prazoEntrega}</span>}
                  </div>
                )}

                <div className="order-items">
                  {order.itens.map((item) => (
                    <div key={item.id} className="order-item-row">
                      {item.imagem ? (
                        <img src={item.imagem} alt={item.nome} className="order-item-thumb" />
                      ) : (
                        <div className="order-item-thumb-placeholder">
                          <FaWrench />
                        </div>
                      )}
                      <div className="order-item-info">
                        <Link to={`/produto/${item.produtoSlug}`} className="order-item-name">
                          {item.nome}
                        </Link>
                        <span className="order-item-qty mono">
                          {item.quantidade}x {formatCurrency(Number(item.precoUnitario))}
                        </span>
                      </div>
                      <span className="order-item-subtotal mono">
                        {formatCurrency(Number(item.precoUnitario) * item.quantidade)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="order-card-footer">
                  <div className="order-totals mono">
                    <span>Subtotal: {formatCurrency(Number(order.subtotal))}</span>
                    <span>
                      Frete:{' '}
                      {Number(order.frete) === 0
                        ? 'Grátis'
                        : formatCurrency(Number(order.frete))}
                    </span>
                    {order.cupomCodigo && (
                      <span className="order-coupon-pill">
                        <FaTicketAlt /> {order.cupomCodigo}
                      </span>
                    )}
                    {Number(order.desconto) > 0 && (
                      <span style={{ color: '#4ade80' }}>
                        Desconto: - {formatCurrency(Number(order.desconto))}
                      </span>
                    )}
                    <span>
                      Total:
                      <strong>{formatCurrency(Number(order.total))}</strong>
                    </span>
                  </div>

                  <div className="order-actions">
                    {isPendingSimulatedPayment && (
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={confirmingId === order.id}
                        onClick={() => handleConfirmPayment(order.id)}
                      >
                        <FaCheckCircle />{' '}
                        {confirmingId === order.id ? 'Validando...' : 'Validar pagamento'}
                      </button>
                    )}

                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => handleReorder(order)}
                    >
                      <FaRedo /> Comprar novamente
                    </button>

                    {canCancel && (
                      <button
                        type="button"
                        className="btn btn-outline order-btn-danger"
                        onClick={() => openActionModal(order, 'CANCEL')}
                      >
                        <FaTimesCircle /> Cancelar compra
                      </button>
                    )}

                    {canRequestReturn && (
                      <button
                        type="button"
                        className="btn btn-outline"
                        onClick={() => openActionModal(order, 'RETURN')}
                      >
                        <FaUndoAlt /> Devolver grátis (7 dias)
                      </button>
                    )}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {/* Modal estilo Mercado Livre: Cancelar Compra ou Solicitar Devolução Grátis */}
      {actionModal && (
        <div className="order-modal-backdrop" onClick={closeActionModal}>
          <div className="order-modal panel" onClick={(e) => e.stopPropagation()}>
            <div className="order-modal-head">
              <div>
                <span className="eyebrow">
                  {actionModal.mode === 'CANCEL'
                    ? 'Cancelamento imediato'
                    : 'Compra Garantida · Devolução Grátis'}
                </span>
                <h2>
                  {actionModal.mode === 'CANCEL'
                    ? `Cancelar pedido #${String(actionModal.order.id).padStart(4, '0')}`
                    : `Devolver pedido #${String(actionModal.order.id).padStart(4, '0')}`}
                </h2>
              </div>
              <button
                type="button"
                className="order-modal-close"
                onClick={closeActionModal}
                aria-label="Fechar"
              >
                <FaTimes />
              </button>
            </div>

            <form onSubmit={handleSubmitAction} className="order-modal-form">
              <p className="order-modal-question">
                {actionModal.mode === 'CANCEL'
                  ? 'Qual o motivo do cancelamento?'
                  : 'Por que você deseja devolver esta compra?'}
              </p>

              <div className="order-reason-list">
                {(actionModal.mode === 'CANCEL' ? CANCEL_REASONS : RETURN_REASONS).map(
                  (reason) => (
                    <label
                      key={reason}
                      className={`order-reason-option ${selectedReason === reason ? 'is-selected' : ''}`}
                    >
                      <input
                        type="radio"
                        name="orderReason"
                        value={reason}
                        checked={selectedReason === reason}
                        onChange={() => setSelectedReason(reason)}
                      />
                      <span>{reason}</span>
                    </label>
                  )
                )}
              </div>

              <div className="form-field">
                <label htmlFor="order-action-obs">Detalhes adicionais (opcional)</label>
                <textarea
                  id="order-action-obs"
                  rows="3"
                  maxLength={450}
                  value={actionObs}
                  onChange={(e) => setActionObs(e.target.value)}
                  placeholder={
                    actionModal.mode === 'CANCEL'
                      ? 'Se quiser, conte mais detalhes para melhorarmos...'
                      : 'Descreva o ocorrido (ex.: código da peça, modelo do carro ou avaria)...'
                  }
                />
              </div>

              <div className="order-modal-guarantee">
                <FaShieldAlt />
                <span>
                  {actionModal.mode === 'CANCEL'
                    ? actionModal.order.pagamento?.statusPagamento === 'APROVADO'
                      ? `Reembolso automático: o valor de ${formatCurrency(Number(actionModal.order.total))} será estornado no mesmo meio de pagamento utilizado.`
                      : 'Como o pagamento ainda não foi confirmado, o pedido será cancelado imediatamente sem cobrança.'
                    : 'Você tem até 7 dias corridos após o recebimento (CDC). Após aprovação da nossa equipe, o reembolso integral é feito no mesmo meio de pagamento.'}
                </span>
              </div>

              <div className="order-modal-footer">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={closeActionModal}
                  disabled={submittingAction}
                >
                  Voltar
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={submittingAction}
                >
                  {submittingAction
                    ? 'Processando...'
                    : actionModal.mode === 'CANCEL'
                      ? 'Confirmar cancelamento'
                      : 'Enviar solicitação de devolução'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AccountLayout>
  )
}
