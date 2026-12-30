import { useState, useEffect, useCallback, useRef, Fragment } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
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
  FaUserTie,
  FaCreditCard,
  FaBoxOpen,
  FaExchangeAlt,
  FaChartBar,
  FaClock,
  FaFileInvoice,
  FaSyncAlt,
  FaExternalLinkAlt,
  FaFilter,
  FaCheckCircle,
  FaExclamationTriangle,
  FaLock,
  FaChevronDown,
  FaChevronUp,
} from 'react-icons/fa'
import AdminLayout from '../../components/AdminLayout'
import AdminExportButtons from '../../components/AdminExportButtons'
import { AnimatedSwitchPanel } from '../../components/MotionPrimitives'
import { adminFetch } from '../../services/adminApi'
import { formatCurrency } from '../../utils/formatCurrency'
import { printCashCloseReport, printPdvReceipt, printReducaoZReport } from '../../utils/pdvReceipt'

const AUDIT_ACTIONS = [
  { value: '', label: 'Todas as ações' },
  { value: 'ABERTURA_DIA_PDV', label: 'Abertura do Dia PDV' },
  { value: 'ENTRADA_OPERADOR', label: 'Entrada de Operador' },
  { value: 'ABERTURA_CAIXA', label: 'Abertura de caixa' },
  { value: 'VENDA_FINALIZADA', label: 'Venda finalizada' },
  { value: 'DESCONTO_APLICADO', label: 'Desconto aplicado' },
  { value: 'VENDA_CANCELADA', label: 'Venda cancelada' },
  { value: 'TROCA_DEVOLUCAO', label: 'Troca / Devolução' },
  { value: 'SANGRIA', label: 'Sangria' },
  { value: 'SUPRIMENTO', label: 'Suprimento' },
  { value: 'FECHAMENTO_CAIXA', label: 'Fechamento de caixa' },
  { value: 'SAIDA_OPERADOR', label: 'Saída de Operador' },
  { value: 'TROCA_TURNO', label: 'Troca de Turno' },
  { value: 'REDUCAO_DIA_PDV', label: 'Redução Z do Dia' },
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

function formatTimeOnly(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

function formatDateOnly(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const VALID_PDV_TABS = new Set(['CONSISTENCIA', 'RESUMO', 'OPERADORES', 'VENDAS', 'CAIXAS', 'AUDITORIA'])

function toIsoDate(d) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function isoDaysAgo(days) {
  const d = new Date()
  d.setDate(d.getDate() - days)
  return toIsoDate(d)
}

function isoStartOfMonth() {
  const now = new Date()
  return toIsoDate(new Date(now.getFullYear(), now.getMonth(), 1))
}

function isValidIsoDate(val) {
  if (!val || !ISO_DATE_RE.test(val)) return false
  const [y, m, d] = val.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d
}

function labelFormaPagamento(code) {
  switch (code) {
    case 'DINHEIRO': return 'Dinheiro'
    case 'PIX': return 'PIX'
    case 'CARTAO_DEBITO': return 'Cartão Débito'
    case 'CARTAO_CREDITO': return 'Cartão Crédito'
    default: return code || '—'
  }
}

function labelTerminal(code) {
  if (code === 'PDV-02') return 'PDV 2'
  if (code === 'TODOS') return 'Todos os PDVs'
  return 'PDV 1'
}

export default function AdminPdvAudit() {
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = (searchParams.get('tab') || '').toUpperCase()
  const hojeIso = toIsoDate(new Date())
  const ontemIso = isoDaysAgo(1)
  const seteDiasIso = isoDaysAgo(6)
  const inicioMesIso = isoStartOfMonth()

  const [tab, setTabState] = useState(() => (VALID_PDV_TABS.has(tabParam) ? tabParam : 'CONSISTENCIA'))

  useEffect(() => {
    if (VALID_PDV_TABS.has(tabParam) && tabParam !== tab) {
      setTabState(tabParam)
    }
  }, [tabParam, tab])

  const setTab = useCallback(
    (nextTab) => {
      if (!VALID_PDV_TABS.has(nextTab)) return
      setTabState(nextTab)
      const next = new URLSearchParams(searchParams)
      next.set('tab', nextTab)
      setSearchParams(next, { replace: true })
    },
    [searchParams, setSearchParams]
  )

  // Controles anti-corrida (evita resposta lenta antiga sobrescrever filtro mais recente)
  const consistenciaReqRef = useRef(0)
  const resumoReqRef = useRef(0)
  const vendasReqRef = useRef(0)
  const caixasReqRef = useRef(0)
  const logsReqRef = useRef(0)

  // Log de Vendas & Consistência por Data & Terminal (Rotina Diária PDV 1 / PDV 2)
  const [consistenciaData, setConsistenciaData] = useState(hojeIso)
  const [consistenciaTerminal, setConsistenciaTerminal] = useState('TODOS') // TODOS | PDV-01 | PDV-02
  const [consistencia, setConsistencia] = useState(null)
  const [loadingConsistencia, setLoadingConsistencia] = useState(true)
  const [consistenciaAcaoFiltro, setConsistenciaAcaoFiltro] = useState('')
  const [executandoReducao, setExecutandoReducao] = useState(false)

  // Filtros do Resumo do Dia & Relatórios PDV
  const [dataInicio, setDataInicio] = useState(hojeIso)
  const [dataFim, setDataFim] = useState(hojeIso)
  const [resumoTerminal, setResumoTerminal] = useState('TODOS') // TODOS | PDV-01 | PDV-02
  const [operadorFiltro, setOperadorFiltro] = useState('')
  const [resumoBusca, setResumoBusca] = useState('')
  const [resumoDiario, setResumoDiario] = useState(null)
  const [loadingResumo, setLoadingResumo] = useState(true)
  const [expandedSales, setExpandedSales] = useState({}) // { [pedidoId]: true }

  // Filtros de Sessões de Caixa
  const [caixasTerminal, setCaixasTerminal] = useState('TODOS')
  const [caixasStatus, setCaixasStatus] = useState('')
  const [caixasInicio, setCaixasInicio] = useState('')
  const [caixasFim, setCaixasFim] = useState('')
  const [caixas, setCaixas] = useState([])
  const [loadingCaixas, setLoadingCaixas] = useState(true)

  // Filtros de Histórico de Vendas Balcão
  const [vendasBusca, setVendasBusca] = useState('')
  const [vendasStatus, setVendasStatus] = useState('')
  const [vendasTerminal, setVendasTerminal] = useState('TODOS')
  const [vendasInicio, setVendasInicio] = useState('')
  const [vendasFim, setVendasFim] = useState('')
  const [vendasPage, setVendasPage] = useState(0)
  const [vendasData, setVendasData] = useState({ content: [], totalElements: 0, totalPages: 0 })
  const [loadingVendas, setLoadingVendas] = useState(false)

  // Filtros de Logs de Auditoria
  const [acaoFilter, setAcaoFilter] = useState('')
  const [logsTerminal, setLogsTerminal] = useState('TODOS')
  const [logsInicio, setLogsInicio] = useState('')
  const [logsFim, setLogsFim] = useState('')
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

  const loadConsistenciaDia = useCallback(async () => {
    if (!isValidIsoDate(consistenciaData)) return
    const reqId = ++consistenciaReqRef.current
    setLoadingConsistencia(true)
    try {
      const res = await adminFetch('/api/pdv/rotina/consistencia', {
        params: { data: consistenciaData, terminal: consistenciaTerminal },
      })
      if (reqId === consistenciaReqRef.current) {
        setConsistencia(res)
      }
    } catch (err) {
      if (reqId === consistenciaReqRef.current) {
        toast.error(err.message || 'Erro ao carregar log de vendas e consistência do dia')
      }
    } finally {
      if (reqId === consistenciaReqRef.current) {
        setLoadingConsistencia(false)
      }
    }
  }, [consistenciaData, consistenciaTerminal])

  const handleAdminExecutarReducaoZ = async (dataAlvo, terminalCodigo = 'PDV-01') => {
    const term = terminalCodigo === 'PDV-02' ? 'PDV-02' : 'PDV-01'
    const labelData = String(dataAlvo).split('-').reverse().join('/')
    const termLabel = labelTerminal(term)
    if (
      !window.confirm(
        `Executar a Redução Z definitiva do ${termLabel} na data ${labelData}? Certifique-se de que o operador fechou o caixa neste terminal.`
      )
    ) {
      return
    }
    setExecutandoReducao(true)
    try {
      const dia = await adminFetch('/api/pdv/rotina/reduzir-dia', {
        method: 'POST',
        body: {
          data: dataAlvo,
          terminalCodigo: term,
          observacao: `Redução Z (${termLabel}) executada pela Central Admin`,
        },
      })
      toast.success(`Redução Z ${dia.codigoReducao} (${termLabel}) executada com sucesso!`)
      printReducaoZReport(dia)
      loadConsistenciaDia()
    } catch (err) {
      toast.error(err.message || 'Erro ao executar Redução Z')
    } finally {
      setExecutandoReducao(false)
    }
  }

  const loadResumoDiario = useCallback(async () => {
    if (!isValidIsoDate(dataInicio) || !isValidIsoDate(dataFim)) return
    const reqId = ++resumoReqRef.current
    setLoadingResumo(true)
    const ini = dataInicio <= dataFim ? dataInicio : dataFim
    const fim = dataInicio <= dataFim ? dataFim : dataInicio
    try {
      const res = await adminFetch('/api/pdv/relatorio-diario', {
        params: {
          dataInicio: ini,
          dataFim: fim,
          terminal: resumoTerminal,
          operadorId: operadorFiltro || undefined,
          busca: resumoBusca.trim() || undefined,
        },
      })
      if (reqId === resumoReqRef.current) {
        setResumoDiario(res)
      }
    } catch (err) {
      if (reqId === resumoReqRef.current) {
        toast.error(err.message || 'Erro ao carregar resumo diário dos PDVs')
      }
    } finally {
      if (reqId === resumoReqRef.current) {
        setLoadingResumo(false)
      }
    }
  }, [dataInicio, dataFim, resumoTerminal, operadorFiltro, resumoBusca])

  const toggleExpandSale = (pedidoId) => {
    setExpandedSales((prev) => ({ ...prev, [pedidoId]: !prev[pedidoId] }))
  }

  const toggleExpandAllSales = () => {
    const vendas = resumoDiario?.vendas || []
    if (vendas.length === 0) return
    const allOpen = vendas.every((v) => expandedSales[v.pedidoId])
    if (allOpen) {
      setExpandedSales({})
    } else {
      const next = {}
      vendas.forEach((v) => { next[v.pedidoId] = true })
      setExpandedSales(next)
    }
  }

  const applyDatePreset = (preset) => {
    const now = new Date()
    if (preset === 'HOJE') {
      const d = toIsoDate(now)
      setDataInicio(d)
      setDataFim(d)
    } else if (preset === 'ONTEM') {
      const y = new Date(now)
      y.setDate(y.getDate() - 1)
      const d = toIsoDate(y)
      setDataInicio(d)
      setDataFim(d)
    } else if (preset === '7DIAS') {
      const start = new Date(now)
      start.setDate(start.getDate() - 6)
      setDataInicio(toIsoDate(start))
      setDataFim(toIsoDate(now))
    } else if (preset === 'MES') {
      const start = new Date(now.getFullYear(), now.getMonth(), 1)
      setDataInicio(toIsoDate(start))
      setDataFim(toIsoDate(now))
    }
  }

  const loadCaixas = useCallback(async () => {
    if ((caixasInicio && !isValidIsoDate(caixasInicio)) || (caixasFim && !isValidIsoDate(caixasFim))) return
    const reqId = ++caixasReqRef.current
    setLoadingCaixas(true)
    try {
      const res = await adminFetch('/api/pdv/caixa/historico', {
        params: {
          terminal: caixasTerminal,
          status: caixasStatus || undefined,
          dataInicio: caixasInicio || undefined,
          dataFim: caixasFim || undefined,
        },
      })
      if (reqId === caixasReqRef.current) {
        setCaixas(Array.isArray(res) ? res : [])
      }
    } catch (err) {
      if (reqId === caixasReqRef.current) {
        toast.error(err.message || 'Erro ao carregar caixas')
      }
    } finally {
      if (reqId === caixasReqRef.current) {
        setLoadingCaixas(false)
      }
    }
  }, [caixasTerminal, caixasStatus, caixasInicio, caixasFim])

  const loadLogs = useCallback(async () => {
    if ((logsInicio && !isValidIsoDate(logsInicio)) || (logsFim && !isValidIsoDate(logsFim))) return
    const reqId = ++logsReqRef.current
    setLoadingLogs(true)
    try {
      const res = await adminFetch('/api/pdv/auditoria', {
        params: {
          acao: acaoFilter || undefined,
          terminal: logsTerminal,
          dataInicio: logsInicio || undefined,
          dataFim: logsFim || undefined,
          busca: busca.trim() || undefined,
          page,
          size: 25,
        },
      })
      if (reqId === logsReqRef.current) {
        setLogsPage(res || { content: [], totalElements: 0, totalPages: 0 })
      }
    } catch (err) {
      if (reqId === logsReqRef.current) {
        toast.error(err.message || 'Erro ao carregar logs de auditoria')
      }
    } finally {
      if (reqId === logsReqRef.current) {
        setLoadingLogs(false)
      }
    }
  }, [acaoFilter, logsTerminal, logsInicio, logsFim, busca, page])

  const loadVendasBalcao = useCallback(async () => {
    if ((vendasInicio && !isValidIsoDate(vendasInicio)) || (vendasFim && !isValidIsoDate(vendasFim))) return
    const reqId = ++vendasReqRef.current
    setLoadingVendas(true)
    try {
      const res = await adminFetch('/api/admin/pedidos', {
        params: {
          canal: 'BALCAO',
          terminal: vendasTerminal,
          dataInicio: vendasInicio || undefined,
          dataFim: vendasFim || undefined,
          status: vendasStatus || undefined,
          busca: vendasBusca.trim() || undefined,
          page: vendasPage,
          size: 15,
        },
      })
      if (reqId === vendasReqRef.current) {
        setVendasData(res || { content: [], totalElements: 0, totalPages: 0 })
      }
    } catch (err) {
      if (reqId === vendasReqRef.current) {
        toast.error(err.message || 'Erro ao carregar vendas do balcão')
      }
    } finally {
      if (reqId === vendasReqRef.current) {
        setLoadingVendas(false)
      }
    }
  }, [vendasBusca, vendasStatus, vendasTerminal, vendasInicio, vendasFim, vendasPage])

  useEffect(() => {
    if (tab !== 'CONSISTENCIA') return
    loadConsistenciaDia()
  }, [tab, loadConsistenciaDia])

  useEffect(() => {
    if (tab !== 'RESUMO' && tab !== 'OPERADORES') return
    const timer = setTimeout(loadResumoDiario, 180)
    return () => clearTimeout(timer)
  }, [tab, loadResumoDiario])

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
      eyebrow="Operação Presencial & Relatórios PDV"
      title="Resumo & Gestão PDV"
      subtitle="Central unificada dos PDVs das lojas: resumo do dia, horários das vendas, cupons, notas fiscais, desempenho por operador, sessões de caixa e auditoria."
      actions={
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <AdminExportButtons
            modulo="resumo-pdv"
            params={{
              inicio: isValidIsoDate(dataInicio) ? dataInicio : hojeIso,
              fim: isValidIsoDate(dataFim) ? dataFim : hojeIso,
              terminal: resumoTerminal,
            }}
            excelLabel="Resumo PDV (.xlsx)"
            csvLabel="CSV"
          />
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
          className={`admin-tab ${tab === 'CONSISTENCIA' ? 'is-active' : ''}`}
          onClick={() => setTab('CONSISTENCIA')}
        >
          <FaCheckCircle /> Consistência
        </button>
        <button
          type="button"
          className={`admin-tab ${tab === 'RESUMO' ? 'is-active' : ''}`}
          onClick={() => setTab('RESUMO')}
        >
          <FaChartBar /> Resumo do Dia
        </button>
        <button
          type="button"
          className={`admin-tab ${tab === 'OPERADORES' ? 'is-active' : ''}`}
          onClick={() => setTab('OPERADORES')}
        >
          <FaUserTie /> Operadores
        </button>
        <button
          type="button"
          className={`admin-tab ${tab === 'VENDAS' ? 'is-active' : ''}`}
          onClick={() => setTab('VENDAS')}
        >
          <FaReceipt /> Vendas
        </button>
        <button
          type="button"
          className={`admin-tab ${tab === 'CAIXAS' ? 'is-active' : ''}`}
          onClick={() => setTab('CAIXAS')}
        >
          <FaHistory /> Caixas
        </button>
        <button
          type="button"
          className={`admin-tab ${tab === 'AUDITORIA' ? 'is-active' : ''}`}
          onClick={() => setTab('AUDITORIA')}
        >
          <FaClipboardList /> Auditoria
        </button>
      </div>

      {/* ==================== ABA 0: LOG DE VENDAS, ROTINA DIÁRIA & CONSISTÊNCIA POR DATA ==================== */}
      <AnimatedSwitchPanel activeKey={tab}>
      {tab === 'CONSISTENCIA' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div className="admin-toolbar panel" style={{ justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
              <div className="admin-filter-group">
                <button
                  type="button"
                  className={`admin-icon-btn ${consistenciaData === hojeIso ? 'is-primary' : ''}`}
                  onClick={() => setConsistenciaData(hojeIso)}
                >
                  Hoje
                </button>
                <button
                  type="button"
                  className={`admin-icon-btn ${consistenciaData === ontemIso ? 'is-primary' : ''}`}
                  onClick={() => setConsistenciaData(ontemIso)}
                >
                  Ontem
                </button>
                <input
                  type="date"
                  className="admin-select mono"
                  value={consistenciaData}
                  max={hojeIso}
                  onChange={(e) => setConsistenciaData(e.target.value)}
                />
              </div>

              <div className="admin-filter-group">
                {[
                  { code: 'TODOS', label: 'Todos PDVs' },
                  { code: 'PDV-01', label: 'PDV 1' },
                  { code: 'PDV-02', label: 'PDV 2' },
                ].map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    className={`admin-icon-btn ${consistenciaTerminal === opt.code ? 'is-primary' : ''}`}
                    onClick={() => setConsistenciaTerminal(opt.code)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <button type="button" className="admin-icon-btn" onClick={loadConsistenciaDia}>
                <FaSyncAlt /> Atualizar
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {consistenciaTerminal !== 'TODOS' && consistencia?.diaOperacional?.status === 'ABERTO' && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={executandoReducao || consistencia.diaOperacional.caixasAbertosNoDia > 0}
                  onClick={() => handleAdminExecutarReducaoZ(consistenciaData, consistenciaTerminal)}
                  title={
                    consistencia.diaOperacional.caixasAbertosNoDia > 0
                      ? 'Feche o turno aberto antes da Redução Z'
                      : `Executar Redução Z do ${labelTerminal(consistenciaTerminal)}`
                  }
                >
                  <FaLock />{' '}
                  {executandoReducao ? 'Reduzindo...' : `Executar Redução Z (${labelTerminal(consistenciaTerminal)})`}
                </button>
              )}
              {consistenciaTerminal !== 'TODOS' && consistencia?.diaOperacional?.status === 'REDUZIDO' && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => printReducaoZReport(consistencia.diaOperacional)}
                >
                  <FaPrint /> Imprimir Redução Z ({consistencia.diaOperacional.codigoReducao})
                </button>
              )}
            </div>
          </div>

          {loadingConsistencia && !consistencia ? (
            <div className="skeleton" style={{ height: 320 }} />
          ) : consistencia ? (
            <>
              {/* Cards de Status por Terminal (PDV 1 e PDV 2) na Data */}
              {Array.isArray(consistencia.terminaisResumo) && consistencia.terminaisResumo.length > 0 && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: 14 }}>
                  {consistencia.terminaisResumo.map((term) => {
                    const isSelected = consistenciaTerminal === term.terminalCodigo
                    return (
                      <div
                        key={term.terminalCodigo}
                        className="panel"
                        style={{
                          padding: '14px 16px',
                          borderColor: isSelected
                            ? term.terminalCodigo === 'PDV-02'
                              ? 'rgba(59, 130, 246, 0.7)'
                              : 'rgba(224, 18, 42, 0.7)'
                            : 'var(--line)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 8,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span
                              className={`admin-badge ${term.terminalCodigo === 'PDV-02' ? 'admin-badge-blue' : 'admin-badge-red'}`}
                            >
                              {term.terminalNome}
                            </span>
                            <span
                              className={`admin-badge ${
                                term.diaStatus === 'REDUZIDO'
                                  ? 'admin-badge-blue'
                                  : term.diaStatus === 'ABERTO'
                                    ? 'admin-badge-green'
                                    : 'admin-badge-amber'
                              }`}
                            >
                              {term.diaStatus === 'NAO_ABERTO' ? 'NÃO ABERTO' : term.diaStatus}
                            </span>
                          </div>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button
                              type="button"
                              className="admin-icon-btn"
                              onClick={() => setConsistenciaTerminal(isSelected ? 'TODOS' : term.terminalCodigo)}
                            >
                              {isSelected ? 'Ver Todos' : 'Filtrar'}
                            </button>
                            {term.diaStatus === 'ABERTO' && (
                              <button
                                type="button"
                                className="admin-icon-btn is-primary"
                                disabled={executandoReducao || term.caixaAberto}
                                onClick={() => handleAdminExecutarReducaoZ(consistenciaData, term.terminalCodigo)}
                                title={term.caixaAberto ? 'Operador ainda em turno neste terminal' : `Executar Redução Z do ${term.terminalNome}`}
                              >
                                <FaLock /> Reduzir Z
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="mono" style={{ fontSize: '0.74rem', color: 'var(--gray)', lineHeight: 1.55 }}>
                          <div>
                            Operação:{' '}
                            {term.caixaAberto ? (
                              <strong style={{ color: '#fbbf24' }}>Em turno — {term.operadorAtualNome} (Caixa #{term.sessaoAbertaId})</strong>
                            ) : term.diaStatus === 'REDUZIDO' ? (
                              <strong style={{ color: '#60a5fa' }}>Encerrado ({term.codigoReducao})</strong>
                            ) : (
                              <strong style={{ color: '#e4e4e7' }}>Sem operador aberto</strong>
                            )}
                          </div>
                          <div>
                            Turnos: <strong style={{ color: '#fff' }}>{term.turnosRealizadosHoje}</strong> · Vendas:{' '}
                            <strong style={{ color: '#fff' }}>{term.vendasHoje}</strong> · Total:{' '}
                            <strong style={{ color: '#4ade80' }}>{formatCurrency(Number(term.totalVendidoHoje || 0))}</strong>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              {/* Stepper da Rotina Oficial do Dia */}
              <div
                className="panel mono"
                style={{
                  padding: '14px 18px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 12,
                  borderColor:
                    consistencia.statusGeralConsistencia === 'DIVERGENCIA'
                      ? 'rgba(239, 68, 68, 0.5)'
                      : consistencia.statusGeralConsistencia === 'ATENCAO'
                        ? 'rgba(245, 158, 11, 0.45)'
                        : 'rgba(34, 197, 94, 0.45)',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <strong style={{ fontSize: '0.88rem', color: '#fff' }}>
                    Rotina {labelTerminal(consistenciaTerminal)} — {String(consistencia.data).split('-').reverse().join('/')}
                  </strong>
                  <div style={{ fontSize: '0.74rem', color: 'var(--gray)' }}>
                    1. Abertura:{' '}
                    <strong style={{ color: consistencia.diaOperacional?.abertoEm ? '#4ade80' : '#fbbf24' }}>
                      {consistencia.diaOperacional?.abertoEm
                        ? `${formatTimeOnly(consistencia.diaOperacional.abertoEm)} (${consistencia.diaOperacional.abertoPorNome})`
                        : 'Não aberto'}
                    </strong>
                    {' · '}2. Turnos:{' '}
                    <strong style={{ color: '#fff' }}>
                      {consistencia.turnosOperadores?.length || 0} operador(es) ({consistencia.diaOperacional?.caixasAbertosNoDia || 0} aberto / {consistencia.diaOperacional?.caixasFechadosNoDia || 0} fechado)
                    </strong>
                    {' · '}3. Redução Z:{' '}
                    <strong style={{ color: consistencia.diaOperacional?.status === 'REDUZIDO' ? '#4ade80' : '#fbbf24' }}>
                      {consistencia.diaOperacional?.status === 'REDUZIDO'
                        ? `${consistencia.diaOperacional.codigoReducao} às ${formatTimeOnly(consistencia.diaOperacional.reduzidoEm)}`
                        : 'Pendente'}
                    </strong>
                  </div>
                </div>
                <span
                  className={`admin-badge ${
                    consistencia.statusGeralConsistencia === 'DIVERGENCIA'
                      ? 'admin-badge-red'
                      : consistencia.statusGeralConsistencia === 'ATENCAO'
                        ? 'admin-badge-amber'
                        : 'admin-badge-green'
                  }`}
                >
                  {consistencia.statusGeralConsistencia === 'CONSISTENTE'
                    ? `✓ 100% CONSISTENTE (${consistencia.totalOk}/7)`
                    : consistencia.statusGeralConsistencia === 'ATENCAO'
                      ? `⚠ ${consistencia.totalAlertas} PONTO(S) DE ATENÇÃO`
                      : `✕ ${consistencia.totalDivergencias} DIVERGÊNCIA(S)`}
                </span>
              </div>

              {/* TABELA 1: CONSISTÊNCIAS AUTOMÁTICAS DE VENDAS DO PDV */}
              <div className="admin-card panel">
                <div className="admin-card-head">
                  <h2>
                    <FaCheckCircle style={{ color: '#4ade80' }} /> Consistências de Vendas do PDV —{' '}
                    {String(consistencia.data).split('-').reverse().join('/')}
                  </h2>
                </div>
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Verificação de Consistência</th>
                        <th>Base / Esperado</th>
                        <th>Registrado</th>
                        <th>Diferença / Pendência</th>
                        <th>Status</th>
                        <th>Detalhamento</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(consistencia.consistencias || []).map((c) => (
                        <tr key={c.codigo}>
                          <td><strong>{c.titulo}</strong></td>
                          <td className="mono">{c.valorEsperado}</td>
                          <td className="mono"><strong>{c.valorRegistrado}</strong></td>
                          <td className="mono"><strong>{c.diferenca}</strong></td>
                          <td>
                            <span
                              className={`admin-badge ${
                                c.status === 'OK'
                                  ? 'admin-badge-green'
                                  : c.status === 'ATENCAO'
                                    ? 'admin-badge-amber'
                                    : 'admin-badge-red'
                              }`}
                            >
                              {c.status}
                            </span>
                          </td>
                          <td style={{ fontSize: '0.78rem', whiteSpace: 'normal', maxWidth: 340 }}>
                            {c.detalhes}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* TABELA 2: ENTRADA & SAÍDA DE OPERADORES NO DIA */}
              <div className="admin-card panel">
                <div className="admin-card-head">
                  <h2>
                    <FaUserTie /> Entrada &amp; Saída de Operadores no Dia ({consistencia.turnosOperadores?.length || 0})
                  </h2>
                </div>
                {!consistencia.turnosOperadores || consistencia.turnosOperadores.length === 0 ? (
                  <p className="admin-subtext">Nenhuma entrada de operador registrada nesta data.</p>
                ) : (
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>PDV</th>
                          <th>Caixa #</th>
                          <th>Operador</th>
                          <th>Entrada</th>
                          <th>Saída / Fechamento</th>
                          <th>Vendas / Canc.</th>
                          <th>Total Vendido</th>
                          <th>Gaveta (Ini / Esp / Conf)</th>
                          <th>Diferença</th>
                          <th>Status / Saída</th>
                        </tr>
                      </thead>
                      <tbody>
                        {consistencia.turnosOperadores.map((t) => {
                          const dif = t.diferencaFechamento != null ? Number(t.diferencaFechamento) : null
                          return (
                            <tr key={t.sessaoCaixaId}>
                              <td>
                                <span className={`admin-badge ${t.terminalCodigo === 'PDV-02' ? 'admin-badge-blue' : 'admin-badge-red'}`}>
                                  {labelTerminal(t.terminalCodigo)}
                                </span>
                              </td>
                              <td className="mono"><strong>#{t.sessaoCaixaId}</strong></td>
                              <td>
                                <strong>{t.operadorNome}</strong>
                                <span className="admin-subtext mono">{t.operadorRole}</span>
                              </td>
                              <td className="mono">{formatTimeOnly(t.entradaEm)}</td>
                              <td className="mono">{t.saidaEm ? formatTimeOnly(t.saidaEm) : 'Em turno'}</td>
                              <td className="mono">{t.quantidadeVendas} / {t.quantidadeCancelamentos}</td>
                              <td className="mono" style={{ color: '#4ade80' }}>
                                <strong>{formatCurrency(Number(t.totalVendidoBruto))}</strong>
                              </td>
                              <td className="mono" style={{ fontSize: '0.72rem' }}>
                                Ini: {formatCurrency(Number(t.saldoInicial))}<br />
                                Esp: {formatCurrency(Number(t.saldoEsperadoDinheiro))} · Conf:{' '}
                                {t.saldoConferidoFechamento != null ? formatCurrency(Number(t.saldoConferidoFechamento)) : '—'}
                              </td>
                              <td className="mono">
                                {dif === null ? '—' : (
                                  <strong style={{ color: dif === 0 ? '#4ade80' : dif > 0 ? '#60a5fa' : '#f87171' }}>
                                    {dif === 0 ? 'Exato' : formatCurrency(dif)}
                                  </strong>
                                )}
                              </td>
                              <td>
                                <span className={`admin-badge ${t.status === 'ABERTO' ? 'admin-badge-amber' : 'admin-badge-green'}`}>
                                  {t.status}
                                </span>
                                {t.motivoFechamento === 'TROCA_TURNO' && (
                                  <span className="admin-subtext mono" style={{ color: '#93c5fd', marginTop: 3 }}>
                                    Troca de Turno
                                  </span>
                                )}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* TABELA 3: LOG CRONOLÓGICO DE VENDAS E MOVIMENTOS DO DIA */}
              <div className="admin-card panel">
                <div className="admin-card-head" style={{ flexWrap: 'wrap', gap: 10 }}>
                  <h2>
                    <FaClipboardList /> Log Cronológico de Vendas &amp; Movimentos do Dia ({consistencia.logsDoDia?.length || 0})
                  </h2>
                  <select
                    className="admin-select"
                    value={consistenciaAcaoFiltro}
                    onChange={(e) => setConsistenciaAcaoFiltro(e.target.value)}
                  >
                    {AUDIT_ACTIONS.map((a) => (
                      <option key={a.value} value={a.value}>{a.label}</option>
                    ))}
                  </select>
                </div>
                {!consistencia.logsDoDia || consistencia.logsDoDia.length === 0 ? (
                  <p className="admin-subtext">Nenhum movimento registrado nesta data.</p>
                ) : (
                  <div className="admin-table-wrap" style={{ maxHeight: 420, overflowY: 'auto' }}>
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Hora (Brasília)</th>
                          <th>PDV</th>
                          <th>Evento</th>
                          <th>Operador</th>
                          <th>Caixa</th>
                          <th>Valor</th>
                          <th>Detalhes do Movimento</th>
                          <th>Cupom</th>
                        </tr>
                      </thead>
                      <tbody>
                        {consistencia.logsDoDia
                          .filter((l) => !consistenciaAcaoFiltro || l.acao === consistenciaAcaoFiltro)
                          .map((l) => (
                            <tr key={l.id}>
                              <td className="mono" style={{ whiteSpace: 'nowrap' }}>
                                <strong>{formatTimeOnly(l.criadoEm)}</strong>
                              </td>
                              <td>
                                <span className={`admin-badge ${l.terminalCodigo === 'PDV-02' ? 'admin-badge-blue' : 'admin-badge-red'}`}>
                                  {labelTerminal(l.terminalCodigo)}
                                </span>
                              </td>
                              <td>
                                <span
                                  className={`admin-badge ${
                                    l.acao === 'ABERTURA_DIA_PDV' || l.acao === 'ENTRADA_OPERADOR' || l.acao === 'VENDA_FINALIZADA'
                                      ? 'admin-badge-green'
                                      : l.acao === 'REDUCAO_DIA_PDV' || l.acao === 'SAIDA_OPERADOR' || l.acao === 'FECHAMENTO_CAIXA' || l.acao === 'TROCA_TURNO'
                                        ? 'admin-badge-blue'
                                        : l.acao.includes('CANCEL') || l.acao === 'SANGRIA'
                                          ? 'admin-badge-red'
                                          : 'admin-badge-amber'
                                  }`}
                                >
                                  {l.acao}
                                </span>
                              </td>
                              <td>
                                <strong>{l.operadorNome}</strong>
                                <span className="admin-subtext mono">{l.operadorRole}</span>
                              </td>
                              <td className="mono">{l.sessaoCaixaId ? `#${l.sessaoCaixaId}` : 'Dia'}</td>
                              <td className="mono">
                                {l.valor != null ? formatCurrency(Number(l.valor)) : '—'}
                              </td>
                              <td style={{ fontSize: '0.78rem', whiteSpace: 'normal', maxWidth: 420 }}>
                                {l.detalhes}
                              </td>
                              <td>
                                {l.pedidoId ? (
                                  <button
                                    type="button"
                                    className="admin-icon-btn"
                                    onClick={() => openSaleDetail(l.pedidoId)}
                                  >
                                    <FaEye /> #{l.pedidoId}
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
                )}
              </div>

              {/* TABELA 4: HISTÓRICO DE DIAS OPERACIONAIS & REDUÇÕES Z */}
              <div className="admin-card panel">
                <div className="admin-card-head">
                  <h2>
                    <FaHistory /> Histórico de Dias Operacionais &amp; Reduções Z ({consistencia.historicoDias?.length || 0})
                  </h2>
                </div>
                {!consistencia.historicoDias || consistencia.historicoDias.length === 0 ? (
                  <p className="admin-subtext">Nenhum dia operacional registrado ainda.</p>
                ) : (
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Data</th>
                          <th>PDV</th>
                          <th>Status</th>
                          <th>Abertura</th>
                          <th>Redução Z</th>
                          <th>Vendas / Notas</th>
                          <th>Total Líquido</th>
                          <th>Dif. Gavetas</th>
                          <th>Ações</th>
                        </tr>
                      </thead>
                      <tbody>
                        {consistencia.historicoDias.map((d) => {
                          const dif = Number(d.totalDiferencaCaixas || 0)
                          return (
                            <tr key={`${d.dataOperacional}-${d.terminalCodigo || 'PDV-01'}`}>
                              <td className="mono">
                                <strong>{String(d.dataOperacional).split('-').reverse().join('/')}</strong>
                              </td>
                              <td>
                                <span className={`admin-badge ${d.terminalCodigo === 'PDV-02' ? 'admin-badge-blue' : 'admin-badge-red'}`}>
                                  {labelTerminal(d.terminalCodigo)}
                                </span>
                              </td>
                              <td>
                                <span className={`admin-badge ${d.status === 'REDUZIDO' ? 'admin-badge-blue' : 'admin-badge-green'}`}>
                                  {d.status}
                                </span>
                              </td>
                              <td className="mono" style={{ fontSize: '0.74rem' }}>
                                {d.abertoEm ? formatTimeOnly(d.abertoEm) : '—'} ({d.abertoPorNome || '—'})
                              </td>
                              <td className="mono" style={{ fontSize: '0.74rem' }}>
                                {d.codigoReducao ? (
                                  <>
                                    <strong>{d.codigoReducao}</strong>
                                    <span className="admin-subtext">{formatTimeOnly(d.reduzidoEm)}</span>
                                  </>
                                ) : (
                                  'Pendente'
                                )}
                              </td>
                              <td className="mono">{d.quantidadeVendas} venda(s) · {d.quantidadeNotasEmitidas} NF</td>
                              <td className="mono" style={{ color: '#4ade80' }}>
                                <strong>{formatCurrency(Number(d.totalLiquido || 0))}</strong>
                              </td>
                              <td className="mono" style={{ color: dif === 0 ? '#4ade80' : dif > 0 ? '#60a5fa' : '#f87171' }}>
                                {dif === 0 ? 'Exato' : formatCurrency(dif)}
                              </td>
                              <td>
                                <div className="admin-row-actions">
                                  <button
                                    type="button"
                                    className="admin-icon-btn is-primary"
                                    onClick={() => {
                                      setConsistenciaData(d.dataOperacional)
                                      if (d.terminalCodigo) setConsistenciaTerminal(d.terminalCodigo)
                                    }}
                                  >
                                    <FaEye /> Inspecionar
                                  </button>
                                  {d.status === 'REDUZIDO' ? (
                                    <button
                                      type="button"
                                      className="admin-icon-btn"
                                      onClick={() => printReducaoZReport(d)}
                                    >
                                      <FaPrint /> RZ
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      className="admin-icon-btn"
                                      onClick={() => handleAdminExecutarReducaoZ(d.dataOperacional, d.terminalCodigo || 'PDV-01')}
                                    >
                                      <FaLock /> Reduzir
                                    </button>
                                  )}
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
          ) : null}
        </div>
      )}

      {/* BARRA DE FILTROS DE PERÍODO E OPERADOR (PARA RESUMO E RELATÓRIO DE OPERADORES) */}
      {(tab === 'RESUMO' || tab === 'OPERADORES') && (
        <div className="admin-toolbar panel" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              type="button"
              className={`admin-icon-btn ${dataInicio === hojeIso && dataFim === hojeIso ? 'is-primary' : ''}`}
              onClick={() => applyDatePreset('HOJE')}
            >
              Hoje
            </button>
            <button
              type="button"
              className={`admin-icon-btn ${dataInicio === ontemIso && dataFim === ontemIso ? 'is-primary' : ''}`}
              onClick={() => applyDatePreset('ONTEM')}
            >
              Ontem
            </button>
            <button
              type="button"
              className={`admin-icon-btn ${dataInicio === seteDiasIso && dataFim === hojeIso ? 'is-primary' : ''}`}
              onClick={() => applyDatePreset('7DIAS')}
            >
              7 dias
            </button>
            <button
              type="button"
              className={`admin-icon-btn ${dataInicio === inicioMesIso && dataFim === hojeIso ? 'is-primary' : ''}`}
              onClick={() => applyDatePreset('MES')}
            >
              Este Mês
            </button>
          </div>

          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <label className="mono" style={{ fontSize: '0.72rem', color: 'var(--gray)' }}>De:</label>
            <input
              type="date"
              className="admin-select"
              value={dataInicio}
              max={hojeIso}
              onChange={(e) => {
                const v = e.target.value
                setDataInicio(v)
                if (isValidIsoDate(v) && isValidIsoDate(dataFim) && v > dataFim) {
                  setDataFim(v)
                }
              }}
            />
            <label className="mono" style={{ fontSize: '0.72rem', color: 'var(--gray)' }}>Até:</label>
            <input
              type="date"
              className="admin-select"
              value={dataFim}
              max={hojeIso}
              onChange={(e) => {
                const v = e.target.value
                setDataFim(v)
                if (isValidIsoDate(v) && isValidIsoDate(dataInicio) && v < dataInicio) {
                  setDataInicio(v)
                }
              }}
            />
          </div>

          <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
            {[
              { code: 'TODOS', label: 'Todos os PDVs' },
              { code: 'PDV-01', label: 'PDV 1' },
              { code: 'PDV-02', label: 'PDV 2' },
            ].map((opt) => (
              <button
                key={opt.code}
                type="button"
                className={`admin-icon-btn ${resumoTerminal === opt.code ? 'is-primary' : ''}`}
                onClick={() => setResumoTerminal(opt.code)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <select
            className="admin-select"
            value={operadorFiltro}
            onChange={(e) => setOperadorFiltro(e.target.value)}
          >
            <option value="">Todos os operadores</option>
            {(resumoDiario?.operadoresFiltro || []).map((op) => (
              <option key={op.id} value={op.id}>
                {op.nome} ({op.role})
              </option>
            ))}
          </select>

          <input
            className="admin-search-input"
            style={{ minWidth: 220 }}
            placeholder="Filtrar cupom, nº nota fiscal, cliente ou operador..."
            value={resumoBusca}
            onChange={(e) => setResumoBusca(e.target.value)}
          />

          <button
            type="button"
            className="admin-icon-btn"
            onClick={loadResumoDiario}
            title="Atualizar dados agora"
          >
            <FaSyncAlt /> Atualizar
          </button>
        </div>
      )}

      {/* ==================== ABA 1: RESUMO DO DIA & RELATÓRIOS CONSOLIDADOS ==================== */}
      {tab === 'RESUMO' && (
        loadingResumo && !resumoDiario ? (
          <div className="skeleton" style={{ height: 340 }} />
        ) : resumoDiario ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {/* KPIs Consolidados do Período */}
            <div className="admin-kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
              <div className="admin-kpi-card panel">
                <div className="admin-kpi-top">
                  <span className="admin-kpi-label">Faturamento Líquido PDV</span>
                  <span className="admin-kpi-icon is-green"><FaCashRegister /></span>
                </div>
                <strong className="admin-kpi-value" style={{ color: '#4ade80' }}>
                  {formatCurrency(Number(resumoDiario.resumo?.totalVendasLiquido || 0))}
                </strong>
                <span className="admin-kpi-foot mono">
                  {resumoDiario.resumo?.quantidadeVendas || 0} venda(s) · Ticket: {formatCurrency(Number(resumoDiario.resumo?.ticketMedio || 0))}
                </span>
              </div>

              <div className="admin-kpi-card panel">
                <div className="admin-kpi-top">
                  <span className="admin-kpi-label">Pagamentos no Período</span>
                  <span className="admin-kpi-icon is-blue"><FaCreditCard /></span>
                </div>
                <div className="mono" style={{ fontSize: '0.78rem', lineHeight: 1.55 }}>
                  Din: <strong style={{ color: '#fff' }}>{formatCurrency(Number(resumoDiario.resumo?.totalDinheiro || 0))}</strong> · PIX: <strong style={{ color: '#fff' }}>{formatCurrency(Number(resumoDiario.resumo?.totalPix || 0))}</strong><br />
                  Déb: <strong style={{ color: '#fff' }}>{formatCurrency(Number(resumoDiario.resumo?.totalDebito || 0))}</strong> · Créd: <strong style={{ color: '#fff' }}>{formatCurrency(Number(resumoDiario.resumo?.totalCredito || 0))}</strong>
                </div>
              </div>

              <div className="admin-kpi-card panel">
                <div className="admin-kpi-top">
                  <span className="admin-kpi-label">Notas Fiscais Emitidas</span>
                  <span className="admin-kpi-icon is-amber"><FaFileInvoice /></span>
                </div>
                <strong className="admin-kpi-value">
                  {resumoDiario.resumo?.totalNotasEmitidas || 0}
                </strong>
                <span className="admin-kpi-foot mono">
                  NFC-e / NF-e vinculadas às vendas PDV
                </span>
              </div>

              <div className="admin-kpi-card panel">
                <div className="admin-kpi-top">
                  <span className="admin-kpi-label">PDVs / Caixas no Período</span>
                  <span className="admin-kpi-icon"><FaHistory /></span>
                </div>
                <strong className="admin-kpi-value">
                  {resumoDiario.resumo?.totalCaixas || 0}
                </strong>
                <span className="admin-kpi-foot mono">
                  {resumoDiario.resumo?.caixasAbertos || 0} aberto(s) · {resumoDiario.resumo?.caixasFechados || 0} fechado(s)
                </span>
              </div>

              <div className="admin-kpi-card panel">
                <div className="admin-kpi-top">
                  <span className="admin-kpi-label">Descontos &amp; Cancelamentos</span>
                  <span className="admin-kpi-icon"><FaReceipt /></span>
                </div>
                <strong className="admin-kpi-value" style={{ fontSize: '1.25rem', color: '#fbbf24' }}>
                  -{formatCurrency(Number(resumoDiario.resumo?.totalDescontos || 0))}
                </strong>
                <span className="admin-kpi-foot mono">
                  {resumoDiario.resumo?.quantidadeCancelamentos || 0} canc. ({formatCurrency(Number(resumoDiario.resumo?.totalCancelado || 0))}) · {resumoDiario.resumo?.quantidadeDevolucoes || 0} dev.
                </span>
              </div>
            </div>

            {/* TOTAIS SEPARADOS POR PDV (PDV 1 × PDV 2) */}
            {Array.isArray(resumoDiario.porTerminal) && resumoDiario.porTerminal.length > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
                {resumoDiario.porTerminal.map((pt) => {
                  const isSelected = resumoTerminal === pt.terminalCodigo
                  const accent = pt.terminalCodigo === 'PDV-02' ? '#3b82f6' : 'var(--red)'
                  return (
                    <div
                      key={pt.terminalCodigo}
                      className="panel"
                      style={{
                        padding: '16px 18px',
                        borderColor: isSelected ? accent : 'var(--line)',
                        borderWidth: isSelected ? 2 : 1,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 10,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span className={`admin-badge ${pt.terminalCodigo === 'PDV-02' ? 'admin-badge-blue' : 'admin-badge-red'}`}>
                            <FaCashRegister /> {pt.terminalNome}
                          </span>
                          <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--gray)' }}>
                            {pt.quantidadeTurnos} turno(s) · {pt.totalNotasEmitidas} NF
                          </span>
                        </div>
                        <button
                          type="button"
                          className={`admin-icon-btn ${isSelected ? 'is-primary' : ''}`}
                          onClick={() => setResumoTerminal(isSelected ? 'TODOS' : pt.terminalCodigo)}
                        >
                          <FaFilter /> {isSelected ? 'Mostrar Todos' : `Ver só ${pt.terminalNome}`}
                        </button>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 10 }}>
                        <div>
                          <div className="mono" style={{ fontSize: '0.68rem', color: 'var(--gray)', textTransform: 'uppercase' }}>
                            Total Líquido no Período
                          </div>
                          <strong className="mono" style={{ fontSize: '1.45rem', color: '#4ade80' }}>
                            {formatCurrency(Number(pt.totalLiquido || 0))}
                          </strong>
                        </div>
                        <div className="mono" style={{ textAlign: 'right', fontSize: '0.76rem', color: '#e4e4e7', lineHeight: 1.5 }}>
                          <div><strong>{pt.quantidadeVendas}</strong> venda(s) · <strong>{pt.quantidadeItensVendidos}</strong> peça(s) vendida(s)</div>
                          <div style={{ color: 'var(--gray)' }}>
                            Ticket médio: {formatCurrency(Number(pt.ticketMedio || 0))}
                            {Number(pt.totalDescontos) > 0 ? ` · Desc: -${formatCurrency(Number(pt.totalDescontos))}` : ''}
                          </div>
                        </div>
                      </div>

                      <div
                        className="mono"
                        style={{
                          paddingTop: 8,
                          borderTop: '1px dashed rgba(255,255,255,0.1)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: 8,
                          fontSize: '0.72rem',
                          color: 'var(--gray)',
                        }}
                      >
                        <span>Dinheiro: <strong style={{ color: '#fff' }}>{formatCurrency(Number(pt.totalDinheiro || 0))}</strong></span>
                        <span>PIX: <strong style={{ color: '#fff' }}>{formatCurrency(Number(pt.totalPix || 0))}</strong></span>
                        <span>Débito: <strong style={{ color: '#fff' }}>{formatCurrency(Number(pt.totalDebito || 0))}</strong></span>
                        <span>Crédito: <strong style={{ color: '#fff' }}>{formatCurrency(Number(pt.totalCredito || 0))}</strong></span>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {/* TABELA PRINCIPAL: VENDAS DETALHADAS DOS PDVs COM ITENS EXPANSÍVEIS */}
            <div className="admin-card panel">
              <div className="admin-card-head" style={{ flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <h2>
                    <FaReceipt /> Vendas Detalhadas — {labelTerminal(resumoTerminal)} ({resumoDiario.vendas?.length || 0})
                  </h2>
                  <span className="admin-subtext">
                    Clique em uma venda ou em &ldquo;Expandir todos os itens&rdquo; para ver cada produto vendido, quantidade, valor unitário, desconto, operador e cliente.
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  {resumoDiario.vendas?.length > 0 && (
                    <button
                      type="button"
                      className="admin-icon-btn"
                      onClick={toggleExpandAllSales}
                    >
                      {resumoDiario.vendas.every((v) => expandedSales[v.pedidoId]) ? (
                        <><FaChevronUp /> Recolher itens</>
                      ) : (
                        <><FaChevronDown /> Expandir todos os itens</>
                      )}
                    </button>
                  )}
                  <span className="admin-subtext mono">
                    {String(resumoDiario.dataInicio).split('-').reverse().join('/')} até {String(resumoDiario.dataFim).split('-').reverse().join('/')}
                  </span>
                </div>
              </div>

              {!resumoDiario.vendas || resumoDiario.vendas.length === 0 ? (
                <p className="admin-subtext">Nenhuma venda registrada em {labelTerminal(resumoTerminal)} para o período/filtro selecionado.</p>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th style={{ width: 34 }} />
                        <th>PDV / Caixa</th>
                        <th>Horário / Data</th>
                        <th>Cupom &amp; NF</th>
                        <th>Operador</th>
                        <th>Cliente</th>
                        <th>Peças</th>
                        <th>Pagamento</th>
                        <th>Total</th>
                        <th>Status</th>
                        <th>Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {resumoDiario.vendas.map((v) => {
                        const isExpanded = Boolean(expandedSales[v.pedidoId])
                        const itensList = Array.isArray(v.itens) ? v.itens : []
                        return (
                          <Fragment key={v.pedidoId}>
                            <tr
                              style={{ cursor: 'pointer', background: isExpanded ? 'rgba(255,255,255,0.035)' : undefined }}
                              onClick={() => toggleExpandSale(v.pedidoId)}
                            >
                              <td>
                                <button
                                  type="button"
                                  className="admin-icon-btn"
                                  style={{ padding: '4px 6px' }}
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    toggleExpandSale(v.pedidoId)
                                  }}
                                  title={isExpanded ? 'Ocultar itens' : 'Mostrar itens desta venda'}
                                >
                                  {isExpanded ? <FaChevronUp size={10} /> : <FaChevronDown size={10} />}
                                </button>
                              </td>
                              <td>
                                <span className={`admin-badge ${v.terminalCodigo === 'PDV-02' ? 'admin-badge-blue' : 'admin-badge-red'}`}>
                                  {labelTerminal(v.terminalCodigo)}
                                </span>
                                <span className="admin-subtext mono">
                                  {v.sessaoCaixaId ? `Caixa #${v.sessaoCaixaId}` : '—'}
                                </span>
                              </td>
                              <td className="mono" style={{ whiteSpace: 'nowrap' }}>
                                <strong style={{ color: '#fff' }}>{formatTimeOnly(v.dataHora)}</strong>
                                <span className="admin-subtext">{formatDateOnly(v.dataHora)}</span>
                              </td>
                              <td className="mono">
                                <strong>{v.numeroCupom}</strong>
                                <span className="admin-subtext">
                                  {v.notaNumero ? `${v.notaModelo} Nº ${v.notaNumero} (${v.notaStatus})` : 'Sem NF emitida'}
                                </span>
                              </td>
                              <td><strong>{v.operadorNome}</strong></td>
                              <td>
                                <strong>{v.clienteNome}</strong>
                                {v.clienteCpf && (
                                  <span className="admin-subtext mono">CPF: {v.clienteCpf}</span>
                                )}
                              </td>
                              <td className="mono">
                                <strong>{v.quantidadeItens} un.</strong>
                                <span className="admin-subtext">{itensList.length} prod.</span>
                              </td>
                              <td className="mono" style={{ fontSize: '0.74rem', maxWidth: 180, whiteSpace: 'normal' }}>
                                {v.detalhesPagamento}
                              </td>
                              <td className="mono">
                                <strong style={{ color: v.status === 'CANCELADO' ? '#f87171' : '#4ade80' }}>
                                  {formatCurrency(Number(v.total))}
                                </strong>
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
                              <td onClick={(e) => e.stopPropagation()}>
                                <div className="admin-row-actions">
                                  <button
                                    type="button"
                                    className="admin-icon-btn is-primary"
                                    onClick={() => openSaleDetail(v.pedidoId)}
                                    title="Abrir espelho completo do cupom"
                                  >
                                    <FaEye />
                                  </button>
                                  <button
                                    type="button"
                                    className="admin-icon-btn"
                                    onClick={() => handlePrintCupomById(v.pedidoId)}
                                    title="Imprimir 2ª via do cupom"
                                  >
                                    <FaPrint />
                                  </button>
                                  {v.notaDanfeUrl && (
                                    <a
                                      href={v.notaDanfeUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="admin-icon-btn"
                                      title="Abrir DANFE da Nota Fiscal"
                                    >
                                      <FaExternalLinkAlt />
                                    </a>
                                  )}
                                </div>
                              </td>
                            </tr>

                            {isExpanded && (
                              <tr>
                                <td colSpan={11} style={{ padding: '12px 20px 16px 46px', background: 'rgba(15, 15, 18, 0.85)' }}>
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                                    <div className="mono" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, fontSize: '0.74rem', color: 'var(--gray)' }}>
                                      <span>
                                        <FaBoxOpen style={{ marginRight: 6, color: '#60a5fa' }} />
                                        <strong style={{ color: '#fff' }}>Itens vendidos no Cupom {v.numeroCupom}</strong> ({labelTerminal(v.terminalCodigo)} · Operador: {v.operadorNome} · Cliente: {v.clienteNome}{v.clienteCpf ? ` · CPF ${v.clienteCpf}` : ''})
                                      </span>
                                      <span>
                                        Subtotal: <strong style={{ color: '#fff' }}>{formatCurrency(Number(v.subtotal))}</strong>
                                        {Number(v.desconto) > 0 && <> · Desconto: <strong style={{ color: '#fbbf24' }}>-{formatCurrency(Number(v.desconto))}</strong></>}
                                        {' · '}Total: <strong style={{ color: '#4ade80' }}>{formatCurrency(Number(v.total))}</strong>
                                      </span>
                                    </div>

                                    {itensList.length === 0 ? (
                                      <span className="admin-subtext">Nenhum item registrado nesta venda.</span>
                                    ) : (
                                      <table className="admin-table" style={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 6 }}>
                                        <thead>
                                          <tr>
                                            <th>Produto / Peça</th>
                                            <th style={{ width: 90 }}>Qtd</th>
                                            <th style={{ width: 140 }}>Valor Unitário</th>
                                            <th style={{ width: 130 }}>Desc. Item</th>
                                            <th style={{ width: 140 }}>Total do Item</th>
                                          </tr>
                                        </thead>
                                        <tbody>
                                          {itensList.map((it, iIdx) => (
                                            <tr key={iIdx}>
                                              <td>
                                                <strong>{it.produtoNome}</strong>
                                              </td>
                                              <td className="mono"><strong>{it.quantidade} un.</strong></td>
                                              <td className="mono">{formatCurrency(Number(it.precoUnitario))}</td>
                                              <td className="mono" style={{ color: Number(it.descontoItem) > 0 ? '#fbbf24' : 'var(--gray)' }}>
                                                {Number(it.descontoItem) > 0 ? `-${formatCurrency(Number(it.descontoItem))}` : '—'}
                                              </td>
                                              <td className="mono" style={{ color: '#4ade80' }}>
                                                <strong>{formatCurrency(Number(it.subtotal))}</strong>
                                              </td>
                                            </tr>
                                          ))}
                                        </tbody>
                                      </table>
                                    )}

                                    {v.observacao && (
                                      <div className="mono" style={{ fontSize: '0.73rem', color: '#fde68a' }}>
                                        Observação da venda: {v.observacao}
                                      </div>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* ANÁLISES COMPLEMENTARES DO PERÍODO (HORÁRIOS DE PICO + FORMAS DE PAGAMENTO) */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
              <div className="admin-card panel">
                <div className="admin-card-head">
                  <div>
                    <h2><FaClock /> Horários de Pico (Vendas por Hora)</h2>
                    <span className="admin-subtext">Mostra em quais horários a loja teve maior movimento e faturamento.</span>
                  </div>
                </div>
                {!resumoDiario.porHora || resumoDiario.porHora.length === 0 ? (
                  <p className="admin-subtext">Sem vendas concluídas neste período.</p>
                ) : (
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Faixa Horária</th>
                          <th>Vendas</th>
                          <th>Total</th>
                          <th>% Período</th>
                        </tr>
                      </thead>
                      <tbody>
                        {resumoDiario.porHora.map((fh) => (
                          <tr key={fh.horaInt}>
                            <td className="mono"><strong>{fh.faixa}</strong></td>
                            <td className="mono">{fh.quantidadeVendas}</td>
                            <td className="mono" style={{ color: '#4ade80' }}>
                              <strong>{formatCurrency(Number(fh.totalVendido))}</strong>
                            </td>
                            <td className="mono">
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <div style={{ flex: 1, height: 6, background: 'var(--surface-2)', borderRadius: 99, overflow: 'hidden', minWidth: 50 }}>
                                  <div style={{ width: `${Math.min(100, Number(fh.percentualDia))}%`, height: '100%', background: 'var(--red)' }} />
                                </div>
                                <span>{Number(fh.percentualDia).toFixed(1)}%</span>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="admin-card panel">
                <div className="admin-card-head">
                  <div>
                    <h2><FaCreditCard /> Entradas por Forma de Pagamento</h2>
                    <span className="admin-subtext">Soma tudo o que entrou em Dinheiro, PIX, Débito e Crédito para conferência bancária.</span>
                  </div>
                </div>
                {!resumoDiario.porFormaPagamento || resumoDiario.porFormaPagamento.length === 0 ? (
                  <p className="admin-subtext">Sem pagamentos registrados neste período.</p>
                ) : (
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Forma de Pagamento</th>
                          <th>Transações</th>
                          <th>Total</th>
                          <th>Participação</th>
                        </tr>
                      </thead>
                      <tbody>
                        {resumoDiario.porFormaPagamento.map((fp) => (
                          <tr key={fp.forma}>
                            <td><strong>{labelFormaPagamento(fp.forma)}</strong></td>
                            <td className="mono">{fp.quantidadeVendas}</td>
                            <td className="mono" style={{ color: '#4ade80' }}>
                              <strong>{formatCurrency(Number(fp.totalVendido))}</strong>
                            </td>
                            <td className="mono">
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <div style={{ flex: 1, height: 6, background: 'var(--surface-2)', borderRadius: 99, overflow: 'hidden', minWidth: 50 }}>
                                  <div style={{ width: `${Math.min(100, Number(fp.percentual))}%`, height: '100%', background: '#4ade80' }} />
                                </div>
                                <span>{Number(fp.percentual).toFixed(1)}%</span>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : null
      )}

      {/* ==================== ABA 2: RELATÓRIO DETALHADO DE OPERADORES ==================== */}
      {tab === 'OPERADORES' && (
        <div className="admin-card panel">
          <div className="admin-card-head">
            <h2>
              <FaUserTie /> Relatório Detalhado de Desempenho por Operador
            </h2>
            <span className="admin-subtext mono">
              Período: {dataInicio} até {dataFim}
            </span>
          </div>
          {loadingResumo && !resumoDiario ? (
            <div className="skeleton" style={{ height: 240 }} />
          ) : !resumoDiario?.porOperador || resumoDiario.porOperador.length === 0 ? (
            <p className="admin-subtext">Nenhum operador com vendas ou caixas abertos no período selecionado.</p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Operador</th>
                    <th>Caixas</th>
                    <th>Vendas</th>
                    <th>Canc./Dev.</th>
                    <th>Notas NF</th>
                    <th>Bruto</th>
                    <th>Descontos</th>
                    <th>Líquido</th>
                    <th>Ticket Médio</th>
                    <th>Dinheiro</th>
                    <th>PIX</th>
                    <th>Débito</th>
                    <th>Crédito</th>
                    <th>Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {resumoDiario.porOperador.map((op) => (
                    <tr key={op.operadorId}>
                      <td>
                        <strong>{op.operadorNome}</strong>
                        <span className="admin-subtext mono">{op.operadorRole}</span>
                      </td>
                      <td className="mono">{op.sessoesCaixa}</td>
                      <td className="mono"><strong>{op.quantidadeVendas}</strong></td>
                      <td className="mono" style={{ color: op.quantidadeCancelamentos > 0 ? '#f87171' : 'var(--gray)' }}>
                        {op.quantidadeCancelamentos} / {op.quantidadeDevolucoes}
                      </td>
                      <td className="mono">{op.totalNotasEmitidas}</td>
                      <td className="mono">{formatCurrency(Number(op.totalBruto))}</td>
                      <td className="mono" style={{ color: '#fbbf24' }}>
                        -{formatCurrency(Number(op.totalDescontos))}
                      </td>
                      <td className="mono">
                        <strong style={{ color: '#4ade80' }}>{formatCurrency(Number(op.totalLiquido))}</strong>
                      </td>
                      <td className="mono">{formatCurrency(Number(op.ticketMedio))}</td>
                      <td className="mono">{formatCurrency(Number(op.totalDinheiro))}</td>
                      <td className="mono">{formatCurrency(Number(op.totalPix))}</td>
                      <td className="mono">{formatCurrency(Number(op.totalDebito))}</td>
                      <td className="mono">{formatCurrency(Number(op.totalCredito))}</td>
                      <td>
                        <button
                          type="button"
                          className="admin-icon-btn is-primary"
                          onClick={() => {
                            setOperadorFiltro(String(op.operadorId))
                            setTab('RESUMO')
                          }}
                        >
                          <FaEye /> Ver Vendas
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'VENDAS' && (
        <>
          <div className="admin-toolbar panel" style={{ flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              {[
                { label: 'Todas datas', ini: '', fim: '' },
                { label: 'Hoje', ini: hojeIso, fim: hojeIso },
                { label: '7 dias', ini: seteDiasIso, fim: hojeIso },
                { label: 'Este Mês', ini: inicioMesIso, fim: hojeIso },
              ].map((p) => (
                <button
                  key={p.label}
                  type="button"
                  className={`admin-icon-btn ${vendasInicio === p.ini && vendasFim === p.fim ? 'is-primary' : ''}`}
                  onClick={() => {
                    setVendasInicio(p.ini)
                    setVendasFim(p.fim)
                    setVendasPage(0)
                  }}
                >
                  {p.label}
                </button>
              ))}
              <label className="mono" style={{ fontSize: '0.72rem', color: 'var(--gray)', marginLeft: 4 }}>De:</label>
              <input
                type="date"
                className="admin-select mono"
                value={vendasInicio}
                max={hojeIso}
                onChange={(e) => {
                  const v = e.target.value
                  setVendasInicio(v)
                  if (isValidIsoDate(v) && isValidIsoDate(vendasFim) && v > vendasFim) setVendasFim(v)
                  setVendasPage(0)
                }}
              />
              <label className="mono" style={{ fontSize: '0.72rem', color: 'var(--gray)' }}>Até:</label>
              <input
                type="date"
                className="admin-select mono"
                value={vendasFim}
                max={hojeIso}
                onChange={(e) => {
                  const v = e.target.value
                  setVendasFim(v)
                  if (isValidIsoDate(v) && isValidIsoDate(vendasInicio) && v < vendasInicio) setVendasInicio(v)
                  setVendasPage(0)
                }}
              />
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              {[
                { code: 'TODOS', label: 'Todos os PDVs' },
                { code: 'PDV-01', label: 'PDV 1' },
                { code: 'PDV-02', label: 'PDV 2' },
              ].map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  className={`admin-icon-btn ${vendasTerminal === opt.code ? 'is-primary' : ''}`}
                  onClick={() => {
                    setVendasTerminal(opt.code)
                    setVendasPage(0)
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>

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
            <AdminExportButtons
              modulo="vendas"
              params={{
                canal: 'BALCAO',
                terminal: vendasTerminal,
                inicio: isValidIsoDate(vendasInicio) ? vendasInicio : undefined,
                fim: isValidIsoDate(vendasFim) ? vendasFim : undefined,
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
                        <th>PDV / Cupom</th>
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
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                              <span className={`admin-badge ${v.terminalCodigo === 'PDV-02' ? 'admin-badge-blue' : 'admin-badge-red'}`}>
                                {labelTerminal(v.terminalCodigo)}
                              </span>
                              <strong className="mono">{v.numeroCupomFiscal || `#${String(v.id).padStart(4, '0')}`}</strong>
                            </div>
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
          <div className="admin-toolbar panel" style={{ flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              {[
                { label: 'Recentes', ini: '', fim: '' },
                { label: 'Hoje', ini: hojeIso, fim: hojeIso },
                { label: '7 dias', ini: seteDiasIso, fim: hojeIso },
                { label: 'Este Mês', ini: inicioMesIso, fim: hojeIso },
              ].map((p) => (
                <button
                  key={p.label}
                  type="button"
                  className={`admin-icon-btn ${caixasInicio === p.ini && caixasFim === p.fim ? 'is-primary' : ''}`}
                  onClick={() => {
                    setCaixasInicio(p.ini)
                    setCaixasFim(p.fim)
                  }}
                >
                  {p.label}
                </button>
              ))}
              <label className="mono" style={{ fontSize: '0.72rem', color: 'var(--gray)', marginLeft: 4 }}>De:</label>
              <input
                type="date"
                className="admin-select mono"
                value={caixasInicio}
                max={hojeIso}
                onChange={(e) => {
                  const v = e.target.value
                  setCaixasInicio(v)
                  if (isValidIsoDate(v) && isValidIsoDate(caixasFim) && v > caixasFim) setCaixasFim(v)
                }}
              />
              <label className="mono" style={{ fontSize: '0.72rem', color: 'var(--gray)' }}>Até:</label>
              <input
                type="date"
                className="admin-select mono"
                value={caixasFim}
                max={hojeIso}
                onChange={(e) => {
                  const v = e.target.value
                  setCaixasFim(v)
                  if (isValidIsoDate(v) && isValidIsoDate(caixasInicio) && v < caixasInicio) setCaixasInicio(v)
                }}
              />
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              {[
                { code: 'TODOS', label: 'Todos os PDVs' },
                { code: 'PDV-01', label: 'PDV 1' },
                { code: 'PDV-02', label: 'PDV 2' },
              ].map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  className={`admin-icon-btn ${caixasTerminal === opt.code ? 'is-primary' : ''}`}
                  onClick={() => setCaixasTerminal(opt.code)}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <select
              className="admin-select"
              value={caixasStatus}
              onChange={(e) => setCaixasStatus(e.target.value)}
            >
              <option value="">Todos os status</option>
              <option value="ABERTO">Abertos</option>
              <option value="FECHADO">Fechados</option>
            </select>

            <button type="button" className="admin-icon-btn" onClick={loadCaixas}>
              <FaSyncAlt /> Atualizar
            </button>
            <div style={{ marginLeft: 'auto' }}>
              <AdminExportButtons modulo="caixas" />
            </div>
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
                            <span
                              className={`admin-badge ${cx.terminalCodigo === 'PDV-02' ? 'admin-badge-blue' : 'admin-badge-red'}`}
                              style={{ marginRight: 6 }}
                            >
                              {labelTerminal(cx.terminalCodigo)}
                            </span>
                            <strong className="mono">#{cx.id}</strong>
                            <span className="admin-subtext mono">
                              {formatDate(cx.abertoEm)}
                              {cx.motivoFechamento === 'TROCA_TURNO' ? ' · Troca de Turno' : ''}
                            </span>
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
          <div className="admin-toolbar panel" style={{ flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              {[
                { label: 'Todas datas', ini: '', fim: '' },
                { label: 'Hoje', ini: hojeIso, fim: hojeIso },
                { label: '7 dias', ini: seteDiasIso, fim: hojeIso },
              ].map((p) => (
                <button
                  key={p.label}
                  type="button"
                  className={`admin-icon-btn ${logsInicio === p.ini && logsFim === p.fim ? 'is-primary' : ''}`}
                  onClick={() => {
                    setLogsInicio(p.ini)
                    setLogsFim(p.fim)
                    setPage(0)
                  }}
                >
                  {p.label}
                </button>
              ))}
              <label className="mono" style={{ fontSize: '0.72rem', color: 'var(--gray)', marginLeft: 4 }}>De:</label>
              <input
                type="date"
                className="admin-select mono"
                value={logsInicio}
                max={hojeIso}
                onChange={(e) => {
                  const v = e.target.value
                  setLogsInicio(v)
                  if (isValidIsoDate(v) && isValidIsoDate(logsFim) && v > logsFim) setLogsFim(v)
                  setPage(0)
                }}
              />
              <label className="mono" style={{ fontSize: '0.72rem', color: 'var(--gray)' }}>Até:</label>
              <input
                type="date"
                className="admin-select mono"
                value={logsFim}
                max={hojeIso}
                onChange={(e) => {
                  const v = e.target.value
                  setLogsFim(v)
                  if (isValidIsoDate(v) && isValidIsoDate(logsInicio) && v < logsInicio) setLogsInicio(v)
                  setPage(0)
                }}
              />
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              {[
                { code: 'TODOS', label: 'Todos os PDVs' },
                { code: 'PDV-01', label: 'PDV 1' },
                { code: 'PDV-02', label: 'PDV 2' },
              ].map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  className={`admin-icon-btn ${logsTerminal === opt.code ? 'is-primary' : ''}`}
                  onClick={() => {
                    setLogsTerminal(opt.code)
                    setPage(0)
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>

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
                        <th>PDV / Data &amp; Hora</th>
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
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <span className={`admin-badge ${log.terminalCodigo === 'PDV-02' ? 'admin-badge-blue' : 'admin-badge-red'}`}>
                                {labelTerminal(log.terminalCodigo)}
                              </span>
                              <span>{formatDate(log.criadoEm)}</span>
                            </div>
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
      </AnimatedSwitchPanel>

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
