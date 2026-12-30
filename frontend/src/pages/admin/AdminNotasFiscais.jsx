import { useState, useEffect, useCallback, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  FaFileInvoice,
  FaSyncAlt,
  FaTimesCircle,
  FaCopy,
  FaExternalLinkAlt,
  FaTimes,
  FaInfoCircle,
  FaCheckCircle,
  FaExclamationTriangle,
  FaRedo,
  FaDownload,
  FaFileArchive,
  FaHistory,
  FaWrench,
  FaBan,
  FaShieldAlt,
  FaBroadcastTower,
  FaPause,
  FaPlay,
  FaMagic,
  FaPaperPlane,
  FaClock,
  FaDatabase,
} from 'react-icons/fa'
import AdminLayout from '../../components/AdminLayout'
import AdminExportButtons from '../../components/AdminExportButtons'
import { AnimatedSwitchPanel } from '../../components/MotionPrimitives'
import { useAuth } from '../../context/AuthContext'
import { adminFetch, adminDownload } from '../../services/adminApi'
import { formatCurrency } from '../../utils/formatCurrency'

const VALID_TABS = new Set(['MONITOR', 'REJEICOES', 'PENDENTES', 'INUTILIZACOES', 'CATALOGO'])
const VALID_NF_MODELOS = new Set(['NFCE', 'NFE'])
const VALID_NF_STATUS = new Set(['AUTORIZADA', 'PROCESSANDO', 'CANCELADA', 'REJEITADA'])

const CSOSN_OPTIONS = [
  { value: '102', label: '102 — Tributada Simples s/ crédito' },
  { value: '500', label: '500 — ICMS cobrado anteriormente por ST' },
  { value: '101', label: '101 — Tributada Simples c/ crédito' },
  { value: '103', label: '103 — Isenção faixa receita bruta' },
  { value: '300', label: '300 — Imune' },
  { value: '400', label: '400 — Não tributada Simples' },
  { value: '900', label: '900 — Outros' },
]

const CFOP_OPTIONS = [
  { value: '5102', label: '5102 — Venda mercadoria adquirida (Normal)' },
  { value: '5405', label: '5405 — Venda mercadoria sujeita a ST' },
  { value: '5101', label: '5101 — Venda produção do estabelecimento' },
  { value: '5403', label: '5403 — Venda ST substituto' },
  { value: '5656', label: '5656 — Venda combustível/lubrificante consumidor' },
]

const ORIGEM_OPTIONS = [
  { value: '0', label: '0 — Nacional' },
  { value: '1', label: '1 — Estrangeira (Importação direta)' },
  { value: '2', label: '2 — Estrangeira (Mercado interno)' },
  { value: '3', label: '3 — Nacional (>40% importado)' },
  { value: '5', label: '5 — Nacional (≤40% importado)' },
]

const UFS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG',
  'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
]

function formatDate(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

function toLocalIso(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function statusBadgeClass(status) {
  switch (status) {
    case 'AUTORIZADA':
    case 'HOMOLOGADA':
      return 'admin-badge-green'
    case 'CANCELADA':
    case 'REJEITADA':
      return 'admin-badge-red'
    case 'PROCESSANDO':
      return 'admin-badge-amber'
    default:
      return 'admin-badge-blue'
  }
}

function eventBadgeClass(tipo) {
  if (!tipo) return 'admin-badge-blue'
  if (tipo.includes('AUTORIZ') || tipo === 'XML_SALVO' || tipo === 'CORRECAO_CADASTRO') return 'admin-badge-green'
  if (tipo.includes('REJEIT') || tipo.includes('FALHA') || tipo.includes('CANCEL')) return 'admin-badge-red'
  if (tipo.includes('INUTIL') || tipo.includes('REEMIS') || tipo.includes('PROCESS')) return 'admin-badge-amber'
  return 'admin-badge-blue'
}

export default function AdminNotasFiscais() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  const [searchParams, setSearchParams] = useSearchParams()

  const tabParam = (searchParams.get('tab') || '').toUpperCase()
  const modeloParam = (searchParams.get('modelo') || '').toUpperCase()
  const statusParam = (searchParams.get('status') || '').toUpperCase()

  const [tab, setTabState] = useState(() => (VALID_TABS.has(tabParam) ? tabParam : 'MONITOR'))
  const [modelo, setModeloState] = useState(() => (VALID_NF_MODELOS.has(modeloParam) ? modeloParam : ''))
  const [status, setStatusState] = useState(() => (VALID_NF_STATUS.has(statusParam) ? statusParam : ''))
  const [busca, setBusca] = useState('')
  const [page, setPage] = useState(0)

  // Monitoramento em tempo real (auto-polling configurável)
  const [liveEnabled, setLiveEnabled] = useState(true)
  const [pollSeconds, setPollSeconds] = useState(10)
  const [monitor, setMonitor] = useState(null)
  const [pageData, setPageData] = useState({ content: [], totalElements: 0, totalPages: 0 })
  const [loading, setLoading] = useState(true)
  const [syncingBatch, setSyncingBatch] = useState(false)

  // Fila de vendas sem nota
  const [pendentesCanal, setPendentesCanal] = useState('TODOS')
  const [vendasPendentes, setVendasPendentes] = useState([])
  const [loadingPendentes, setLoadingPendentes] = useState(false)
  const [emittingPedidoId, setEmittingPedidoId] = useState(null)

  // Inutilizações & Canceladas
  const [inutilizacoes, setInutilizacoes] = useState([])
  const [canceladasList, setCanceladasList] = useState([])
  const [loadingInut, setLoadingInut] = useState(false)
  const [inutForm, setInutForm] = useState({
    modelo: 'NFCE',
    serie: '1',
    ano: new Date().getFullYear(),
    numeroInicial: '',
    numeroFinal: '',
    justificativa: '',
  })
  const [inutSaving, setInutSaving] = useState(false)

  // Saúde Fiscal do Catálogo
  const [catalogoData, setCatalogoData] = useState(null)
  const [somentePendencias, setSomentePendencias] = useState(true)
  const [catalogoBusca, setCatalogoBusca] = useState('')
  const [loadingCatalogo, setLoadingCatalogo] = useState(false)
  const [fixingAllCatalog, setFixingAllCatalog] = useState(false)
  const [editingProdFiscal, setEditingProdFiscal] = useState(null)
  const [prodFiscalForm, setProdFiscalForm] = useState({
    ncm: '', cest: '', cfop: '5102', csosn: '102', origem: '0', unidadeComercial: 'UN',
  })
  const [savingProdFiscal, setSavingProdFiscal] = useState(false)

  // Download XML Lote Contábil
  const hoje = new Date()
  const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1)
  const [zipModalOpen, setZipModalOpen] = useState(false)
  const [zipInicio, setZipInicio] = useState(toLocalIso(inicioMes))
  const [zipFim, setZipFim] = useState(toLocalIso(hoje))
  const [zipModelo, setZipModelo] = useState('')
  const [downloadingZip, setDownloadingZip] = useState(false)

  // Modal Cancelar Nota
  const [cancelTarget, setCancelTarget] = useState(null)
  const [cancelMotivo, setCancelMotivo] = useState('')
  const [canceling, setCanceling] = useState(false)

  // Modal Eventos / Timeline da Nota
  const [eventsTarget, setEventsTarget] = useState(null)
  const [eventsList, setEventsList] = useState([])
  const [loadingEvents, setLoadingEvents] = useState(false)

  // Modal Tratamento de Rejeição / Pré-Validação & Reemissão
  const [resolveModal, setResolveModal] = useState(null) // { nota?, pedidoId, modelo }
  const [preValid, setPreValid] = useState(null)
  const [loadingPreValid, setLoadingPreValid] = useState(false)
  const [destForm, setDestForm] = useState(null)
  const [itemForms, setItemForms] = useState({})
  const [savingFixKey, setSavingFixKey] = useState('')
  const [reemitting, setReemitting] = useState(false)

  const mountedRef = useRef(true)
  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])

  // Sincronização URL -> Estado
  useEffect(() => {
    if (VALID_TABS.has(tabParam)) setTabState(tabParam)
    else if (!tabParam) setTabState('MONITOR')
    setModeloState(VALID_NF_MODELOS.has(modeloParam) ? modeloParam : '')
    setStatusState(VALID_NF_STATUS.has(statusParam) ? statusParam : '')
    setPage(0)
  }, [tabParam, modeloParam, statusParam])

  const setTab = (nextTab) => {
    setTabState(nextTab)
    const next = new URLSearchParams()
    next.set('tab', nextTab)
    setSearchParams(next, { replace: true })
  }

  const setModelo = (val) => {
    setModeloState(val)
    setPage(0)
    const next = new URLSearchParams(searchParams)
    next.set('tab', 'MONITOR')
    if (val) next.set('modelo', val)
    else next.delete('modelo')
    setSearchParams(next, { replace: true })
  }

  const setStatus = (val) => {
    setStatusState(val)
    setPage(0)
    const next = new URLSearchParams(searchParams)
    next.set('tab', 'MONITOR')
    if (val) next.set('status', val)
    else next.delete('status')
    setSearchParams(next, { replace: true })
  }

  // ---- Loaders ----
  const loadMonitorAndList = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true)
    try {
      const [monData, listData] = await Promise.all([
        adminFetch('/api/admin/notas-fiscais/monitor'),
        adminFetch('/api/admin/notas-fiscais', {
          params: { modelo, status, busca, page, size: 20 },
        }),
      ])
      if (!mountedRef.current) return
      setMonitor(monData)
      setPageData(listData || { content: [], totalElements: 0, totalPages: 0 })
    } catch (err) {
      if (!silent) toast.error(err.message || 'Erro ao carregar monitor fiscal')
    } finally {
      if (!silent && mountedRef.current) setLoading(false)
    }
  }, [modelo, status, busca, page])

  const loadPendentes = useCallback(async () => {
    setLoadingPendentes(true)
    try {
      const list = await adminFetch('/api/admin/notas-fiscais/vendas-sem-nota', {
        params: { canal: pendentesCanal },
      })
      if (mountedRef.current) setVendasPendentes(Array.isArray(list) ? list : [])
    } catch (err) {
      toast.error(err.message || 'Erro ao carregar fila de vendas sem nota')
    } finally {
      if (mountedRef.current) setLoadingPendentes(false)
    }
  }, [pendentesCanal])

  const loadInutilizacoes = useCallback(async () => {
    setLoadingInut(true)
    try {
      const [inutList, cancPage] = await Promise.all([
        adminFetch('/api/admin/notas-fiscais/inutilizacoes'),
        adminFetch('/api/admin/notas-fiscais', { params: { status: 'CANCELADA', page: 0, size: 30 } }),
      ])
      if (!mountedRef.current) return
      setInutilizacoes(Array.isArray(inutList) ? inutList : [])
      setCanceladasList(cancPage?.content || [])
    } catch (err) {
      toast.error(err.message || 'Erro ao carregar cancelamentos e inutilizações')
    } finally {
      if (mountedRef.current) setLoadingInut(false)
    }
  }, [])

  const loadCatalogo = useCallback(async () => {
    setLoadingCatalogo(true)
    try {
      const data = await adminFetch('/api/admin/notas-fiscais/auditoria-catalogo', {
        params: { somentePendencias },
      })
      if (mountedRef.current) setCatalogoData(data)
    } catch (err) {
      toast.error(err.message || 'Erro ao auditar saúde fiscal do catálogo')
    } finally {
      if (mountedRef.current) setLoadingCatalogo(false)
    }
  }, [somentePendencias])

  useEffect(() => {
    const t = setTimeout(() => loadMonitorAndList({ silent: false }), 160)
    return () => clearTimeout(t)
  }, [loadMonitorAndList])

  useEffect(() => {
    if (tab === 'PENDENTES') loadPendentes()
    else if (tab === 'INUTILIZACOES') loadInutilizacoes()
    else if (tab === 'CATALOGO') loadCatalogo()
  }, [tab, loadPendentes, loadInutilizacoes, loadCatalogo])

  // Auto-polling em tempo real (pausa automaticamente quando algum modal de edição está aberto)
  useEffect(() => {
    if (!liveEnabled || pollSeconds <= 0) return
    if (resolveModal || cancelTarget || editingProdFiscal || zipModalOpen) return
    const interval = setInterval(() => {
      loadMonitorAndList({ silent: true })
    }, pollSeconds * 1000)
    return () => clearInterval(interval)
  }, [liveEnabled, pollSeconds, resolveModal, cancelTarget, editingProdFiscal, zipModalOpen, loadMonitorAndList])

  // ---- Ações Fiscais ----
  const handleSincronizarProcessando = async () => {
    setSyncingBatch(true)
    try {
      const res = await adminFetch('/api/admin/notas-fiscais/sincronizar-processando', { method: 'POST' })
      toast.success(
        `Sincronização concluída: ${res.consultadas} consultada(s) · ${res.autorizadas} autorizada(s) · ${res.rejeitadas} rejeitada(s).`
      )
      loadMonitorAndList({ silent: false })
    } catch (err) {
      toast.error(err.message || 'Erro ao sincronizar notas em processamento')
    } finally {
      setSyncingBatch(false)
    }
  }

  const handleConsultar = async (nf) => {
    try {
      await adminFetch(`/api/admin/notas-fiscais/${nf.id}/consultar`, { method: 'POST' })
      toast.success('Status da nota atualizado junto à SEFAZ!')
      loadMonitorAndList({ silent: false })
    } catch (err) {
      toast.error(err.message || 'Erro ao consultar nota')
    }
  }

  const handleDownloadXml = async (nf) => {
    try {
      await adminDownload(`/api/admin/notas-fiscais/${nf.id}/xml`, {
        fallbackFilename: `${nf.chaveAcesso || nf.referencia}.xml`,
      })
      toast.success('XML fiscal baixado direto do PostgreSQL!')
    } catch (err) {
      toast.error(err.message || 'Não foi possível baixar o XML')
    }
  }

  const handleDownloadZip = async (e) => {
    e.preventDefault()
    setDownloadingZip(true)
    try {
      await adminDownload('/api/admin/notas-fiscais/xml-lote', {
        params: { inicio: zipInicio, fim: zipFim, modelo: zipModelo || undefined },
        fallbackFilename: `guinacar-xmls-${zipInicio}-a-${zipFim}.zip`,
      })
      toast.success('Pacote contábil de XMLs (.zip) gerado com sucesso!')
      setZipModalOpen(false)
    } catch (err) {
      toast.error(err.message || 'Erro ao gerar pacote de XMLs')
    } finally {
      setDownloadingZip(false)
    }
  }

  const openEventsModal = async (nf) => {
    setEventsTarget(nf)
    setEventsList([])
    setLoadingEvents(true)
    try {
      const data = await adminFetch(`/api/admin/notas-fiscais/${nf.id}/eventos`)
      setEventsList(Array.isArray(data) ? data : [])
    } catch (err) {
      toast.error(err.message || 'Erro ao carregar eventos da nota')
    } finally {
      setLoadingEvents(false)
    }
  }

  const handleCancelSubmit = async (e) => {
    e.preventDefault()
    if (!cancelTarget) return
    if (cancelMotivo.trim().length < 15) {
      toast.error('A justificativa SEFAZ precisa ter no mínimo 15 caracteres.')
      return
    }
    setCanceling(true)
    try {
      await adminFetch(`/api/admin/notas-fiscais/${cancelTarget.id}/cancelar`, {
        method: 'POST',
        body: { motivo: cancelMotivo.trim() },
      })
      toast.success('Nota fiscal cancelada e XML do evento salvo no PostgreSQL!')
      setCancelTarget(null)
      setCancelMotivo('')
      loadMonitorAndList({ silent: false })
      if (tab === 'INUTILIZACOES') loadInutilizacoes()
    } catch (err) {
      toast.error(err.message || 'Não foi possível cancelar a nota')
    } finally {
      setCanceling(false)
    }
  }

  const handleEmitirPendente = async (venda) => {
    setEmittingPedidoId(venda.pedidoId)
    try {
      const nf = await adminFetch('/api/admin/notas-fiscais/emitir', {
        method: 'POST',
        body: { pedidoId: venda.pedidoId, modelo: venda.modeloSugerido },
      })
      if (nf.status === 'AUTORIZADA') {
        toast.success(`${nf.modelo} #${nf.numero} autorizada e XML salvo no PostgreSQL!`)
      } else if (nf.status === 'REJEITADA') {
        toast.error(`Nota rejeitada pela SEFAZ (${nf.codigoSefaz || 'erro'}). Abrindo tratamento...`)
        openResolveModal({ nota: nf, pedidoId: venda.pedidoId, modelo: nf.modelo })
      } else {
        toast.success(`${nf.modelo} enviada para autorização (${nf.status}).`)
      }
      loadPendentes()
      loadMonitorAndList({ silent: true })
    } catch (err) {
      toast.error(err.message || 'Não foi possível emitir a nota')
    } finally {
      setEmittingPedidoId(null)
    }
  }

  // ---- Modal de Tratamento de Rejeição & Pré-Validação ----
  const loadPreValidacaoModal = useCallback(async (pedidoId, mod) => {
    setLoadingPreValid(true)
    try {
      const data = await adminFetch(`/api/admin/notas-fiscais/pre-validar/${pedidoId}`, {
        params: { modelo: mod },
      })
      setPreValid(data)
      if (data?.destinatario) {
        setDestForm({
          nome: data.destinatario.nome || '',
          cpfCnpj: data.destinatario.cpfCnpj || '',
          cep: data.destinatario.cep || '',
          logradouro: data.destinatario.logradouro || '',
          numero: data.destinatario.numero || '',
          bairro: data.destinatario.bairro || '',
          cidade: data.destinatario.cidade || '',
          estado: data.destinatario.estado || '',
        })
      }
      const nextItems = {}
      ;(data?.itens || []).forEach((it) => {
        if (it.produtoId) {
          nextItems[it.produtoId] = {
            ncm: it.ncm || '',
            cest: it.cest || '',
            cfop: it.cfop || '5102',
            csosn: it.csosn || '102',
            origem: it.origem || '0',
            unidadeComercial: it.unidadeComercial || 'UN',
          }
        }
      })
      setItemForms(nextItems)
    } catch (err) {
      toast.error(err.message || 'Erro ao executar pré-validação da venda')
    } finally {
      setLoadingPreValid(false)
    }
  }, [])

  const openResolveModal = ({ nota = null, pedidoId, modelo: mod }) => {
    setResolveModal({ nota, pedidoId, modelo: mod })
    setPreValid(null)
    loadPreValidacaoModal(pedidoId, mod)
  }

  const handleSaveDestinatarioFix = async () => {
    if (!resolveModal || !destForm) return
    setSavingFixKey('DEST')
    try {
      await adminFetch(`/api/admin/notas-fiscais/corrigir-pedido/${resolveModal.pedidoId}`, {
        method: 'PATCH',
        body: destForm,
      })
      toast.success('Dados do destinatário atualizados!')
      await loadPreValidacaoModal(resolveModal.pedidoId, resolveModal.modelo)
    } catch (err) {
      toast.error(err.message || 'Erro ao salvar destinatário')
    } finally {
      setSavingFixKey('')
    }
  }

  const handleSaveItemFix = async (produtoId, overrideForm = null) => {
    const payload = overrideForm || itemForms[produtoId]
    if (!produtoId || !payload) return
    setSavingFixKey(`PROD-${produtoId}`)
    try {
      await adminFetch(`/api/admin/notas-fiscais/corrigir-produto/${produtoId}`, {
        method: 'PATCH',
        body: payload,
      })
      toast.success('Cadastro fiscal do produto corrigido!')
      if (resolveModal) {
        await loadPreValidacaoModal(resolveModal.pedidoId, resolveModal.modelo)
      }
      loadMonitorAndList({ silent: true })
    } catch (err) {
      toast.error(err.message || 'Erro ao corrigir produto')
    } finally {
      setSavingFixKey('')
    }
  }

  const handleReemitirOuEmitirNoModal = async () => {
    if (!resolveModal) return
    setReemitting(true)
    try {
      let nf
      if (resolveModal.nota?.id) {
        nf = await adminFetch(`/api/admin/notas-fiscais/${resolveModal.nota.id}/reemitir`, { method: 'POST' })
      } else {
        nf = await adminFetch('/api/admin/notas-fiscais/emitir', {
          method: 'POST',
          body: { pedidoId: resolveModal.pedidoId, modelo: resolveModal.modelo },
        })
      }
      if (nf.status === 'AUTORIZADA') {
        toast.success(`${nf.modelo} #${nf.numero} AUTORIZADA com sucesso!`)
        setResolveModal(null)
      } else if (nf.status === 'REJEITADA') {
        toast.error(`Ainda rejeitada (${nf.codigoSefaz || 'SEFAZ'}): ${nf.mensagemRetorno}`)
        setResolveModal((prev) => (prev ? { ...prev, nota: nf } : null))
      } else {
        toast.success(`${nf.modelo} enviada para processamento SEFAZ!`)
        setResolveModal(null)
      }
      loadMonitorAndList({ silent: false })
      if (tab === 'PENDENTES') loadPendentes()
    } catch (err) {
      toast.error(err.message || 'Não foi possível transmitir a nota')
    } finally {
      setReemitting(false)
    }
  }

  // ---- Inutilização ----
  const handleInutilizarSubmit = async (e) => {
    e.preventDefault()
    if (!inutForm.numeroInicial || !inutForm.numeroFinal) {
      toast.error('Informe o número inicial e final da faixa a inutilizar.')
      return
    }
    if (inutForm.justificativa.trim().length < 15) {
      toast.error('A justificativa SEFAZ deve ter no mínimo 15 caracteres.')
      return
    }
    setInutSaving(true)
    try {
      await adminFetch('/api/admin/notas-fiscais/inutilizar', {
        method: 'POST',
        body: {
          modelo: inutForm.modelo,
          serie: inutForm.serie,
          ano: Number(inutForm.ano),
          numeroInicial: Number(inutForm.numeroInicial),
          numeroFinal: Number(inutForm.numeroFinal),
          justificativa: inutForm.justificativa.trim(),
        },
      })
      toast.success('Faixa de numeração inutilizada com sucesso e XML salvo no PostgreSQL!')
      setInutForm((prev) => ({ ...prev, numeroInicial: '', numeroFinal: '', justificativa: '' }))
      loadInutilizacoes()
      loadMonitorAndList({ silent: true })
    } catch (err) {
      toast.error(err.message || 'Erro ao inutilizar numeração')
    } finally {
      setInutSaving(false)
    }
  }

  // ---- Saúde Fiscal do Catálogo ----
  const handleCorrigirTodosCatalogo = async () => {
    if (
      !window.confirm(
        'Aplicar o Motor Fiscal de Autopeças para preencher/corrigir automaticamente todos os produtos com NCM, CEST, CFOP, CSOSN ou Origem pendentes?'
      )
    ) {
      return
    }
    setFixingAllCatalog(true)
    try {
      const res = await adminFetch('/api/admin/notas-fiscais/auditoria-catalogo/corrigir-todos', { method: 'POST' })
      toast.success(
        `${res.corrigidos} produto(s) corrigido(s)! Saúde fiscal do catálogo: ${res.saudeCatalogoPct}%.`
      )
      loadCatalogo()
      loadMonitorAndList({ silent: true })
    } catch (err) {
      toast.error(err.message || 'Erro ao sanear catálogo fiscal')
    } finally {
      setFixingAllCatalog(false)
    }
  }

  const handleQuickApplyCatalogSuggestion = async (prod) => {
    if (!prod?.sugestao) return
    try {
      await adminFetch(`/api/admin/notas-fiscais/corrigir-produto/${prod.id}`, {
        method: 'PATCH',
        body: {
          ncm: prod.sugestao.ncm,
          cest: prod.sugestao.cest || '',
          cfop: prod.sugestao.cfop,
          csosn: prod.sugestao.csosn,
          origem: prod.sugestao.origem || '0',
          unidadeComercial: prod.sugestao.unidadeComercial || 'UN',
        },
      })
      toast.success(`"${prod.name}" corrigido com NCM ${prod.sugestao.ncm}!`)
      loadCatalogo()
      loadMonitorAndList({ silent: true })
    } catch (err) {
      toast.error(err.message || 'Erro ao aplicar sugestão fiscal')
    }
  }

  const openEditProdFiscal = (prod) => {
    setEditingProdFiscal(prod)
    setProdFiscalForm({
      ncm: prod.ncm || prod.sugestao?.ncm || '',
      cest: prod.cest || prod.sugestao?.cest || '',
      cfop: prod.cfop || prod.sugestao?.cfop || '5102',
      csosn: prod.csosn || prod.sugestao?.csosn || '102',
      origem: prod.origem || '0',
      unidadeComercial: prod.unidadeComercial || 'UN',
    })
  }

  const handleSaveEditProdFiscal = async (e) => {
    e.preventDefault()
    if (!editingProdFiscal) return
    setSavingProdFiscal(true)
    try {
      await adminFetch(`/api/admin/notas-fiscais/corrigir-produto/${editingProdFiscal.id}`, {
        method: 'PATCH',
        body: prodFiscalForm,
      })
      toast.success(`Cadastro fiscal de "${editingProdFiscal.name}" atualizado!`)
      setEditingProdFiscal(null)
      loadCatalogo()
      loadMonitorAndList({ silent: true })
    } catch (err) {
      toast.error(err.message || 'Erro ao salvar cadastro fiscal')
    } finally {
      setSavingProdFiscal(false)
    }
  }

  const integracao = monitor?.integracao
  const resumo = monitor?.resumo
  const rejeitadasRecentes = monitor?.rejeitadasRecentes || []
  const eventosRecentes = monitor?.eventosRecentes || []

  const catalogoFiltrado = (catalogoData?.produtos || []).filter((p) => {
    const q = catalogoBusca.trim().toLowerCase()
    if (!q) return true
    return (
      p.name?.toLowerCase().includes(q) ||
      p.sku?.toLowerCase().includes(q) ||
      p.ncm?.toLowerCase().includes(q) ||
      p.categoriaNome?.toLowerCase().includes(q)
    )
  })

  return (
    <AdminLayout
      eyebrow="Monitoramento Fiscal em Tempo Real · SEFAZ-SP"
      title="Central Fiscal — Notas Fiscais (NFC-e / NF-e)"
      subtitle="Acompanhe em tempo real notas autorizando, cancelamentos, inutilizações, pré-validação antifalhas, tratamento de rejeições e guarda de XML no PostgreSQL."
      actions={
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="admin-icon-btn"
            onClick={handleSincronizarProcessando}
            disabled={syncingBatch}
            title="Consultar na SEFAZ todas as notas em processamento"
          >
            <FaSyncAlt className={syncingBatch ? 'fa-spin' : ''} />{' '}
            {syncingBatch ? 'Sincronizando...' : 'Sincronizar SEFAZ'}
          </button>
          {isAdmin && (
            <>
              <button
                type="button"
                className="admin-icon-btn"
                style={{ borderColor: 'rgba(59, 130, 246, 0.5)', color: '#93c5fd' }}
                onClick={() => setZipModalOpen(true)}
                title="Baixar pacote de XMLs salvos no PostgreSQL para a contabilidade"
              >
                <FaFileArchive /> Lote XML (.zip)
              </button>
              <AdminExportButtons modulo="notas" />
            </>
          )}
        </div>
      }
    >
      {/* Barra de Status do Gateway + Controle Ao Vivo */}
      <div
        className="panel"
        style={{
          padding: '12px 16px',
          borderRadius: 8,
          border: `1px solid ${integracao?.focusConfigurado ? 'rgba(34, 197, 94, 0.42)' : 'rgba(245, 158, 11, 0.42)'}`,
          background: integracao?.focusConfigurado ? 'rgba(34, 197, 94, 0.08)' : 'rgba(245, 158, 11, 0.07)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
          fontSize: '0.82rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <FaInfoCircle style={{ color: integracao?.focusConfigurado ? '#4ade80' : '#fbbf24', fontSize: '1.15rem', flexShrink: 0 }} />
          <div>
            <strong>
              Gateway: {integracao?.provider === 'FOCUS_NFE' ? `Focus NFe (${integracao.ambiente})` : 'MODO SIMULADO'}
              {' · '}
              <span style={{ color: '#4ade80' }}>
                <FaShieldAlt style={{ verticalAlign: 'middle' }} /> Pré-validação Antifalhas Ativa
              </span>
              {' · '}
              <span style={{ color: '#93c5fd' }}>
                <FaDatabase style={{ verticalAlign: 'middle' }} /> XML salvo no PostgreSQL
              </span>
            </strong>
            <span style={{ display: 'block', color: 'var(--gray)', fontSize: '0.75rem', marginTop: 2 }}>
              {integracao?.focusConfigurado
                ? `CNPJ Emitente: ${integracao.emitenteCnpj} (${integracao.emitenteUf} · CRT ${integracao.crt}) · Transmissão oficial integrada à SEFAZ-SP.`
                : `CNPJ ${integracao?.emitenteCnpj || '24642205000139'} (${integracao?.emitenteUf || 'SP'}) · Pré-validação SEFAZ e gravação de XML 4.00 ativas em modo simulado. Para transmitir à SEFAZ-SP, defina FISCAL_PROVIDER=FOCUS_NFE e FOCUS_NFE_TOKEN no Render.`}
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span
            className="mono"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '4px 10px',
              borderRadius: 999,
              fontSize: '0.72rem',
              background: liveEnabled ? 'rgba(34, 197, 94, 0.16)' : 'rgba(161, 161, 170, 0.14)',
              border: `1px solid ${liveEnabled ? 'rgba(34, 197, 94, 0.45)' : 'var(--line)'}`,
              color: liveEnabled ? '#4ade80' : 'var(--gray)',
            }}
          >
            <FaBroadcastTower /> {liveEnabled ? `AO VIVO (${pollSeconds}s)` : 'PAUSADO'}
          </span>
          <select
            className="admin-select mono"
            style={{ padding: '5px 8px', fontSize: '0.75rem' }}
            value={pollSeconds}
            onChange={(e) => setPollSeconds(Number(e.target.value))}
            aria-label="Intervalo de atualização em tempo real"
          >
            <option value={5}>Atualizar: 5s</option>
            <option value={10}>Atualizar: 10s</option>
            <option value={30}>Atualizar: 30s</option>
          </select>
          <button
            type="button"
            className="admin-icon-btn"
            onClick={() => setLiveEnabled((v) => !v)}
            title={liveEnabled ? 'Pausar atualização automática' : 'Retomar monitoramento em tempo real'}
          >
            {liveEnabled ? <FaPause /> : <FaPlay />}
          </button>
          <button
            type="button"
            className="admin-icon-btn"
            onClick={() => loadMonitorAndList({ silent: false })}
            title="Atualizar agora"
          >
            <FaSyncAlt />
          </button>
        </div>
      </div>

      {/* KPIs Fiscais em Tempo Real */}
      <div className="admin-kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))' }}>
        <div
          className="admin-kpi-card panel"
          style={{ cursor: 'pointer' }}
          onClick={() => { setTab('MONITOR'); setStatus('AUTORIZADA') }}
        >
          <div className="admin-kpi-top">
            <span className="admin-kpi-label">Autorizadas</span>
            <span className="admin-kpi-icon is-green"><FaCheckCircle /></span>
          </div>
          <strong className="admin-kpi-value" style={{ color: '#4ade80' }}>{resumo?.autorizadas ?? 0}</strong>
          <span className="admin-kpi-foot mono">
            Hoje: {formatCurrency(Number(resumo?.valorAutorizadoHoje || 0))}
          </span>
        </div>

        <div
          className="admin-kpi-card panel"
          style={{ cursor: 'pointer' }}
          onClick={() => { setTab('MONITOR'); setStatus('PROCESSANDO') }}
        >
          <div className="admin-kpi-top">
            <span className="admin-kpi-label">Autorizando</span>
            <span className="admin-kpi-icon is-amber"><FaClock /></span>
          </div>
          <strong className="admin-kpi-value" style={{ color: '#fbbf24' }}>{resumo?.processando ?? 0}</strong>
          <span className="admin-kpi-foot mono">Em fila na SEFAZ</span>
        </div>

        <div
          className="admin-kpi-card panel"
          style={{
            cursor: 'pointer',
            borderColor: (resumo?.rejeitadas || 0) > 0 ? 'rgba(239, 68, 68, 0.7)' : undefined,
            background: (resumo?.rejeitadas || 0) > 0 ? 'rgba(239, 68, 68, 0.08)' : undefined,
          }}
          onClick={() => setTab('REJEICOES')}
        >
          <div className="admin-kpi-top">
            <span className="admin-kpi-label">Rejeitadas</span>
            <span className="admin-kpi-icon"><FaExclamationTriangle /></span>
          </div>
          <strong className="admin-kpi-value" style={{ color: (resumo?.rejeitadas || 0) > 0 ? '#f87171' : '#fff' }}>
            {resumo?.rejeitadas ?? 0}
          </strong>
          <span className="admin-kpi-foot mono">
            {(resumo?.rejeitadas || 0) > 0 ? 'Clique para tratar agora' : 'Nenhuma rejeição ativa'}
          </span>
        </div>

        <div
          className="admin-kpi-card panel"
          style={{ cursor: 'pointer' }}
          onClick={() => setTab('PENDENTES')}
        >
          <div className="admin-kpi-top">
            <span className="admin-kpi-label">Vendas s/ Nota</span>
            <span className="admin-kpi-icon is-blue"><FaPaperPlane /></span>
          </div>
          <strong className="admin-kpi-value">{resumo?.vendasSemNota ?? 0}</strong>
          <span className="admin-kpi-foot mono">Aguardando emissão</span>
        </div>

        <div
          className="admin-kpi-card panel"
          style={{ cursor: 'pointer' }}
          onClick={() => setTab('INUTILIZACOES')}
        >
          <div className="admin-kpi-top">
            <span className="admin-kpi-label">Canc. / Inutil.</span>
            <span className="admin-kpi-icon"><FaBan /></span>
          </div>
          <strong className="admin-kpi-value">
            {resumo?.canceladas ?? 0} <span style={{ fontSize: '0.9rem', color: 'var(--gray)' }}>/ {resumo?.inutilizadas ?? 0}</span>
          </strong>
          <span className="admin-kpi-foot mono">Eventos homologados</span>
        </div>

        <div
          className="admin-kpi-card panel"
          style={{
            cursor: 'pointer',
            borderColor: (resumo?.produtosComPendencia || 0) > 0 ? 'rgba(245, 158, 11, 0.55)' : 'rgba(34, 197, 94, 0.45)',
          }}
          onClick={() => setTab('CATALOGO')}
        >
          <div className="admin-kpi-top">
            <span className="admin-kpi-label">Saúde Catálogo</span>
            <span className={`admin-kpi-icon ${(resumo?.produtosComPendencia || 0) > 0 ? 'is-amber' : 'is-green'}`}>
              <FaShieldAlt />
            </span>
          </div>
          <strong
            className="admin-kpi-value"
            style={{ color: (resumo?.produtosComPendencia || 0) > 0 ? '#fbbf24' : '#4ade80' }}
          >
            {resumo ? `${resumo.saudeCatalogoPct}%` : '—'}
          </strong>
          <span className="admin-kpi-foot mono">
            {resumo?.produtosComPendencia || 0} produto(s) p/ ajustar
          </span>
        </div>
      </div>

      {/* Abas da Central Fiscal */}
      <div className="admin-tabs">
        <button
          type="button"
          className={`admin-tab ${tab === 'MONITOR' ? 'is-active' : ''}`}
          onClick={() => setTab('MONITOR')}
        >
          <FaBroadcastTower /> Monitor em Tempo Real ({resumo?.totalNotas ?? pageData.totalElements})
        </button>
        <button
          type="button"
          className={`admin-tab ${tab === 'REJEICOES' ? 'is-active' : ''}`}
          onClick={() => setTab('REJEICOES')}
        >
          <FaExclamationTriangle /> Tratar Rejeições ({resumo?.rejeitadas ?? 0})
        </button>
        <button
          type="button"
          className={`admin-tab ${tab === 'PENDENTES' ? 'is-active' : ''}`}
          onClick={() => setTab('PENDENTES')}
        >
          <FaPaperPlane /> Vendas sem Nota ({resumo?.vendasSemNota ?? 0})
        </button>
        <button
          type="button"
          className={`admin-tab ${tab === 'INUTILIZACOES' ? 'is-active' : ''}`}
          onClick={() => setTab('INUTILIZACOES')}
        >
          <FaBan /> Cancelamentos &amp; Inutilizações
        </button>
        <button
          type="button"
          className={`admin-tab ${tab === 'CATALOGO' ? 'is-active' : ''}`}
          onClick={() => setTab('CATALOGO')}
        >
          <FaShieldAlt /> Saúde Fiscal do Catálogo ({resumo?.produtosComPendencia ?? 0} pend.)
        </button>
      </div>

      {/* ==================== ABA 1: MONITOR EM TEMPO REAL ==================== */}
      <AnimatedSwitchPanel activeKey={tab}>
      {tab === 'MONITOR' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="admin-toolbar panel">
            <input
              className="admin-search-input"
              placeholder="Buscar por número, chave de acesso, código SEFAZ, #pedido ou cliente..."
              value={busca}
              onChange={(e) => {
                setBusca(e.target.value)
                setPage(0)
              }}
            />
            <select className="admin-select" value={modelo} onChange={(e) => setModelo(e.target.value)}>
              <option value="">Todos os modelos</option>
              <option value="NFCE">NFC-e (Modelo 65 · Balcão)</option>
              <option value="NFE">NF-e (Modelo 55 · E-commerce)</option>
            </select>
            <select className="admin-select" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Todos os status</option>
              <option value="AUTORIZADA">Autorizadas</option>
              <option value="PROCESSANDO">Processando / Autorizando</option>
              <option value="REJEITADA">Rejeitadas</option>
              <option value="CANCELADA">Canceladas</option>
            </select>
          </div>

          <div className="admin-card panel">
            <div className="admin-card-head">
              <h2><FaFileInvoice /> Notas Fiscais Emitidas &amp; Em Transmissão</h2>
              {monitor?.atualizadoEm && (
                <span className="admin-subtext mono">Última leitura: {formatDate(monitor.atualizadoEm)}</span>
              )}
            </div>
            {loading && pageData.content.length === 0 ? (
              <div className="skeleton" style={{ height: 240 }} />
            ) : pageData.content.length === 0 ? (
              <p className="admin-subtext">
                Nenhuma nota fiscal encontrada com os filtros atuais. Use a aba <strong>Vendas sem Nota</strong> para emitir notas das vendas concluídas.
              </p>
            ) : (
              <>
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Nota / Modelo</th>
                        <th>Venda / Cliente</th>
                        <th>Chave / Retorno SEFAZ</th>
                        <th>Valor / Tributos</th>
                        <th>Status</th>
                        <th>Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pageData.content.map((nf) => (
                        <tr key={nf.id}>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                              <span className={`admin-badge ${nf.modelo === 'NFCE' ? 'admin-badge-blue' : 'admin-badge-amber'}`}>
                                {nf.modelo === 'NFCE' ? 'NFC-e 65' : 'NF-e 55'}
                              </span>
                              <strong className="mono">#{nf.numero || '—'}</strong>
                              <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--gray)' }}>
                                S{nf.serie || '1'}
                              </span>
                            </div>
                            <span className="admin-subtext mono">
                              {formatDate(nf.emitidaEm || nf.criadoEm)} · {nf.ambiente}
                              {nf.tentativasEmissao > 1 ? ` · ${nf.tentativasEmissao}ª tent.` : ''}
                            </span>
                          </td>
                          <td>
                            <strong>{nf.clienteNome}</strong>
                            <span className="admin-subtext mono">
                              {nf.canalVenda === 'BALCAO' ? 'PDV' : 'Site'} #{String(nf.pedidoId).padStart(4, '0')}
                              {nf.numeroCupomFiscal ? ` · ${nf.numeroCupomFiscal}` : ''}
                              {nf.cpfNota ? ` · Doc: ${nf.cpfNota}` : ''}
                            </span>
                          </td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                              {nf.codigoSefaz && (
                                <span className={`admin-badge ${nf.status === 'REJEITADA' ? 'admin-badge-red' : 'admin-badge-green'}`}>
                                  cStat {nf.codigoSefaz}
                                </span>
                              )}
                              {nf.chaveAcesso ? (
                                <>
                                  <span className="mono" style={{ fontSize: '0.71rem', color: '#e4e4e7' }}>
                                    {nf.chaveAcesso.slice(0, 14)}…{nf.chaveAcesso.slice(-8)}
                                  </span>
                                  <button
                                    type="button"
                                    className="admin-icon-btn"
                                    style={{ padding: '2px 6px' }}
                                    onClick={() => {
                                      navigator.clipboard?.writeText(nf.chaveAcesso)
                                      toast.success('Chave de acesso copiada!')
                                    }}
                                    title="Copiar chave de 44 dígitos"
                                  >
                                    <FaCopy />
                                  </button>
                                </>
                              ) : (
                                <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--gray)' }}>
                                  Ref: {nf.referencia}
                                </span>
                              )}
                              {nf.temXmlSalvo && (
                                <span className="mono" style={{ fontSize: '0.67rem', color: '#4ade80' }}>
                                  ● XML PostgreSQL
                                </span>
                              )}
                            </div>
                            <span className="admin-subtext" style={{ fontSize: '0.72rem' }}>
                              {nf.mensagemRetorno || '—'}
                            </span>
                          </td>
                          <td className="mono">
                            <strong style={{ color: '#4ade80' }}>{formatCurrency(Number(nf.valorTotal || 0))}</strong>
                            {nf.valorTributosAprox != null && (
                              <span className="admin-subtext">
                                Trib. ~{formatCurrency(Number(nf.valorTributosAprox))}
                              </span>
                            )}
                          </td>
                          <td>
                            <span className={`admin-badge ${statusBadgeClass(nf.status)}`}>
                              {nf.status}
                            </span>
                            {nf.motivoCancelamento && (
                              <span className="admin-subtext" style={{ color: '#f87171', fontSize: '0.7rem' }}>
                                {nf.motivoCancelamento}
                              </span>
                            )}
                          </td>
                          <td>
                            <div className="admin-row-actions">
                              {nf.status === 'REJEITADA' && (
                                <button
                                  type="button"
                                  className="admin-icon-btn is-primary"
                                  onClick={() => openResolveModal({ nota: nf, pedidoId: nf.pedidoId, modelo: nf.modelo })}
                                  title="Diagnosticar rejeição, corrigir cadastro e reemitir"
                                >
                                  <FaWrench /> Tratar
                                </button>
                              )}
                              <button
                                type="button"
                                className="admin-icon-btn"
                                onClick={() => handleDownloadXml(nf)}
                                title="Baixar XML salvo no PostgreSQL"
                              >
                                <FaDownload /> XML
                              </button>
                              {nf.danfeUrl && (
                                <a
                                  href={nf.danfeUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="admin-icon-btn"
                                  title="Abrir DANFE / PDF"
                                >
                                  <FaExternalLinkAlt /> DANFE
                                </a>
                              )}
                              <button
                                type="button"
                                className="admin-icon-btn"
                                onClick={() => openEventsModal(nf)}
                                title="Ver timeline de eventos SEFAZ desta nota"
                              >
                                <FaHistory />
                              </button>
                              {nf.status === 'PROCESSANDO' && (
                                <button
                                  type="button"
                                  className="admin-icon-btn"
                                  onClick={() => handleConsultar(nf)}
                                  title="Consultar status na SEFAZ"
                                >
                                  <FaSyncAlt />
                                </button>
                              )}
                              {isAdmin && nf.status === 'AUTORIZADA' && (
                                <button
                                  type="button"
                                  className="admin-icon-btn is-danger"
                                  onClick={() => {
                                    setCancelTarget(nf)
                                    setCancelMotivo('')
                                  }}
                                  title="Cancelar nota fiscal na SEFAZ"
                                >
                                  <FaTimesCircle />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="admin-pagination">
                  <span className="mono">
                    Total: {pageData.totalElements} nota(s) · Página {page + 1} de {Math.max(1, pageData.totalPages)}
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

          {/* Feed de Atividade Fiscal em Tempo Real */}
          <div className="admin-card panel">
            <div className="admin-card-head">
              <h2><FaHistory /> Log de Eventos Fiscais em Tempo Real (Últimos {eventosRecentes.length})</h2>
              <span className="admin-subtext">Registra todas as pré-validações, autorizações, rejeições, correções, cancelamentos e inutilizações.</span>
            </div>
            {eventosRecentes.length === 0 ? (
              <p className="admin-subtext">Nenhum evento fiscal registrado ainda.</p>
            ) : (
              <div className="admin-table-wrap" style={{ maxHeight: 320, overflowY: 'auto' }}>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Horário</th>
                      <th>Evento</th>
                      <th>Ref / Pedido</th>
                      <th>Operador</th>
                      <th>Detalhe SEFAZ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {eventosRecentes.map((ev) => (
                      <tr key={ev.id}>
                        <td className="mono" style={{ whiteSpace: 'nowrap', fontSize: '0.74rem' }}>
                          {formatDate(ev.criadoEm)}
                        </td>
                        <td>
                          <span className={`admin-badge ${eventBadgeClass(ev.tipoEvento)}`}>
                            {ev.tipoEvento}
                          </span>
                          {ev.codigoSefaz && (
                            <span className="mono" style={{ marginLeft: 6, fontSize: '0.7rem', color: 'var(--gray)' }}>
                              [{ev.codigoSefaz}]
                            </span>
                          )}
                        </td>
                        <td className="mono" style={{ fontSize: '0.74rem' }}>
                          {ev.modelo || 'SISTEMA'}
                          {ev.pedidoId ? ` · Venda #${ev.pedidoId}` : ''}
                        </td>
                        <td style={{ fontSize: '0.78rem' }}>{ev.operadorNome || 'Sistema'}</td>
                        <td style={{ fontSize: '0.76rem', color: '#e4e4e7' }}>{ev.mensagem}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== ABA 2: CENTRAL DE TRATAMENTO DE REJEIÇÕES ==================== */}
      {tab === 'REJEICOES' && (
        <div className="admin-card panel">
          <div className="admin-card-head">
            <div>
              <h2><FaExclamationTriangle style={{ color: '#f87171' }} /> Central de Tratamento de Rejeições SEFAZ</h2>
              <span className="admin-subtext">
                Cada rejeição exibe o diagnóstico automático da SEFAZ e permite corrigir produto ou cliente e reemitir sem sair desta tela.
              </span>
            </div>
          </div>

          {rejeitadasRecentes.length === 0 ? (
            <div style={{ padding: '28px 16px', textAlign: 'center' }}>
              <FaCheckCircle style={{ fontSize: '2.2rem', color: '#4ade80', marginBottom: 8 }} />
              <h3 style={{ margin: '0 0 6px', color: '#fff' }}>Nenhuma nota rejeitada pendente!</h3>
              <p className="admin-subtext" style={{ margin: 0 }}>
                Todas as emissões transmitidas estão livres de rejeições. A pré-validação preventiva protege novas notas automaticamente.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {rejeitadasRecentes.map((nf) => (
                <div
                  key={nf.id}
                  className="panel"
                  style={{
                    padding: '16px 18px',
                    borderColor: 'rgba(239, 68, 68, 0.5)',
                    background: 'rgba(239, 68, 68, 0.05)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span className="admin-badge admin-badge-red">
                          cStat {nf.diagnosticoRejeicao?.codigoSefaz || nf.codigoSefaz || 'ERRO'}
                        </span>
                        <span className="admin-badge admin-badge-blue">{nf.modelo}</span>
                        <strong style={{ color: '#fff' }}>
                          {nf.diagnosticoRejeicao?.tituloAmigavel || 'Rejeição SEFAZ'}
                        </strong>
                        <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--gray)' }}>
                          Venda #{nf.pedidoId} · {nf.clienteNome} · {formatCurrency(Number(nf.valorTotal || 0))}
                        </span>
                      </div>
                      <p style={{ margin: '6px 0 0', fontSize: '0.82rem', color: '#fca5a5' }}>
                        <strong>Retorno SEFAZ:</strong> {nf.mensagemRetorno || 'Erro não detalhado'}
                      </p>
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => openResolveModal({ nota: nf, pedidoId: nf.pedidoId, modelo: nf.modelo })}
                      >
                        <FaWrench /> Corrigir Cadastro &amp; Reemitir
                      </button>
                      <button
                        type="button"
                        className="admin-icon-btn"
                        onClick={() => handleConsultar(nf)}
                      >
                        <FaSyncAlt /> Consultar SEFAZ
                      </button>
                    </div>
                  </div>

                  {nf.diagnosticoRejeicao && (
                    <div
                      style={{
                        padding: '10px 12px',
                        borderRadius: 6,
                        background: 'var(--surface-2)',
                        border: '1px solid var(--line)',
                        fontSize: '0.78rem',
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                        gap: 10,
                      }}
                    >
                      <div>
                        <span className="mono" style={{ color: 'var(--gray)', fontSize: '0.68rem', display: 'block' }}>CAUSA PROVÁVEL</span>
                        <span style={{ color: '#e4e4e7' }}>{nf.diagnosticoRejeicao.causaProvavel}</span>
                      </div>
                      <div>
                        <span className="mono" style={{ color: '#4ade80', fontSize: '0.68rem', display: 'block' }}>AÇÃO RECOMENDADA</span>
                        <span style={{ color: '#fff' }}>{nf.diagnosticoRejeicao.acaoRecomendada}</span>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==================== ABA 3: FILA DE VENDAS SEM NOTA ==================== */}
      {tab === 'PENDENTES' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="admin-toolbar panel" style={{ justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              {[
                { code: 'TODOS', label: 'Todos os Canais' },
                { code: 'BALCAO', label: 'Balcão (PDV · NFC-e)' },
                { code: 'ONLINE', label: 'E-commerce (Site · NF-e)' },
              ].map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  className={`admin-icon-btn ${pendentesCanal === opt.code ? 'is-primary' : ''}`}
                  onClick={() => setPendentesCanal(opt.code)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <button type="button" className="admin-icon-btn" onClick={loadPendentes}>
              <FaSyncAlt /> Revalidar Fila
            </button>
          </div>

          <div className="admin-card panel">
            <div className="admin-card-head">
              <h2><FaPaperPlane /> Vendas Concluídas sem Nota Fiscal ({vendasPendentes.length})</h2>
              <span className="admin-subtext">Pré-validação automática em cada venda antes de transmitir à SEFAZ.</span>
            </div>

            {loadingPendentes ? (
              <div className="skeleton" style={{ height: 220 }} />
            ) : vendasPendentes.length === 0 ? (
              <p className="admin-subtext">Todas as vendas recentes já possuem nota fiscal emitida!</p>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Venda / Canal</th>
                      <th>Cliente</th>
                      <th>Total</th>
                      <th>Pré-Validação SEFAZ</th>
                      <th>Ação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {vendasPendentes.map((v) => (
                      <tr key={v.pedidoId}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span className={`admin-badge ${v.canalVenda === 'BALCAO' ? 'admin-badge-blue' : 'admin-badge-amber'}`}>
                              {v.canalVenda === 'BALCAO' ? 'PDV · NFC-e' : 'Site · NF-e'}
                            </span>
                            <strong className="mono">#{String(v.pedidoId).padStart(4, '0')}</strong>
                          </div>
                          <span className="admin-subtext mono">
                            {formatDate(v.criadoEm)}
                            {v.numeroCupomFiscal ? ` · ${v.numeroCupomFiscal}` : ''}
                          </span>
                        </td>
                        <td>
                          <strong>{v.clienteNome}</strong>
                          <span className="admin-subtext mono">{v.cpfNota ? `Doc: ${v.cpfNota}` : 'Consumidor Final'}</span>
                        </td>
                        <td className="mono" style={{ color: '#4ade80' }}>
                          <strong>{formatCurrency(Number(v.total || 0))}</strong>
                        </td>
                        <td>
                          {v.aptoParaEmissao ? (
                            <span className="admin-badge admin-badge-green">
                              <FaCheckCircle /> Pronta p/ SEFAZ
                            </span>
                          ) : (
                            <div>
                              <span className="admin-badge admin-badge-red">
                                <FaExclamationTriangle /> {v.quantidadeErros} pendência(s)
                              </span>
                              <span className="admin-subtext" style={{ color: '#fca5a5', fontSize: '0.72rem' }}>
                                {v.resumoErros?.[0]}
                              </span>
                            </div>
                          )}
                        </td>
                        <td>
                          <div className="admin-row-actions">
                            {v.aptoParaEmissao ? (
                              <button
                                type="button"
                                className="admin-icon-btn is-primary"
                                disabled={emittingPedidoId === v.pedidoId}
                                onClick={() => handleEmitirPendente(v)}
                              >
                                <FaPaperPlane />{' '}
                                {emittingPedidoId === v.pedidoId ? 'Emitindo...' : `Emitir ${v.modeloSugerido}`}
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="admin-icon-btn is-primary"
                                onClick={() => openResolveModal({ pedidoId: v.pedidoId, modelo: v.modeloSugerido })}
                              >
                                <FaWrench /> Corrigir &amp; Emitir
                              </button>
                            )}
                            <button
                              type="button"
                              className="admin-icon-btn"
                              onClick={() => openResolveModal({ pedidoId: v.pedidoId, modelo: v.modeloSugerido })}
                              title="Inspecionar itens e destinatário antes de emitir"
                            >
                              Auditar
                            </button>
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
      )}

      {/* ==================== ABA 4: CANCELAMENTOS & INUTILIZAÇÕES ==================== */}
      {tab === 'INUTILIZACOES' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {isAdmin && (
            <div className="admin-card panel">
              <div className="admin-card-head">
                <div>
                  <h2><FaBan /> Inutilizar Faixa de Numeração (SEFAZ-SP)</h2>
                  <span className="admin-subtext">
                    Use quando houver salto de numeração por falha técnica ou rejeição irreversível, mantendo a sequência fiscal regular.
                  </span>
                </div>
              </div>
              <form onSubmit={handleInutilizarSubmit} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12, alignItems: 'end' }}>
                <div className="form-field" style={{ marginBottom: 0 }}>
                  <label>Modelo</label>
                  <select
                    className="admin-select"
                    value={inutForm.modelo}
                    onChange={(e) => setInutForm((f) => ({ ...f, modelo: e.target.value }))}
                  >
                    <option value="NFCE">NFC-e (65)</option>
                    <option value="NFE">NF-e (55)</option>
                  </select>
                </div>
                <div className="form-field" style={{ marginBottom: 0 }}>
                  <label>Série</label>
                  <input
                    type="text"
                    value={inutForm.serie}
                    onChange={(e) => setInutForm((f) => ({ ...f, serie: e.target.value }))}
                    required
                  />
                </div>
                <div className="form-field" style={{ marginBottom: 0 }}>
                  <label>Ano</label>
                  <input
                    type="number"
                    value={inutForm.ano}
                    onChange={(e) => setInutForm((f) => ({ ...f, ano: e.target.value }))}
                    required
                  />
                </div>
                <div className="form-field" style={{ marginBottom: 0 }}>
                  <label>Número Inicial</label>
                  <input
                    type="number"
                    min="1"
                    placeholder="Ex: 15"
                    value={inutForm.numeroInicial}
                    onChange={(e) => setInutForm((f) => ({ ...f, numeroInicial: e.target.value }))}
                    required
                  />
                </div>
                <div className="form-field" style={{ marginBottom: 0 }}>
                  <label>Número Final</label>
                  <input
                    type="number"
                    min="1"
                    placeholder="Ex: 15"
                    value={inutForm.numeroFinal}
                    onChange={(e) => setInutForm((f) => ({ ...f, numeroFinal: e.target.value }))}
                    required
                  />
                </div>
                <div className="form-field" style={{ marginBottom: 0, gridColumn: '1 / -1' }}>
                  <label>Justificativa Oficial SEFAZ (mínimo 15 caracteres)</label>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <input
                      type="text"
                      style={{ flex: 1, minWidth: 260 }}
                      placeholder="Ex: Quebra de sequência numérica por falha de transmissão no terminal PDV 1."
                      value={inutForm.justificativa}
                      onChange={(e) => setInutForm((f) => ({ ...f, justificativa: e.target.value }))}
                      minLength={15}
                      required
                    />
                    <button type="submit" className="btn btn-primary" disabled={inutSaving}>
                      <FaBan /> {inutSaving ? 'Inutilizando...' : 'Inutilizar Numeração'}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          )}

          <div className="admin-card panel">
            <div className="admin-card-head">
              <h2>Faixas Inutilizadas ({inutilizacoes.length})</h2>
            </div>
            {loadingInut ? (
              <div className="skeleton" style={{ height: 140 }} />
            ) : inutilizacoes.length === 0 ? (
              <p className="admin-subtext">Nenhuma inutilização de numeração registrada.</p>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Modelo / Série</th>
                      <th>Faixa</th>
                      <th>Protocolo / Retorno</th>
                      <th>Justificativa</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inutilizacoes.map((inut) => (
                      <tr key={inut.id}>
                        <td>
                          <span className={`admin-badge ${inut.modelo === 'NFCE' ? 'admin-badge-blue' : 'admin-badge-amber'}`}>
                            {inut.modelo}
                          </span>{' '}
                          <span className="mono">S{inut.serie} / {inut.ano}</span>
                          <span className="admin-subtext mono">{formatDate(inut.criadoEm)} · {inut.operadorNome}</span>
                        </td>
                        <td className="mono">
                          <strong>{inut.numeroInicial} até {inut.numeroFinal}</strong>
                        </td>
                        <td className="mono" style={{ fontSize: '0.75rem' }}>
                          {inut.protocolo || '—'} ({inut.ambiente})
                          <span className="admin-subtext">{inut.mensagemRetorno}</span>
                        </td>
                        <td style={{ fontSize: '0.78rem' }}>{inut.justificativa}</td>
                        <td>
                          <span className={`admin-badge ${statusBadgeClass(inut.status)}`}>{inut.status}</span>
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
              <h2>Notas Fiscais Canceladas ({canceladasList.length})</h2>
            </div>
            {canceladasList.length === 0 ? (
              <p className="admin-subtext">Nenhuma nota fiscal cancelada.</p>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Nota</th>
                      <th>Cliente / Venda</th>
                      <th>Valor</th>
                      <th>Motivo do Cancelamento</th>
                      <th>XML</th>
                    </tr>
                  </thead>
                  <tbody>
                    {canceladasList.map((nf) => (
                      <tr key={nf.id}>
                        <td className="mono">
                          <strong>{nf.modelo} #{nf.numero}</strong>
                          <span className="admin-subtext">Canc: {formatDate(nf.canceladaEm)}</span>
                        </td>
                        <td>
                          <strong>{nf.clienteNome}</strong>
                          <span className="admin-subtext mono">Venda #{nf.pedidoId}</span>
                        </td>
                        <td className="mono">{formatCurrency(Number(nf.valorTotal || 0))}</td>
                        <td style={{ fontSize: '0.78rem', color: '#fca5a5' }}>{nf.motivoCancelamento || '—'}</td>
                        <td>
                          <button type="button" className="admin-icon-btn" onClick={() => handleDownloadXml(nf)}>
                            <FaDownload /> XML
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== ABA 5: SAÚDE FISCAL DO CATÁLOGO (PREVENÇÃO) ==================== */}
      {tab === 'CATALOGO' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="admin-toolbar panel" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`admin-icon-btn ${somentePendencias ? 'is-primary' : ''}`}
                onClick={() => setSomentePendencias(true)}
              >
                Com Pendência ({catalogoData?.produtosComPendencia ?? 0})
              </button>
              <button
                type="button"
                className={`admin-icon-btn ${!somentePendencias ? 'is-primary' : ''}`}
                onClick={() => setSomentePendencias(false)}
              >
                Todos os Ativos ({catalogoData?.totalProdutosAtivos ?? 0})
              </button>
              <input
                className="admin-search-input"
                style={{ minWidth: 220 }}
                placeholder="Filtrar produto, SKU ou NCM..."
                value={catalogoBusca}
                onChange={(e) => setCatalogoBusca(e.target.value)}
              />
            </div>

            {isAdmin && (catalogoData?.produtosComPendencia || 0) > 0 && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={fixingAllCatalog}
                onClick={handleCorrigirTodosCatalogo}
              >
                <FaMagic />{' '}
                {fixingAllCatalog
                  ? 'Saneando catálogo...'
                  : `Corrigir Todos Automaticamente (${catalogoData.produtosComPendencia})`}
              </button>
            )}
          </div>

          <div className="admin-card panel">
            <div className="admin-card-head">
              <div>
                <h2><FaShieldAlt style={{ color: '#4ade80' }} /> Auditoria Preventiva do Catálogo (Prevenção de Rejeições)</h2>
                <span className="admin-subtext">
                  Garante que 100% dos produtos tenham NCM (8 dígitos), CEST (quando ST), CFOP, CSOSN, Origem e Unidade corretos antes de ir ao caixa.
                </span>
              </div>
              {catalogoData && (
                <span
                  className={`admin-badge ${catalogoData.produtosComPendencia === 0 ? 'admin-badge-green' : 'admin-badge-amber'}`}
                >
                  Saúde: {catalogoData.percentualSaude}% ({catalogoData.produtosProntos}/{catalogoData.totalProdutosAtivos})
                </span>
              )}
            </div>

            {loadingCatalogo ? (
              <div className="skeleton" style={{ height: 240 }} />
            ) : catalogoFiltrado.length === 0 ? (
              <div style={{ padding: '24px 16px', textAlign: 'center' }}>
                <FaCheckCircle style={{ fontSize: '2rem', color: '#4ade80', marginBottom: 8 }} />
                <h3 style={{ margin: '0 0 6px', color: '#fff' }}>
                  {somentePendencias ? 'Catálogo 100% pronto para a SEFAZ!' : 'Nenhum produto encontrado.'}
                </h3>
                <p className="admin-subtext" style={{ margin: 0 }}>
                  Nenhum produto ativo com pendências de NCM, CEST, CFOP, CSOSN ou Origem.
                </p>
              </div>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Produto</th>
                      <th>Cadastro Atual</th>
                      <th>Status / Pendências</th>
                      <th>Sugestão Autopeças</th>
                      <th>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {catalogoFiltrado.map((prod) => (
                      <tr key={prod.id}>
                        <td>
                          <strong>{prod.name}</strong>
                          <span className="admin-subtext mono">
                            {prod.categoriaNome} {prod.sku ? `· SKU ${prod.sku}` : ''} · {formatCurrency(Number(prod.price || 0))}
                          </span>
                        </td>
                        <td className="mono" style={{ fontSize: '0.73rem' }}>
                          <div>NCM: <strong>{prod.ncm || '—'}</strong> · CEST: <strong>{prod.cest || '—'}</strong></div>
                          <div>CFOP: <strong>{prod.cfop || '—'}</strong> · CSOSN: <strong>{prod.csosn || '—'}</strong> · Orig: {prod.origem || '—'} · {prod.unidadeComercial || '—'}</div>
                        </td>
                        <td>
                          {prod.apto ? (
                            <span className="admin-badge admin-badge-green">Pronto SEFAZ</span>
                          ) : (
                            <div>
                              <span className="admin-badge admin-badge-red">{prod.erros.length} erro(s)</span>
                              {prod.erros.map((errMsg, idx) => (
                                <span key={idx} className="admin-subtext" style={{ color: '#fca5a5', fontSize: '0.72rem' }}>
                                  • {errMsg}
                                </span>
                              ))}
                            </div>
                          )}
                          {prod.alertas?.map((al, idx) => (
                            <span key={idx} className="admin-subtext" style={{ color: '#fbbf24', fontSize: '0.7rem' }}>
                              ⚠ {al}
                            </span>
                          ))}
                        </td>
                        <td className="mono" style={{ fontSize: '0.72rem', color: '#93c5fd' }}>
                          <div>
                            NCM {prod.sugestao?.ncm} · CFOP {prod.sugestao?.cfop} · CSOSN {prod.sugestao?.csosn}
                            {prod.sugestao?.cest ? ` · CEST ${prod.sugestao.cest}` : ''}
                          </div>
                          <span className="admin-subtext">{prod.sugestao?.motivoRegra}</span>
                        </td>
                        <td>
                          <div className="admin-row-actions">
                            {!prod.apto && (
                              <button
                                type="button"
                                className="admin-icon-btn is-primary"
                                onClick={() => handleQuickApplyCatalogSuggestion(prod)}
                                title="Aplicar sugestão tributária em 1 clique"
                              >
                                <FaMagic /> Auto-corrigir
                              </button>
                            )}
                            <button
                              type="button"
                              className="admin-icon-btn"
                              onClick={() => openEditProdFiscal(prod)}
                            >
                              <FaWrench /> Editar
                            </button>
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
      )}
      </AnimatedSwitchPanel>

      {/* ==================== MODAL: TRATAMENTO DE REJEIÇÃO & PRÉ-VALIDAÇÃO ==================== */}
      {resolveModal && (
        <div className="admin-modal-backdrop" onClick={() => !reemitting && setResolveModal(null)}>
          <div className="admin-modal panel" style={{ maxWidth: 960, width: '96%' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <div>
                <h3>
                  <FaWrench /> Tratamento Fiscal &amp; Reemissão — Venda #{String(resolveModal.pedidoId).padStart(4, '0')} ({resolveModal.modelo})
                </h3>
                {resolveModal.nota && (
                  <span className="admin-subtext mono">
                    Ref: {resolveModal.nota.referencia} · Status atual: {resolveModal.nota.status}
                  </span>
                )}
              </div>
              <button type="button" className="admin-icon-btn" onClick={() => setResolveModal(null)}>
                <FaTimes />
              </button>
            </div>

            {resolveModal.nota?.diagnosticoRejeicao && (
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: 8,
                  border: '1px solid rgba(239, 68, 68, 0.5)',
                  background: 'rgba(239, 68, 68, 0.08)',
                  marginBottom: 16,
                  fontSize: '0.8rem',
                }}
              >
                <strong style={{ color: '#fca5a5' }}>
                  cStat {resolveModal.nota.diagnosticoRejeicao.codigoSefaz} — {resolveModal.nota.diagnosticoRejeicao.tituloAmigavel}
                </strong>
                <p style={{ margin: '4px 0', color: '#fff' }}>{resolveModal.nota.mensagemRetorno}</p>
                <p style={{ margin: '4px 0 0', color: '#4ade80' }}>
                  <strong>Como resolver:</strong> {resolveModal.nota.diagnosticoRejeicao.acaoRecomendada}
                </p>
              </div>
            )}

            {loadingPreValid || !preValid ? (
              <div className="skeleton" style={{ height: 220 }} />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxHeight: '68vh', overflowY: 'auto', paddingRight: 4 }}>
                {/* Resumo da Pré-Validação */}
                <div
                  style={{
                    padding: '10px 14px',
                    borderRadius: 8,
                    border: `1px solid ${preValid.aptoParaEmissao ? 'rgba(34, 197, 94, 0.5)' : 'rgba(245, 158, 11, 0.5)'}`,
                    background: preValid.aptoParaEmissao ? 'rgba(34, 197, 94, 0.09)' : 'rgba(245, 158, 11, 0.09)',
                  }}
                >
                  <strong style={{ color: preValid.aptoParaEmissao ? '#4ade80' : '#fbbf24' }}>
                    {preValid.aptoParaEmissao
                      ? '✓ 100% Apto na Pré-Validação SEFAZ — Pronto para transmitir!'
                      : `⚠ ${preValid.quantidadeErros} pendência(s) bloqueante(s) encontrada(s) — corrija abaixo antes de transmitir:`}
                  </strong>
                  {preValid.erros.length > 0 && (
                    <ul style={{ margin: '6px 0 0 18px', fontSize: '0.78rem', color: '#fca5a5' }}>
                      {preValid.erros.map((er, i) => (
                        <li key={i}>
                          {er.mensagem} <span style={{ color: '#93c5fd' }}>({er.sugestao})</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Bloco 1: Destinatário */}
                {destForm && (
                  <div className="panel" style={{ padding: 14, background: 'var(--surface-2)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                      <strong className="mono" style={{ fontSize: '0.78rem', color: '#fff' }}>
                        1. DADOS DO DESTINATÁRIO ({resolveModal.modelo === 'NFE' ? 'Obrigatório para NF-e 55' : 'Opcional na NFC-e 65'})
                      </strong>
                      <button
                        type="button"
                        className="admin-icon-btn is-primary"
                        disabled={savingFixKey === 'DEST'}
                        onClick={handleSaveDestinatarioFix}
                      >
                        {savingFixKey === 'DEST' ? 'Salvando...' : 'Salvar Destinatário'}
                      </button>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
                      <div className="form-field" style={{ marginBottom: 0 }}>
                        <label>Nome / Razão Social</label>
                        <input value={destForm.nome} onChange={(e) => setDestForm((d) => ({ ...d, nome: e.target.value }))} />
                      </div>
                      <div className="form-field" style={{ marginBottom: 0 }}>
                        <label>CPF / CNPJ</label>
                        <input value={destForm.cpfCnpj} onChange={(e) => setDestForm((d) => ({ ...d, cpfCnpj: e.target.value }))} placeholder="Somente números" />
                      </div>
                      <div className="form-field" style={{ marginBottom: 0 }}>
                        <label>CEP</label>
                        <input value={destForm.cep} onChange={(e) => setDestForm((d) => ({ ...d, cep: e.target.value }))} placeholder="00000000" />
                      </div>
                      <div className="form-field" style={{ marginBottom: 0 }}>
                        <label>Logradouro</label>
                        <input value={destForm.logradouro} onChange={(e) => setDestForm((d) => ({ ...d, logradouro: e.target.value }))} />
                      </div>
                      <div className="form-field" style={{ marginBottom: 0 }}>
                        <label>Número</label>
                        <input value={destForm.numero} onChange={(e) => setDestForm((d) => ({ ...d, numero: e.target.value }))} />
                      </div>
                      <div className="form-field" style={{ marginBottom: 0 }}>
                        <label>Bairro</label>
                        <input value={destForm.bairro} onChange={(e) => setDestForm((d) => ({ ...d, bairro: e.target.value }))} />
                      </div>
                      <div className="form-field" style={{ marginBottom: 0 }}>
                        <label>Cidade</label>
                        <input value={destForm.cidade} onChange={(e) => setDestForm((d) => ({ ...d, cidade: e.target.value }))} />
                      </div>
                      <div className="form-field" style={{ marginBottom: 0 }}>
                        <label>UF</label>
                        <select
                          className="admin-select"
                          value={destForm.estado}
                          onChange={(e) => setDestForm((d) => ({ ...d, estado: e.target.value }))}
                        >
                          <option value="">UF</option>
                          {UFS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
                        </select>
                      </div>
                    </div>
                  </div>
                )}

                {/* Bloco 2: Itens / Produtos da Venda */}
                <div className="panel" style={{ padding: 14, background: 'var(--surface-2)' }}>
                  <strong className="mono" style={{ fontSize: '0.78rem', color: '#fff', display: 'block', marginBottom: 10 }}>
                    2. TRIBUTAÇÃO DOS ITENS DA VENDA ({preValid.itens.length})
                  </strong>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {preValid.itens.map((it, idx) => {
                      const f = it.produtoId ? itemForms[it.produtoId] : null
                      return (
                        <div
                          key={idx}
                          style={{
                            padding: 12,
                            borderRadius: 6,
                            border: `1px solid ${it.apto ? 'var(--line)' : 'rgba(239, 68, 68, 0.5)'}`,
                            background: 'var(--surface)',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
                            <div>
                              <strong>{it.nome}</strong>{' '}
                              <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--gray)' }}>
                                ({it.quantidade}x {formatCurrency(Number(it.precoUnitario || 0))})
                              </span>
                            </div>
                            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                              <span className={`admin-badge ${it.apto ? 'admin-badge-green' : 'admin-badge-red'}`}>
                                {it.apto ? 'OK' : `${it.pendencias.length} erro(s)`}
                              </span>
                              {it.produtoId && it.sugestao && (
                                <button
                                  type="button"
                                  className="admin-icon-btn"
                                  onClick={() => {
                                    const sugPayload = {
                                      ncm: it.sugestao.ncm,
                                      cest: it.sugestao.cest || '',
                                      cfop: it.sugestao.cfop,
                                      csosn: it.sugestao.csosn,
                                      origem: it.sugestao.origem || '0',
                                      unidadeComercial: it.sugestao.unidadeComercial || 'UN',
                                    }
                                    setItemForms((prev) => ({ ...prev, [it.produtoId]: sugPayload }))
                                    handleSaveItemFix(it.produtoId, sugPayload)
                                  }}
                                  title="Aplicar e salvar sugestão autopeças"
                                >
                                  <FaMagic /> Sugestão
                                </button>
                              )}
                              {it.produtoId && (
                                <button
                                  type="button"
                                  className="admin-icon-btn is-primary"
                                  disabled={savingFixKey === `PROD-${it.produtoId}`}
                                  onClick={() => handleSaveItemFix(it.produtoId)}
                                >
                                  {savingFixKey === `PROD-${it.produtoId}` ? 'Salvando...' : 'Salvar Item'}
                                </button>
                              )}
                            </div>
                          </div>

                          {f && (
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 8 }}>
                              <div className="form-field" style={{ marginBottom: 0 }}>
                                <label>NCM (8 díg.)</label>
                                <input
                                  value={f.ncm}
                                  onChange={(e) => setItemForms((p) => ({ ...p, [it.produtoId]: { ...p[it.produtoId], ncm: e.target.value } }))}
                                />
                              </div>
                              <div className="form-field" style={{ marginBottom: 0 }}>
                                <label>CEST (7 díg.)</label>
                                <input
                                  value={f.cest}
                                  onChange={(e) => setItemForms((p) => ({ ...p, [it.produtoId]: { ...p[it.produtoId], cest: e.target.value } }))}
                                />
                              </div>
                              <div className="form-field" style={{ marginBottom: 0 }}>
                                <label>CFOP</label>
                                <select
                                  className="admin-select"
                                  value={f.cfop}
                                  onChange={(e) => setItemForms((p) => ({ ...p, [it.produtoId]: { ...p[it.produtoId], cfop: e.target.value } }))}
                                >
                                  {CFOP_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                                </select>
                              </div>
                              <div className="form-field" style={{ marginBottom: 0 }}>
                                <label>CSOSN</label>
                                <select
                                  className="admin-select"
                                  value={f.csosn}
                                  onChange={(e) => setItemForms((p) => ({ ...p, [it.produtoId]: { ...p[it.produtoId], csosn: e.target.value } }))}
                                >
                                  {CSOSN_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                                </select>
                              </div>
                              <div className="form-field" style={{ marginBottom: 0 }}>
                                <label>Origem</label>
                                <select
                                  className="admin-select"
                                  value={f.origem}
                                  onChange={(e) => setItemForms((p) => ({ ...p, [it.produtoId]: { ...p[it.produtoId], origem: e.target.value } }))}
                                >
                                  {ORIGEM_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                                </select>
                              </div>
                              <div className="form-field" style={{ marginBottom: 0 }}>
                                <label>Unidade</label>
                                <input
                                  value={f.unidadeComercial}
                                  onChange={(e) => setItemForms((p) => ({ ...p, [it.produtoId]: { ...p[it.produtoId], unidadeComercial: e.target.value.toUpperCase() } }))}
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
            )}

            <div className="admin-modal-foot" style={{ marginTop: 14 }}>
              <button type="button" className="btn btn-outline" onClick={() => setResolveModal(null)}>
                Fechar
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={reemitting || loadingPreValid || !preValid?.aptoParaEmissao}
                onClick={handleReemitirOuEmitirNoModal}
              >
                <FaRedo />{' '}
                {reemitting
                  ? 'Transmitindo...'
                  : resolveModal.nota?.id
                    ? `Reemitir ${resolveModal.modelo} Agora`
                    : `Emitir ${resolveModal.modelo} Agora`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: EDITAR FISCAL DO PRODUTO (CATÁLOGO) ==================== */}
      {editingProdFiscal && (
        <div className="admin-modal-backdrop" onClick={() => !savingProdFiscal && setEditingProdFiscal(null)}>
          <div className="admin-modal panel" style={{ maxWidth: 620 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h3><FaWrench /> Ajustar Dados Fiscais — {editingProdFiscal.name}</h3>
              <button type="button" className="admin-icon-btn" onClick={() => setEditingProdFiscal(null)}>
                <FaTimes />
              </button>
            </div>
            <form onSubmit={handleSaveEditProdFiscal}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
                <div className="form-field">
                  <label>NCM (8 dígitos) *</label>
                  <input
                    value={prodFiscalForm.ncm}
                    onChange={(e) => setProdFiscalForm((f) => ({ ...f, ncm: e.target.value }))}
                    placeholder="Ex: 87083090"
                    required
                  />
                </div>
                <div className="form-field">
                  <label>CEST (7 dígitos — obrigatório p/ ST)</label>
                  <input
                    value={prodFiscalForm.cest}
                    onChange={(e) => setProdFiscalForm((f) => ({ ...f, cest: e.target.value }))}
                    placeholder="Ex: 0106200"
                  />
                </div>
                <div className="form-field">
                  <label>CFOP Saída *</label>
                  <select
                    className="admin-select"
                    value={prodFiscalForm.cfop}
                    onChange={(e) => setProdFiscalForm((f) => ({ ...f, cfop: e.target.value }))}
                  >
                    {CFOP_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
                <div className="form-field">
                  <label>CSOSN (Simples Nacional) *</label>
                  <select
                    className="admin-select"
                    value={prodFiscalForm.csosn}
                    onChange={(e) => setProdFiscalForm((f) => ({ ...f, csosn: e.target.value }))}
                  >
                    {CSOSN_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
                <div className="form-field">
                  <label>Origem ICMS *</label>
                  <select
                    className="admin-select"
                    value={prodFiscalForm.origem}
                    onChange={(e) => setProdFiscalForm((f) => ({ ...f, origem: e.target.value }))}
                  >
                    {ORIGEM_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
                <div className="form-field">
                  <label>Unidade Comercial *</label>
                  <input
                    value={prodFiscalForm.unidadeComercial}
                    onChange={(e) => setProdFiscalForm((f) => ({ ...f, unidadeComercial: e.target.value.toUpperCase() }))}
                    placeholder="UN, PC, JG, LT..."
                    required
                  />
                </div>
              </div>
              <div className="admin-modal-foot">
                <button type="button" className="btn btn-outline" onClick={() => setEditingProdFiscal(null)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingProdFiscal}>
                  {savingProdFiscal ? 'Salvando...' : 'Salvar Cadastro Fiscal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: TIMELINE DE EVENTOS DA NOTA ==================== */}
      {eventsTarget && (
        <div className="admin-modal-backdrop" onClick={() => setEventsTarget(null)}>
          <div className="admin-modal panel" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h3><FaHistory /> Histórico de Eventos — {eventsTarget.modelo} #{eventsTarget.numero || eventsTarget.id}</h3>
              <button type="button" className="admin-icon-btn" onClick={() => setEventsTarget(null)}>
                <FaTimes />
              </button>
            </div>
            {loadingEvents ? (
              <div className="skeleton" style={{ height: 140 }} />
            ) : eventsList.length === 0 ? (
              <p className="admin-subtext">Nenhum evento detalhado registrado para esta nota.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 380, overflowY: 'auto' }}>
                {eventsList.map((ev) => (
                  <div
                    key={ev.id}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 6,
                      border: '1px solid var(--line)',
                      background: 'var(--surface-2)',
                      fontSize: '0.8rem',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <span className={`admin-badge ${eventBadgeClass(ev.tipoEvento)}`}>
                        {ev.tipoEvento} {ev.codigoSefaz ? `(${ev.codigoSefaz})` : ''}
                      </span>
                      <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--gray)' }}>
                        {formatDate(ev.criadoEm)} · {ev.operadorNome}
                      </span>
                    </div>
                    <div style={{ color: '#e4e4e7' }}>{ev.mensagem}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== MODAL: LOTE CONTÁBIL DE XMLs (.ZIP) ==================== */}
      {zipModalOpen && (
        <div className="admin-modal-backdrop" onClick={() => !downloadingZip && setZipModalOpen(false)}>
          <div className="admin-modal panel" style={{ maxWidth: 500 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h3><FaFileArchive /> Baixar Lote de XMLs (.zip) — Contabilidade</h3>
              <button type="button" className="admin-icon-btn" onClick={() => setZipModalOpen(false)}>
                <FaTimes />
              </button>
            </div>
            <form onSubmit={handleDownloadZip}>
              <p className="admin-subtext" style={{ marginBottom: 14 }}>
                Compacta todos os XMLs autorizados, eventos de cancelamento e inutilizações salvos no PostgreSQL no período escolhido.
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-field">
                  <label>Data Inicial</label>
                  <input type="date" value={zipInicio} onChange={(e) => setZipInicio(e.target.value)} required />
                </div>
                <div className="form-field">
                  <label>Data Final</label>
                  <input type="date" value={zipFim} onChange={(e) => setZipFim(e.target.value)} required />
                </div>
              </div>
              <div className="form-field">
                <label>Modelo</label>
                <select className="admin-select" value={zipModelo} onChange={(e) => setZipModelo(e.target.value)}>
                  <option value="">Todos (NFC-e + NF-e)</option>
                  <option value="NFCE">Somente NFC-e (Modelo 65)</option>
                  <option value="NFE">Somente NF-e (Modelo 55)</option>
                </select>
              </div>
              <div className="admin-modal-foot">
                <button type="button" className="btn btn-outline" onClick={() => setZipModalOpen(false)}>Cancelar</button>
                <button type="submit" className="btn btn-primary" disabled={downloadingZip}>
                  <FaDownload /> {downloadingZip ? 'Compactando XMLs...' : 'Baixar Pacote .ZIP'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: CANCELAMENTO SEFAZ ==================== */}
      {cancelTarget && (
        <div className="admin-modal-backdrop" onClick={() => !canceling && setCancelTarget(null)}>
          <div className="admin-modal panel" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h3>Cancelar {cancelTarget.modelo} #{cancelTarget.numero}</h3>
              <button type="button" className="admin-icon-btn" onClick={() => setCancelTarget(null)}>
                <FaTimes />
              </button>
            </div>
            <form onSubmit={handleCancelSubmit}>
              <p className="admin-subtext" style={{ marginBottom: 12 }}>
                A SEFAZ-SP exige justificativa com no mínimo 15 caracteres. Para NFC-e, o prazo legal de cancelamento é de até 30 minutos após a autorização.
              </p>
              <div className="form-field">
                <label>Justificativa do Cancelamento *</label>
                <textarea
                  rows={3}
                  required
                  minLength={15}
                  placeholder="Ex: Desistência da compra pelo cliente no balcão antes da entrega da mercadoria."
                  value={cancelMotivo}
                  onChange={(e) => setCancelMotivo(e.target.value)}
                />
              </div>
              <div className="admin-modal-foot">
                <button type="button" className="btn btn-outline" onClick={() => setCancelTarget(null)}>
                  Voltar
                </button>
                <button type="submit" className="btn btn-primary" disabled={canceling}>
                  {canceling ? 'Cancelando...' : 'Confirmar Cancelamento Fiscal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
