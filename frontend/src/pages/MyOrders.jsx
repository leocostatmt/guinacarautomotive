import { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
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
  FaChevronDown,
  FaChevronUp,
  FaClock,
  FaMapMarkerAlt,
  FaReceipt,
  FaComments,
} from 'react-icons/fa'
import AccountLayout from '../components/AccountLayout'
import ChatModal from '../components/chat/ChatModal'
import { AnimatedSwitchPanel } from '../components/MotionPrimitives'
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

function formatShortDate(isoString) {
  if (!isoString) return ''
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function getTimelineHeadline(order) {
  const prazo = order.entrega?.prazoEntrega
  switch (order.status) {
    case 'AGUARDANDO_PAGAMENTO':
      return {
        title: 'Aguardando confirmação do pagamento',
        sub: 'Assim que o pagamento for confirmado, iniciaremos a preparação do seu pedido.',
        tone: 'amber',
      }
    case 'CONFIRMADO':
      return {
        title: 'Pagamento aprovado! Preparando seu envio',
        sub: prazo ? `Previsão de entrega: ${prazo}` : 'Seu pedido está na fila de separação no estoque.',
        tone: 'blue',
      }
    case 'EM_SEPARACAO':
      return {
        title: 'Estamos preparando e embalando suas peças',
        sub: prazo ? `Previsão de entrega: ${prazo}` : 'Conferência técnica e embalagem reforçada em andamento.',
        tone: 'amber',
      }
    case 'ENVIADO':
      return {
        title: order.entrega?.tipoEntrega === 'RETIRADA' ? 'Pronto para retirada na loja GuinaCar' : 'Seu pedido está a caminho!',
        sub: order.transportadora
          ? `${order.transportadora}${order.codigoRastreio ? ` · Rastreio ${order.codigoRastreio}` : ''}`
          : prazo || 'Pacote em trânsito com a transportadora.',
        tone: 'purple',
      }
    case 'ENTREGUE':
      return {
        title: order.entregueEm ? `Entregue em ${formatShortDate(order.entregueEm)}` : 'Pedido entregue!',
        sub: 'Compra protegida com garantia e devolução grátis em até 7 dias corridos.',
        tone: 'green',
      }
    case 'DEVOLUCAO_SOLICITADA':
      return {
        title: 'Devolução gratuita em análise',
        sub: 'Nossa equipe está avaliando sua solicitação (resposta em até 1 dia útil).',
        tone: 'amber',
      }
    case 'DEVOLVIDO':
      return {
        title: 'Devolução concluída e reembolso solicitado',
        sub: 'O valor integral foi encaminhado para estorno no meio de pagamento original.',
        tone: 'blue',
      }
    case 'CANCELADO':
      return {
        title: formatCanceledBy(order.canceladoPor),
        sub: order.motivoCancelamento || 'Este pedido foi cancelado.',
        tone: 'red',
      }
    default:
      return { title: STATUS_LABELS[order.status] || order.status, sub: '', tone: 'blue' }
  }
}

function getEventIcon(status) {
  switch (status) {
    case 'AGUARDANDO_PAGAMENTO':
      return <FaReceipt />
    case 'CONFIRMADO':
      return <FaCheckCircle />
    case 'EM_SEPARACAO':
      return <FaBoxOpen />
    case 'ENVIADO':
      return <FaTruck />
    case 'ENTREGUE':
      return <FaMapMarkerAlt />
    case 'DEVOLUCAO_SOLICITADA':
    case 'DEVOLVIDO':
      return <FaUndoAlt />
    case 'CANCELADO':
      return <FaTimesCircle />
    default:
      return <FaClock />
  }
}

function buildPendingFutureSteps(order) {
  const isFinal =
    order.status === 'ENTREGUE' ||
    order.status === 'CANCELADO' ||
    order.status === 'DEVOLVIDO' ||
    order.status === 'DEVOLUCAO_SOLICITADA'
  if (isFinal) return []

  const currentIdx = STATUS_STEP_INDEX[order.status] ?? 0
  const isRetirada = order.entrega?.tipoEntrega === 'RETIRADA'
  const futureDefs = [
    {
      idx: 1,
      status: 'CONFIRMADO',
      titulo: 'Confirmação do pagamento',
      descricao: 'Aguardando aprovação do meio de pagamento selecionado.',
    },
    {
      idx: 2,
      status: 'EM_SEPARACAO',
      titulo: 'Separação e embalagem',
      descricao: 'Conferência técnica das peças e embalagem protegida no estoque.',
    },
    {
      idx: 3,
      status: 'ENVIADO',
      titulo: isRetirada ? 'Liberação para retirada na loja' : 'Despacho para transportadora',
      descricao: isRetirada
        ? 'Avisaremos assim que estiver disponível na unidade Barueri/SP.'
        : 'Envio com código de rastreio atualizado em tempo real.',
    },
    {
      idx: 4,
      status: 'ENTREGUE',
      titulo: isRetirada ? 'Pedido retirado' : 'Entrega no seu endereço',
      descricao: order.entrega?.prazoEntrega
        ? `Estimativa: ${order.entrega.prazoEntrega}.`
        : 'Conclusão da entrega com garantia GuinaCar.',
    },
  ]

  return futureDefs.filter((step) => step.idx > currentIdx)
}

export default function MyOrders() {
  const { logout } = useAuth()
  const { addToCart } = useCart()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const highlightedOrderId = searchParams.get('pedido') ? Number(searchParams.get('pedido')) : null
  const openChatParam = searchParams.get('chat') === '1'

  const [orders, setOrders] = useState([])
  const [chatOrderId, setChatOrderId] = useState(() => (openChatParam && highlightedOrderId ? highlightedOrderId : null))
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState('TODOS')
  const [confirmingId, setConfirmingId] = useState(null)
  const [expandedTimelines, setExpandedTimelines] = useState({})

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
        const list = Array.isArray(data) ? data : []
        setOrders(list)
        if (highlightedOrderId) {
          setExpandedTimelines((prev) => ({ ...prev, [highlightedOrderId]: true }))
          setTimeout(() => {
            const el = document.getElementById(`order-card-${highlightedOrderId}`)
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
          }, 200)
        } else if (list.length > 0) {
          setExpandedTimelines((prev) =>
            Object.keys(prev).length === 0 ? { [list[0].id]: true } : prev
          )
        }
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

  // Reage a ?pedido=ID (ex.: ao clicar em "Ver Pedido" no chat ou em uma notificação)
  useEffect(() => {
    if (!highlightedOrderId) return
    setStatusFilter('TODOS')
    setExpandedTimelines((prev) => ({ ...prev, [highlightedOrderId]: true }))
    if (openChatParam) {
      setChatOrderId(highlightedOrderId)
    } else {
      setChatOrderId(null)
    }
    const timer = setTimeout(() => {
      const el = document.getElementById(`order-card-${highlightedOrderId}`)
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 180)
    return () => clearTimeout(timer)
  }, [highlightedOrderId, openChatParam, orders.length])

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

  const toggleTimeline = (orderId) => {
    setExpandedTimelines((prev) => ({ ...prev, [orderId]: !prev[orderId] }))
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

      <AnimatedSwitchPanel activeKey={statusFilter}>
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
            const timelineEvents = Array.isArray(order.eventos) ? order.eventos : []
            const futureSteps = buildPendingFutureSteps(order)
            const headline = getTimelineHeadline(order)
            const isTimelineExpanded = Boolean(expandedTimelines[order.id])
            const isHighlighted = highlightedOrderId === order.id
            const eventTimeByStatus = {}
            timelineEvents.forEach((ev) => {
              if (ev.status && ev.criadoEm) {
                eventTimeByStatus[ev.status] = ev.criadoEm
              }
            })

            return (
              <article
                key={order.id}
                id={`order-card-${order.id}`}
                className={`order-card panel ${isHighlighted ? 'is-highlighted' : ''}`}
              >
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

                {/* Resumo + Linha do tempo visual estilo Mercado Livre */}
                <div className="order-ml-timeline-shell">
                  <div className={`order-ml-headline is-${headline.tone}`}>
                    <div className="order-ml-headline-text">
                      <strong>{headline.title}</strong>
                      {headline.sub && <span>{headline.sub}</span>}
                    </div>
                    <button
                      type="button"
                      className="order-ml-toggle mono"
                      onClick={() => toggleTimeline(order.id)}
                      aria-expanded={isTimelineExpanded}
                    >
                      {isTimelineExpanded ? (
                        <>
                          Ocultar linha do tempo <FaChevronUp size={10} />
                        </>
                      ) : (
                        <>
                          Ver linha do tempo ({timelineEvents.length}) <FaChevronDown size={10} />
                        </>
                      )}
                    </button>
                  </div>

                  {!isCanceledOrReturned && (
                    <div className="order-timeline" aria-label="Andamento do pedido">
                      {TIMELINE_STEPS.map((st, idx) => {
                        const isDone = idx < currentStepIdx || order.status === 'ENTREGUE'
                        const isCurrent = idx === currentStepIdx && order.status !== 'ENTREGUE'
                        const stepTime = eventTimeByStatus[st.key]
                        return (
                          <div
                            key={st.key}
                            className={`order-timeline-step ${isDone ? 'is-done' : ''} ${isCurrent ? 'is-current' : ''}`}
                          >
                            <span className="order-timeline-dot">
                              {isDone ? <FaCheck size={9} /> : idx + 1}
                            </span>
                            <span className="order-timeline-label">
                              {order.tipoEntrega === 'RETIRADA' && st.key === 'ENVIADO'
                                ? 'Pronto p/ retirar'
                                : order.tipoEntrega === 'RETIRADA' && st.key === 'ENTREGUE'
                                  ? 'Retirado na loja'
                                  : st.label}
                            </span>
                            {stepTime && (
                              <span className="order-timeline-time mono">
                                {formatShortDate(stepTime)}
                              </span>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}

                  {isTimelineExpanded && (
                    <div className="order-vtimeline" aria-label="Histórico detalhado do pedido">
                      {timelineEvents.map((ev, index) => {
                        const isLatest = index === timelineEvents.length - 1
                        const isDanger = ev.status === 'CANCELADO'
                        const isWarn = ev.status === 'DEVOLUCAO_SOLICITADA'
                        const isOk = ev.status === 'ENTREGUE' || ev.status === 'DEVOLVIDO'
                        return (
                          <div
                            key={ev.id || `${ev.status}-${index}`}
                            className={`order-vtimeline-item ${isLatest ? 'is-latest' : 'is-completed'} ${
                              isDanger ? 'is-danger' : isWarn ? 'is-warn' : isOk ? 'is-ok' : ''
                            }`}
                          >
                            <div className="order-vtimeline-rail">
                              <span className="order-vtimeline-node">{getEventIcon(ev.status)}</span>
                              {(index < timelineEvents.length - 1 || futureSteps.length > 0) && (
                                <span
                                  className={`order-vtimeline-line ${
                                    index < timelineEvents.length - 1 ? 'is-solid' : 'is-dashed'
                                  }`}
                                />
                              )}
                            </div>
                            <div className="order-vtimeline-content">
                              <div className="order-vtimeline-row">
                                <strong>{ev.titulo}</strong>
                                {ev.criadoEm && (
                                  <span className="order-vtimeline-date mono">
                                    {formatDateTime(ev.criadoEm)}
                                  </span>
                                )}
                              </div>
                              {ev.descricao && <p>{ev.descricao}</p>}
                            </div>
                          </div>
                        )
                      })}

                      {futureSteps.map((step, fIdx) => (
                        <div key={`future-${step.status}`} className="order-vtimeline-item is-pending">
                          <div className="order-vtimeline-rail">
                            <span className="order-vtimeline-node">{getEventIcon(step.status)}</span>
                            {fIdx < futureSteps.length - 1 && (
                              <span className="order-vtimeline-line is-dashed" />
                            )}
                          </div>
                          <div className="order-vtimeline-content">
                            <div className="order-vtimeline-row">
                              <strong>{step.titulo}</strong>
                              <span className="order-vtimeline-date mono">Próxima etapa</span>
                            </div>
                            <p>{step.descricao}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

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
                      style={{ borderColor: 'rgba(224, 18, 42, 0.5)', color: '#fff' }}
                      onClick={() => setChatOrderId(order.id)}
                    >
                      <FaComments style={{ color: '#e0122a' }} /> Falar com a Loja
                    </button>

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
      </AnimatedSwitchPanel>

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
      <ChatModal
        open={Boolean(chatOrderId)}
        onClose={() => setChatOrderId(null)}
        contextoTipo="PEDIDO"
        contextoId={chatOrderId}
        perspective="CLIENTE"
      />
    </AccountLayout>
  )
}
