import { useState, useEffect, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { FaTruck, FaBoxOpen, FaEye, FaTimes, FaPaperPlane, FaPrint, FaUndo, FaCheckCircle, FaTimesCircle, FaFileInvoice, FaComments } from 'react-icons/fa'
import AdminLayout from '../../components/AdminLayout'
import AdminExportButtons from '../../components/AdminExportButtons'
import ChatModal from '../../components/chat/ChatModal'
import { AnimatedSwitchPanel } from '../../components/MotionPrimitives'
import { useAuth } from '../../context/AuthContext'
import { adminFetch } from '../../services/adminApi'
import { formatCurrency } from '../../utils/formatCurrency'

const STATUS_OPTIONS = [
  { value: 'AGUARDANDO_PAGAMENTO', label: 'Aguardando Pgto', cls: 'admin-badge-amber' },
  { value: 'CONFIRMADO', label: 'Confirmado', cls: 'admin-badge-blue' },
  { value: 'EM_SEPARACAO', label: 'Em Separação', cls: 'admin-badge-amber' },
  { value: 'ENVIADO', label: 'Enviado', cls: 'admin-badge-purple' },
  { value: 'ENTREGUE', label: 'Entregue', cls: 'admin-badge-green' },
  { value: 'DEVOLUCAO_SOLICITADA', label: 'Devolução Solicitada', cls: 'admin-badge-amber' },
  { value: 'DEVOLVIDO', label: 'Devolvido', cls: 'admin-badge-blue' },
  { value: 'CANCELADO', label: 'Cancelado', cls: 'admin-badge-red' },
]

const CANCELADO_POR_LABEL = {
  CLIENTE: 'Cliente',
  LOJA: 'Loja (Admin)',
  SISTEMA: 'Sistema (Expiração)',
}

const STATUS_MAP = Object.fromEntries(STATUS_OPTIONS.map((o) => [o.value, o]))

function formatDate(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function printPackingSlip(order) {
  if (!order) return
  const win = window.open('', '_blank', 'width=820,height=900')
  if (!win) {
    toast.error('Permita pop-ups no navegador para imprimir o romaneio.')
    return
  }
  const num = `#${String(order.id).padStart(4, '0')}`
  const entrega = order.entrega || {}
  const enderecoHtml =
    entrega.tipoEntrega === 'RETIRADA'
      ? '<strong>RETIRADA NA LOJA FÍSICA</strong> — Rua Iguape, 7 · Barueri/SP'
      : `<strong>${escapeHtml(entrega.destinatario || order.clienteNome)}</strong><br/>
         ${escapeHtml(entrega.logradouro || '')}, ${escapeHtml(entrega.numero || '')}${entrega.complemento ? ' — ' + escapeHtml(entrega.complemento) : ''}<br/>
         ${escapeHtml(entrega.bairro || '')} — ${escapeHtml(entrega.cidade || '')}/${escapeHtml(entrega.estado || '')} · CEP: ${escapeHtml(entrega.cep || '')}`

  const rowsHtml = (order.itens || [])
    .map(
      (item) => `
      <tr>
        <td style="text-align:center;width:36px;">☐</td>
        <td><strong>${escapeHtml(item.nome)}</strong><br/><small style="color:#555">${escapeHtml(item.produtoSlug || '')}</small></td>
        <td style="text-align:center;font-weight:700;">${item.quantidade}x</td>
        <td style="text-align:right;">${formatCurrency(Number(item.precoUnitario))}</td>
        <td style="text-align:right;font-weight:700;">${formatCurrency(Number(item.precoUnitario) * item.quantidade)}</td>
      </tr>`
    )
    .join('')

  win.document.write(`<!doctype html>
  <html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <title>Romaneio de Separação — Pedido ${num}</title>
    <style>
      body { font-family: Arial, sans-serif; color: #111; margin: 24px; font-size: 13px; }
      .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #111; padding-bottom: 12px; margin-bottom: 16px; }
      .brand h1 { margin: 0; font-size: 20px; letter-spacing: 1px; }
      .brand p { margin: 3px 0 0; color: #444; font-size: 11px; }
      .order-box { text-align: right; }
      .order-box strong { font-size: 18px; display: block; }
      .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 18px; }
      .card { border: 1px solid #ccc; border-radius: 6px; padding: 12px; }
      .card h3 { margin: 0 0 6px; font-size: 11px; text-transform: uppercase; color: #666; letter-spacing: 0.6px; }
      table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
      th, td { border: 1px solid #ccc; padding: 8px; }
      th { background: #f3f3f3; text-align: left; font-size: 11px; text-transform: uppercase; }
      .totals { display: flex; justify-content: flex-end; gap: 24px; font-size: 14px; border-top: 2px solid #111; padding-top: 10px; }
      .sign { margin-top: 28px; display: flex; justify-content: space-between; gap: 24px; }
      .sign div { flex: 1; border-top: 1px solid #333; padding-top: 6px; font-size: 11px; color: #444; text-align: center; }
      @media print { body { margin: 12px; } }
    </style>
  </head>
  <body>
    <div class="head">
      <div class="brand">
        <h1>GUINACAR AUTOPEÇAS</h1>
        <p>CNPJ: 24.642.205/0001-39 · Rua Iguape, 7 — Jardim Maria Helena, Barueri/SP</p>
        <p>WhatsApp: (11) 99815-8461 · guinacarautomotive@guinacar.com.br</p>
      </div>
      <div class="order-box">
        <strong>ROMANEIO ${num}</strong>
        <span>Data: ${formatDate(order.criadoEm)}</span><br/>
        <span>Status: ${escapeHtml(order.status)}</span>
      </div>
    </div>

    <div class="grid">
      <div class="card">
        <h3>Cliente</h3>
        <strong>${escapeHtml(order.clienteNome)}</strong><br/>
        ${escapeHtml(order.clienteEmail)}<br/>
        Tel: ${escapeHtml(order.clienteTelefone || '—')}<br/>
        Pagamento: ${escapeHtml(order.pagamento?.formaPagamento || '—')} (${escapeHtml(order.pagamento?.statusPagamento || '—')})
      </div>
      <div class="card">
        <h3>Destinatário &amp; Transporte</h3>
        ${enderecoHtml}<br/>
        Transportadora: <strong>${escapeHtml(order.transportadora || entrega.tipoEntrega || '—')}</strong><br/>
        Rastreio: <strong>${escapeHtml(order.codigoRastreio || 'A gerar')}</strong>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th style="text-align:center;">OK</th>
          <th>Peça / SKU</th>
          <th style="text-align:center;">Qtd</th>
          <th style="text-align:right;">Unitário</th>
          <th style="text-align:right;">Subtotal</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>

    <div class="totals">
      <span>Subtotal: <strong>${formatCurrency(Number(order.subtotal))}</strong></span>
      <span>Frete: <strong>${formatCurrency(Number(order.frete))}</strong></span>
      <span>Total: <strong>${formatCurrency(Number(order.total))}</strong></span>
    </div>

    <div class="sign">
      <div>Separado e conferido por (Estoque)</div>
      <div>Recebido / Coletado em ____/____/______</div>
    </div>
    <script>window.onload = function(){ window.print(); }</script>
  </body>
  </html>`)
  win.document.close()
}

const VALID_ORDER_TABS = new Set(['TODOS', 'ENVIOS', 'DEVOLUCOES'])

export default function AdminOrders() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = (searchParams.get('tab') || '').toUpperCase()
  const statusParam = (searchParams.get('status') || '').toUpperCase()

  const [tab, setTabState] = useState(() => (VALID_ORDER_TABS.has(tabParam) ? tabParam : 'TODOS'))
  const [statusFilter, setStatusFilterState] = useState(() => (STATUS_MAP[statusParam] ? statusParam : ''))
  const [busca, setBusca] = useState('')
  const [page, setPage] = useState(0)
  const [pageData, setPageData] = useState({ content: [], totalElements: 0, totalPages: 0 })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const nextTab = VALID_ORDER_TABS.has(tabParam) ? tabParam : 'TODOS'
    const nextStatus = nextTab === 'TODOS' && STATUS_MAP[statusParam] ? statusParam : ''
    setTabState(nextTab)
    setStatusFilterState(nextStatus)
    setPage(0)
  }, [tabParam, statusParam])

  const setTab = (nextTab) => {
    setTabState(nextTab)
    setStatusFilterState('')
    setPage(0)
    const next = new URLSearchParams()
    next.set('tab', nextTab)
    setSearchParams(next, { replace: true })
  }

  const setStatusFilter = (nextStatus) => {
    setStatusFilterState(nextStatus)
    setPage(0)
    const next = new URLSearchParams()
    next.set('tab', 'TODOS')
    if (nextStatus) next.set('status', nextStatus)
    setSearchParams(next, { replace: true })
  }

  const [detailOrder, setDetailOrder] = useState(null)
  const [chatOrderId, setChatOrderId] = useState(null)
  const [detailNotas, setDetailNotas] = useState([])
  const [emittingNfe, setEmittingNfe] = useState(false)
  const [dispatchOrder, setDispatchOrder] = useState(null)
  const [dispatchForm, setDispatchForm] = useState({ transportadora: 'GuinaCar Full Logística', codigoRastreio: '' })
  const [returnOrder, setReturnOrder] = useState(null)
  const [returnResponse, setReturnResponse] = useState('')
  const [returnActionLoading, setReturnActionLoading] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const loadOrders = useCallback(async () => {
    setLoading(true)
    try {
      const effectiveStatus =
        tab === 'ENVIOS' ? '' : tab === 'DEVOLUCOES' ? 'DEVOLUCAO_SOLICITADA' : statusFilter
      const res = await adminFetch('/api/admin/pedidos', {
        params: {
          canal: 'ONLINE',
          somenteEnvios: tab === 'ENVIOS',
          status: effectiveStatus,
          busca,
          page,
          size: 15,
        },
      })
      setPageData(res || { content: [], totalElements: 0, totalPages: 0 })
    } catch (err) {
      toast.error(err.message || 'Erro ao carregar pedidos')
    } finally {
      setLoading(false)
    }
  }, [tab, statusFilter, busca, page])

  useEffect(() => {
    const timer = setTimeout(loadOrders, 220)
    return () => clearTimeout(timer)
  }, [loadOrders])

  const handleStatusChange = async (orderId, novoStatus) => {
    try {
      await adminFetch(`/api/admin/pedidos/${orderId}/status`, {
        method: 'PATCH',
        body: { status: novoStatus },
      })
      toast.success(`Pedido #${String(orderId).padStart(4, '0')} atualizado para ${STATUS_MAP[novoStatus]?.label || novoStatus}`)
      loadOrders()
    } catch (err) {
      toast.error(err.message || 'Erro ao atualizar status')
    }
  }

  const openDispatchModal = (order) => {
    setDispatchOrder(order)
    setDispatchForm({
      transportadora: order.transportadora || 'GuinaCar Full Logística',
      codigoRastreio: order.codigoRastreio || '',
    })
  }

  const handleDispatchSubmit = async (e) => {
    e.preventDefault()
    if (!dispatchOrder) return
    setSubmitting(true)
    try {
      const updated = await adminFetch(`/api/admin/pedidos/${dispatchOrder.id}/despachar`, {
        method: 'POST',
        body: dispatchForm,
      })
      toast.success(`Envio despachado! Rastreio: ${updated.codigoRastreio}`)
      setDispatchOrder(null)
      loadOrders()
    } catch (err) {
      toast.error(err.message || 'Erro ao despachar envio')
    } finally {
      setSubmitting(false)
    }
  }

  const openReturnModal = (order) => {
    setReturnOrder(order)
    setReturnResponse('')
  }

  const handleReturnDecision = async (decision) => {
    if (!returnOrder) return
    if (decision === 'recusar' && !returnResponse.trim()) {
      toast.error('Informe o motivo da recusa para orientar o cliente.')
      return
    }
    setReturnActionLoading(decision)
    try {
      const endpoint =
        decision === 'aprovar'
          ? `/api/admin/pedidos/${returnOrder.id}/aprovar-devolucao`
          : `/api/admin/pedidos/${returnOrder.id}/recusar-devolucao`
      const updated = await adminFetch(endpoint, {
        method: 'POST',
        body: { resposta: returnResponse.trim() || null },
      })
      toast.success(
        decision === 'aprovar'
          ? `Devolução do pedido #${String(returnOrder.id).padStart(4, '0')} aprovada! Estoque e reembolso atualizados.`
          : `Devolução do pedido #${String(returnOrder.id).padStart(4, '0')} recusada e cliente notificado.`
      )
      setReturnOrder(null)
      setReturnResponse('')
      if (detailOrder && detailOrder.id === updated.id) {
        setDetailOrder(updated)
      }
      loadOrders()
    } catch (err) {
      toast.error(err.message || 'Erro ao processar devolução')
    } finally {
      setReturnActionLoading('')
    }
  }

  return (
    <AdminLayout
      eyebrow="Operação & Logística · E-commerce"
      title="Pedidos & Envios do Dia"
      subtitle="Gerencie exclusivamente as vendas online do e-commerce, atualize status em tempo real e despache pacotes com código de rastreio."
      actions={isAdmin ? <AdminExportButtons modulo="vendas" params={{ canal: 'ONLINE' }} /> : null}
    >
      <div className="admin-tabs">
        <button
          type="button"
          className={`admin-tab ${tab === 'TODOS' ? 'is-active' : ''}`}
          onClick={() => {
            setTab('TODOS')
            setPage(0)
          }}
        >
          <FaBoxOpen /> Todos os Pedidos
        </button>
        <button
          type="button"
          className={`admin-tab ${tab === 'ENVIOS' ? 'is-active' : ''}`}
          onClick={() => {
            setTab('ENVIOS')
            setPage(0)
          }}
        >
          <FaTruck /> Fila de Envios
        </button>
        <button
          type="button"
          className={`admin-tab ${tab === 'DEVOLUCOES' ? 'is-active' : ''}`}
          onClick={() => {
            setTab('DEVOLUCOES')
            setPage(0)
          }}
        >
          <FaUndo /> Devoluções
        </button>
      </div>

      <div className="admin-toolbar panel">
        <input
          className="admin-search-input"
          placeholder="Buscar por #pedido, nome/e-mail do cliente ou rastreio..."
          value={busca}
          onChange={(e) => {
            setBusca(e.target.value)
            setPage(0)
          }}
        />
        {tab === 'TODOS' && (
          <select
            className="admin-select"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value)
              setPage(0)
            }}
          >
            <option value="">Todos os status</option>
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        )}
      </div>

      <AnimatedSwitchPanel activeKey={tab}>
      <div className="admin-card panel">
        {loading ? (
          <div className="skeleton" style={{ height: 260 }} />
        ) : pageData.content.length === 0 ? (
          <p className="admin-subtext">Nenhum pedido encontrado com os filtros selecionados.</p>
        ) : (
          <>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Pedido</th>
                    <th>Cliente</th>
                    <th>Entrega / Rastreio</th>
                    <th>Total</th>
                    <th>Status</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {pageData.content.map((order) => {
                    const canDispatch = order.status === 'CONFIRMADO' || order.status === 'EM_SEPARACAO'
                    const isReturnPending = order.status === 'DEVOLUCAO_SOLICITADA'

                    return (
                      <tr key={order.id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <strong className="mono">#{String(order.id).padStart(4, '0')}</strong>
                            {order.canalVenda === 'BALCAO' && (
                              <span className="admin-badge admin-badge-purple" style={{ fontSize: '0.62rem', padding: '2px 6px' }}>
                                BALCÃO
                              </span>
                            )}
                          </div>
                          <span className="admin-subtext mono">
                            {formatDate(order.criadoEm)}
                            {order.numeroCupomFiscal ? ` · ${order.numeroCupomFiscal}` : ''}
                          </span>
                        </td>
                        <td>
                          <strong>{order.clienteNome}</strong>
                          <span className="admin-subtext">{order.clienteEmail}</span>
                        </td>
                        <td>
                          <span>
                            {order.entrega?.tipoEntrega === 'RETIRADA'
                              ? 'Retirada na loja'
                              : `${order.entrega?.cidade || '—'}/${order.entrega?.estado || ''}`}
                          </span>
                          <span className="admin-subtext mono">
                            {order.codigoRastreio ? `Rastreio: ${order.codigoRastreio}` : order.entrega?.prazoEntrega || '—'}
                          </span>
                        </td>
                        <td>
                          <strong className="mono">{formatCurrency(Number(order.total))}</strong>
                          <span className="admin-subtext mono">
                            {order.pagamento?.formaPagamento || '—'} · {order.itens.length} item(ns)
                          </span>
                        </td>
                        <td>
                          <select
                            className="admin-select"
                            value={order.status}
                            onChange={(e) => handleStatusChange(order.id, e.target.value)}
                            style={{ padding: '6px 8px', fontSize: '0.78rem' }}
                          >
                            {STATUS_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                          {order.motivoCancelamento && (
                            <span
                              className="admin-subtext"
                              style={{ display: 'block', marginTop: 4, maxWidth: 210, whiteSpace: 'normal' }}
                              title={order.motivoCancelamento}
                            >
                              {order.canceladoPor ? `${CANCELADO_POR_LABEL[order.canceladoPor] || order.canceladoPor}: ` : ''}
                              {order.motivoCancelamento}
                            </span>
                          )}
                        </td>
                        <td>
                          <div className="admin-row-actions">
                            {isReturnPending && (
                              <button
                                type="button"
                                className="admin-icon-btn is-primary"
                                onClick={() => openReturnModal(order)}
                              >
                                <FaUndo /> Analisar Devolução
                              </button>
                            )}
                            {canDispatch && (
                              <button
                                type="button"
                                className="admin-icon-btn is-primary"
                                onClick={() => openDispatchModal(order)}
                              >
                                <FaPaperPlane /> Despachar
                              </button>
                            )}
                            <button
                              type="button"
                              className="admin-icon-btn"
                              style={{ borderColor: 'rgba(224, 18, 42, 0.4)', color: '#fca5a5' }}
                              onClick={() => setChatOrderId(order.id)}
                              title="Abrir chat com o cliente sobre este pedido"
                            >
                              <FaComments /> Chat
                            </button>
                            <button
                              type="button"
                              className="admin-icon-btn"
                              onClick={() => printPackingSlip(order)}
                              title="Imprimir romaneio de separação"
                            >
                              <FaPrint /> Romaneio
                            </button>
                            <button
                              type="button"
                              className="admin-icon-btn"
                              onClick={() => {
                                setDetailOrder(order)
                                setDetailNotas([])
                                adminFetch(`/api/admin/notas-fiscais/pedido/${order.id}`)
                                  .then((list) => setDetailNotas(Array.isArray(list) ? list : []))
                                  .catch(() => setDetailNotas([]))
                              }}
                            >
                              <FaEye /> Detalhes
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <div className="admin-pagination">
              <span className="mono">
                Total: {pageData.totalElements} pedido(s) · Página {page + 1} de{' '}
                {Math.max(1, pageData.totalPages)}
              </span>
              <div className="admin-pagination-btns">
                <button
                  type="button"
                  className="admin-icon-btn"
                  disabled={page === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                >
                  Anterior
                </button>
                <button
                  type="button"
                  className="admin-icon-btn"
                  disabled={page + 1 >= pageData.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Próxima
                </button>
              </div>
            </div>
          </>
        )}
      </div>
      </AnimatedSwitchPanel>

      {/* Modal de Despacho */}
      {dispatchOrder && (
        <div className="admin-modal-backdrop" onClick={() => setDispatchOrder(null)}>
          <div className="admin-modal panel" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h2>Despachar Pedido #{String(dispatchOrder.id).padStart(4, '0')}</h2>
              <button type="button" className="admin-modal-close" onClick={() => setDispatchOrder(null)}>
                <FaTimes />
              </button>
            </div>
            <form onSubmit={handleDispatchSubmit}>
              <div className="admin-form-grid">
                <div className="form-field admin-form-full">
                  <label htmlFor="transportadora">Transportadora</label>
                  <select
                    id="transportadora"
                    value={dispatchForm.transportadora}
                    onChange={(e) => setDispatchForm((p) => ({ ...p, transportadora: e.target.value }))}
                  >
                    <option value="GuinaCar Full Logística">GuinaCar Full Logística</option>
                    <option value="Correios SEDEX">Correios SEDEX</option>
                    <option value="Correios PAC">Correios PAC</option>
                    <option value="Jadlog Express">Jadlog Express</option>
                    <option value="Total Express">Total Express</option>
                  </select>
                </div>
                <div className="form-field admin-form-full">
                  <label htmlFor="rastreio">Código de Rastreio (deixe vazio para gerar automaticamente)</label>
                  <input
                    id="rastreio"
                    className="mono"
                    placeholder="Ex: GC94820183BR"
                    value={dispatchForm.codigoRastreio}
                    onChange={(e) => setDispatchForm((p) => ({ ...p, codigoRastreio: e.target.value }))}
                  />
                </div>
              </div>
              <div className="admin-modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setDispatchOrder(null)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  <FaTruck /> {submitting ? 'Despachando...' : 'Confirmar Despacho'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Detalhes do Pedido */}
      {detailOrder && (
        <div className="admin-modal-backdrop" onClick={() => setDetailOrder(null)}>
          <div className="admin-modal panel" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h2>Detalhes do Pedido #{String(detailOrder.id).padStart(4, '0')}</h2>
              <button type="button" className="admin-modal-close" onClick={() => setDetailOrder(null)}>
                <FaTimes />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, fontSize: '0.88rem' }}>
              <div>
                <strong style={{ color: 'var(--red)' }}>CLIENTE</strong>
                <div>{detailOrder.clienteNome} · {detailOrder.clienteEmail} · Tel: {detailOrder.clienteTelefone}</div>
              </div>
              <div>
                <strong style={{ color: 'var(--red)' }}>ENTREGA</strong>
                <div>
                  {detailOrder.entrega?.tipoEntrega === 'RETIRADA'
                    ? 'Retirada na loja física GuinaCar'
                    : `${detailOrder.entrega?.destinatario || ''} — ${detailOrder.entrega?.logradouro || ''}, ${detailOrder.entrega?.numero || ''} · ${detailOrder.entrega?.bairro || ''} — ${detailOrder.entrega?.cidade || ''}/${detailOrder.entrega?.estado || ''} (CEP ${detailOrder.entrega?.cep || ''})`}
                </div>
                {detailOrder.codigoRastreio && (
                  <div className="mono" style={{ color: '#4ade80', marginTop: 4 }}>
                    {detailOrder.transportadora} · Rastreio: {detailOrder.codigoRastreio}
                  </div>
                )}
              </div>
              <div>
                <strong style={{ color: 'var(--red)' }}>ITENS DO PEDIDO</strong>
                <div className="admin-table-wrap" style={{ marginTop: 8 }}>
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Peça</th>
                        <th>Qtd</th>
                        <th>Subtotal</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailOrder.itens.map((item) => (
                        <tr key={item.id}>
                          <td>{item.nome}</td>
                          <td className="mono">{item.quantidade}x</td>
                          <td className="mono">
                            {formatCurrency(Number(item.precoUnitario) * item.quantidade)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              {(detailOrder.motivoCancelamento ||
                detailOrder.canceladoPor ||
                detailOrder.devolucaoSolicitadaEm ||
                detailOrder.respostaDevolucao) && (
                <div
                  style={{
                    background: 'rgba(230, 57, 70, 0.08)',
                    border: '1px solid rgba(230, 57, 70, 0.28)',
                    borderRadius: 8,
                    padding: '10px 12px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  <strong style={{ color: 'var(--red)' }}>
                    {detailOrder.status === 'DEVOLUCAO_SOLICITADA'
                      ? 'SOLICITAÇÃO DE DEVOLUÇÃO PENDENTE'
                      : detailOrder.status === 'DEVOLVIDO'
                        ? 'DEVOLUÇÃO APROVADA E ESTORNADA'
                        : 'REGISTRO DE CANCELAMENTO / DEVOLUÇÃO'}
                  </strong>
                  {detailOrder.canceladoPor && (
                    <div>
                      <strong>Origem:</strong> {CANCELADO_POR_LABEL[detailOrder.canceladoPor] || detailOrder.canceladoPor}
                      {detailOrder.canceladoEm ? ` · ${formatDate(detailOrder.canceladoEm)}` : ''}
                    </div>
                  )}
                  {detailOrder.devolucaoSolicitadaEm && (
                    <div>
                      <strong>Solicitada em:</strong> {formatDate(detailOrder.devolucaoSolicitadaEm)}
                    </div>
                  )}
                  {detailOrder.motivoCancelamento && (
                    <div>
                      <strong>Motivo:</strong> {detailOrder.motivoCancelamento}
                    </div>
                  )}
                  {detailOrder.observacaoCancelamento && (
                    <div>
                      <strong>Observação do cliente:</strong> {detailOrder.observacaoCancelamento}
                    </div>
                  )}
                  {detailOrder.respostaDevolucao && (
                    <div>
                      <strong>Resposta da loja:</strong> {detailOrder.respostaDevolucao}
                    </div>
                  )}
                </div>
              )}

              <div className="mono" style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 10, borderTop: '1px solid var(--line)' }}>
                <span>Subtotal: {formatCurrency(Number(detailOrder.subtotal))}</span>
                <span>Frete: {formatCurrency(Number(detailOrder.frete))}</span>
                <strong style={{ color: 'var(--red)' }}>Total: {formatCurrency(Number(detailOrder.total))}</strong>
              </div>

              {detailNotas.length > 0 && (
                <div
                  className="mono"
                  style={{
                    padding: '10px 12px',
                    borderRadius: 8,
                    border: '1px solid rgba(34, 197, 94, 0.35)',
                    background: 'rgba(34, 197, 94, 0.08)',
                    fontSize: '0.78rem',
                  }}
                >
                  <strong style={{ color: '#4ade80', display: 'block', marginBottom: 4 }}>
                    DOCUMENTO FISCAL EMITIDO ({detailNotas[0].modelo} Nº {detailNotas[0].numero} · {detailNotas[0].status})
                  </strong>
                  <span style={{ color: 'var(--gray)', wordBreak: 'break-all' }}>
                    Chave: {detailNotas[0].chaveAcesso} ({detailNotas[0].ambiente})
                  </span>
                </div>
              )}

              <div className="admin-modal-footer" style={{ paddingTop: 10 }}>
                {detailOrder.status !== 'CANCELADO' &&
                  detailOrder.status !== 'DEVOLVIDO' &&
                  !detailNotas.some((n) => n.status === 'AUTORIZADA' || n.status === 'PROCESSANDO') && (
                    <button
                      type="button"
                      className="btn btn-outline"
                      disabled={emittingNfe}
                      onClick={async () => {
                        setEmittingNfe(true)
                        try {
                          const nf = await adminFetch('/api/admin/notas-fiscais/emitir', {
                            method: 'POST',
                            body: { pedidoId: detailOrder.id, modelo: 'NFE' },
                          })
                          setDetailNotas((prev) => [nf, ...prev])
                          toast.success(`NF-e Nº ${nf.numero} emitida (${nf.ambiente})!`)
                        } catch (err) {
                          toast.error(err.message || 'Não foi possível emitir a NF-e')
                        } finally {
                          setEmittingNfe(false)
                        }
                      }}
                    >
                      <FaFileInvoice /> {emittingNfe ? 'Emitindo...' : 'Emitir NF-e (Modelo 55)'}
                    </button>
                  )}
                {detailOrder.status === 'DEVOLUCAO_SOLICITADA' && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => openReturnModal(detailOrder)}
                  >
                    <FaUndo /> Analisar Devolução
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => printPackingSlip(detailOrder)}
                >
                  <FaPrint /> Imprimir Romaneio / Separação
                </button>
                <button type="button" className="btn btn-primary" onClick={() => setDetailOrder(null)}>
                  Fechar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Análise de Devolução (7 dias / CDC) */}
      {returnOrder && (
        <div className="admin-modal-backdrop" onClick={() => !returnActionLoading && setReturnOrder(null)}>
          <div className="admin-modal panel" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h2>Analisar Devolução — Pedido #{String(returnOrder.id).padStart(4, '0')}</h2>
              <button
                type="button"
                className="admin-modal-close"
                disabled={Boolean(returnActionLoading)}
                onClick={() => setReturnOrder(null)}
              >
                <FaTimes />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, fontSize: '0.88rem' }}>
              <div>
                <strong style={{ color: 'var(--red)' }}>SOLICITAÇÃO DO CLIENTE</strong>
                <div style={{ marginTop: 4 }}>
                  <strong>{returnOrder.clienteNome}</strong> ({returnOrder.clienteEmail}) · Total:{' '}
                  <strong className="mono">{formatCurrency(Number(returnOrder.total))}</strong>
                </div>
                <div className="admin-subtext" style={{ marginTop: 2 }}>
                  Pagamento: {returnOrder.pagamento?.formaPagamento || '—'} ({returnOrder.pagamento?.statusPagamento || '—'}) ·
                  Solicitada em {formatDate(returnOrder.devolucaoSolicitadaEm)}
                </div>
              </div>

              <div
                style={{
                  background: 'rgba(245, 158, 11, 0.1)',
                  border: '1px solid rgba(245, 158, 11, 0.35)',
                  borderRadius: 8,
                  padding: '10px 12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                }}
              >
                <div>
                  <strong>Motivo informado:</strong> {returnOrder.motivoCancelamento || 'Não informado'}
                </div>
                {returnOrder.observacaoCancelamento && (
                  <div>
                    <strong>Observação:</strong> {returnOrder.observacaoCancelamento}
                  </div>
                )}
              </div>

              <div className="form-field">
                <label htmlFor="return-response">
                  Mensagem ao cliente (obrigatória ao recusar; opcional ao aprovar)
                </label>
                <textarea
                  id="return-response"
                  rows={3}
                  maxLength={500}
                  placeholder="Ex: Devolução aprovada. Seu estorno foi solicitado automaticamente via Mercado Pago..."
                  value={returnResponse}
                  onChange={(e) => setReturnResponse(e.target.value)}
                  disabled={Boolean(returnActionLoading)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 8,
                    border: '1px solid var(--line)',
                    background: 'var(--bg-soft, #141414)',
                    color: 'inherit',
                    resize: 'vertical',
                  }}
                />
              </div>

              <p className="admin-subtext" style={{ margin: 0, lineHeight: 1.45 }}>
                Ao <strong>Aprovar</strong>, o status muda para <strong>Devolvido</strong>, o estoque dos itens é
                reposto automaticamente, o estorno no Mercado Pago é acionado (se já pago) e o cliente recebe e-mail de
                confirmação. Ao <strong>Recusar</strong>, o pedido volta para <strong>Entregue</strong> com a sua
                justificativa.
              </p>

              <div className="admin-modal-footer">
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={Boolean(returnActionLoading)}
                  onClick={() => handleReturnDecision('recusar')}
                  style={{ borderColor: '#ef4444', color: '#f87171' }}
                >
                  <FaTimesCircle /> {returnActionLoading === 'recusar' ? 'Recusando...' : 'Recusar Devolução'}
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={Boolean(returnActionLoading)}
                  onClick={() => handleReturnDecision('aprovar')}
                >
                  <FaCheckCircle /> {returnActionLoading === 'aprovar' ? 'Aprovando...' : 'Aprovar Devolução e Estornar'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      <ChatModal
        open={Boolean(chatOrderId)}
        onClose={() => setChatOrderId(null)}
        contextoTipo="PEDIDO"
        contextoId={chatOrderId}
        perspective="EQUIPE"
      />
    </AdminLayout>
  )
}
