import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { FaCashRegister, FaHistory, FaClipboardList, FaPrint, FaReceipt } from 'react-icons/fa'
import AdminLayout from '../../components/AdminLayout'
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
  const [vendasPage, setVendasPage] = useState(0)
  const [vendasData, setVendasData] = useState({ content: [], totalElements: 0, totalPages: 0 })
  const [loadingVendas, setLoadingVendas] = useState(false)

  const [acaoFilter, setAcaoFilter] = useState('')
  const [busca, setBusca] = useState('')
  const [page, setPage] = useState(0)
  const [logsPage, setLogsPage] = useState({ content: [], totalElements: 0, totalPages: 0 })
  const [loadingLogs, setLoadingLogs] = useState(false)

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
        params: { canal: 'BALCAO', busca: vendasBusca, page: vendasPage, size: 15 },
      })
      setVendasData(res || { content: [], totalElements: 0, totalPages: 0 })
    } catch (err) {
      toast.error(err.message || 'Erro ao carregar vendas do balcão')
    } finally {
      setLoadingVendas(false)
    }
  }, [vendasBusca, vendasPage])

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

  return (
    <AdminLayout
      eyebrow="Operação Presencial & Compliance"
      title="Caixas & Auditoria PDV"
      subtitle="Acompanhe fechamentos de caixa, quebras/sobras de gaveta e o registro imutável de todos os eventos do PDV de Balcão."
      actions={
        <Link to="/pdv" className="btn btn-primary">
          <FaCashRegister /> Abrir PDV de Balcão
        </Link>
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
                            <button
                              type="button"
                              className="admin-icon-btn"
                              onClick={() =>
                                printPdvReceipt(
                                  {
                                    id: v.id,
                                    numeroCupom: v.numeroCupomFiscal || `PDV-${v.id}`,
                                    status: v.status,
                                    vendedorNome: v.vendedorNome,
                                    clienteNome: v.clienteNome,
                                    formaPagamento: v.pagamento?.formaPagamento,
                                    detalhesPagamento: v.detalhesPagamentoPdv,
                                    subtotal: v.subtotal,
                                    desconto: v.desconto,
                                    total: v.total,
                                    criadoEm: v.criadoEm,
                                    itens: v.itens,
                                  },
                                  { isReprint: true }
                                )
                              }
                            >
                              <FaPrint /> Cupom
                            </button>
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
                          <button
                            type="button"
                            className="admin-icon-btn"
                            onClick={() => printCashCloseReport(cx)}
                            title="Imprimir resumo do caixa"
                          >
                            <FaPrint /> Resumo
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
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
                          <td style={{ fontSize: '0.8rem', maxWidth: 420, whiteSpace: 'normal' }}>
                            {log.detalhes}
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
    </AdminLayout>
  )
}
