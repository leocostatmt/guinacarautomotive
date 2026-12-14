import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  FaCashRegister,
  FaHistory,
  FaClipboardList,
  FaPrint,
  FaReceipt,
  FaEye,
  FaTimes,
  FaUser,
  FaCreditCard,
  FaBoxOpen,
  FaExchangeAlt,
} from 'react-icons/fa'
import AdminLayout from '../../components/AdminLayout'
import AdminExportButtons from '../../components/AdminExportButtons'
import { adminFetch } from '../../services/adminApi'
import { formatCurrency } from '../../utils/formatCurrency'
import { printCashCloseReport, printPdvReceipt } from '../../utils/pdvReceipt'

const AUDIT_ACTIONS = [
  { value: '', label: 'Todas as ações' },
  { value: 'VENDA_FINALIZADA', label: 'Venda finalizada' },
  { value: 'DESCONTO_APLICADO', label: 'Desconto aplicado' },
  { value: 'VENDA_CANCELADA', label: 'Venda cancelada' },
  { value: 'TROCA_DEVOLUCAO', label: 'Troca / Devolução' },
  { value: 'ABERTURA_CAIXA', label: 'Abertura de caixa' },
  { value: 'FECHAMENTO_CAIXA', label: 'Fechamento de caixa' },
  { value: 'SANGRIA', label: 'Sangria' },
  { value: 'SUPRIMENTO', label: 'Suprimento' },
  { value: 'REIMPRESSAO_CUPOM', label: 'Reimpressão de cupom' },
  { value: 'AJUSTE_ESTOQUE', label: 'Ajuste de estoque (PDV)' },
  { value: 'PRODUTO_STATUS', label: 'Status produto (PDV)' },
  { value: 'ORCAMENTO_CRIADO', label: 'Orçamento criado' },
  { value: 'ORCAMENTO_CONVERTIDO', label: 'Orçamento convertido em venda' },
  { value: 'ORCAMENTO_CANCELADO', label: 'Orçamento cancelado' },
  { value: 'RETIRADA_ONLINE_ENTREGUE', label: 'Retirada online entregue' },
  { value: 'CLIENTE_CADASTRADO', label: 'Cliente cadastrado' },
]

function formatDate(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export default function AdminPdvAudit() {
  const [tab, setTab] = useState('VENDAS') // VENDAS | CAIXAS | AUDITORIA
  const [caixas, setCaixas] = useState([])
  const [loadingCaixas, setLoadingCaixas] = useState(true)

  const [vendasBusca, setVendasBusca] = useState('')
  const [vendasStatus, setVendasStatus] = useState('')
  const [vendasPage, setVendasPage] = useState(0)
  const [vendasData, setVendasData] = useState({ content: [], totalElements: 0, totalPages: 0 })
  const [loadingVendas, setLoadingVendas] = useState(false)

  const [acaoFilter, setAcaoFilter] = useState('')
  const [busca, setBusca] = useState('')
  const [page, setPage] = useState(0)
  const [logsPage, setLogsPage] = useState({ content: [], totalElements: 0, totalPages: 0 })
  const [loadingLogs, setLoadingLogs] = useState(false)

  // Modal Consulta Completa de Venda + Cupom
  const [saleDetail, setSaleDetail] = useState(null)
  const [loadingSaleDetail, setLoadingSaleDetail] = useState(false)

  // Modal Detalhes da Sessão de Caixa (Vendas & Movimentações do Turno)
  const [selectedCaixa, setSelectedCaixa] = useState(null)
  const [caixaVendas, setCaixaVendas] = useState([])
  const [loadingCaixaVendas, setLoadingCaixaVendas] = useState(false)

  const loadCaixas = useCallback(async () => {
    setLoadingCaixas(true)
    try {
      const res = await adminFetch('/api/pdv/caixa/historico')
      setCaixas(Array.isArray(res) ? res : [])
    } catch (err) {
      toast.error(err.message || 'Erro ao carregar caixas')
    } finally {
      setLoadingCaixas(false)
    }
  }, [])

  const loadLogs = useCallback(async () => {
    setLoadingLogs(true)
    try {
      const res = await adminFetch('/api/pdv/auditoria', {
        params: { acao: acaoFilter, busca, page, size: 25 },
      })
      setLogsPage(res || { content: [], totalElements: 0, totalPages: 0 })
    } catch (err) {
      toast.error(err.message || 'Erro ao carregar logs de auditoria')
    } finally {
      setLoadingLogs(false)
    }
  }, [acaoFilter, busca, page])

  const loadVendasBalcao = useCallback(async () => {
    setLoadingVendas(true)
    try {
      const res = await adminFetch('/api/admin/pedidos', {
        params: { canal: 'BALCAO', status: vendasStatus, busca: vendasBusca, page: vendasPage, size: 15 },
      })
      setVendasData(res || { content: [], totalElements: 0, totalPages: 0 })
    } catch (err) {
      toast.error(err.message || 'Erro ao carregar vendas do balcão')
    } finally {
      setLoadingVendas(false)
    }
  }, [vendasBusca, vendasStatus, vendasPage])

  useEffect(() => {
    if (tab !== 'VENDAS') return
    const timer = setTimeout(loadVendasBalcao, 200)
    return () => clearTimeout(timer)
  }, [tab, loadVendasBalcao])

  useEffect(() => {
    if (tab === 'CAIXAS') loadCaixas()
  }, [tab, loadCaixas])

  useEffect(() => {
    if (tab !== 'AUDITORIA') return
    const timer = setTimeout(loadLogs, 200)
    return () => clearTimeout(timer)
  }, [tab, loadLogs])

  const openSaleDetail = async (pedidoId) => {
    if (!pedidoId) return
    setLoadingSaleDetail(true)
    setSaleDetail(null)
    try {
      const data = await adminFetch(`/api/pdv/vendas/${pedidoId}`)
      setSaleDetail(data)
    } catch (err) {
      toast.error(err.message || 'Erro ao carregar detalhes da venda')
    } finally {
      setLoadingSaleDetail(false)
    }
  }

  const handlePrintCupomById = async (pedidoId) => {
    try {
      const data = await adminFetch(`/api/pdv/vendas/${pedidoId}`)
      printPdvReceipt(data, { isReprint: true })
    } catch (err) {
      toast.error(err.message || 'Erro ao abrir cupom da venda')
    }
  }

  const openCaixaVendasModal = async (cx) => {
    setSelectedCaixa(cx)
    setCaixaVendas([])
    setLoadingCaixaVendas(true)
    try {
      const list = await adminFetch(`/api/pdv/caixa/${cx.id}/vendas`)
      setCaixaVendas(Array.isArray(list) ? list : [])
    } catch (err) {
      toast.error(err.message || 'Erro ao carregar vendas da sessão de caixa')
    } finally {
      setLoadingCaixaVendas(false)
    }
  }

  return (
    <AdminLayout
      eyebrow="Operação Presencial & Compliance"
      title="Caixas & Auditoria PDV"
      subtitle="Consulte vendas, cupons, sessões de caixa, sangrias/suprimentos e todos os logs de auditoria do PDV de Balcão."
      actions={
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <AdminExportButtons modulo="orcamentos" excelLabel="Orçamentos (.xlsx)" showCsv={false} />
          <Link to="/pdv" className="btn btn-primary">
            <FaCashRegister /> Abrir PDV de Balcão
          </Link>
        </div>
      }
    >
      <div className="admin-tabs">
        <button
          type="button"
          className={`admin-tab ${tab === 'VENDAS' ? 'is-active' : ''}`}
          onClick={() => setTab('VENDAS')}
        >
          <FaReceipt /> Vendas do Balcão (PDV)
        </button>
        <button
          type="button"
          className={`admin-tab ${tab === 'CAIXAS' ? 'is-active' : ''}`}
          onClick={() => setTab('CAIXAS')}
        >
          <FaHistory /> Sessões de Caixa
        </button>
        <button
          type="button"
          className={`admin-tab ${tab === 'AUDITORIA' ? 'is-active' : ''}`}
          onClick={() => setTab('AUDITORIA')}
        >
          <FaClipboardList /> Logs de Auditoria &amp; Eventos
        </button>
      </div>

      {tab === 'VENDAS' && (
        <>
          <div className="admin-toolbar panel">
            <input
              className="admin-search-input"
              placeholder="Buscar venda do balcão por cupom (PDV-...), #id ou cliente..."
              value={vendasBusca}
              onChange={(e) => {
                setVendasBusca(e.target.value)
                setVendasPage(0)
              }}
            />
            <select
              className="admin-select"
              value={vendasStatus}
              onChange={(e) => {
                setVendasStatus(e.target.value)
                setVendasPage(0)
              }}
            >
              <option value="">Todos os status</option>
              <option value="ENTREGUE">Concluídas</option>
              <option value="CANCELADO">Canceladas</option>
              <option value="DEVOLVIDO">Devolvidas</option>
            </select>
            <AdminExportButtons modulo="vendas" params={{ canal: 'BALCAO' }} />
          </div>

          <div className="admin-card panel">
            {loadingVendas ? (
              <div className="skeleton" style={{ height: 220 }} />
            ) : vendasData.content.length === 0 ? (
              <p className="admin-subtext">Nenhuma venda de balcão registrada com os filtros atuais.</p>
            ) : (
              <>
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Cupom</th>
                        <th>Cliente</th>
                        <th>Operador</th>
                        <th>Pagamento</th>
                        <th>Total</th>
                        <th>Status</th>
                        <th>Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {vendasData.content.map((v) => (
                        <tr key={v.id}>
                          <td>
                            <strong className="mono">{v.numeroCupomFiscal || `#${String(v.id).padStart(4, '0')}`}</strong>
                            <span className="admin-subtext mono">{formatDate(v.criadoEm)}</span>
                          </td>
                          <td>
                            <strong>{v.clienteNome}</strong>
                            <span className="admin-subtext mono">{v.itens?.length || 0} item(ns)</span>
                          </td>
                          <td>{v.vendedorNome || 'Balcão'}</td>
                          <td className="mono" style={{ fontSize: '0.76rem' }}>
                            {v.detalhesPagamentoPdv || v.pagamento?.formaPagamento || '—'}
                          </td>
                          <td className="mono">
                            <strong style={{ color: '#4ade80' }}>{formatCurrency(Number(v.total))}</strong>
                            {Number(v.desconto) > 0 && (
                              <span className="admin-subtext">Desc: -{formatCurrency(Number(v.desconto))}</span>
                            )}
                          </td>
                          <td>
                            <span
                              className={`admin-badge ${
                                v.status === 'CANCELADO'
                                  ? 'admin-badge-red'
                                  : v.status === 'DEVOLVIDO'
                                    ? 'admin-badge-blue'
                                    : 'admin-badge-green'
                              }`}
                            >
                              {v.status}
                            </span>
                          </td>
                          <td>
                            <div className="admin-row-actions">
                              <button
                                type="button"
                                className="admin-icon-btn is-primary"
                                onClick={() => openSaleDetail(v.id)}
                                title="Consultar informações completas e cupom"
                              >
                                <FaEye /> Detalhes
                              </button>
                              <button
                                type="button"
                                className="admin-icon-btn"
                                onClick={() => handlePrintCupomById(v.id)}
                                title="Imprimir 2ª via do cupom térmico"
                              >
                                <FaPrint /> Cupom
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="admin-pagination">
                  <span className="mono">
                    Total: {vendasData.totalElements} venda(s) no balcão · Página {vendasPage + 1} de{' '}
                    {Math.max(1, vendasData.totalPages)}
                  </span>
                  <div className="admin-pagination-btns">
                    <button
                      type="button"
                      className="admin-icon-btn"
                      disabled={vendasPage === 0}
                      onClick={() => setVendasPage((p) => Math.max(0, p - 1))}
                    >
                      Anterior
                    </button>
                    <button
                      type="button"
                      className="admin-icon-btn"
                      disabled={vendasPage + 1 >= vendasData.totalPages}
                      onClick={() => setVendasPage((p) => p + 1)}
                    >
                      Próxima
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </>
      )}

      {tab === 'CAIXAS' && (
        <>
          <div className="admin-toolbar panel" style={{ justifyContent: 'space-between' }}>
            <span className="mono" style={{ fontSize: '0.8rem', color: 'var(--gray)' }}>
              Clique em <strong style={{ color: '#fff' }}>Ver Vendas</strong> para consultar todos os cupons e movimentações de uma sessão de caixa.
            </span>
            <AdminExportButtons modulo="caixas" />
          </div>

          <div className="admin-card panel">
            {loadingCaixas ? (
              <div className="skeleton" style={{ height: 220 }} />
            ) : caixas.length === 0 ? (
              <p className="admin-subtext">Nenhuma sessão de caixa registrada até o momento.</p>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Caixa</th>
                      <th>Operador</th>
                      <th>Vendas</th>
                      <th>Total Vendido</th>
                      <th>Gaveta (Esp. / Conf.)</th>
                      <th>Diferença</th>
                      <th>Status</th>
                      <th>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {caixas.map((cx) => {
                      const dif = cx.diferencaFechamento != null ? Number(cx.diferencaFechamento) : null
                      return (
                        <tr key={cx.id}>
                          <td>
                            <strong className="mono">#{cx.id}</strong>
                            <span className="admin-subtext mono">{formatDate(cx.abertoEm)}</span>
                          </td>
                          <td>
                            <strong>{cx.operadorNome}</strong>
                            <span className="admin-subtext mono">
                              {cx.fechadoEm ? `Fechado: ${formatDate(cx.fechadoEm)}` : 'Em andamento'}
                            </span>
                          </td>
                          <td className="mono">
                            {cx.quantidadeVendas} venda(s)
                            {cx.quantidadeCancelamentos > 0 && (
                              <span className="admin-subtext" style={{ color: '#f87171' }}>
                                {cx.quantidadeCancelamentos} canc.
                              </span>
                            )}
                          </td>
                          <td className="mono">
                            <strong style={{ color: '#4ade80' }}>
                              {formatCurrency(Number(cx.totalVendidoBruto))}
                            </strong>
                            <span className="admin-subtext">
                              Din: {formatCurrency(Number(cx.totalVendasDinheiro))} · PIX: {formatCurrency(Number(cx.totalVendasPix))}
                            </span>
                          </td>
                          <td className="mono">
                            <span>Esp: {formatCurrency(Number(cx.saldoEsperadoDinheiro))}</span>
                            <span className="admin-subtext">
                              Conf: {cx.saldoInformadoFechamento != null ? formatCurrency(Number(cx.saldoInformadoFechamento)) : '—'}
                            </span>
                          </td>
                          <td className="mono">
                            {dif === null ? (
                              '—'
                            ) : (
                              <strong style={{ color: dif === 0 ? '#4ade80' : dif > 0 ? '#60a5fa' : '#f87171' }}>
                                {dif === 0 ? 'Exato' : formatCurrency(dif)}
                              </strong>
                            )}
                          </td>
                          <td>
                            <span className={`admin-badge ${cx.status === 'ABERTO' ? 'admin-badge-green' : 'admin-badge-blue'}`}>
                              {cx.status}
                            </span>
                          </td>
                          <td>
                            <div className="admin-row-actions">
                              <button
                                type="button"
                                className="admin-icon-btn is-primary"
                                onClick={() => openCaixaVendasModal(cx)}
                                title="Consultar vendas e movimentações deste caixa"
                              >
                                <FaEye /> Ver Vendas
                              </button>
                              <button
                                type="button"
                                className="admin-icon-btn"
                                onClick={() => printCashCloseReport(cx)}
                                title="Imprimir resumo do caixa"
                              >
                                <FaPrint /> Resumo
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {tab === 'AUDITORIA' && (
        <>
          <div className="admin-toolbar panel">
            <input
              className="admin-search-input"
              placeholder="Buscar por operador, #pedido ou detalhes do evento..."
              value={busca}
              onChange={(e) => {
                setBusca(e.target.value)
                setPage(0)
              }}
            />
            <select
              className="admin-select"
              value={acaoFilter}
              onChange={(e) => {
                setAcaoFilter(e.target.value)
                setPage(0)
              }}
            >
              {AUDIT_ACTIONS.map((a) => (
                <option key={a.value} value={a.value}>{a.label}</option>
              ))}
            </select>
            <AdminExportButtons modulo="auditoria" />
          </div>

          <div className="admin-card panel">
            {loadingLogs ? (
              <div className="skeleton" style={{ height: 240 }} />
            ) : logsPage.content.length === 0 ? (
              <p className="admin-subtext">Nenhum evento de auditoria encontrado.</p>
            ) : (
              <>
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Data / Hora</th>
                        <th>Ação</th>
                        <th>Operador</th>
                        <th>Valor</th>
                        <th>Detalhes</th>
                        <th>Venda</th>
                      </tr>
                    </thead>
                    <tbody>
                      {logsPage.content.map((log) => (
                        <tr key={log.id}>
                          <td className="mono" style={{ whiteSpace: 'nowrap', fontSize: '0.76rem' }}>
                            {formatDate(log.criadoEm)}
                            {log.sessaoCaixaId && (
                              <span className="admin-subtext">Caixa #{log.sessaoCaixaId}</span>
                            )}
                          </td>
                          <td>
                            <span
                              className={`admin-badge ${
                                log.acao.includes('CANCEL') || log.acao === 'SANGRIA'
                                  ? 'admin-badge-red'
                                  : log.acao.includes('DESCONTO') || log.acao.includes('TROCA')
                                    ? 'admin-badge-amber'
                                    : 'admin-badge-blue'
                              }`}
                            >
                              {log.acao}
                            </span>
                          </td>
                          <td>
                            <strong>{log.operadorNome}</strong>
                            <span className="admin-subtext mono">{log.operadorRole}</span>
                          </td>
                          <td className="mono">
                            {log.valor != null ? formatCurrency(Number(log.valor)) : '—'}
                          </td>
                          <td style={{ fontSize: '0.8rem', maxWidth: 400, whiteSpace: 'normal' }}>
                            {log.detalhes}
                          </td>
                          <td>
                            {log.pedidoId ? (
                              <button
                                type="button"
                                className="admin-icon-btn"
                                onClick={() => openSaleDetail(log.pedidoId)}
                                title="Abrir venda e cupom"
                              >
                                <FaEye /> #{log.pedidoId}
                              </button>
                            ) : (
                              '—'
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="admin-pagination">
                  <span className="mono">
                    Total: {logsPage.totalElements} evento(s) · Página {page + 1} de{' '}
                    {Math.max(1, logsPage.totalPages)}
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
                      disabled={page + 1 >= logsPage.totalPages}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Próxima
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </>
      )}

      {/* ==================== MODAL SESSÃO DE CAIXA (#ID): VENDAS + MOVIMENTAÇÕES ==================== */}
      {selectedCaixa && (
        <div className="admin-modal-backdrop" onClick={() => setSelectedCaixa(null)}>
          <div className="admin-modal admin-modal-xl panel" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <div>
                <h2 style={{ margin: 0 }}>
                  Sessão de Caixa #{selectedCaixa.id} · {selectedCaixa.operadorNome}
                </h2>
                <span className="admin-subtext mono">
                  Aberto: {formatDate(selectedCaixa.abertoEm)}
                  {selectedCaixa.fechadoEm ? ` · Fechado: ${formatDate(selectedCaixa.fechadoEm)}` : ' · Em aberto'}
                </span>
              </div>
              <button type="button" className="admin-modal-close" onClick={() => setSelectedCaixa(null)}>
                <FaTimes />
              </button>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                gap: 10,
                marginBottom: 16,
              }}
            >
              <div className="admin-kpi-card panel" style={{ padding: '10px 12px' }}>
                <span className="admin-kpi-label">Fundo Inicial</span>
                <div className="mono" style={{ fontSize: '1.05rem', fontWeight: 700 }}>
                  {formatCurrency(Number(selectedCaixa.saldoInicial))}
                </div>
              </div>
              <div className="admin-kpi-card panel" style={{ padding: '10px 12px' }}>
                <span className="admin-kpi-label">Total Vendido</span>
                <div className="mono" style={{ fontSize: '1.05rem', fontWeight: 700, color: '#4ade80' }}>
                  {formatCurrency(Number(selectedCaixa.totalVendidoBruto))}
                </div>
                <span className="admin-subtext mono">{selectedCaixa.quantidadeVendas} venda(s)</span>
              </div>
              <div className="admin-kpi-card panel" style={{ padding: '10px 12px' }}>
                <span className="admin-kpi-label">Dinheiro / PIX / Cartão</span>
                <div className="mono" style={{ fontSize: '0.76rem', lineHeight: 1.5 }}>
                  Din: {formatCurrency(Number(selectedCaixa.totalVendasDinheiro))}<br />
                  PIX: {formatCurrency(Number(selectedCaixa.totalVendasPix))}<br />
                  Deb/Cred: {formatCurrency(Number(selectedCaixa.totalVendasDebito) + Number(selectedCaixa.totalVendasCredito))}
                </div>
              </div>
              <div className="admin-kpi-card panel" style={{ padding: '10px 12px' }}>
                <span className="admin-kpi-label">Gaveta (Esp. / Conf.)</span>
                <div className="mono" style={{ fontSize: '0.82rem', fontWeight: 700 }}>
                  Esp: {formatCurrency(Number(selectedCaixa.saldoEsperadoDinheiro))}
                </div>
                <span className="admin-subtext mono">
                  Conf: {selectedCaixa.saldoInformadoFechamento != null ? formatCurrency(Number(selectedCaixa.saldoInformadoFechamento)) : 'Em aberto'}
                </span>
              </div>
            </div>

            {selectedCaixa.movimentacoes?.length > 0 && (
              <div style={{ marginBottom: 16 }}>
                <h3 style={{ fontSize: '0.86rem', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <FaExchangeAlt style={{ color: 'var(--red)' }} /> Movimentações do Caixa ({selectedCaixa.movimentacoes.length})
                </h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 140, overflowY: 'auto' }}>
                  {selectedCaixa.movimentacoes.map((m) => (
                    <div
                      key={m.id}
                      className="mono"
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        padding: '7px 10px',
                        borderRadius: 6,
                        background: 'var(--surface-2)',
                        border: '1px solid var(--line)',
                        fontSize: '0.76rem',
                      }}
                    >
                      <span>
                        <strong style={{ color: m.tipo === 'SANGRIA' ? '#f87171' : '#4ade80' }}>{m.tipo}</strong>
                        {' · '}{m.motivo} ({formatDate(m.criadoEm)})
                      </span>
                      <strong>{formatCurrency(Number(m.valor))}</strong>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <h3 style={{ fontSize: '0.86rem', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
              <FaReceipt style={{ color: 'var(--red)' }} /> Vendas Registradas nesta Sessão
            </h3>
            {loadingCaixaVendas ? (
              <div className="skeleton" style={{ height: 150 }} />
            ) : caixaVendas.length === 0 ? (
              <p className="admin-subtext">Nenhuma venda registrada neste caixa.</p>
            ) : (
              <div className="admin-table-wrap" style={{ maxHeight: 280, overflowY: 'auto' }}>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Cupom</th>
                      <th>Cliente</th>
                      <th>Pagamento</th>
                      <th>Total</th>
                      <th>Status</th>
                      <th>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {caixaVendas.map((s) => (
                      <tr key={s.id}>
                        <td className="mono">
                          <strong>{s.numeroCupom}</strong>
                          <span className="admin-subtext">{formatDate(s.criadoEm)}</span>
                        </td>
                        <td>
                          <strong>{s.clienteNome}</strong>
                          <span className="admin-subtext">{s.itens?.length || 0} item(ns)</span>
                        </td>
                        <td className="mono" style={{ fontSize: '0.74rem' }}>
                          {s.detalhesPagamento || s.formaPagamento}
                        </td>
                        <td className="mono">
                          <strong style={{ color: '#4ade80' }}>{formatCurrency(Number(s.total))}</strong>
                        </td>
                        <td>
                          <span
                            className={`admin-badge ${
                              s.status === 'CANCELADO'
                                ? 'admin-badge-red'
                                : s.status === 'DEVOLVIDO'
                                  ? 'admin-badge-blue'
                                  : 'admin-badge-green'
                            }`}
                          >
                            {s.status}
                          </span>
                        </td>
                        <td>
                          <div className="admin-row-actions">
                            <button type="button" className="admin-icon-btn is-primary" onClick={() => openSaleDetail(s.id)}>
                              <FaEye /> Detalhes
                            </button>
                            <button type="button" className="admin-icon-btn" onClick={() => printPdvReceipt(s, { isReprint: true })}>
                              <FaPrint /> Cupom
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="admin-modal-footer">
              <button type="button" className="btn btn-outline" onClick={() => printCashCloseReport(selectedCaixa)}>
                <FaPrint /> Imprimir Resumo do Caixa
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setSelectedCaixa(null)}>
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL DETALHES DA VENDA PDV + PRÉVIA DO CUPOM ==================== */}
      {(loadingSaleDetail || saleDetail) && (
        <div
          className="admin-modal-backdrop"
          style={{ zIndex: 960 }}
          onClick={() => {
            setSaleDetail(null)
            setLoadingSaleDetail(false)
          }}
        >
          <div className="admin-modal admin-modal-xl panel" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <h2 style={{ margin: 0 }}>
                  {saleDetail ? `Venda ${saleDetail.numeroCupom}` : 'Carregando detalhes da venda...'}
                </h2>
                {saleDetail && (
                  <span
                    className={`admin-badge ${
                      saleDetail.status === 'CANCELADO'
                        ? 'admin-badge-red'
                        : saleDetail.status === 'DEVOLVIDO'
                          ? 'admin-badge-blue'
                          : 'admin-badge-green'
                    }`}
                  >
                    {saleDetail.status}
                  </span>
                )}
              </div>
              <button
                type="button"
                className="admin-modal-close"
                onClick={() => {
                  setSaleDetail(null)
                  setLoadingSaleDetail(false)
                }}
              >
                <FaTimes />
              </button>
            </div>

            {loadingSaleDetail ? (
              <div className="skeleton" style={{ height: 260 }} />
            ) : saleDetail ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div className="admin-order-detail-grid">
                  <div className="admin-detail-card">
                    <h4><FaUser style={{ color: 'var(--red)' }} /> Cliente &amp; Operador</h4>
                    <p>
                      <strong>Cliente:</strong> {saleDetail.clienteNome}<br />
                      <strong>CPF/CNPJ na nota:</strong> {saleDetail.cpfNota || 'Não informado'}<br />
                      <strong>Operador:</strong> {saleDetail.vendedorNome}<br />
                      <strong>Caixa:</strong> {saleDetail.sessaoCaixaId ? `#${saleDetail.sessaoCaixaId}` : '—'}<br />
                      <strong>Data/Hora:</strong> {formatDate(saleDetail.criadoEm)}
                    </p>
                  </div>
                  <div className="admin-detail-card">
                    <h4><FaCreditCard style={{ color: 'var(--red)' }} /> Pagamento &amp; Valores</h4>
                    <p>
                      <strong>Forma:</strong> {saleDetail.detalhesPagamento || saleDetail.formaPagamento || '—'}<br />
                      <strong>Subtotal:</strong> {formatCurrency(Number(saleDetail.subtotal))}<br />
                      <strong>Desconto:</strong> - {formatCurrency(Number(saleDetail.desconto || 0))}<br />
                      <strong>Total Pago:</strong> <strong style={{ color: '#4ade80' }}>{formatCurrency(Number(saleDetail.total))}</strong><br />
                      {saleDetail.valorRecebido != null && (
                        <>
                          <strong>Recebido:</strong> {formatCurrency(Number(saleDetail.valorRecebido))} ·{' '}
                          <strong>Troco:</strong> {formatCurrency(Number(saleDetail.troco || 0))}
                        </>
                      )}
                    </p>
                  </div>
                </div>

                {(saleDetail.observacao || saleDetail.motivoCancelamento) && (
                  <div
                    style={{
                      padding: '10px 14px',
                      borderRadius: 6,
                      border: `1px solid ${saleDetail.motivoCancelamento ? 'rgba(239,68,68,0.4)' : 'var(--line)'}`,
                      background: saleDetail.motivoCancelamento ? 'rgba(239,68,68,0.08)' : 'var(--surface-2)',
                      fontSize: '0.82rem',
                    }}
                  >
                    {saleDetail.observacao && <div><strong>Observação:</strong> {saleDetail.observacao}</div>}
                    {saleDetail.motivoCancelamento && (
                      <div style={{ color: '#fca5a5' }}>
                        <strong>Motivo Cancelamento / Devolução:</strong> {saleDetail.motivoCancelamento}
                        {saleDetail.canceladoEm ? ` (${formatDate(saleDetail.canceladoEm)})` : ''}
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <h4 style={{ fontSize: '0.82rem', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <FaBoxOpen style={{ color: 'var(--red)' }} /> Itens da Venda ({saleDetail.itens?.length || 0})
                  </h4>
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Peça</th>
                          <th>Qtd</th>
                          <th>Unitário</th>
                          <th>Desc. Item</th>
                          <th>Total Líquido</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(saleDetail.itens || []).map((it) => {
                          const bruto = Number(it.precoUnitario) * it.quantidade
                          const descIt = Number(it.descontoItem || 0)
                          const liq = Math.max(0, bruto - descIt)
                          return (
                            <tr key={it.id}>
                              <td>
                                <strong>{it.nome}</strong>
                                <span className="admin-subtext mono">{it.produtoSlug}</span>
                              </td>
                              <td className="mono">{it.quantidade}x</td>
                              <td className="mono">{formatCurrency(Number(it.precoUnitario))}</td>
                              <td className="mono" style={{ color: descIt > 0 ? '#4ade80' : 'var(--gray)' }}>
                                {descIt > 0 ? `- ${formatCurrency(descIt)}` : '—'}
                              </td>
                              <td className="mono"><strong>{formatCurrency(liq)}</strong></td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Espelho Visual do Cupom 80mm na tela */}
                <div
                  className="mono"
                  style={{
                    background: '#fafafa',
                    color: '#111',
                    padding: '14px 16px',
                    borderRadius: 6,
                    fontSize: '0.75rem',
                    lineHeight: 1.45,
                    maxWidth: 360,
                    margin: '0 auto',
                    width: '100%',
                    border: '1px dashed #999',
                  }}
                >
                  <div style={{ textAlign: 'center', fontWeight: 700, borderBottom: '1px dashed #333', paddingBottom: 6, marginBottom: 6 }}>
                    GUINACAR AUTOPEÇAS — ESPELHO DO CUPOM<br />
                    {saleDetail.numeroCupom} · {formatDate(saleDetail.criadoEm)}
                  </div>
                  {(saleDetail.itens || []).map((it, i) => {
                    const bruto = Number(it.precoUnitario) * it.quantidade
                    const descIt = Number(it.descontoItem || 0)
                    return (
                      <div key={it.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                        <span>{String(i + 1).padStart(2, '0')} {it.nome} ({it.quantidade}x)</span>
                        <strong>{formatCurrency(Math.max(0, bruto - descIt))}</strong>
                      </div>
                    )
                  })}
                  <div style={{ borderTop: '1px dashed #333', marginTop: 6, paddingTop: 6, display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                    <span>TOTAL</span>
                    <span>{formatCurrency(Number(saleDetail.total))}</span>
                  </div>
                </div>

                <div className="admin-modal-footer">
                  <button type="button" className="btn btn-outline" onClick={() => setSaleDetail(null)}>
                    Fechar
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => printPdvReceipt(saleDetail, { isReprint: true })}
                  >
                    <FaPrint /> Imprimir / Abrir 2ª Via 80mm
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
