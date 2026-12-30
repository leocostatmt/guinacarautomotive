import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  FaBarcode,
  FaCashRegister,
  FaUser,
  FaUserPlus,
  FaTrash,
  FaTimes,
  FaMoneyBillWave,
  FaQrcode,
  FaCreditCard,
  FaPrint,
  FaCheckCircle,
  FaUndoAlt,
  FaTimesCircle,
  FaReceipt,
  FaExchangeAlt,
  FaLock,
  FaArrowLeft,
  FaPlus,
  FaSearch,
  FaPercentage,
  FaBoxes,
  FaCar,
  FaToggleOn,
  FaToggleOff,
  FaVolumeUp,
  FaVolumeMute,
  FaPauseCircle,
  FaPlayCircle,
  FaFileAlt,
  FaWhatsapp,
  FaShoppingBag,
  FaShieldAlt,
  FaCopy,
  FaEye,
  FaTag,
  FaMapMarkerAlt,
  FaBoxOpen,
  FaImages,
  FaClipboardList,
  FaExclamationTriangle,
  FaFileInvoice,
  FaEyeSlash,
  FaShoppingCart,
  FaWrench,
  FaChevronDown,
} from 'react-icons/fa'
import { useAuth } from '../../context/AuthContext'
import LiveClock from '../../components/LiveClock'
import { AnimatedSwitchPanel } from '../../components/MotionPrimitives'
import PdvOficinaModal from '../oficina/PdvOficinaModal'
import { adminFetch } from '../../services/adminApi'
import { API_BASE_URL } from '../../services/api'
import { formatCurrency } from '../../utils/formatCurrency'
import { getStaffHomePath, getStaffHomeLabel } from '../../utils/staffHome'
import { printPdvReceipt, printCashCloseReport, printPdvQuote, printReducaoZReport, buildQuoteWhatsAppUrl } from '../../utils/pdvReceipt'
import { isPdvSoundEnabled, setPdvSoundEnabled, playBeepSuccess, playBeepError, playBeepCash } from '../../utils/pdvSound'
import './PdvTerminal.css'

const HELD_SALES_KEY = 'guinacar_pdv_held_sales'
const TERMINAL_STORAGE_KEY = 'guinacar_pdv_terminal'

function getTerminalLabel(code) {
  return code === 'PDV-02' ? 'PDV 2' : 'PDV 1'
}

const CANCEL_REASONS = [
  'Cliente desistiu da compra',
  'Lançamento duplicado no caixa',
  'Peça incorreta / incompatível com o veículo',
  'Erro na forma de pagamento',
  'Cliente solicitou alteração de itens',
  'Cartão recusado / pagamento não concluído',
]

const RETURN_REASONS = [
  'Peça incompatível com o modelo/ano do veículo',
  'Defeito de fabricação / garantia',
  'Cliente comprou peça errada (troca por outra)',
  'Avaria na embalagem ou no produto',
  'Desistência dentro do prazo de 7 dias',
  'Peça sobrou na manutenção',
]

const DISCOUNT_REASONS = [
  'Desconto pagamento à vista (Dinheiro / PIX)',
  'Cliente fidelidade / oficina parceira',
  'Negociação de balcão / volume de peças',
  'Cobertura de oferta da concorrência',
  'Peça com avaria leve na embalagem',
  'Cortesia autorizada pela gerência',
]

const SANGRIA_REASONS = [
  'Retirada para depósito bancário',
  'Transferência para cofre da loja',
  'Pagamento de fornecedor / motoboy',
  'Despesa operacional da loja',
  'Excesso de dinheiro na gaveta (segurança)',
]

const SUPRIMENTO_REASONS = [
  'Reforço de troco (cédulas/moedas)',
  'Aporte de caixa pelo gerente',
  'Devolução de adiantamento / troco',
]

const STOCK_ADJUST_REASONS = [
  'Chegada de mercadoria (NF)',
  'Conferência de inventário / balanço',
  'Devolução de cliente / oficina',
  'Avaria / perda / peça danificada',
  'Uso interno / garantia',
  'Correção de lançamento incorreto',
]

const OPEN_CAIXA_OBS = [
  'Turno manhã · Caixa 01',
  'Turno tarde · Caixa 01',
  'Fundo de troco conferido',
]

const CLOSE_CAIXA_OBS = [
  'Conferido e entregue ao gerente',
  'Caixa fechado sem divergências',
  'Troco mantido para próximo turno',
]

function ReasonPresets({ options, value, onSelect }) {
  return (
    <div className="pdv-reason-chips">
      {options.map((opt) => (
        <button
          key={opt}
          type="button"
          className={`pdv-reason-chip mono ${value === opt ? 'is-active' : ''}`}
          onClick={() => onSelect(opt)}
        >
          {opt}
        </button>
      ))}
    </div>
  )
}

const PAY_METHODS = [
  { key: 'DINHEIRO', label: 'Dinheiro', icon: FaMoneyBillWave },
  { key: 'PIX', label: 'PIX', icon: FaQrcode },
  { key: 'CARTAO_DEBITO', label: 'Débito', icon: FaCreditCard },
  { key: 'CARTAO_CREDITO', label: 'Crédito', icon: FaCreditCard },
]

function formatDateTime(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function calcItemPricing(item) {
  const unitPrice = Number(item.price) || 0
  const qty = Number(item.quantidade) || 1
  const gross = Number((unitPrice * qty).toFixed(2))
  const raw = Number(String(item.itemDiscountInput || '').replace(',', '.')) || 0
  let discount = 0
  if (raw > 0 && gross > 0) {
    discount = item.itemDiscountType === 'PCT' ? (gross * raw) / 100 : raw
    discount = Math.min(gross, Math.max(0, Number(discount.toFixed(2))))
  }
  const net = Math.max(0, Number((gross - discount).toFixed(2)))
  const netUnit = qty > 0 ? Number((net / qty).toFixed(2)) : unitPrice
  const pct = gross > 0 ? (discount / gross) * 100 : 0
  const custo = Number(item.precoCusto) || 0
  const belowCost = custo > 0 && netUnit < custo
  return { gross, discount, pct, net, netUnit, belowCost }
}

export default function PdvTerminal() {
  const { user, login } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  const searchInputRef = useRef(null)
  const discountInputRef = useRef(null)
  const consultInputRef = useRef(null)
  const toolsMenuRef = useRef(null)
  const [toolsMenuOpen, setToolsMenuOpen] = useState(false)

  useEffect(() => {
    if (!toolsMenuOpen) return undefined
    const handleOutside = (e) => {
      if (toolsMenuRef.current && !toolsMenuRef.current.contains(e.target)) {
        setToolsMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [toolsMenuOpen])

  const [selectedTerminal, setSelectedTerminal] = useState(() => {
    try {
      const saved = localStorage.getItem(TERMINAL_STORAGE_KEY)
      return saved === 'PDV-02' ? 'PDV-02' : 'PDV-01'
    } catch {
      return 'PDV-01'
    }
  })
  const [wizardStep, setWizardStep] = useState('TERMINAL') // TERMINAL | ACTION | REDUCAO_Z
  const [historyModalOpen, setHistoryModalOpen] = useState(false)
  const [terminaisStatus, setTerminaisStatus] = useState([])
  const [loadingCaixa, setLoadingCaixa] = useState(true)
  const [sessao, setSessao] = useState(null)
  const [historicoCaixas, setHistoricoCaixas] = useState([])
  const [rotinaDia, setRotinaDia] = useState(null)
  const [obsDia, setObsDia] = useState('')
  const [obsReducao, setObsReducao] = useState('')
  const [processandoRotina, setProcessandoRotina] = useState(false)

  // Abertura de caixa
  const [saldoInicial, setSaldoInicial] = useState('200.00')
  const [obsAbertura, setObsAbertura] = useState('')
  const [abrindoCaixa, setAbrindoCaixa] = useState(false)

  // Busca de produtos e carrinho do caixa
  const [scannerMode, setScannerMode] = useState('VENDA') // VENDA | CONSULTA
  const [searchTerm, setSearchTerm] = useState('')
  const [products, setProducts] = useState([])
  const [searching, setSearching] = useState(false)
  const [cart, setCart] = useState([])
  const [discountType, setDiscountType] = useState('PCT') // PCT | VAL
  const [discountInput, setDiscountInput] = useState('')
  const [discountReason, setDiscountReason] = useState('')
  const [customDiscountReason, setCustomDiscountReason] = useState(false)
  const [saleObs, setSaleObs] = useState('')

  // Cliente da venda
  const [selectedCustomer, setSelectedCustomer] = useState(null)
  const [cpfAvulso, setCpfAvulso] = useState('')
  const [customerModalOpen, setCustomerModalOpen] = useState(false)
  const [customerTab, setCustomerTab] = useState('BUSCAR') // BUSCAR | NOVO
  const [customerSearch, setCustomerSearch] = useState('')
  const [customerResults, setCustomerResults] = useState([])
  const [newCustomer, setNewCustomer] = useState({
    tipoPessoa: 'PF',
    nome: '',
    razaoSocial: '',
    cpf: '',
    cnpj: '',
    telefone: '',
    email: '',
  })
  const [savingCustomer, setSavingCustomer] = useState(false)

  // Modal Pagamento (F12)
  const [payModalOpen, setPayModalOpen] = useState(false)
  const [payMethod, setPayMethod] = useState('DINHEIRO')
  const [payAmount, setPayAmount] = useState('')
  const [payParcelas, setPayParcelas] = useState(1)
  const [payNsu, setPayNsu] = useState('')
  const [paymentsList, setPaymentsList] = useState([])
  const [finalizing, setFinalizing] = useState(false)
  const [lastCompletedSale, setLastCompletedSale] = useState(null)

  // Modal Sangria / Suprimento
  const [movModalOpen, setMovModalOpen] = useState(false)
  const [movForm, setMovForm] = useState({ tipo: 'SANGRIA', valor: '', motivo: '' })
  const [savingMov, setSavingMov] = useState(false)

  // Modal Vendas do Turno / Cancelamento / Troca-Devolução
  const [salesModalOpen, setSalesModalOpen] = useState(false)
  const [turnSales, setTurnSales] = useState([])
  const [loadingSales, setLoadingSales] = useState(false)
  const [cancelTarget, setCancelTarget] = useState(null)
  const [cancelReason, setCancelReason] = useState('')
  const [returnTarget, setReturnTarget] = useState(null)
  const [returnReason, setReturnReason] = useState('')
  const [returnCash, setReturnCash] = useState(true)
  const [returnQtys, setReturnQtys] = useState({})
  const [processingSaleAction, setProcessingSaleAction] = useState(false)

  // Modal Fechamento de Caixa / Saída de Operador / Troca de Turno
  const [closeModalOpen, setCloseModalOpen] = useState(false)
  const [closeMode, setCloseMode] = useState('TROCA_TURNO') // TROCA_TURNO | ENCERRAR
  const [saldoConferido, setSaldoConferido] = useState('')
  const [obsFechamento, setObsFechamento] = useState('')
  const [closingCaixa, setClosingCaixa] = useState(false)

  // Modal Troca Rápida de Operador (Login no mesmo PDV mantendo o Dia Aberto)
  const [switchOpModalOpen, setSwitchOpModalOpen] = useState(false)
  const [switchOpEmail, setSwitchOpEmail] = useState('')
  const [switchOpSenha, setSwitchOpSenha] = useState('')
  const [switchingOp, setSwitchingOp] = useState(false)
  const [previousOpName, setPreviousOpName] = useState('')

  // Modal Consulta de Estoque, Aplicações & Ajuste Rápido (F9)
  const [stockModalOpen, setStockModalOpen] = useState(false)
  const [stockQuery, setStockQuery] = useState('')
  const [stockFilter, setStockFilter] = useState('TODOS')
  const [stockItems, setStockItems] = useState([])
  const [loadingStock, setLoadingStock] = useState(false)
  const [expandedStockId, setExpandedStockId] = useState(null)
  const [adjustTarget, setAdjustTarget] = useState(null)
  const [adjustForm, setAdjustForm] = useState({ tipo: 'ENTRADA', quantidade: '1', motivo: '' })
  const [savingAdjust, setSavingAdjust] = useState(false)

  // Som, Venda em Espera (F5), Orçamentos (F7), Retiradas Online (F10), Override Gerente, PIX Dinâmico
  const [soundEnabled, setSoundEnabled] = useState(() => isPdvSoundEnabled())
  const [heldSales, setHeldSales] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(HELD_SALES_KEY) || '[]')
      return Array.isArray(saved) ? saved : []
    } catch {
      return []
    }
  })
  const [heldModalOpen, setHeldModalOpen] = useState(false)

  const [quotesModalOpen, setQuotesModalOpen] = useState(false)
  const [quotesList, setQuotesList] = useState([])
  const [quotesStatusFilter, setQuotesStatusFilter] = useState('ABERTO')
  const [quotesSearch, setQuotesSearch] = useState('')
  const [loadingQuotes, setLoadingQuotes] = useState(false)
  const [savingQuote, setSavingQuote] = useState(false)
  const [createdQuoteModal, setCreatedQuoteModal] = useState(null)
  const [activeOrcamentoId, setActiveOrcamentoId] = useState(null)

  const [pickupsModalOpen, setPickupsModalOpen] = useState(false)
  const [pickupsList, setPickupsList] = useState([])
  const [oficinaModalOpen, setOficinaModalOpen] = useState(false)
  const [oficinaPendentesCount, setOficinaPendentesCount] = useState(0)
  const [pickupsSearch, setPickupsSearch] = useState('')
  const [loadingPickups, setLoadingPickups] = useState(false)
  const [pickupReceiver, setPickupReceiver] = useState({})
  const [deliveringId, setDeliveringId] = useState(null)

  const [managerOverride, setManagerOverride] = useState(null) // { email, senha, nome }
  const [overrideModalOpen, setOverrideModalOpen] = useState(false)
  const [overrideEmail, setOverrideEmail] = useState('')
  const [overrideSenha, setOverrideSenha] = useState('')
  const [validatingOverride, setValidatingOverride] = useState(false)

  const [pdvPix, setPdvPix] = useState(null) // { paymentId, qrCode, qrCodeBase64, status, approved, simulado }
  const [generatingPix, setGeneratingPix] = useState(false)

  // Desconto por item + Pop-up de Consulta por Leitor / Prévia Completa (somente leitura)
  const [expandedDiscItemId, setExpandedDiscItemId] = useState(null)
  const [previewModalOpen, setPreviewModalOpen] = useState(false)
  const [previewProduct, setPreviewProduct] = useState(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [previewTab, setPreviewTab] = useState('RESUMO') // RESUMO | FOTOS | APLICACOES | SPECS | GERAL
  const [previewActivePhoto, setPreviewActivePhoto] = useState(0)
  const [previewAddQty, setPreviewAddQty] = useState(1)
  const [consultScanInput, setConsultScanInput] = useState('')
  const [consultCandidates, setConsultCandidates] = useState([])
  const [showCostInPreview, setShowCostInPreview] = useState(() => {
    try {
      return localStorage.getItem('guinacar_pdv_show_cost') === '1'
    } catch {
      return false
    }
  })
  const [lastSaleNota, setLastSaleNota] = useState(null)
  const [emittingNota, setEmittingNota] = useState(false)

  const handleSelectTerminal = (code, advanceToAction = false) => {
    const clean = code === 'PDV-02' ? 'PDV-02' : 'PDV-01'
    setSelectedTerminal(clean)
    try {
      localStorage.setItem(TERMINAL_STORAGE_KEY, clean)
    } catch {
      // ignora
    }
    if (advanceToAction) {
      setWizardStep('ACTION')
    }
  }

  const loadCaixaAtual = useCallback(async (terminalOverride = null) => {
    const term = terminalOverride || selectedTerminal
    setLoadingCaixa(true)
    try {
      const [atual, hist, terminais] = await Promise.all([
        adminFetch('/api/pdv/caixa/atual'),
        adminFetch('/api/pdv/caixa/historico'),
        adminFetch('/api/pdv/rotina/terminais').catch(() => []),
      ])
      const activeSessao = atual?.aberto ? atual.sessao : null
      const effectiveTerm = activeSessao?.terminalCodigo || term
      if (activeSessao?.terminalCodigo && activeSessao.terminalCodigo !== selectedTerminal) {
        setSelectedTerminal(activeSessao.terminalCodigo)
        try {
          localStorage.setItem(TERMINAL_STORAGE_KEY, activeSessao.terminalCodigo)
        } catch {
          // ignora
        }
      }
      const rotina = await adminFetch('/api/pdv/rotina/hoje', { params: { terminal: effectiveTerm } }).catch(() => null)
      setSessao(activeSessao)
      setHistoricoCaixas(Array.isArray(hist) ? hist : [])
      setTerminaisStatus(Array.isArray(terminais) ? terminais : [])
      if (rotina) setRotinaDia(rotina)
    } catch (err) {
      toast.error(err.message || 'Erro ao carregar estado do caixa')
    } finally {
      setLoadingCaixa(false)
    }
  }, [selectedTerminal])

  const handleAbrirDiaPdv = async (e) => {
    if (e) e.preventDefault()
    setProcessandoRotina(true)
    try {
      const dia = await adminFetch('/api/pdv/rotina/abrir-dia', {
        method: 'POST',
        body: {
          terminalCodigo: selectedTerminal,
          observacao: obsDia.trim() || null,
        },
      })
      setRotinaDia(dia)
      setObsDia('')
      playBeepCash()
      toast.success(`Dia Operacional do ${getTerminalLabel(selectedTerminal)} aberto! Agora registre a Entrada de Operador.`)
      loadCaixaAtual(selectedTerminal)
    } catch (err) {
      toast.error(err.message || 'Erro ao abrir Dia Operacional do PDV')
    } finally {
      setProcessandoRotina(false)
    }
  }

  const handleExecutarReducaoZ = async (dataAlvo = null) => {
    const labelData = dataAlvo ? String(dataAlvo).split('-').reverse().join('/') : 'hoje'
    const labelTerm = getTerminalLabel(selectedTerminal)
    if (
      !window.confirm(
        `Confirma executar a Redução Z do ${labelTerm} (encerramento definitivo do dia ${labelData})? Após a Redução Z não será possível abrir novos turnos no ${labelTerm} nesta data.`
      )
    ) {
      return
    }
    setProcessandoRotina(true)
    try {
      const dia = await adminFetch('/api/pdv/rotina/reduzir-dia', {
        method: 'POST',
        body: {
          data: dataAlvo || null,
          terminalCodigo: selectedTerminal,
          observacao: obsReducao.trim() || null,
        },
      })
      playBeepCash()
      toast.success(`Redução Z ${dia.codigoReducao} (${labelTerm}) concluída com sucesso!`)
      printReducaoZReport(dia)
      setObsReducao('')
      loadCaixaAtual(selectedTerminal)
    } catch (err) {
      toast.error(err.message || 'Não foi possível executar a Redução Z')
    } finally {
      setProcessandoRotina(false)
    }
  }

  const handleSwitchOperatorSubmit = async (e) => {
    e.preventDefault()
    if (!switchOpEmail.trim() || !switchOpSenha) {
      toast.error('Informe e-mail e senha do próximo operador.')
      return
    }
    setSwitchingOp(true)
    try {
      const resp = await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: switchOpEmail.trim(),
          senha: switchOpSenha,
        }),
      })
      if (!resp.ok) {
        toast.error('E-mail ou senha do operador incorretos.')
        return
      }
      const data = await resp.json()
      const role = data?.usuario?.role
      if (role !== 'ADMIN' && role !== 'FUNCIONARIO') {
        toast.error('Esta conta é de cliente. Apenas Funcionários e Administradores podem operar o PDV.')
        return
      }
      login(data.token, data.usuario)
      setSwitchOpModalOpen(false)
      setSwitchOpEmail('')
      setSwitchOpSenha('')
      setPreviousOpName('')
      setWizardStep('ACTION')
      playBeepSuccess()
      toast.success(
        `Troca de turno concluída! Bem-vindo(a), ${data.usuario.nome}. Informe o fundo de troco para iniciar seu turno no ${getTerminalLabel(selectedTerminal)}.`
      )
    } catch {
      toast.error('Não foi possível conectar para autenticar o operador.')
    } finally {
      setSwitchingOp(false)
    }
  }

  const loadPickups = useCallback(async (q = '') => {
    setLoadingPickups(true)
    try {
      const res = await adminFetch('/api/pdv/retiradas-online', { params: { q } })
      setPickupsList(Array.isArray(res) ? res : [])
    } catch {
      setPickupsList([])
    } finally {
      setLoadingPickups(false)
    }
  }, [])

  const loadOficinaPendentesCount = useCallback(async () => {
    try {
      const res = await adminFetch('/api/admin/oficina/pdv-pendentes')
      setOficinaPendentesCount(Array.isArray(res) ? res.length : 0)
    } catch {
      setOficinaPendentesCount(0)
    }
  }, [])

  useEffect(() => {
    loadOficinaPendentesCount()
  }, [loadOficinaPendentesCount])

  useEffect(() => {
    loadCaixaAtual()
    loadPickups('')
  }, [loadCaixaAtual, loadPickups, user?.id])

  const loadProducts = useCallback(async (q = '') => {
    setSearching(true)
    try {
      const list = await adminFetch('/api/pdv/produtos/buscar', { params: { q } })
      const arr = Array.isArray(list) ? list : []
      setProducts(arr)
      return arr
    } catch {
      return []
    } finally {
      setSearching(false)
    }
  }, [])

  useEffect(() => {
    if (!sessao) return
    const timer = setTimeout(() => {
      loadProducts(searchTerm)
    }, 180)
    return () => clearTimeout(timer)
  }, [sessao, searchTerm, loadProducts])

  // Cálculos da venda atual (suporta desconto por item + desconto no total do cupom)
  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + Number(item.price) * item.quantidade, 0),
    [cart]
  )

  const itemDiscountsTotal = useMemo(
    () => Number(cart.reduce((sum, item) => sum + calcItemPricing(item).discount, 0).toFixed(2)),
    [cart]
  )

  const hasItemDiscountAbove5 = useMemo(
    () => cart.some((item) => calcItemPricing(item).pct > 5.01),
    [cart]
  )

  const subtotalAfterItems = Math.max(0, Number((subtotal - itemDiscountsTotal).toFixed(2)))

  const couponDiscountValue = useMemo(() => {
    const raw = Number(String(discountInput).replace(',', '.')) || 0
    if (raw <= 0 || subtotalAfterItems <= 0) return 0
    const val = discountType === 'PCT' ? (subtotalAfterItems * raw) / 100 : raw
    return Math.min(subtotalAfterItems, Math.max(0, Number(val.toFixed(2))))
  }, [discountInput, discountType, subtotalAfterItems])

  const discountValue = Number((itemDiscountsTotal + couponDiscountValue).toFixed(2))
  const discountPercentActual = subtotal > 0 ? (discountValue / subtotal) * 100 : 0
  const totalSale = Math.max(0, Number((subtotal - discountValue).toFixed(2)))

  const addProductToCart = useCallback((prod, qty = 1) => {
    const safeQty = Math.max(1, Number(qty) || 1)
    if (!prod || (prod.stock ?? 0) <= 0) {
      playBeepError()
      toast.error('Peça sem estoque disponível!')
      return false
    }
    let added = false
    setCart((prev) => {
      const existing = prev.find((i) => i.id === prod.id)
      const currentQty = existing ? existing.quantidade : 0
      if (currentQty + safeQty > prod.stock) {
        playBeepError()
        toast.error(`Estoque máximo disponível: ${prod.stock} un.`)
        return prev
      }
      added = true
      playBeepSuccess()
      if (existing) {
        return prev.map((i) =>
          i.id === prod.id ? { ...i, quantidade: i.quantidade + safeQty } : i
        )
      }
      return [...prev, { ...prod, quantidade: safeQty, itemDiscountType: 'PCT', itemDiscountInput: '' }]
    })
    return added
  }, [])

  const updateCartQty = (prodId, delta) => {
    setCart((prev) =>
      prev
        .map((i) => {
          if (i.id !== prodId) return i
          const next = i.quantidade + delta
          if (next <= 0) return null
          if (next > i.stock) {
            playBeepError()
            toast.error(`Estoque disponível: ${i.stock} un.`)
            return i
          }
          playBeepSuccess()
          return { ...i, quantidade: next }
        })
        .filter(Boolean)
    )
  }

  const updateItemDiscount = (prodId, patch) => {
    setCart((prev) => prev.map((i) => (i.id === prodId ? { ...i, ...patch } : i)))
  }

  const removeCartItem = (prodId) => {
    setCart((prev) => prev.filter((i) => i.id !== prodId))
    setExpandedDiscItemId((prev) => (prev === prodId ? null : prev))
  }

  const clearCurrentSale = () => {
    setCart([])
    setSelectedCustomer(null)
    setCpfAvulso('')
    setDiscountInput('')
    setDiscountReason('')
    setCustomDiscountReason(false)
    setExpandedDiscItemId(null)
    setSaleObs('')
    setPaymentsList([])
    setManagerOverride(null)
    setActiveOrcamentoId(null)
    setPdvPix(null)
    searchInputRef.current?.focus()
  }

  const closeProductPreview = useCallback(() => {
    setPreviewModalOpen(false)
    setPreviewProduct(null)
    setPreviewLoading(false)
    setConsultCandidates([])
    setConsultScanInput('')
    setTimeout(() => {
      if (sessao) searchInputRef.current?.focus()
    }, 60)
  }, [sessao])

  const openEmptyScannerConsult = useCallback(() => {
    setPreviewModalOpen(true)
    setPreviewProduct(null)
    setPreviewLoading(false)
    setConsultCandidates([])
    setConsultScanInput('')
    setPreviewTab('RESUMO')
    setPreviewActivePhoto(0)
    setPreviewAddQty(1)
    setTimeout(() => {
      consultInputRef.current?.focus()
      consultInputRef.current?.select()
    }, 60)
  }, [])

  const toggleShowCostInPreview = () => {
    setShowCostInPreview((prev) => {
      const next = !prev
      try {
        localStorage.setItem('guinacar_pdv_show_cost', next ? '1' : '0')
      } catch {
        // ignore
      }
      return next
    })
  }

  const openProductPreview = useCallback(async (productOrId) => {
    const id = typeof productOrId === 'object' ? productOrId?.id : productOrId
    if (!id) return
    setPreviewModalOpen(true)
    setPreviewTab('RESUMO')
    setPreviewActivePhoto(0)
    setPreviewAddQty(1)
    setConsultCandidates([])
    setPreviewLoading(true)
    setPreviewProduct(null)
    try {
      const detail = await adminFetch(`/api/pdv/produtos/${id}`)
      setPreviewProduct(detail)
      setTimeout(() => consultInputRef.current?.focus(), 80)
    } catch (err) {
      toast.error(err.message || 'Erro ao carregar prévia da peça')
    } finally {
      setPreviewLoading(false)
    }
  }, [])

  const consultByBarcodeOrTerm = useCallback(async (rawTerm) => {
    const clean = String(rawTerm || '').trim()
    if (!clean) return
    setPreviewModalOpen(true)
    setPreviewLoading(true)
    setConsultCandidates([])
    try {
      const list = await adminFetch('/api/pdv/produtos/consultar', { params: { q: clean } })
      const arr = Array.isArray(list) ? list : []
      if (arr.length === 1) {
        playBeepSuccess()
        setPreviewProduct(arr[0])
        setPreviewTab('RESUMO')
        setPreviewActivePhoto(0)
        setPreviewAddQty(1)
        setConsultScanInput('')
      } else if (arr.length > 1) {
        playBeepSuccess()
        setPreviewProduct(null)
        setConsultCandidates(arr)
        setConsultScanInput('')
      } else {
        playBeepError()
        toast.error(`Nenhuma peça encontrada para "${clean}".`)
        setConsultScanInput('')
      }
    } catch (err) {
      playBeepError()
      toast.error(err.message || 'Erro ao consultar peça pelo código')
    } finally {
      setPreviewLoading(false)
      setTimeout(() => consultInputRef.current?.focus(), 70)
    }
  }, [])

  const handleConsultScanSubmit = async (e) => {
    e.preventDefault()
    await consultByBarcodeOrTerm(consultScanInput)
  }

  // Enter no campo de busca: em MODO CONSULTA abre a ficha da peça; em MODO VENDA suporta "qtd*codigo" ou EAN/SKU!
  const handleSearchSubmit = async (e) => {
    e.preventDefault()
    const clean = searchTerm.trim()
    if (!clean) return

    if (scannerMode === 'CONSULTA') {
      await consultByBarcodeOrTerm(clean)
      setSearchTerm('')
      return
    }

    let qtyToAdd = 1
    let codeTerm = clean
    const multMatch = clean.match(/^(\d{1,3})\*(.+)$/)
    if (multMatch && multMatch[2].trim()) {
      qtyToAdd = Math.max(1, Number(multMatch[1]) || 1)
      codeTerm = multMatch[2].trim()
    }

    const list = await loadProducts(codeTerm)
    if (list.length === 1 || (list.length > 0 && list[0].exactMatch)) {
      addProductToCart(list[0], qtyToAdd)
      toast.success(`+${qtyToAdd} ${list[0].name}`, { duration: 1500 })
      setSearchTerm('')
      searchInputRef.current?.focus()
    } else if (list.length === 0) {
      playBeepError()
      toast.error(`Nenhuma peça encontrada para "${codeTerm}".`)
    }
  }

  const toggleSound = () => {
    const next = !soundEnabled
    setSoundEnabled(next)
    setPdvSoundEnabled(next)
    toast(next ? 'Feedback sonoro ativado' : 'Modo silencioso ativado', { duration: 1300 })
  }

  const saveHeldSalesStorage = (list) => {
    setHeldSales(list)
    try {
      localStorage.setItem(HELD_SALES_KEY, JSON.stringify(list))
    } catch {
      // ignore storage errors
    }
  }

  const handleHoldCurrentSale = useCallback(() => {
    if (cart.length === 0) {
      setHeldModalOpen(true)
      return
    }
    const next = [
      {
        id: Date.now(),
        createdAt: new Date().toISOString(),
        cart,
        selectedCustomer,
        cpfAvulso,
        discountType,
        discountInput,
        discountReason,
        saleObs,
        total: totalSale,
      },
      ...heldSales,
    ]
    saveHeldSalesStorage(next)
    clearCurrentSale()
    playBeepSuccess()
    toast.success('Venda colocada em espera! Atenda o próximo cliente.')
  }, [cart, selectedCustomer, cpfAvulso, discountType, discountInput, discountReason, saleObs, totalSale, heldSales])

  const handleResumeHeldSale = (held) => {
    if (cart.length > 0) {
      handleHoldCurrentSale()
    }
    setCart(held.cart || [])
    setSelectedCustomer(held.selectedCustomer || null)
    setCpfAvulso(held.cpfAvulso || '')
    setDiscountType(held.discountType || 'PCT')
    setDiscountInput(held.discountInput || '')
    setDiscountReason(held.discountReason || '')
    setCustomDiscountReason(Boolean(held.discountReason && !DISCOUNT_REASONS.includes(held.discountReason)))
    setSaleObs(held.saleObs || '')
    saveHeldSalesStorage(heldSales.filter((h) => h.id !== held.id))
    setHeldModalOpen(false)
    playBeepSuccess()
    toast.success('Venda retomada!')
  }

  const openPaymentModal = useCallback(() => {
    if (cart.length === 0) {
      playBeepError()
      toast.error('Adicione ao menos uma peça antes de finalizar.')
      return
    }
    if (!isAdmin && (discountPercentActual > 5.01 || hasItemDiscountAbove5) && !managerOverride) {
      playBeepError()
      setOverrideEmail('')
      setOverrideSenha('')
      setOverrideModalOpen(true)
      return
    }
    setPaymentsList([])
    setPayMethod('DINHEIRO')
    setPayAmount(totalSale.toFixed(2))
    setPayParcelas(1)
    setPayNsu('')
    setPdvPix(null)
    setPayModalOpen(true)
  }, [cart.length, isAdmin, discountPercentActual, hasItemDiscountAbove5, managerOverride, totalSale])

  const handleCreateQuoteFromCart = useCallback(async () => {
    if (cart.length === 0) {
      setQuotesModalOpen(true)
      return
    }
    setSavingQuote(true)
    try {
      const created = await adminFetch('/api/pdv/orcamentos', {
        method: 'POST',
        body: {
          itens: cart.map((i) => {
            const p = calcItemPricing(i)
            return {
              produtoId: i.id,
              produtoSlug: i.slug,
              quantidade: i.quantidade,
              descontoValor: p.discount > 0 ? p.discount : null,
            }
          }),
          clienteId: selectedCustomer?.id || null,
          clienteNome: selectedCustomer?.nome || 'Cliente Balcão',
          clienteTelefone: selectedCustomer?.telefone || null,
          cpfNota: cpfAvulso.trim() || selectedCustomer?.cpf || null,
          descontoValor: couponDiscountValue > 0 ? couponDiscountValue : null,
          observacao: saleObs.trim() || null,
        },
      })
      playBeepCash()
      setCreatedQuoteModal(created)
      clearCurrentSale()
      toast.success(`Orçamento ${created.codigo} gerado!`)
    } catch (err) {
      playBeepError()
      toast.error(err.message || 'Erro ao gerar orçamento')
    } finally {
      setSavingQuote(false)
    }
  }, [cart, selectedCustomer, cpfAvulso, couponDiscountValue, saleObs])

  // Atalhos de teclado profissionais do PDV (F2, F3, F4, F5, F6, F7, F8, F9, F10, F12, ESC)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'F3') {
        e.preventDefault()
        openEmptyScannerConsult()
        return
      }
      if (e.key === 'F9') {
        e.preventDefault()
        setStockModalOpen(true)
        return
      }
      if (e.key === 'F10') {
        e.preventDefault()
        setPickupsModalOpen(true)
        loadPickups(pickupsSearch)
        return
      }
      if (e.key === 'Escape') {
        if (previewModalOpen || previewProduct || previewLoading) {
          closeProductPreview()
          return
        }
        setPayModalOpen(false)
        setCustomerModalOpen(false)
        setMovModalOpen(false)
        setSalesModalOpen(false)
        setCloseModalOpen(false)
        setStockModalOpen(false)
        setHeldModalOpen(false)
        setQuotesModalOpen(false)
        setPickupsModalOpen(false)
        setOverrideModalOpen(false)
        setCreatedQuoteModal(null)
        setAdjustTarget(null)
        setCancelTarget(null)
        setReturnTarget(null)
        return
      }
      if (!sessao) return
      if (e.key === 'F2') {
        e.preventDefault()
        searchInputRef.current?.focus()
        searchInputRef.current?.select()
      } else if (e.key === 'F4') {
        e.preventDefault()
        if (cart.length > 0) {
          const last = cart[cart.length - 1]
          updateCartQty(last.id, 1)
          toast(`+1 ${last.name}`, { duration: 1200 })
        }
      } else if (e.key === 'F5') {
        e.preventDefault()
        handleHoldCurrentSale()
      } else if (e.key === 'F6') {
        e.preventDefault()
        setCustomerModalOpen(true)
      } else if (e.key === 'F7') {
        e.preventDefault()
        setQuotesModalOpen(true)
      } else if (e.key === 'F8') {
        e.preventDefault()
        discountInputRef.current?.focus()
        discountInputRef.current?.select()
      } else if (e.key === 'F12') {
        e.preventDefault()
        openPaymentModal()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [sessao, cart, openPaymentModal, handleHoldCurrentSale, loadPickups, pickupsSearch, previewModalOpen, previewProduct, previewLoading, openEmptyScannerConsult, closeProductPreview])

  // Consulta de estoque detalhada dentro do PDV (funciona com caixa aberto ou fechado)
  const loadStockConsult = useCallback(async () => {
    setLoadingStock(true)
    try {
      const list = await adminFetch('/api/pdv/estoque/consultar', {
        params: { q: stockQuery, filtro: stockFilter },
      })
      setStockItems(Array.isArray(list) ? list : [])
    } catch {
      toast.error('Erro ao consultar estoque')
    } finally {
      setLoadingStock(false)
    }
  }, [stockQuery, stockFilter])

  useEffect(() => {
    if (!stockModalOpen) return
    const timer = setTimeout(loadStockConsult, 200)
    return () => clearTimeout(timer)
  }, [stockModalOpen, loadStockConsult])

  const handleAdjustStockSubmit = async (e) => {
    e.preventDefault()
    if (!adjustTarget) return
    setSavingAdjust(true)
    try {
      const updated = await adminFetch(`/api/pdv/estoque/${adjustTarget.id}/ajustar`, {
        method: 'PATCH',
        body: {
          tipo: adjustForm.tipo,
          quantidade: Number(adjustForm.quantidade),
          motivo: adjustForm.motivo.trim(),
        },
      })
      setStockItems((prev) => prev.map((it) => (it.id === updated.id ? updated : it)))
      toast.success(`Estoque de "${updated.name}" atualizado para ${updated.stock} un.`)
      setAdjustTarget(null)
      setAdjustForm({ tipo: 'ENTRADA', quantidade: '1', motivo: '' })
      if (sessao) loadProducts(searchTerm)
    } catch (err) {
      toast.error(err.message || 'Erro ao ajustar estoque')
    } finally {
      setSavingAdjust(false)
    }
  }

  const handleToggleStockStatus = async (item) => {
    try {
      const updated = await adminFetch(`/api/pdv/estoque/${item.id}/status`, {
        method: 'PATCH',
        body: { ativo: !item.active },
      })
      setStockItems((prev) => prev.map((it) => (it.id === updated.id ? updated : it)))
      toast.success(updated.active ? 'Produto ativado no catálogo!' : 'Produto marcado como inativo.')
      if (sessao) loadProducts(searchTerm)
    } catch (err) {
      toast.error(err.message || 'Erro ao alterar disponibilidade')
    }
  }

  // ---- Ações de Caixa ----

  const handleAbrirCaixa = async (e) => {
    e.preventDefault()
    setAbrindoCaixa(true)
    try {
      const opened = await adminFetch('/api/pdv/caixa/abrir', {
        method: 'POST',
        body: {
          terminalCodigo: selectedTerminal,
          saldoInicial: Number(String(saldoInicial).replace(',', '.')) || 0,
          observacao: obsAbertura.trim() || null,
        },
      })
      setSessao(opened)
      setObsAbertura('')
      playBeepCash()
      toast.success(`${getTerminalLabel(opened.terminalCodigo)} · Caixa #${opened.id} aberto com sucesso!`)
      setTimeout(() => searchInputRef.current?.focus(), 150)
    } catch (err) {
      toast.error(err.message || 'Erro ao abrir caixa')
    } finally {
      setAbrindoCaixa(false)
    }
  }

  const handleMovimentacao = async (e) => {
    e.preventDefault()
    setSavingMov(true)
    try {
      const updated = await adminFetch('/api/pdv/caixa/movimentacoes', {
        method: 'POST',
        body: {
          tipo: movForm.tipo,
          valor: Number(String(movForm.valor).replace(',', '.')),
          motivo: movForm.motivo.trim(),
        },
      })
      setSessao(updated)
      setMovForm({ tipo: 'SANGRIA', valor: '', motivo: '' })
      toast.success(`${movForm.tipo === 'SANGRIA' ? 'Sangria' : 'Suprimento'} registrada!`)
    } catch (err) {
      toast.error(err.message || 'Erro ao registrar movimentação')
    } finally {
      setSavingMov(false)
    }
  }

  const handleFecharCaixa = async (e) => {
    e.preventDefault()
    if (saldoConferido === '') {
      toast.error('Informe o valor conferido em dinheiro na gaveta.')
      return
    }
    const isTrocaTurno = closeMode === 'TROCA_TURNO'
    const opAnterior = user?.nome || 'Operador'
    setClosingCaixa(true)
    try {
      const closed = await adminFetch('/api/pdv/caixa/fechar', {
        method: 'POST',
        body: {
          saldoInformado: Number(String(saldoConferido).replace(',', '.')),
          observacao: obsFechamento.trim() || null,
          trocaTurno: isTrocaTurno,
        },
      })
      toast.success(
        isTrocaTurno
          ? `Turno de ${opAnterior} encerrado no ${getTerminalLabel(closed.terminalCodigo)}! Entre com o próximo operador.`
          : `${getTerminalLabel(closed.terminalCodigo)} · Caixa #${closed.id} fechado com sucesso!`
      )
      printCashCloseReport(closed)
      setCloseModalOpen(false)
      setSaldoConferido('')
      setObsFechamento('')
      clearCurrentSale()
      setWizardStep('ACTION')
      await loadCaixaAtual(closed.terminalCodigo || selectedTerminal)
      if (isTrocaTurno) {
        setPreviousOpName(opAnterior)
        setSwitchOpEmail('')
        setSwitchOpSenha('')
        setSwitchOpModalOpen(true)
      }
    } catch (err) {
      toast.error(err.message || 'Erro ao fechar caixa')
    } finally {
      setClosingCaixa(false)
    }
  }

  // ---- Clientes ----

  useEffect(() => {
    if (!customerModalOpen || customerTab !== 'BUSCAR') return
    const timer = setTimeout(async () => {
      try {
        const res = await adminFetch('/api/pdv/clientes/buscar', { params: { q: customerSearch } })
        setCustomerResults(Array.isArray(res) ? res : [])
      } catch {
        setCustomerResults([])
      }
    }, 200)
    return () => clearTimeout(timer)
  }, [customerModalOpen, customerTab, customerSearch])

  const handleCreateQuickCustomer = async (e) => {
    e.preventDefault()
    setSavingCustomer(true)
    try {
      const isPj = newCustomer.tipoPessoa === 'PJ'
      const created = await adminFetch('/api/pdv/clientes/rapido', {
        method: 'POST',
        body: {
          nome: newCustomer.nome.trim(),
          tipoPessoa: newCustomer.tipoPessoa,
          cpf: isPj ? null : newCustomer.cpf.trim() || null,
          cnpj: isPj ? newCustomer.cnpj.trim() : null,
          razaoSocial: isPj ? newCustomer.razaoSocial.trim() || null : null,
          telefone: newCustomer.telefone.trim() || null,
          email: newCustomer.email.trim() || null,
        },
      })
      setSelectedCustomer(created)
      setCpfAvulso(created.cnpj || created.cpf || '')
      setNewCustomer({ tipoPessoa: 'PF', nome: '', razaoSocial: '', cpf: '', cnpj: '', telefone: '', email: '' })
      setCustomerModalOpen(false)
      toast.success(`Cliente ${created.nome} cadastrado e vinculado!`)
    } catch (err) {
      toast.error(err.message || 'Erro ao cadastrar cliente')
    } finally {
      setSavingCustomer(false)
    }
  }

  // ---- Pagamento Simples / Misto ----

  const sumAddedPayments = paymentsList.reduce((acc, p) => acc + Number(p.valor || 0), 0)
  const remainingToPay = Math.max(0, Number((totalSale - sumAddedPayments).toFixed(2)))
  const currentInputVal = Number(String(payAmount).replace(',', '.')) || 0
  const effectivePaidPreview =
    paymentsList.length > 0 ? sumAddedPayments : currentInputVal
  const estimatedTroco =
    effectivePaidPreview > totalSale &&
    (paymentsList.length === 0 ? payMethod === 'DINHEIRO' : paymentsList.some((p) => p.forma === 'DINHEIRO'))
      ? Number((effectivePaidPreview - totalSale).toFixed(2))
      : 0

  const handleAddPaymentPart = () => {
    if (currentInputVal <= 0) {
      toast.error('Informe um valor maior que zero.')
      return
    }
    const nextList = [
      ...paymentsList,
      {
        forma: payMethod,
        valor: Number(currentInputVal.toFixed(2)),
        parcelas: payMethod === 'CARTAO_CREDITO' ? Number(payParcelas) : 1,
        nsu: payNsu.trim() || null,
      },
    ]
    setPaymentsList(nextList)
    const nextSum = nextList.reduce((acc, p) => acc + p.valor, 0)
    const nextRem = Math.max(0, Number((totalSale - nextSum).toFixed(2)))
    setPayAmount(nextRem > 0 ? nextRem.toFixed(2) : '')
    setPayNsu('')
  }

  const handleFinalizeSale = async () => {
    let finalPayments = [...paymentsList]
    if (finalPayments.length === 0) {
      if (currentInputVal <= 0) {
        toast.error('Informe o valor do pagamento.')
        return
      }
      finalPayments = [
        {
          forma: payMethod,
          valor: Number(currentInputVal.toFixed(2)),
          parcelas: payMethod === 'CARTAO_CREDITO' ? Number(payParcelas) : 1,
          nsu: payNsu.trim() || null,
        },
      ]
    }

    const totalSubmitted = finalPayments.reduce((acc, p) => acc + p.valor, 0)
    if (totalSubmitted + 0.02 < totalSale) {
      toast.error(`Faltam ${formatCurrency(totalSale - totalSubmitted)} para completar o total da venda.`)
      return
    }

    setFinalizing(true)
    try {
      const sale = await adminFetch('/api/pdv/vendas', {
        method: 'POST',
        body: {
          itens: cart.map((i) => {
            const p = calcItemPricing(i)
            return {
              produtoId: i.id,
              produtoSlug: i.slug,
              quantidade: i.quantidade,
              descontoValor: p.discount > 0 ? p.discount : null,
            }
          }),
          clienteId: selectedCustomer?.id || null,
          clienteNomeAvulso: selectedCustomer?.nome || null,
          cpfNota: cpfAvulso.trim() || selectedCustomer?.cpf || null,
          descontoValor: couponDiscountValue > 0 ? couponDiscountValue : null,
          pagamentos: finalPayments,
          valorRecebidoDinheiro: totalSubmitted,
          observacao: saleObs.trim() || null,
          orcamentoId: activeOrcamentoId || null,
          gerenteEmail: managerOverride?.email || null,
          gerenteSenha: managerOverride?.senha || null,
          motivoDesconto: discountReason.trim() || null,
        },
      })
      playBeepCash()
      setPayModalOpen(false)
      setLastSaleNota(null)
      setLastCompletedSale(sale)
      clearCurrentSale()
      loadCaixaAtual()
      loadProducts('')
      toast.success(`Venda ${sale.numeroCupom} finalizada! Estoque atualizado.`)
    } catch (err) {
      playBeepError()
      toast.error(err.message || 'Erro ao finalizar venda')
    } finally {
      setFinalizing(false)
    }
  }

  // ---- Orçamentos, Retiradas Online, Override Gerente & PIX Dinâmico ----

  const loadQuotes = useCallback(async () => {
    setLoadingQuotes(true)
    try {
      const list = await adminFetch('/api/pdv/orcamentos', {
        params: { status: quotesStatusFilter, busca: quotesSearch },
      })
      setQuotesList(Array.isArray(list) ? list : [])
    } catch {
      toast.error('Erro ao carregar orçamentos')
    } finally {
      setLoadingQuotes(false)
    }
  }, [quotesStatusFilter, quotesSearch])

  useEffect(() => {
    if (!quotesModalOpen) return
    const timer = setTimeout(loadQuotes, 180)
    return () => clearTimeout(timer)
  }, [quotesModalOpen, loadQuotes])

  const handleConvertQuoteToSale = async (quote) => {
    if (!sessao) {
      toast.error('Abra o caixa primeiro para converter o orçamento em venda.')
      return
    }
    try {
      const stockRes = await adminFetch('/api/pdv/produtos/buscar', { params: { q: '' } })
      const stockMap = new Map((Array.isArray(stockRes) ? stockRes : []).map((p) => [p.slug, p]))
      const restoredCart = []
      for (const it of quote.itens || []) {
        const live = stockMap.get(it.produtoSlug)
        if (!live || (live.stock ?? 0) < it.quantidade) {
          toast.error(`Estoque insuficiente para "${it.nome}" (solicitado: ${it.quantidade} un.).`)
          return
        }
        restoredCart.push({
          ...live,
          quantidade: it.quantidade,
          itemDiscountType: Number(it.descontoItem) > 0 ? 'VAL' : 'PCT',
          itemDiscountInput: Number(it.descontoItem) > 0 ? Number(it.descontoItem).toFixed(2) : '',
        })
      }
      const sumItemDiscs = (quote.itens || []).reduce((acc, it) => acc + (Number(it.descontoItem) || 0), 0)
      const remainingCouponDisc = Math.max(0, Number((Number(quote.desconto || 0) - sumItemDiscs).toFixed(2)))
      setCart(restoredCart)
      setSelectedCustomer(
        quote.clienteId
          ? { id: quote.clienteId, nome: quote.clienteNome, cpf: quote.cpfNota, telefone: quote.clienteTelefone, email: '' }
          : null
      )
      setCpfAvulso(quote.cpfNota || '')
      setDiscountType('VAL')
      setDiscountInput(remainingCouponDisc > 0 ? remainingCouponDisc.toFixed(2) : '')
      setSaleObs(quote.observacao || `Convertido de ${quote.codigo}`)
      setActiveOrcamentoId(quote.id)
      setQuotesModalOpen(false)
      playBeepSuccess()
      toast.success(`Orçamento ${quote.codigo} carregado no caixa! Confira e finalize [F12].`)
    } catch {
      toast.error('Erro ao validar estoque dos itens do orçamento.')
    }
  }

  const handleCancelQuote = async (quote) => {
    try {
      await adminFetch(`/api/pdv/orcamentos/${quote.id}/cancelar`, { method: 'PATCH' })
      toast.success(`Orçamento ${quote.codigo} cancelado.`)
      loadQuotes()
    } catch (err) {
      toast.error(err.message || 'Erro ao cancelar orçamento')
    }
  }

  useEffect(() => {
    if (!pickupsModalOpen) return
    const timer = setTimeout(() => loadPickups(pickupsSearch), 200)
    return () => clearTimeout(timer)
  }, [pickupsModalOpen, pickupsSearch, loadPickups])

  const handleDeliverPickup = async (order) => {
    setDeliveringId(order.id)
    try {
      await adminFetch(`/api/pdv/retiradas-online/${order.id}/entregar`, {
        method: 'POST',
        body: { recebedorNome: pickupReceiver[order.id] || order.clienteNome },
      })
      playBeepCash()
      toast.success(`Pedido #${String(order.id).padStart(4, '0')} entregue ao cliente!`)
      loadPickups(pickupsSearch)
    } catch (err) {
      playBeepError()
      toast.error(err.message || 'Erro ao confirmar retirada')
    } finally {
      setDeliveringId(null)
    }
  }

  const handleAuthorizeManager = async (e) => {
    e.preventDefault()
    setValidatingOverride(true)
    try {
      const res = await adminFetch('/api/pdv/autorizar-gerente', {
        method: 'POST',
        body: { email: overrideEmail.trim(), senha: overrideSenha },
      })
      setManagerOverride({ email: overrideEmail.trim(), senha: overrideSenha, nome: res.gerenteNome })
      setOverrideModalOpen(false)
      playBeepCash()
      toast.success(`Desconto autorizado por ${res.gerenteNome}!`)
      setPaymentsList([])
      setPayMethod('DINHEIRO')
      setPayAmount(totalSale.toFixed(2))
      setPayParcelas(1)
      setPayNsu('')
      setPdvPix(null)
      setPayModalOpen(true)
    } catch (err) {
      playBeepError()
      toast.error(err.message || 'Credenciais de gerente inválidas.')
    } finally {
      setValidatingOverride(false)
    }
  }

  const handleEmitirNotaPdv = async (pedidoId, modelo = 'NFCE') => {
    if (!pedidoId) return
    setEmittingNota(true)
    try {
      const nf = await adminFetch('/api/admin/notas-fiscais/emitir', {
        method: 'POST',
        body: { pedidoId, modelo },
      })
      playBeepCash()
      if (lastCompletedSale?.id === pedidoId) {
        setLastSaleNota(nf)
      }
      toast.success(`${nf.modelo} Nº ${nf.numero} emitida (${nf.ambiente})!`)
      return nf
    } catch (err) {
      playBeepError()
      toast.error(err.message || 'Erro ao emitir nota fiscal')
      return null
    } finally {
      setEmittingNota(false)
    }
  }

  const handleGeneratePdvPix = async () => {
    const val = currentInputVal > 0 ? currentInputVal : remainingToPay
    if (val <= 0) return
    setGeneratingPix(true)
    try {
      const res = await adminFetch('/api/pdv/pix/gerar', {
        method: 'POST',
        body: {
          valor: Number(val.toFixed(2)),
          descricao: `Venda Balcão GuinaCar${selectedCustomer ? ` - ${selectedCustomer.nome}` : ''}`,
          cpf: cpfAvulso.trim() || selectedCustomer?.cpf || null,
          email: selectedCustomer?.email || null,
        },
      })
      setPdvPix({ ...res, valor: Number(val.toFixed(2)), approved: false })
      playBeepSuccess()
    } catch (err) {
      playBeepError()
      toast.error(err.message || 'Não foi possível gerar QR Code PIX')
    } finally {
      setGeneratingPix(false)
    }
  }

  useEffect(() => {
    if (!payModalOpen || !pdvPix || pdvPix.approved || pdvPix.simulado || !pdvPix.paymentId) return
    const timer = setInterval(async () => {
      try {
        const res = await adminFetch(`/api/pdv/pix/${encodeURIComponent(pdvPix.paymentId)}/status`)
        if (res?.approved) {
          setPdvPix((prev) => (prev ? { ...prev, approved: true, status: 'approved' } : prev))
          playBeepCash()
          toast.success('PIX confirmado automaticamente pelo Mercado Pago!')
        }
      } catch {
        // silencioso no polling
      }
    }, 3000)
    return () => clearInterval(timer)
  }, [payModalOpen, pdvPix])

  // ---- Vendas do Turno / Cancelamento / Troca ----

  const openTurnSalesModal = async () => {
    setSalesModalOpen(true)
    setLoadingSales(true)
    try {
      const list = await adminFetch('/api/pdv/vendas/sessao')
      setTurnSales(Array.isArray(list) ? list : [])
    } catch {
      toast.error('Erro ao carregar vendas do turno')
    } finally {
      setLoadingSales(false)
    }
  }

  const handleReprint = async (sale) => {
    printPdvReceipt(sale, { isReprint: true })
    try {
      await adminFetch(`/api/pdv/vendas/${sale.id}/reimpressao`, { method: 'POST' })
    } catch {
      // silencioso
    }
  }

  const handleCancelSaleSubmit = async (e) => {
    e.preventDefault()
    if (!cancelTarget) return
    setProcessingSaleAction(true)
    try {
      await adminFetch(`/api/pdv/vendas/${cancelTarget.id}/cancelar`, {
        method: 'POST',
        body: { motivo: cancelReason.trim() },
      })
      toast.success(`Venda ${cancelTarget.numeroCupom} cancelada e estoque reposto!`)
      setCancelTarget(null)
      setCancelReason('')
      openTurnSalesModal()
      loadCaixaAtual()
      loadProducts(searchTerm)
    } catch (err) {
      toast.error(err.message || 'Erro ao cancelar venda')
    } finally {
      setProcessingSaleAction(false)
    }
  }

  const openReturnDialog = (sale) => {
    setReturnTarget(sale)
    setReturnReason('')
    setReturnCash(true)
    const initial = {}
    ;(sale.itens || []).forEach((it) => {
      initial[it.produtoSlug] = it.quantidade
    })
    setReturnQtys(initial)
  }

  const handleReturnSubmit = async (e) => {
    e.preventDefault()
    if (!returnTarget) return
    const itens = Object.entries(returnQtys)
      .filter(([, q]) => Number(q) > 0)
      .map(([produtoSlug, quantidade]) => ({ produtoSlug, quantidade: Number(quantidade) }))
    if (itens.length === 0) {
      toast.error('Selecione ao menos 1 unidade para devolução/troca.')
      return
    }
    setProcessingSaleAction(true)
    try {
      await adminFetch(`/api/pdv/vendas/${returnTarget.id}/devolucao`, {
        method: 'POST',
        body: {
          motivo: returnReason.trim(),
          itens,
          estornarEmDinheiro: returnCash,
        },
      })
      toast.success('Troca/devolução registrada e estoque atualizado!')
      setReturnTarget(null)
      openTurnSalesModal()
      loadCaixaAtual()
      loadProducts(searchTerm)
    } catch (err) {
      toast.error(err.message || 'Erro ao registrar devolução/troca')
    } finally {
      setProcessingSaleAction(false)
    }
  }

  return (
    <div className="pdv-shell">
      {/* Barra Superior Dedicada do PDV */}
      <header className="pdv-topbar">
        <div className="pdv-topbar-left">
          <div className="pdv-brand">
            <FaCashRegister style={{ color: 'var(--red)' }} />
            <span>GUINACAR PDV</span>
            <span
              className="pdv-brand-pill"
              style={{
                background: (sessao?.terminalCodigo || selectedTerminal) === 'PDV-02' ? '#2563eb' : 'var(--red)',
              }}
            >
              {getTerminalLabel(sessao?.terminalCodigo || selectedTerminal)}
            </span>
          </div>

          {sessao ? (
            <span className="pdv-status-chip is-open mono">
              ● {getTerminalLabel(sessao.terminalCodigo)} · CAIXA #{sessao.id} ABERTO · Gaveta: {formatCurrency(Number(sessao.saldoEsperadoDinheiro))}
            </span>
          ) : (
            <span className="pdv-status-chip is-closed mono">
              ● {getTerminalLabel(selectedTerminal)} · CAIXA FECHADO
            </span>
          )}

          <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--gray)' }}>
            Operador: <strong style={{ color: '#fff' }}>{user?.nome}</strong> ({user?.role})
          </span>

          <LiveClock compact />
        </div>

        <div className="pdv-topbar-actions">
          <button
            type="button"
            className="pdv-top-btn is-consult"
            onClick={openEmptyScannerConsult}
            title="Consultar preço, estoque, fotos, localização e aplicações bipando com o leitor [F3]"
          >
            <FaBarcode /> Consultar Peça [F3]
          </button>

          {(sessao || oficinaPendentesCount > 0) && (
            <button
              type="button"
              className="pdv-top-btn"
              style={
                oficinaPendentesCount > 0
                  ? { borderColor: 'rgba(245, 158, 11, 0.7)', color: '#fde68a', background: 'rgba(245, 158, 11, 0.14)' }
                  : undefined
              }
              onClick={() => setOficinaModalOpen(true)}
              title="Receber Ordens de Serviço da Oficina Mecânica no caixa do PDV"
            >
              <FaWrench style={{ color: '#f59e0b' }} /> OS Oficina ({oficinaPendentesCount})
            </button>
          )}

          {sessao && heldSales.length > 0 && (
            <button
              type="button"
              className="pdv-top-btn"
              style={{ borderColor: 'rgba(59, 130, 246, 0.55)', color: '#93c5fd' }}
              onClick={handleHoldCurrentSale}
              title="Ver ou pausar vendas em espera [F5]"
            >
              <FaPauseCircle /> Em Espera ({heldSales.length}) [F5]
            </button>
          )}

          {sessao ? (
            <>
              <div ref={toolsMenuRef} className="pdv-tools-menu-wrap">
                <button
                  type="button"
                  className={`pdv-top-btn ${toolsMenuOpen ? 'is-active' : ''}`}
                  onClick={() => setToolsMenuOpen((v) => !v)}
                  aria-expanded={toolsMenuOpen}
                >
                  <FaClipboardList /> Mais Funções
                  {(pickupsList.length > 0) && (
                    <span className="pdv-tools-badge mono">{pickupsList.length}</span>
                  )}
                  <FaChevronDown size={10} style={{ transform: toolsMenuOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.18s ease' }} />
                </button>

                {toolsMenuOpen && (
                  <div className="pdv-tools-dropdown panel">
                    <button
                      type="button"
                      className="pdv-tools-item"
                      onClick={() => {
                        setToolsMenuOpen(false)
                        setStockModalOpen(true)
                      }}
                    >
                      <FaBoxes />
                      <span>Consultar Estoque &amp; Prateleiras</span>
                      <kbd className="mono">F9</kbd>
                    </button>
                    <button
                      type="button"
                      className="pdv-tools-item"
                      onClick={() => {
                        setToolsMenuOpen(false)
                        setPickupsModalOpen(true)
                        loadPickups(pickupsSearch)
                      }}
                    >
                      <FaShoppingBag />
                      <span>Retiradas do Site ({pickupsList.length})</span>
                      <kbd className="mono">F10</kbd>
                    </button>
                    <button
                      type="button"
                      className="pdv-tools-item"
                      onClick={() => {
                        setToolsMenuOpen(false)
                        setQuotesModalOpen(true)
                      }}
                    >
                      <FaFileAlt />
                      <span>Orçamentos de Balcão</span>
                      <kbd className="mono">F7</kbd>
                    </button>
                    <button
                      type="button"
                      className="pdv-tools-item"
                      onClick={() => {
                        setToolsMenuOpen(false)
                        handleHoldCurrentSale()
                      }}
                    >
                      <FaPauseCircle />
                      <span>Pausar / Vendas em Espera ({heldSales.length})</span>
                      <kbd className="mono">F5</kbd>
                    </button>
                    <div className="pdv-tools-divider" />
                    <button
                      type="button"
                      className="pdv-tools-item"
                      onClick={() => {
                        setToolsMenuOpen(false)
                        openTurnSalesModal()
                      }}
                    >
                      <FaReceipt />
                      <span>Vendas deste Turno ({sessao.quantidadeVendas})</span>
                    </button>
                    <button
                      type="button"
                      className="pdv-tools-item"
                      onClick={() => {
                        setToolsMenuOpen(false)
                        setMovModalOpen(true)
                      }}
                    >
                      <FaExchangeAlt />
                      <span>Sangria / Suprimento de Gaveta</span>
                    </button>
                    <button
                      type="button"
                      className="pdv-tools-item"
                      onClick={() => {
                        toggleSound()
                      }}
                    >
                      {soundEnabled ? <FaVolumeUp style={{ color: '#4ade80' }} /> : <FaVolumeMute />}
                      <span>Som do Leitor: {soundEnabled ? 'Ativado' : 'Silencioso'}</span>
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                className="pdv-top-btn is-danger"
                onClick={() => {
                  setCloseMode('TROCA_TURNO')
                  setSaldoConferido(isAdmin ? Number(sessao.saldoEsperadoDinheiro || 0).toFixed(2) : '')
                  setCloseModalOpen(true)
                }}
              >
                <FaLock /> Saída / Troca Turno
              </button>
            </>
          ) : (
            <button
              type="button"
              className="pdv-top-btn"
              style={{ borderColor: 'rgba(59, 130, 246, 0.55)', color: '#93c5fd' }}
              onClick={() => {
                setPreviousOpName(user?.nome || '')
                setSwitchOpEmail('')
                setSwitchOpSenha('')
                setSwitchOpModalOpen(true)
              }}
              title="Entrar com outro operador neste computador (Troca de Turno)"
            >
              <FaExchangeAlt /> Trocar Operador
            </button>
          )}

          <Link to={getStaffHomePath(user)} className="pdv-top-btn">
            <FaArrowLeft /> {getStaffHomeLabel(user)}
          </Link>
        </div>
      </header>

      {/* Conteúdo Principal: Abertura ou Terminal Ativo */}
      {loadingCaixa ? (
        <div style={{ padding: 40, maxWidth: 900, margin: '0 auto', width: '100%' }}>
          <div className="skeleton" style={{ height: 280 }} />
        </div>
      ) : !sessao ? (() => {
        const activeTermInfo = terminaisStatus.find((t) => t.terminalCodigo === selectedTerminal) || null
        const ocupadoPorOutro = Boolean(
          activeTermInfo?.caixaAberto && activeTermInfo?.operadorAtualId !== user?.id
        )
        const outroTerminalCodigo = selectedTerminal === 'PDV-01' ? 'PDV-02' : 'PDV-01'
        const terminalLabel = getTerminalLabel(selectedTerminal)

        // Define qual número da linha do tempo (1 a 5) está ativo nesta tela
        let currentTimelineNum = 1
        if (wizardStep === 'TERMINAL') {
          currentTimelineNum = 1
        } else if (wizardStep === 'REDUCAO_Z' || rotinaDia?.status === 'REDUZIDO') {
          currentTimelineNum = 5
        } else if (rotinaDia?.status === 'NAO_ABERTO') {
          currentTimelineNum = 2
        } else {
          currentTimelineNum = 3
        }

        const timelineSteps = [
          { num: 1, label: 'Escolher PDV' },
          { num: 2, label: 'Abrir Dia' },
          { num: 3, label: 'Entrar no Caixa' },
          { num: 4, label: 'Vender' },
          { num: 5, label: 'Fechar Dia' },
        ]

        const dataHojeBr = rotinaDia?.dataOperacional
          ? String(rotinaDia.dataOperacional).split('-').reverse().join('/')
          : new Date().toLocaleDateString('pt-BR')

        return (
          <div className="pdv-wizard-shell">
            {/* LINHA DO TEMPO VISUAL DOS 5 PASSOS DO PDV */}
            <nav className="panel pdv-timeline" aria-label="Etapas do PDV">
              {timelineSteps.map((st) => {
                const isDone =
                  st.num < currentTimelineNum ||
                  (st.num === 5 && rotinaDia?.status === 'REDUZIDO' && wizardStep !== 'TERMINAL')
                const isActive = st.num === currentTimelineNum && !isDone
                const canGoBackToTerminal = st.num === 1 && wizardStep !== 'TERMINAL'
                return (
                  <div
                    key={st.num}
                    className={`pdv-timeline-step ${isDone ? 'is-done' : isActive ? 'is-active' : ''}`}
                    role={canGoBackToTerminal ? 'button' : undefined}
                    tabIndex={canGoBackToTerminal ? 0 : undefined}
                    title={canGoBackToTerminal ? 'Clique para voltar à escolha de PDV' : undefined}
                    style={canGoBackToTerminal ? { cursor: 'pointer' } : undefined}
                    onClick={canGoBackToTerminal ? () => setWizardStep('TERMINAL') : undefined}
                    onKeyDown={
                      canGoBackToTerminal
                        ? (e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault()
                              setWizardStep('TERMINAL')
                            }
                          }
                        : undefined
                    }
                  >
                    <div className="pdv-timeline-dot">{isDone ? '✓' : st.num}</div>
                    <span className="pdv-timeline-label">{st.label}</span>
                  </div>
                )
              })}
            </nav>

            {/* ALERTA PONTUAL SE HOUVER DIA ANTERIOR PENDENTE DE REDUÇÃO Z NO PDV ESCOLHIDO */}
            {wizardStep !== 'TERMINAL' && rotinaDia?.diasAnterioresPendentes?.length > 0 && (
              <div
                className="panel mono"
                style={{
                  padding: '12px 16px',
                  border: '1px solid rgba(245, 158, 11, 0.5)',
                  background: 'rgba(245, 158, 11, 0.08)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 10,
                  fontSize: '0.78rem',
                  color: '#fde68a',
                }}
              >
                <span>
                  <FaExclamationTriangle style={{ marginRight: 6 }} />
                  {terminalLabel} tem um dia anterior ainda aberto:{' '}
                  <strong>{rotinaDia.diasAnterioresPendentes.map((d) => String(d).split('-').reverse().join('/')).join(', ')}</strong>
                </span>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={processandoRotina}
                  onClick={() => handleExecutarReducaoZ(rotinaDia.diasAnterioresPendentes[0])}
                >
                  Fechar Dia {String(rotinaDia.diasAnterioresPendentes[0]).split('-').reverse().join('/')}
                </button>
              </div>
            )}

            {/* ==================== PASSO 1: ESCOLHER QUAL PDV ==================== */}
            <AnimatedSwitchPanel activeKey={`${wizardStep}-${rotinaDia?.status || 'INIT'}-${ocupadoPorOutro ? 'BUSY' : 'FREE'}`}>
            {wizardStep === 'TERMINAL' && (
              <div className="panel pdv-wizard-card">
                <div className="pdv-wizard-heading">
                  <span className="eyebrow">Passo 1 de 5 · Escolha o Caixa</span>
                  <h2>Em qual PDV você vai trabalhar agora?</h2>
                  <p>
                    Olá, <strong style={{ color: '#fff' }}>{user?.nome}</strong>. Toque no caixa que você vai operar hoje — o sistema guiará automaticamente o próximo passo.
                  </p>
                </div>

                <div className="pdv-term-grid">
                  {['PDV-01', 'PDV-02'].map((code) => {
                    const info = terminaisStatus.find((t) => t.terminalCodigo === code)
                    const label = getTerminalLabel(code)
                    const statusDia = info?.diaStatus || 'NAO_ABERTO'
                    const accent = code === 'PDV-02' ? '#3b82f6' : 'var(--red)'
                    const ocupado = Boolean(info?.caixaAberto && info?.operadorAtualId !== user?.id)

                    let statusTexto = 'Pronto para abrir o dia'
                    let badgeClass = 'admin-badge-amber'
                    let ctaTexto = `Abrir ou entrar no ${label} →`

                    if (ocupado) {
                      statusTexto = `Em uso por ${info.operadorAtualNome}`
                      badgeClass = 'admin-badge-amber'
                      ctaTexto = `Ver situação do ${label} →`
                    } else if (statusDia === 'REDUZIDO') {
                      statusTexto = 'Dia já encerrado (Redução Z)'
                      badgeClass = 'admin-badge-blue'
                      ctaTexto = `Ver resumo do ${label} →`
                    } else if (statusDia === 'ABERTO') {
                      statusTexto = 'Dia aberto · Livre para vender'
                      badgeClass = 'admin-badge-green'
                      ctaTexto = `Entrar no ${label} →`
                    }

                    return (
                      <button
                        key={code}
                        type="button"
                        className={`pdv-term-choice ${code === 'PDV-02' ? 'is-pdv2' : ''}`}
                        onClick={() => handleSelectTerminal(code, true)}
                      >
                        <div className="pdv-term-choice-head">
                          <span className="pdv-term-choice-title">
                            <FaCashRegister style={{ color: accent }} />
                            {label}
                          </span>
                          <span className={`admin-badge ${badgeClass}`}>{statusTexto}</span>
                        </div>

                        <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--gray)', lineHeight: 1.55 }}>
                          {info?.turnosRealizadosHoje > 0 ? (
                            <>
                              Hoje: <strong style={{ color: '#fff' }}>{info.turnosRealizadosHoje} turno(s)</strong> ·{' '}
                              <strong style={{ color: '#fff' }}>{info.vendasHoje} venda(s)</strong> ·{' '}
                              <strong style={{ color: '#4ade80' }}>{formatCurrency(Number(info.totalVendidoHoje || 0))}</strong>
                            </>
                          ) : (
                            <>Nenhuma venda realizada hoje neste terminal.</>
                          )}
                        </div>

                        <div className="pdv-term-choice-cta" style={{ color: accent === 'var(--red)' ? '#fca5a5' : '#93c5fd' }}>
                          <span>{ctaTexto}</span>
                        </div>
                      </button>
                    )
                  })}
                </div>

                <div className="pdv-wizard-footer-links">
                  <button
                    type="button"
                    className="pdv-quiet-link is-blue"
                    onClick={() => {
                      setPreviousOpName(user?.nome || '')
                      setSwitchOpEmail('')
                      setSwitchOpSenha('')
                      setSwitchOpModalOpen(true)
                    }}
                  >
                    <FaExchangeAlt /> Não é {user?.nome?.split(' ')[0]}? Trocar de Operador
                  </button>
                  <button
                    type="button"
                    className="pdv-quiet-link"
                    onClick={() => setHistoryModalOpen(true)}
                  >
                    <FaClipboardList /> Ver últimos turnos ({historicoCaixas.length})
                  </button>
                </div>
              </div>
            )}

            {/* ==================== PASSO 2 / 3 / OCUPADO: AÇÃO ÚNICA DO PDV ESCOLHIDO ==================== */}
            {wizardStep === 'ACTION' && (
              ocupadoPorOutro ? (
                <div className="panel pdv-wizard-card" style={{ borderColor: 'rgba(245, 158, 11, 0.5)' }}>
                  <div className="pdv-wizard-card-top">
                    <button type="button" className="pdv-quiet-link" onClick={() => setWizardStep('TERMINAL')}>
                      <FaArrowLeft /> Trocar PDV
                    </button>
                    <span className="admin-badge admin-badge-amber">{terminalLabel} · EM USO</span>
                  </div>

                  <div className="pdv-wizard-heading">
                    <h2>O {terminalLabel} está sendo usado agora</h2>
                    <p>
                      O operador <strong style={{ color: '#fff' }}>{activeTermInfo.operadorAtualNome}</strong> está com o caixa aberto (Caixa #{activeTermInfo.sessaoAbertaId}) neste terminal.
                      Aguarde a <strong>Troca de Turno</strong> dele ou trabalhe no <strong>{getTerminalLabel(outroTerminalCodigo)}</strong>.
                    </p>
                  </div>

                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => handleSelectTerminal(outroTerminalCodigo, true)}
                    >
                      <FaCashRegister /> Usar o {getTerminalLabel(outroTerminalCodigo)}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => loadCaixaAtual(selectedTerminal)}
                    >
                      Atualizar Status
                    </button>
                  </div>
                </div>
              ) : rotinaDia?.status === 'NAO_ABERTO' ? (
                <form className="panel pdv-wizard-card" onSubmit={handleAbrirDiaPdv}>
                  <div className="pdv-wizard-card-top">
                    <button type="button" className="pdv-quiet-link" onClick={() => setWizardStep('TERMINAL')}>
                      <FaArrowLeft /> Voltar aos PDVs
                    </button>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span className={`admin-badge ${selectedTerminal === 'PDV-02' ? 'admin-badge-blue' : 'admin-badge-red'}`}>
                        {terminalLabel}
                      </span>
                      <span className="mono" style={{ fontSize: '0.76rem', color: 'var(--gray)' }}>{dataHojeBr}</span>
                    </div>
                  </div>

                  <div className="pdv-wizard-heading">
                    <span className="eyebrow">Passo 2 de 5 · Abertura do Expediente</span>
                    <h2>Abrir o Dia do {terminalLabel}</h2>
                    <p>
                      É o primeiro acesso de hoje neste caixa. Clique no botão abaixo para abrir oficialmente o dia de vendas — logo em seguida você informará o fundo de troco para começar a vender.
                    </p>
                  </div>

                  <div className="form-field" style={{ marginBottom: 0 }}>
                    <label htmlFor="pdv-obs-dia">Observação da abertura (opcional)</label>
                    <input
                      id="pdv-obs-dia"
                      value={obsDia}
                      onChange={(e) => setObsDia(e.target.value)}
                      placeholder={`Ex: Início normal do expediente · ${terminalLabel}`}
                    />
                  </div>

                  <button type="submit" className="btn btn-primary btn-block" style={{ padding: '13px 18px', fontSize: '0.92rem' }} disabled={processandoRotina}>
                    <FaCheckCircle /> {processandoRotina ? 'Abrindo o dia...' : `Abrir o Dia do ${terminalLabel} e Continuar →`}
                  </button>
                </form>
              ) : rotinaDia?.status === 'REDUZIDO' ? (
                <div className="panel pdv-wizard-card" style={{ borderColor: 'rgba(34, 197, 94, 0.4)' }}>
                  <div className="pdv-wizard-card-top">
                    <button type="button" className="pdv-quiet-link" onClick={() => setWizardStep('TERMINAL')}>
                      <FaArrowLeft /> Escolher outro PDV
                    </button>
                    <span className="admin-badge admin-badge-green">✓ {terminalLabel} ENCERRADO HOJE</span>
                  </div>

                  <div className="pdv-wizard-heading">
                    <span className="eyebrow" style={{ color: '#4ade80' }}>Passo 5 Concluído · Redução Z</span>
                    <h2>Expediente do {terminalLabel} finalizado!</h2>
                    <p>
                      A Redução Z <strong className="mono" style={{ color: '#fff' }}>{rotinaDia.codigoReducao}</strong> foi concluída por{' '}
                      <strong style={{ color: '#fff' }}>{rotinaDia.reduzidoPorNome}</strong>. Tudo foi salvo no log da Central Admin.
                    </p>
                  </div>

                  <div className="pdv-wizard-metrics mono">
                    <div className="pdv-wizard-metric">
                      <span>Turnos</span>
                      <strong>{rotinaDia.caixasFechadosNoDia}</strong>
                    </div>
                    <div className="pdv-wizard-metric">
                      <span>Vendas</span>
                      <strong>{rotinaDia.quantidadeVendas}</strong>
                    </div>
                    <div className="pdv-wizard-metric">
                      <span>Notas Fiscais</span>
                      <strong>{rotinaDia.quantidadeNotasEmitidas}</strong>
                    </div>
                    <div className="pdv-wizard-metric">
                      <span>Total Líquido</span>
                      <strong style={{ color: '#4ade80' }}>{formatCurrency(Number(rotinaDia.totalLiquido || 0))}</strong>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="btn btn-primary btn-block"
                    onClick={() => printReducaoZReport(rotinaDia)}
                  >
                    <FaPrint /> Imprimir Relatório da Redução Z (80mm)
                  </button>

                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-outline"
                      style={{ flex: '1 1 180px' }}
                      onClick={() => setWizardStep('TERMINAL')}
                    >
                      <FaArrowLeft /> Voltar para Escolha de PDV
                    </button>
                    {terminaisStatus.find((t) => t.terminalCodigo === outroTerminalCodigo)?.diaStatus !== 'REDUZIDO' && (
                      <button
                        type="button"
                        className="btn btn-outline"
                        style={{ flex: '1 1 180px', borderColor: 'rgba(59, 130, 246, 0.5)', color: '#93c5fd' }}
                        onClick={() => handleSelectTerminal(outroTerminalCodigo, true)}
                      >
                        <FaCashRegister /> Usar o {getTerminalLabel(outroTerminalCodigo)}
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <form className="panel pdv-wizard-card" onSubmit={handleAbrirCaixa}>
                  <div className="pdv-wizard-card-top">
                    <button type="button" className="pdv-quiet-link" onClick={() => setWizardStep('TERMINAL')}>
                      <FaArrowLeft /> Trocar PDV
                    </button>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span className={`admin-badge ${selectedTerminal === 'PDV-02' ? 'admin-badge-blue' : 'admin-badge-red'}`}>
                        {terminalLabel}
                      </span>
                      <span className="admin-badge admin-badge-green">✓ DIA ABERTO</span>
                    </div>
                  </div>

                  <div className="pdv-wizard-heading">
                    <span className="eyebrow">Passo 3 de 5 · Entrada no Caixa</span>
                    <h2>Entrar no {terminalLabel} para Vender</h2>
                    <p>
                      Operador: <strong style={{ color: '#fff' }}>{user?.nome}</strong>. Conte o dinheiro de troco que está na gaveta agora, digite o valor abaixo e clique em iniciar.
                      {rotinaDia?.caixasFechadosNoDia > 0
                        ? ` (${rotinaDia.caixasFechadosNoDia} turno(s) anterior(es) já encerrado(s) hoje neste PDV.)`
                        : ''}
                    </p>
                  </div>

                  <div className="form-field" style={{ marginBottom: 0 }}>
                    <label htmlFor="pdv-saldo-ini">Quanto tem de dinheiro (troco) na gaveta agora? (R$) *</label>
                    <input
                      id="pdv-saldo-ini"
                      type="number"
                      step="0.01"
                      min="0"
                      className="mono"
                      style={{ fontSize: '1.15rem', fontWeight: 700, padding: '12px 14px' }}
                      value={saldoInicial}
                      onChange={(e) => setSaldoInicial(e.target.value)}
                      required
                    />
                  </div>

                  <div className="form-field" style={{ marginBottom: 0 }}>
                    <label htmlFor="pdv-obs-ini">Turno / Observação (opcional)</label>
                    <ReasonPresets options={OPEN_CAIXA_OBS} value={obsAbertura} onSelect={setObsAbertura} />
                    <input
                      id="pdv-obs-ini"
                      value={obsAbertura}
                      onChange={(e) => setObsAbertura(e.target.value)}
                      placeholder={`Ex: Turno tarde · ${terminalLabel}`}
                    />
                  </div>

                  <button type="submit" className="btn btn-primary btn-block" style={{ padding: '13px 18px', fontSize: '0.94rem' }} disabled={abrindoCaixa}>
                    <FaCashRegister /> {abrindoCaixa ? 'Abrindo seu turno...' : `Iniciar Turno no ${terminalLabel} e Ir para Vendas →`}
                  </button>

                  <div className="pdv-wizard-footer-links">
                    <button
                      type="button"
                      className="pdv-quiet-link"
                      onClick={() => {
                        setPreviousOpName(user?.nome || '')
                        setSwitchOpEmail('')
                        setSwitchOpSenha('')
                        setSwitchOpModalOpen(true)
                      }}
                    >
                      <FaExchangeAlt /> Trocar de Operador
                    </button>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="pdv-quiet-link"
                        onClick={() => setHistoryModalOpen(true)}
                      >
                        <FaClipboardList /> Últimos Turnos
                      </button>
                      <button
                        type="button"
                        className="pdv-quiet-link is-blue"
                        onClick={() => setWizardStep('REDUCAO_Z')}
                      >
                        <FaLock /> Fim do expediente? Fechar Dia (Redução Z) →
                      </button>
                    </div>
                  </div>
                </form>
              )
            )}

            {/* ==================== PASSO 5: FECHAR DIA / REDUÇÃO Z (TELA DEDICADA) ==================== */}
            {wizardStep === 'REDUCAO_Z' && rotinaDia && (
              <div className="panel pdv-wizard-card" style={{ borderColor: 'rgba(59, 130, 246, 0.45)' }}>
                <div className="pdv-wizard-card-top">
                  <button type="button" className="pdv-quiet-link" onClick={() => setWizardStep('ACTION')}>
                    <FaArrowLeft /> Voltar
                  </button>
                  <span className={`admin-badge ${selectedTerminal === 'PDV-02' ? 'admin-badge-blue' : 'admin-badge-red'}`}>
                    {terminalLabel} · {dataHojeBr}
                  </span>
                </div>

                <div className="pdv-wizard-heading">
                  <span className="eyebrow" style={{ color: '#60a5fa' }}>Passo 5 de 5 · Encerramento do Dia</span>
                  <h2>Fechar o Dia (Redução Z) — {terminalLabel}</h2>
                  <p>
                    {rotinaDia.status === 'REDUZIDO'
                      ? `O expediente do ${terminalLabel} já foi encerrado sob o código ${rotinaDia.codigoReducao}.`
                      : `Faça este passo apenas no fim do expediente da loja. Depois da Redução Z, o ${terminalLabel} fica encerrado até amanhã.`}
                  </p>
                </div>

                <div className="pdv-wizard-metrics mono">
                  <div className="pdv-wizard-metric">
                    <span>Turnos Abertos</span>
                    <strong style={{ color: rotinaDia.caixasAbertosNoDia > 0 ? '#fbbf24' : '#4ade80' }}>
                      {rotinaDia.caixasAbertosNoDia}
                    </strong>
                  </div>
                  <div className="pdv-wizard-metric">
                    <span>Turnos Fechados</span>
                    <strong>{rotinaDia.caixasFechadosNoDia}</strong>
                  </div>
                  <div className="pdv-wizard-metric">
                    <span>Vendas Hoje</span>
                    <strong>{rotinaDia.quantidadeVendas}</strong>
                  </div>
                  <div className="pdv-wizard-metric">
                    <span>Total Vendido</span>
                    <strong style={{ color: '#4ade80' }}>{formatCurrency(Number(rotinaDia.totalLiquido || 0))}</strong>
                  </div>
                </div>

                {rotinaDia.status === 'REDUZIDO' ? (
                  <button
                    type="button"
                    className="btn btn-primary btn-block"
                    onClick={() => printReducaoZReport(rotinaDia)}
                  >
                    <FaPrint /> Imprimir Relatório da Redução Z ({rotinaDia.codigoReducao})
                  </button>
                ) : (
                  <>
                    <div className="form-field" style={{ marginBottom: 0 }}>
                      <label htmlFor="pdv-obs-rz">Observação do encerramento (opcional)</label>
                      <input
                        id="pdv-obs-rz"
                        value={obsReducao}
                        onChange={(e) => setObsReducao(e.target.value)}
                        placeholder={`Ex: Expediente encerrado sem pendências · ${terminalLabel}`}
                      />
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-block"
                      style={{ background: '#2563eb', borderColor: '#3b82f6', padding: '13px 18px', fontSize: '0.92rem' }}
                      disabled={processandoRotina || rotinaDia.caixasAbertosNoDia > 0}
                      onClick={() => handleExecutarReducaoZ(null)}
                    >
                      <FaLock />{' '}
                      {rotinaDia.caixasAbertosNoDia > 0
                        ? `Feche o turno aberto no ${terminalLabel} antes de encerrar o dia`
                        : processandoRotina
                          ? 'Executando Redução Z...'
                          : `Executar Redução Z e Encerrar o ${terminalLabel}`}
                    </button>
                  </>
                )}
              </div>
            )}
            </AnimatedSwitchPanel>

            {/* MODAL OPCIONAL DE HISTÓRICO DE TURNOS (SEM POLUIR A TELA PRINCIPAL) */}
            {historyModalOpen && (
              <div className="admin-modal-backdrop" onClick={() => setHistoryModalOpen(false)}>
                <div className="admin-modal panel" style={{ maxWidth: 620 }} onClick={(e) => e.stopPropagation()}>
                  <div className="admin-modal-head">
                    <h2>Últimos Turnos &amp; Fechamentos</h2>
                    <button type="button" className="admin-modal-close" onClick={() => setHistoryModalOpen(false)}>
                      <FaTimes />
                    </button>
                  </div>
                  {historicoCaixas.length === 0 ? (
                    <p className="admin-subtext">Nenhum turno anterior registrado ainda.</p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {historicoCaixas.slice(0, 10).map((cx) => (
                        <div
                          key={cx.id}
                          style={{
                            padding: '10px 14px',
                            borderRadius: 8,
                            border: '1px solid var(--line)',
                            background: 'var(--surface-2)',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            gap: 8,
                            fontSize: '0.82rem',
                          }}
                        >
                          <div>
                            <span
                              className={`admin-badge ${cx.terminalCodigo === 'PDV-02' ? 'admin-badge-blue' : 'admin-badge-red'}`}
                              style={{ marginRight: 6, fontSize: '0.64rem', padding: '2px 7px' }}
                            >
                              {getTerminalLabel(cx.terminalCodigo)}
                            </span>
                            <strong className="mono">Caixa #{cx.id}</strong> · {cx.operadorNome}
                            <div className="mono" style={{ color: 'var(--gray)', fontSize: '0.72rem', marginTop: 3 }}>
                              {formatDateTime(cx.abertoEm)} · {cx.quantidadeVendas} venda(s)
                              {cx.motivoFechamento === 'TROCA_TURNO' ? ' · Troca de Turno' : ''}
                            </div>
                          </div>
                          <div className="mono" style={{ textAlign: 'right' }}>
                            <strong style={{ color: '#4ade80' }}>
                              {formatCurrency(Number(cx.totalVendidoBruto))}
                            </strong>
                            <div style={{ fontSize: '0.7rem', color: 'var(--gray)' }}>{cx.status}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )
      })() : (
        <>
          <main className="pdv-main">
            {/* COLUNA ESQUERDA: BUSCA + CATÁLOGO RÁPIDO */}
            <section className="pdv-left">
              <div className={`pdv-search-box panel ${scannerMode === 'CONSULTA' ? 'is-consult-mode' : ''}`}>
                <div className="pdv-mode-switch" role="tablist" aria-label="Modo do leitor de código de barras">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={scannerMode === 'VENDA'}
                    className={`pdv-mode-btn ${scannerMode === 'VENDA' ? 'is-sale-active' : ''}`}
                    onClick={() => {
                      setScannerMode('VENDA')
                      searchInputRef.current?.focus()
                    }}
                  >
                    <FaShoppingCart /> Passar na Venda
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={scannerMode === 'CONSULTA'}
                    className={`pdv-mode-btn ${scannerMode === 'CONSULTA' ? 'is-consult-active' : ''}`}
                    onClick={() => {
                      setScannerMode('CONSULTA')
                      searchInputRef.current?.focus()
                    }}
                  >
                    <FaSearch /> Só Consultar Peça (Leitor)
                  </button>
                </div>

                <form className="pdv-search-form" onSubmit={handleSearchSubmit}>
                  <FaBarcode style={{ color: scannerMode === 'CONSULTA' ? '#60a5fa' : 'var(--red)', fontSize: '1.25rem' }} />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder={
                      scannerMode === 'CONSULTA'
                        ? 'MODO CONSULTA: Bipe o código de barras ou digite SKU / Cód. OEM / Nome para ver ficha...'
                        : 'Bipe EAN, digite SKU, Cód. OEM, nome ou QTD*CODIGO (ex: 3*789...) [F2]'
                    }
                    autoFocus
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      onClick={() => setSearchTerm('')}
                      style={{ background: 'none', border: 'none', color: 'var(--gray)', cursor: 'pointer' }}
                    >
                      <FaTimes />
                    </button>
                  )}
                  <button
                    type="submit"
                    className={`btn ${scannerMode === 'CONSULTA' ? 'pdv-btn-consult' : 'btn-primary'}`}
                    style={{ padding: '8px 16px', fontSize: '0.8rem' }}
                  >
                    <FaSearch /> {scannerMode === 'CONSULTA' ? 'Consultar' : 'Buscar'}
                  </button>
                </form>
                <div className="pdv-search-hint mono">
                  {scannerMode === 'CONSULTA' ? (
                    <span style={{ color: '#93c5fd' }}>
                      ● MODO CONSULTA ATIVO: bipe ou clique em qualquer peça para ver preço, estoque, aplicações e localização (não adiciona na venda)
                    </span>
                  ) : (
                    <span>
                      Dica: digite <strong style={{ color: '#fff' }}>3*CODIGO</strong> + Enter para lançar 3 un. · ou aperte <strong style={{ color: '#60a5fa' }}>F3</strong> só para consultar bipando
                    </span>
                  )}
                  <span>{searching ? 'Buscando...' : `${products.length} peça(s) exibida(s)`}</span>
                </div>
              </div>

              <div className="pdv-products-grid">
                {products.map((prod) => {
                  const stock = prod.stock ?? 0
                  const stockCls = stock <= 0 ? 'is-out' : stock <= 5 ? 'is-low' : 'is-ok'
                  const canClickCard = scannerMode === 'CONSULTA' || stock > 0
                  return (
                    <div
                      key={prod.id}
                      role="button"
                      tabIndex={0}
                      className={`pdv-prod-card ${stock <= 0 && scannerMode !== 'CONSULTA' ? 'is-out' : ''} ${scannerMode === 'CONSULTA' ? 'is-consult-card' : ''}`}
                      onClick={() => {
                        if (scannerMode === 'CONSULTA') {
                          openProductPreview(prod.id)
                        } else if (stock > 0) {
                          addProductToCart(prod)
                        }
                      }}
                      onKeyDown={(e) => {
                        if ((e.key === 'Enter' || e.key === ' ') && canClickCard) {
                          e.preventDefault()
                          if (scannerMode === 'CONSULTA') openProductPreview(prod.id)
                          else if (stock > 0) addProductToCart(prod)
                        }
                      }}
                    >
                      <button
                        type="button"
                        className="pdv-prod-preview-btn"
                        title="Prévia completa da peça (somente leitura)"
                        onClick={(e) => {
                          e.stopPropagation()
                          openProductPreview(prod.id)
                        }}
                      >
                        <FaEye />
                      </button>
                      <div className="pdv-prod-top">
                        {prod.image && <img src={prod.image} alt="" className="pdv-prod-thumb" />}
                        <div className="pdv-prod-meta">
                          <strong>{prod.name}</strong>
                          <span>{prod.manufacturer} · {prod.categoryName}</span>
                        </div>
                      </div>
                      {(prod.sku || prod.codigoBarras || prod.localizacaoEstoque) && (
                        <div className="pdv-prod-codes mono">
                          {prod.sku && <span>SKU: {prod.sku}</span>}
                          {prod.codigoBarras && <span>EAN: {prod.codigoBarras}</span>}
                          {prod.localizacaoEstoque && (
                            <span className="pdv-prod-loc">
                              <FaMapMarkerAlt size={9} /> {prod.localizacaoEstoque}
                            </span>
                          )}
                        </div>
                      )}
                      <div className="pdv-prod-bottom mono">
                        <span className="pdv-prod-price">{formatCurrency(Number(prod.price))}</span>
                        <span className={`pdv-prod-stock ${stockCls}`}>
                          {stock <= 0 ? 'ESGOTADO' : `${stock} un.`}
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>

            {/* COLUNA DIREITA: CUPOM / CARRINHO ATIVO */}
            <aside className="pdv-right">
              <div className="pdv-cart-panel panel">
                {/* Cliente da Venda */}
                <div className="pdv-customer-bar">
                  <div className="pdv-customer-info">
                    <strong>
                      <FaUser style={{ color: 'var(--red)', marginRight: 6 }} />
                      {selectedCustomer ? selectedCustomer.nome : 'Consumidor Final (Avulso)'}
                    </strong>
                    <span className="mono">
                      {selectedCustomer
                        ? `CPF: ${selectedCustomer.cpf || '—'} · ${selectedCustomer.email}`
                        : cpfAvulso
                          ? `CPF na nota: ${cpfAvulso}`
                          : 'Clique para identificar cliente ou CPF na nota [F6]'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {selectedCustomer && (
                      <button
                        type="button"
                        className="pdv-top-btn"
                        title="Remover cliente"
                        onClick={() => {
                          setSelectedCustomer(null)
                          setCpfAvulso('')
                        }}
                      >
                        <FaTimes />
                      </button>
                    )}
                    <button type="button" className="pdv-top-btn" onClick={() => setCustomerModalOpen(true)}>
                      <FaUserPlus /> Cliente
                    </button>
                  </div>
                </div>

                {/* Lista de Itens */}
                <div className="pdv-cart-items">
                  {cart.length === 0 ? (
                    <div className="pdv-cart-empty">
                      <FaBarcode size={24} style={{ color: 'var(--red)', marginBottom: 8 }} />
                      <div>Nenhuma peça lançada nesta venda.</div>
                      <small>Bipe um código de barras ou clique nos produtos ao lado.</small>
                    </div>
                  ) : (
                    cart.map((item) => {
                      const pricing = calcItemPricing(item)
                      const isDiscOpen = expandedDiscItemId === item.id
                      return (
                        <div key={item.id} className="pdv-cart-item-wrap">
                          <div className="pdv-cart-row">
                            <div className="pdv-cart-name">
                              <strong title={item.name}>{item.name}</strong>
                              <span className="mono">
                                {formatCurrency(Number(item.price))} un.
                                {pricing.discount > 0 && (
                                  <span style={{ color: '#4ade80', marginLeft: 6 }}>
                                    → {formatCurrency(pricing.netUnit)}/un.
                                  </span>
                                )}
                              </span>
                            </div>
                            <div className="pdv-qty-ctrl mono">
                              <button type="button" onClick={() => updateCartQty(item.id, -1)}>−</button>
                              <span>{item.quantidade}</span>
                              <button type="button" onClick={() => updateCartQty(item.id, 1)}>+</button>
                            </div>
                            <div className="pdv-cart-sub mono" style={{ textAlign: 'right' }}>
                              {pricing.discount > 0 ? (
                                <>
                                  <span style={{ display: 'block', fontSize: '0.62rem', color: 'var(--gray)', textDecoration: 'line-through', fontWeight: 400 }}>
                                    {formatCurrency(pricing.gross)}
                                  </span>
                                  <span style={{ color: '#4ade80' }}>{formatCurrency(pricing.net)}</span>
                                </>
                              ) : (
                                formatCurrency(pricing.gross)
                              )}
                            </div>
                            <div className="pdv-cart-actions-mini">
                              <button
                                type="button"
                                className="pdv-cart-icon-btn"
                                onClick={() => openProductPreview(item.id)}
                                title="Prévia completa da peça"
                              >
                                <FaEye size={11} />
                              </button>
                              <button
                                type="button"
                                className={`pdv-cart-disc-btn mono ${pricing.discount > 0 ? 'has-disc' : ''} ${isDiscOpen ? 'is-open' : ''}`}
                                onClick={() => setExpandedDiscItemId((prev) => (prev === item.id ? null : item.id))}
                                title="Aplicar desconto neste item"
                              >
                                <FaTag size={9} />
                                {pricing.discount > 0 && (
                                  <span>
                                    {item.itemDiscountType === 'PCT'
                                      ? `-${pricing.pct.toFixed(0)}%`
                                      : `-${formatCurrency(pricing.discount)}`}
                                  </span>
                                )}
                              </button>
                              <button
                                type="button"
                                className="pdv-cart-del"
                                onClick={() => removeCartItem(item.id)}
                                title="Remover item"
                              >
                                <FaTrash size={11} />
                              </button>
                            </div>
                          </div>

                          {isDiscOpen && (
                            <div className="pdv-item-disc-bar">
                              <span className="mono" style={{ fontSize: '0.66rem', color: 'var(--gray)' }}>
                                Desc. item:
                              </span>
                              <select
                                value={item.itemDiscountType || 'PCT'}
                                onChange={(e) => updateItemDiscount(item.id, { itemDiscountType: e.target.value })}
                              >
                                <option value="PCT">%</option>
                                <option value="VAL">R$</option>
                              </select>
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                className="mono"
                                placeholder="0"
                                value={item.itemDiscountInput || ''}
                                onChange={(e) => updateItemDiscount(item.id, { itemDiscountInput: e.target.value })}
                                autoFocus
                              />
                              <div className="pdv-item-disc-presets mono">
                                <button
                                  type="button"
                                  onClick={() => updateItemDiscount(item.id, { itemDiscountType: 'PCT', itemDiscountInput: '5' })}
                                >
                                  5%
                                </button>
                                <button
                                  type="button"
                                  onClick={() => updateItemDiscount(item.id, { itemDiscountType: 'PCT', itemDiscountInput: '10' })}
                                >
                                  10%
                                </button>
                                {pricing.discount > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => updateItemDiscount(item.id, { itemDiscountInput: '' })}
                                  >
                                    Zerar
                                  </button>
                                )}
                              </div>
                              {pricing.belowCost && (
                                <span className="pdv-item-cost-warn mono" title="Preço com desconto ficou abaixo do preço de compra">
                                  <FaExclamationTriangle size={10} /> Abaixo do custo ({formatCurrency(Number(item.precoCusto))})
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      )
                    })
                  )}
                </div>

                {/* Desconto no Total do Cupom */}
                <div className="pdv-discount-row">
                  <label htmlFor="pdv-disc" className="mono">
                    <FaPercentage /> Desc. Cupom [F8]:
                  </label>
                  <select value={discountType} onChange={(e) => setDiscountType(e.target.value)}>
                    <option value="PCT">%</option>
                    <option value="VAL">R$</option>
                  </select>
                  <input
                    id="pdv-disc"
                    ref={discountInputRef}
                    type="number"
                    step="0.01"
                    min="0"
                    className="mono"
                    placeholder="0"
                    value={discountInput}
                    onChange={(e) => setDiscountInput(e.target.value)}
                  />
                  {!isAdmin && (
                    <span className="mono" style={{ fontSize: '0.66rem', color: managerOverride ? '#4ade80' : 'var(--gray)', marginLeft: 'auto' }}>
                      {managerOverride ? `Liberado: ${managerOverride.nome}` : 'Máx. 5% (ou Gerente)'}
                    </span>
                  )}
                </div>

                {discountValue > 0 && (
                  <div className="pdv-discount-reason-row">
                    <select
                      className="mono"
                      value={
                        customDiscountReason
                          ? '__CUSTOM__'
                          : DISCOUNT_REASONS.includes(discountReason)
                            ? discountReason
                            : discountReason
                              ? '__CUSTOM__'
                              : ''
                      }
                      onChange={(e) => {
                        const v = e.target.value
                        if (v === '__CUSTOM__') {
                          setCustomDiscountReason(true)
                          setDiscountReason('')
                        } else {
                          setCustomDiscountReason(false)
                          setDiscountReason(v)
                        }
                      }}
                    >
                      <option value="">Motivo do desconto (pré-cadastrado)...</option>
                      {DISCOUNT_REASONS.map((r) => (
                        <option key={r} value={r}>{r}</option>
                      ))}
                      <option value="__CUSTOM__">Outro motivo (digitar)...</option>
                    </select>
                    {(customDiscountReason || (discountReason && !DISCOUNT_REASONS.includes(discountReason))) && (
                      <input
                        placeholder="Digite o motivo do desconto..."
                        value={discountReason}
                        onChange={(e) => setDiscountReason(e.target.value)}
                      />
                    )}
                  </div>
                )}

                {/* Totais */}
                <div className="pdv-totals-box">
                  {activeOrcamentoId && (
                    <div className="pdv-total-line mono" style={{ color: '#60a5fa' }}>
                      <span>Convertendo Orçamento #{activeOrcamentoId}</span>
                      <button
                        type="button"
                        onClick={() => setActiveOrcamentoId(null)}
                        style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', fontSize: '0.68rem' }}
                      >
                        Desvincular
                      </button>
                    </div>
                  )}
                  <div className="pdv-total-line mono">
                    <span>Itens ({cart.reduce((s, i) => s + i.quantidade, 0)} un.)</span>
                    <span>{formatCurrency(subtotal)}</span>
                  </div>
                  {itemDiscountsTotal > 0 && (
                    <div className="pdv-total-line mono" style={{ color: '#4ade80' }}>
                      <span>Desconto nos itens</span>
                      <span>- {formatCurrency(itemDiscountsTotal)}</span>
                    </div>
                  )}
                  {couponDiscountValue > 0 && (
                    <div className="pdv-total-line mono" style={{ color: '#4ade80' }}>
                      <span>Desconto no cupom</span>
                      <span>- {formatCurrency(couponDiscountValue)}</span>
                    </div>
                  )}
                  {discountValue > 0 && (
                    <div className="pdv-total-line mono" style={{ color: '#86efac', fontWeight: 700 }}>
                      <span>Desconto total ({discountPercentActual.toFixed(1)}%)</span>
                      <span>- {formatCurrency(discountValue)}</span>
                    </div>
                  )}
                  <div className="pdv-total-grand">
                    <span>TOTAL A PAGAR</span>
                    <strong className="mono">{formatCurrency(totalSale)}</strong>
                  </div>
                </div>

                {/* Botões Finais */}
                <div className="pdv-finish-actions" style={{ gridTemplateColumns: 'auto auto 1fr' }}>
                  <button
                    type="button"
                    className="btn btn-outline"
                    disabled={cart.length === 0}
                    onClick={clearCurrentSale}
                    title="Limpar venda atual"
                    style={{ padding: '10px 12px', fontSize: '0.76rem' }}
                  >
                    <FaTrash />
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline"
                    disabled={cart.length === 0 || savingQuote}
                    onClick={handleCreateQuoteFromCart}
                    title="Salvar como Orçamento / Pré-venda (sem baixar estoque)"
                    style={{ padding: '10px 12px', fontSize: '0.76rem' }}
                  >
                    <FaFileAlt /> Orçar
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary pdv-finish-btn"
                    disabled={cart.length === 0}
                    onClick={openPaymentModal}
                  >
                    <FaCheckCircle /> Receber [F12]
                  </button>
                </div>
              </div>
            </aside>
          </main>

          {/* Barra Fixa de Atalhos */}
          <footer className="pdv-shortcuts-bar mono">
            <div className="pdv-shortcut-keys">
              <span><kbd>F2</kbd> Vender / EAN</span>
              <span><kbd>F3</kbd> Consultar Peça</span>
              <span><kbd>F4</kbd> +1 Item</span>
              <span><kbd>F5</kbd> Em Espera</span>
              <span><kbd>F6</kbd> Cliente</span>
              <span><kbd>F7</kbd> Orçamentos</span>
              <span><kbd>F8</kbd> Desconto</span>
              <span><kbd>F9</kbd> Estoque</span>
              <span><kbd>F10</kbd> Retiradas</span>
              <span><kbd>F12</kbd> Finalizar</span>
            </div>
            <span>
              Vendido no turno: <strong style={{ color: '#4ade80' }}>{formatCurrency(Number(sessao.totalVendidoBruto))}</strong>
            </span>
          </footer>
        </>
      )}

      {/* ==================== MODAL PAGAMENTO (SIMPLES OU MISTO) ==================== */}
      {payModalOpen && (
        <div className="admin-modal-backdrop" onClick={() => !finalizing && setPayModalOpen(false)}>
          <div className="admin-modal panel" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h2>Recebimento — {formatCurrency(totalSale)}</h2>
              <button type="button" className="admin-modal-close" onClick={() => setPayModalOpen(false)}>
                <FaTimes />
              </button>
            </div>

            <div className="pdv-pay-methods">
              {PAY_METHODS.map((m) => {
                const Icon = m.icon
                return (
                  <button
                    key={m.key}
                    type="button"
                    className={`pdv-pay-method-btn ${payMethod === m.key ? 'is-active' : ''}`}
                    onClick={() => setPayMethod(m.key)}
                  >
                    <Icon size={18} />
                    <span>{m.label}</span>
                  </button>
                )
              })}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 10, alignItems: 'end' }}>
                <div className="form-field" style={{ marginBottom: 0 }}>
                  <label>
                    Valor em {PAY_METHODS.find((m) => m.key === payMethod)?.label} (Restante: {formatCurrency(remainingToPay)})
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    className="mono"
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                  />
                </div>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={handleAddPaymentPart}
                  title="Adicionar para combinar duas ou mais formas de pagamento"
                >
                  <FaPlus /> Combinar
                </button>
              </div>

              {payMethod === 'DINHEIRO' && (
                <div className="pdv-quick-bills mono">
                  <button type="button" onClick={() => setPayAmount(remainingToPay.toFixed(2))}>Exato</button>
                  <button type="button" onClick={() => setPayAmount('50.00')}>R$ 50</button>
                  <button type="button" onClick={() => setPayAmount('100.00')}>R$ 100</button>
                  <button type="button" onClick={() => setPayAmount('200.00')}>R$ 200</button>
                  <button type="button" onClick={() => setPayAmount('500.00')}>R$ 500</button>
                </div>
              )}

              {payMethod === 'PIX' && (
                <div className={`pdv-pix-box ${pdvPix?.approved ? 'is-approved' : ''}`}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <div>
                      <strong style={{ fontSize: '0.82rem', display: 'block' }}>
                        PIX Dinâmico (Confirmação Automática)
                      </strong>
                      <span className="mono" style={{ fontSize: '0.7rem', color: 'var(--gray)' }}>
                        Gere o QR Code na tela para o cliente pagar com segurança anti-golpe
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-outline"
                      style={{ padding: '7px 12px', fontSize: '0.74rem' }}
                      disabled={generatingPix}
                      onClick={handleGeneratePdvPix}
                    >
                      <FaQrcode /> {generatingPix ? 'Gerando...' : pdvPix ? 'Gerar Novo QR' : 'Gerar QR Code PIX'}
                    </button>
                  </div>

                  {pdvPix && (
                    <div className="pdv-pix-body">
                      {pdvPix.qrCodeBase64 ? (
                        <img
                          src={`data:image/png;base64,${pdvPix.qrCodeBase64}`}
                          alt="QR Code PIX"
                          className="pdv-pix-qr-img"
                        />
                      ) : null}
                      <div className="pdv-pix-info">
                        <div className="mono" style={{ fontSize: '0.78rem', fontWeight: 700, color: pdvPix.approved ? '#4ade80' : '#fbbf24' }}>
                          {pdvPix.approved
                            ? '✓ PIX APROVADO E CONFIRMADO PELO MERCADO PAGO!'
                            : pdvPix.simulado
                              ? '● Modo Simulado (aguardando credenciais MP de produção)'
                              : '⏳ Aguardando cliente concluir pagamento no banco...'}
                        </div>
                        {pdvPix.qrCode && (
                          <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                            <input
                              readOnly
                              value={pdvPix.qrCode}
                              className="mono"
                              style={{ flex: 1, fontSize: '0.7rem', padding: '5px 8px', background: 'var(--bg)', border: '1px solid var(--line)', color: 'var(--gray)', borderRadius: 4 }}
                            />
                            <button
                              type="button"
                              className="pdv-top-btn"
                              onClick={() => {
                                navigator.clipboard?.writeText(pdvPix.qrCode)
                                toast.success('Código PIX copiado!')
                              }}
                            >
                              <FaCopy /> Copiar
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {(payMethod === 'CARTAO_CREDITO' || payMethod === 'CARTAO_DEBITO') && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  {payMethod === 'CARTAO_CREDITO' && (
                    <div className="form-field" style={{ marginBottom: 0 }}>
                      <label>Parcelas</label>
                      <select value={payParcelas} onChange={(e) => setPayParcelas(Number(e.target.value))}>
                        {Array.from({ length: 12 }, (_, i) => i + 1).map((p) => (
                          <option key={p} value={p}>{p}x sem juros</option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div className="form-field" style={{ marginBottom: 0 }}>
                    <label>NSU / Autorização (opcional)</label>
                    <input
                      className="mono"
                      placeholder="Ex: 849201"
                      value={payNsu}
                      onChange={(e) => setPayNsu(e.target.value)}
                    />
                  </div>
                </div>
              )}

              {paymentsList.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <strong className="mono" style={{ fontSize: '0.72rem', color: 'var(--gray)' }}>
                    PAGAMENTO COMBINADO ({paymentsList.length}):
                  </strong>
                  {paymentsList.map((p, idx) => (
                    <div key={idx} className="pdv-pay-row mono">
                      <span>
                        {p.forma}{p.parcelas > 1 ? ` (${p.parcelas}x)` : ''}{p.nsu ? ` · NSU ${p.nsu}` : ''}
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <strong>{formatCurrency(p.valor)}</strong>
                        <button
                          type="button"
                          className="pdv-cart-del"
                          onClick={() => setPaymentsList((prev) => prev.filter((_, i) => i !== idx))}
                        >
                          <FaTimes />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {estimatedTroco > 0 && (
                <div className="pdv-troco-box mono">
                  <span>TROCO PARA O CLIENTE</span>
                  <strong style={{ fontSize: '1.25rem' }}>{formatCurrency(estimatedTroco)}</strong>
                </div>
              )}

              <div className="form-field" style={{ marginBottom: 0 }}>
                <label>Observação da venda (opcional)</label>
                <input
                  value={saleObs}
                  onChange={(e) => setSaleObs(e.target.value)}
                  placeholder="Ex: Placa do carro, oficina parceira..."
                />
              </div>

              <div className="admin-modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setPayModalOpen(false)}>
                  Voltar
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={finalizing}
                  onClick={handleFinalizeSale}
                >
                  <FaCheckCircle /> {finalizing ? 'Finalizando...' : 'Confirmar Venda e Baixar Estoque'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL VENDA CONCLUÍDA + IMPRESSÃO ==================== */}
      {lastCompletedSale && (
        <div className="admin-modal-backdrop" onClick={() => setLastCompletedSale(null)}>
          <div className="admin-modal panel" style={{ maxWidth: 460, textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
            <FaCheckCircle size={46} style={{ color: '#4ade80', marginBottom: 10 }} />
            <h2 style={{ marginBottom: 6 }}>Venda Concluída!</h2>
            <p className="mono" style={{ color: 'var(--gray)', margin: '0 0 14px' }}>
              Cupom <strong>{lastCompletedSale.numeroCupom}</strong> · {formatCurrency(Number(lastCompletedSale.total))}
            </p>
            {Number(lastCompletedSale.troco) > 0 && (
              <div className="pdv-troco-box mono" style={{ marginBottom: 16 }}>
                <span>TROCO</span>
                <strong>{formatCurrency(Number(lastCompletedSale.troco))}</strong>
              </div>
            )}
            {lastSaleNota && (
              <div
                className="mono"
                style={{
                  marginBottom: 14,
                  padding: '9px 12px',
                  borderRadius: 6,
                  border: '1px solid rgba(34, 197, 94, 0.4)',
                  background: 'rgba(34, 197, 94, 0.08)',
                  fontSize: '0.74rem',
                  textAlign: 'left',
                }}
              >
                <strong style={{ color: '#4ade80', display: 'block' }}>
                  {lastSaleNota.modelo} Nº {lastSaleNota.numero} · {lastSaleNota.status} ({lastSaleNota.ambiente})
                </strong>
                <span style={{ color: 'var(--gray)', wordBreak: 'break-all' }}>
                  Chave: {lastSaleNota.chaveAcesso}
                </span>
              </div>
            )}
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
              {!lastSaleNota && (
                <>
                  <button
                    type="button"
                    className="btn btn-outline"
                    disabled={emittingNota}
                    onClick={() => handleEmitirNotaPdv(lastCompletedSale.id, 'NFCE')}
                  >
                    <FaFileInvoice /> {emittingNota ? 'Emitindo...' : 'Emitir NFC-e'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline"
                    disabled={emittingNota}
                    onClick={() => handleEmitirNotaPdv(lastCompletedSale.id, 'NFE')}
                    title="Emitir NF-e Modelo 55 (para CNPJ ou nota completa)"
                  >
                    NF-e
                  </button>
                </>
              )}
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => printPdvReceipt(lastCompletedSale, { notaFiscal: lastSaleNota })}
              >
                <FaPrint /> Imprimir Cupom 80mm
              </button>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  setLastCompletedSale(null)
                  setLastSaleNota(null)
                  searchInputRef.current?.focus()
                }}
              >
                Nova Venda
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL CLIENTE (CONSULTA + CADASTRO RÁPIDO) ==================== */}
      {customerModalOpen && (
        <div className="admin-modal-backdrop" onClick={() => setCustomerModalOpen(false)}>
          <div className="admin-modal panel" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h2>Identificar Cliente / CPF ou CNPJ na Nota</h2>
              <button type="button" className="admin-modal-close" onClick={() => setCustomerModalOpen(false)}>
                <FaTimes />
              </button>
            </div>

            <div className="admin-tabs" style={{ marginBottom: 14 }}>
              <button
                type="button"
                className={`admin-tab ${customerTab === 'BUSCAR' ? 'is-active' : ''}`}
                onClick={() => setCustomerTab('BUSCAR')}
              >
                <FaSearch /> Consultar Cadastro
              </button>
              <button
                type="button"
                className={`admin-tab ${customerTab === 'NOVO' ? 'is-active' : ''}`}
                onClick={() => setCustomerTab('NOVO')}
              >
                <FaUserPlus /> Cadastro Rápido (PF / CNPJ)
              </button>
            </div>

            {customerTab === 'BUSCAR' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="form-field" style={{ marginBottom: 0 }}>
                  <label>Buscar cliente cadastrado (CPF, CNPJ, nome, razão social ou telefone)</label>
                  <input
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder="Digite CPF, CNPJ ou nome..."
                    autoFocus
                  />
                </div>
                <div style={{ maxHeight: 220, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {customerResults.map((c) => {
                    const isPj = c.tipoPessoa === 'PJ' || Boolean(c.cnpj)
                    return (
                      <button
                        key={c.id}
                        type="button"
                        className="pdv-pay-row"
                        style={{ cursor: 'pointer', textAlign: 'left', color: 'inherit' }}
                        onClick={() => {
                          setSelectedCustomer(c)
                          setCpfAvulso(c.cnpj || c.cpf || '')
                          setCustomerModalOpen(false)
                          toast.success(`Cliente ${c.nome} vinculado!`)
                        }}
                      >
                        <div>
                          <strong style={{ display: 'block', fontSize: '0.86rem' }}>
                            {c.nome} {isPj ? '(CNPJ)' : ''}
                          </strong>
                          <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--gray)' }}>
                            {isPj ? `CNPJ: ${c.cnpj || '—'}` : `CPF: ${c.cpf || 'Sem CPF'}`} · Tel: {c.telefone || '—'}
                          </span>
                        </div>
                        <span className="mono" style={{ color: 'var(--red)', fontSize: '0.72rem' }}>Selecionar</span>
                      </button>
                    )
                  })}
                  {customerResults.length === 0 && (
                    <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--gray)' }}>
                      Nenhum cliente encontrado.
                    </span>
                  )}
                </div>

                <div style={{ borderTop: '1px solid var(--line)', paddingTop: 12 }}>
                  <div className="form-field" style={{ marginBottom: 0 }}>
                    <label>Ou apenas informar CPF/CNPJ na nota (Consumidor Final)</label>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <input
                        className="mono"
                        placeholder="CPF (11 dígitos) ou CNPJ (14 dígitos)"
                        value={cpfAvulso}
                        onChange={(e) => setCpfAvulso(e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => {
                          setSelectedCustomer(null)
                          setCustomerModalOpen(false)
                        }}
                      >
                        Aplicar
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <form onSubmit={handleCreateQuickCustomer} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <button
                    type="button"
                    className="admin-icon-btn"
                    style={{
                      justifyContent: 'center',
                      fontWeight: 700,
                      borderColor: newCustomer.tipoPessoa !== 'PJ' ? 'var(--red)' : 'var(--line)',
                      background: newCustomer.tipoPessoa !== 'PJ' ? 'rgba(224,18,42,0.16)' : 'var(--surface-2)',
                      color: newCustomer.tipoPessoa !== 'PJ' ? '#fff' : 'var(--gray)',
                    }}
                    onClick={() => setNewCustomer((p) => ({ ...p, tipoPessoa: 'PF' }))}
                  >
                    Pessoa Física (CPF)
                  </button>
                  <button
                    type="button"
                    className="admin-icon-btn"
                    style={{
                      justifyContent: 'center',
                      fontWeight: 700,
                      borderColor: newCustomer.tipoPessoa === 'PJ' ? '#f59e0b' : 'var(--line)',
                      background: newCustomer.tipoPessoa === 'PJ' ? 'rgba(245,158,11,0.16)' : 'var(--surface-2)',
                      color: newCustomer.tipoPessoa === 'PJ' ? '#fde68a' : 'var(--gray)',
                    }}
                    onClick={() => setNewCustomer((p) => ({ ...p, tipoPessoa: 'PJ' }))}
                  >
                    Empresa (CNPJ)
                  </button>
                </div>

                <div className="form-field" style={{ marginBottom: 0 }}>
                  <label>{newCustomer.tipoPessoa === 'PJ' ? 'Nome Fantasia / Contato *' : 'Nome Completo *'}</label>
                  <input
                    required
                    value={newCustomer.nome}
                    onChange={(e) => setNewCustomer((p) => ({ ...p, nome: e.target.value }))}
                  />
                </div>

                {newCustomer.tipoPessoa === 'PJ' && (
                  <div className="form-field" style={{ marginBottom: 0 }}>
                    <label>Razão Social (opcional)</label>
                    <input
                      value={newCustomer.razaoSocial}
                      onChange={(e) => setNewCustomer((p) => ({ ...p, razaoSocial: e.target.value }))}
                    />
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  {newCustomer.tipoPessoa === 'PJ' ? (
                    <div className="form-field" style={{ marginBottom: 0 }}>
                      <label>CNPJ *</label>
                      <input
                        required
                        className="mono"
                        placeholder="00.000.000/0000-00"
                        value={newCustomer.cnpj}
                        onChange={(e) => setNewCustomer((p) => ({ ...p, cnpj: e.target.value }))}
                      />
                    </div>
                  ) : (
                    <div className="form-field" style={{ marginBottom: 0 }}>
                      <label>CPF (opcional)</label>
                      <input
                        className="mono"
                        placeholder="000.000.000-00 (opcional)"
                        value={newCustomer.cpf}
                        onChange={(e) => setNewCustomer((p) => ({ ...p, cpf: e.target.value }))}
                      />
                    </div>
                  )}
                  <div className="form-field" style={{ marginBottom: 0 }}>
                    <label>WhatsApp / Telefone</label>
                    <input
                      className="mono"
                      placeholder="(11) 99999-0000"
                      value={newCustomer.telefone}
                      onChange={(e) => setNewCustomer((p) => ({ ...p, telefone: e.target.value }))}
                    />
                  </div>
                </div>
                <div className="form-field" style={{ marginBottom: 0 }}>
                  <label>E-mail (opcional)</label>
                  <input
                    type="email"
                    value={newCustomer.email}
                    onChange={(e) => setNewCustomer((p) => ({ ...p, email: e.target.value }))}
                    placeholder="Deixe em branco se o cliente não informar"
                  />
                </div>
                <div className="admin-modal-footer">
                  <button type="button" className="btn btn-outline" onClick={() => setCustomerModalOpen(false)}>
                    Cancelar
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={savingCustomer}>
                    {savingCustomer ? 'Cadastrando...' : 'Cadastrar e Vincular'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ==================== MODAL SANGRIA / SUPRIMENTO ==================== */}
      {movModalOpen && sessao && (
        <div className="admin-modal-backdrop" onClick={() => setMovModalOpen(false)}>
          <div className="admin-modal panel" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h2>Sangria / Suprimento — Caixa #{sessao.id}</h2>
              <button type="button" className="admin-modal-close" onClick={() => setMovModalOpen(false)}>
                <FaTimes />
              </button>
            </div>
            <p className="mono" style={{ fontSize: '0.8rem', color: 'var(--gray)', marginTop: 0 }}>
              Saldo atual esperado na gaveta:{' '}
              <strong style={{ color: '#4ade80' }}>{formatCurrency(Number(sessao.saldoEsperadoDinheiro))}</strong>
            </p>
            <form onSubmit={handleMovimentacao} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div className="form-field" style={{ marginBottom: 0 }}>
                  <label>Tipo</label>
                  <select value={movForm.tipo} onChange={(e) => setMovForm((p) => ({ ...p, tipo: e.target.value }))}>
                    <option value="SANGRIA">Sangria (Retirada)</option>
                    <option value="SUPRIMENTO">Suprimento (Entrada)</option>
                  </select>
                </div>
                <div className="form-field" style={{ marginBottom: 0 }}>
                  <label>Valor (R$) *</label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="0.01"
                    className="mono"
                    value={movForm.valor}
                    onChange={(e) => setMovForm((p) => ({ ...p, valor: e.target.value }))}
                  />
                </div>
              </div>
              <div className="form-field" style={{ marginBottom: 0 }}>
                <label>Motivo *</label>
                <ReasonPresets
                  options={movForm.tipo === 'SANGRIA' ? SANGRIA_REASONS : SUPRIMENTO_REASONS}
                  value={movForm.motivo}
                  onSelect={(m) => setMovForm((p) => ({ ...p, motivo: m }))}
                />
                <input
                  required
                  value={movForm.motivo}
                  onChange={(e) => setMovForm((p) => ({ ...p, motivo: e.target.value }))}
                  placeholder="Selecione acima ou digite o motivo"
                />
              </div>
              <button type="submit" className="btn btn-primary" disabled={savingMov}>
                {savingMov ? 'Registrando...' : 'Registrar Movimentação'}
              </button>
            </form>

            {sessao.movimentacoes?.length > 0 && (
              <div style={{ marginTop: 16, borderTop: '1px solid var(--line)', paddingTop: 12 }}>
                <strong className="mono" style={{ fontSize: '0.74rem', color: 'var(--gray)' }}>
                  MOVIMENTAÇÕES DO TURNO:
                </strong>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8, maxHeight: 160, overflowY: 'auto' }}>
                  {sessao.movimentacoes.map((m) => (
                    <div key={m.id} className="pdv-pay-row mono" style={{ fontSize: '0.76rem' }}>
                      <div>
                        <strong style={{ color: m.tipo === 'SANGRIA' ? '#f87171' : '#4ade80' }}>
                          {m.tipo}
                        </strong>{' '}
                        · {m.motivo}
                      </div>
                      <strong>{formatCurrency(Number(m.valor))}</strong>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== MODAL VENDAS DO TURNO (REIMPRESSÃO / CANCELAMENTO / TROCA) ==================== */}
      {salesModalOpen && (
        <div className="admin-modal-backdrop" onClick={() => setSalesModalOpen(false)}>
          <div className="admin-modal admin-modal-xl panel" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h2>Vendas do Turno — Caixa #{sessao?.id}</h2>
              <button type="button" className="admin-modal-close" onClick={() => setSalesModalOpen(false)}>
                <FaTimes />
              </button>
            </div>

            {loadingSales ? (
              <div className="skeleton" style={{ height: 180 }} />
            ) : turnSales.length === 0 ? (
              <p className="admin-subtext">Nenhuma venda registrada neste caixa ainda.</p>
            ) : (
              <div className="admin-table-wrap">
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
                    {turnSales.map((s) => (
                      <tr key={s.id}>
                        <td>
                          <strong className="mono">{s.numeroCupom}</strong>
                          <span className="admin-subtext mono">{formatDateTime(s.criadoEm)}</span>
                        </td>
                        <td>
                          <strong>{s.clienteNome}</strong>
                          <span className="admin-subtext">{s.itens.length} item(ns)</span>
                        </td>
                        <td className="mono" style={{ fontSize: '0.76rem' }}>
                          {s.detalhesPagamento || s.formaPagamento}
                        </td>
                        <td className="mono">
                          <strong>{formatCurrency(Number(s.total))}</strong>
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
                            <button type="button" className="admin-icon-btn" onClick={() => handleReprint(s)}>
                              <FaPrint /> Cupom
                            </button>
                            {s.status !== 'CANCELADO' && s.status !== 'DEVOLVIDO' && (
                              <button
                                type="button"
                                className="admin-icon-btn"
                                disabled={emittingNota}
                                onClick={() => handleEmitirNotaPdv(s.id, 'NFCE')}
                                title="Emitir NFC-e desta venda"
                              >
                                <FaFileInvoice /> NFC-e
                              </button>
                            )}
                            {s.status !== 'CANCELADO' && s.status !== 'DEVOLVIDO' && (
                              <>
                                <button type="button" className="admin-icon-btn" onClick={() => openReturnDialog(s)}>
                                  <FaUndoAlt /> Troca/Dev.
                                </button>
                                <button
                                  type="button"
                                  className="admin-icon-btn"
                                  style={{ color: '#f87171' }}
                                  onClick={() => {
                                    setCancelTarget(s)
                                    setCancelReason('')
                                  }}
                                >
                                  <FaTimesCircle /> Cancelar
                                </button>
                              </>
                            )}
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

      {/* Submodal Cancelamento */}
      {cancelTarget && (
        <div className="admin-modal-backdrop" style={{ zIndex: 960 }} onClick={() => setCancelTarget(null)}>
          <div className="admin-modal panel" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h2>Cancelar {cancelTarget.numeroCupom}</h2>
              <button type="button" className="admin-modal-close" onClick={() => setCancelTarget(null)}>
                <FaTimes />
              </button>
            </div>
            <form onSubmit={handleCancelSaleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <p className="admin-subtext" style={{ margin: 0 }}>
                Todas as peças serão devolvidas automaticamente ao estoque e a ação ficará gravada no log de auditoria.
              </p>
              <div className="form-field" style={{ marginBottom: 0 }}>
                <label>Motivo do cancelamento *</label>
                <ReasonPresets
                  options={CANCEL_REASONS}
                  value={cancelReason}
                  onSelect={setCancelReason}
                />
                <input
                  required
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Selecione acima ou digite o motivo..."
                  autoFocus
                />
              </div>
              <div className="admin-modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setCancelTarget(null)}>
                  Voltar
                </button>
                <button type="submit" className="btn btn-primary" disabled={processingSaleAction}>
                  {processingSaleAction ? 'Cancelando...' : 'Confirmar Cancelamento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Submodal Troca / Devolução Parcial ou Total */}
      {returnTarget && (
        <div className="admin-modal-backdrop" style={{ zIndex: 960 }} onClick={() => setReturnTarget(null)}>
          <div className="admin-modal panel" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h2>Troca / Devolução — {returnTarget.numeroCupom}</h2>
              <button type="button" className="admin-modal-close" onClick={() => setReturnTarget(null)}>
                <FaTimes />
              </button>
            </div>
            <form onSubmit={handleReturnSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {returnTarget.itens.map((it) => (
                  <div key={it.id} className="pdv-pay-row">
                    <div>
                      <strong style={{ display: 'block', fontSize: '0.84rem' }}>{it.nome}</strong>
                      <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--gray)' }}>
                        Comprado: {it.quantidade}x {formatCurrency(Number(it.precoUnitario))}
                      </span>
                    </div>
                    <input
                      type="number"
                      min="0"
                      max={it.quantidade}
                      className="mono"
                      style={{ width: 72, padding: '6px 8px', background: 'var(--bg)', color: '#fff', border: '1px solid var(--line)', borderRadius: 4 }}
                      value={returnQtys[it.produtoSlug] ?? 0}
                      onChange={(e) =>
                        setReturnQtys((p) => ({ ...p, [it.produtoSlug]: Math.min(it.quantidade, Math.max(0, Number(e.target.value))) }))
                      }
                    />
                  </div>
                ))}
              </div>
              <div className="form-field" style={{ marginBottom: 0 }}>
                <label>Motivo da troca / devolução *</label>
                <ReasonPresets
                  options={RETURN_REASONS}
                  value={returnReason}
                  onSelect={setReturnReason}
                />
                <input
                  required
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                  placeholder="Selecione acima ou digite o motivo..."
                />
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.82rem', cursor: 'pointer' }}>
                <input type="checkbox" checked={returnCash} onChange={(e) => setReturnCash(e.target.checked)} />
                Estornar valor em dinheiro direto da gaveta do caixa
              </label>
              <div className="admin-modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setReturnTarget(null)}>
                  Voltar
                </button>
                <button type="submit" className="btn btn-primary" disabled={processingSaleAction}>
                  {processingSaleAction ? 'Processando...' : 'Confirmar Devolução & Repor Estoque'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL FECHAMENTO DE CAIXA / TROCA DE TURNO ==================== */}
      {closeModalOpen && sessao && (
        <div className="admin-modal-backdrop" onClick={() => !closingCaixa && setCloseModalOpen(false)}>
          <div className="admin-modal panel" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h2>
                Saída de Operador · {getTerminalLabel(sessao.terminalCodigo)} (Caixa #{sessao.id})
              </h2>
              <button type="button" className="admin-modal-close" onClick={() => setCloseModalOpen(false)}>
                <FaTimes />
              </button>
            </div>
            <form onSubmit={handleFecharCaixa} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {/* Escolha do Tipo de Saída: Troca de Turno vs Encerramento do Turno */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <button
                  type="button"
                  onClick={() => setCloseMode('TROCA_TURNO')}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 8,
                    textAlign: 'left',
                    cursor: 'pointer',
                    border: closeMode === 'TROCA_TURNO' ? '2px solid #3b82f6' : '1px solid var(--line)',
                    background: closeMode === 'TROCA_TURNO' ? 'rgba(37, 99, 235, 0.16)' : 'var(--surface-2)',
                    color: '#fff',
                  }}
                >
                  <strong style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', color: closeMode === 'TROCA_TURNO' ? '#93c5fd' : '#fff' }}>
                    <FaExchangeAlt /> Troca de Turno
                  </strong>
                  <span style={{ display: 'block', fontSize: '0.7rem', color: 'var(--gray)', marginTop: 3 }}>
                    Fecha seu turno e já abre o login para outro operador assumir o {getTerminalLabel(sessao.terminalCodigo)}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setCloseMode('ENCERRAR')}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 8,
                    textAlign: 'left',
                    cursor: 'pointer',
                    border: closeMode === 'ENCERRAR' ? '2px solid var(--red)' : '1px solid var(--line)',
                    background: closeMode === 'ENCERRAR' ? 'rgba(224, 18, 42, 0.14)' : 'var(--surface-2)',
                    color: '#fff',
                  }}
                >
                  <strong style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', color: closeMode === 'ENCERRAR' ? '#f87171' : '#fff' }}>
                    <FaLock /> Encerrar Turno
                  </strong>
                  <span style={{ display: 'block', fontSize: '0.7rem', color: 'var(--gray)', marginTop: 3 }}>
                    Fecha o caixa e volta à tela de rotina (para Redução Z no fim do expediente)
                  </span>
                </button>
              </div>

              {isAdmin ? (
                <div className="pdv-totals-box" style={{ background: 'var(--surface-2)', borderColor: 'var(--line)' }}>
                  <div className="pdv-total-line mono"><span>Fundo de troco inicial</span><span>{formatCurrency(Number(sessao.saldoInicial))}</span></div>
                  <div className="pdv-total-line mono"><span>Vendas em Dinheiro</span><span>{formatCurrency(Number(sessao.totalVendasDinheiro))}</span></div>
                  <div className="pdv-total-line mono"><span>Vendas em PIX</span><span>{formatCurrency(Number(sessao.totalVendasPix))}</span></div>
                  <div className="pdv-total-line mono"><span>Cartão Débito</span><span>{formatCurrency(Number(sessao.totalVendasDebito))}</span></div>
                  <div className="pdv-total-line mono"><span>Cartão Crédito</span><span>{formatCurrency(Number(sessao.totalVendasCredito))}</span></div>
                  <div className="pdv-total-line mono" style={{ color: '#4ade80' }}><span>(+) Suprimentos</span><span>{formatCurrency(Number(sessao.totalSuprimentos))}</span></div>
                  <div className="pdv-total-line mono" style={{ color: '#f87171' }}><span>(-) Sangrias + Estornos</span><span>- {formatCurrency(Number(sessao.totalSangrias) + Number(sessao.totalEstornosDinheiro))}</span></div>
                  <div className="pdv-total-grand">
                    <span>ESPERADO NA GAVETA</span>
                    <strong className="mono" style={{ fontSize: '1.35rem', color: '#4ade80' }}>
                      {formatCurrency(Number(sessao.saldoEsperadoDinheiro))}
                    </strong>
                  </div>
                </div>
              ) : (
                <div
                  style={{
                    padding: '12px 14px',
                    borderRadius: 6,
                    border: '1px solid rgba(245, 158, 11, 0.38)',
                    background: 'rgba(245, 158, 11, 0.08)',
                    fontSize: '0.8rem',
                    lineHeight: 1.45,
                  }}
                >
                  <strong className="mono" style={{ color: '#fbbf24', display: 'block', marginBottom: 4 }}>
                    FECHAMENTO CEGO DE CAIXA
                  </strong>
                  Conte todas as cédulas e moedas da gaveta manualmente e informe o valor real abaixo.
                  O comparativo oficial será registrado para conferência do administrador.
                </div>
              )}

              <div className="form-field" style={{ marginBottom: 0 }}>
                <label>Valor contado fisicamente em dinheiro na gaveta (R$) *</label>
                <input
                  required
                  type="number"
                  step="0.01"
                  min="0"
                  className="mono"
                  placeholder="0.00"
                  value={saldoConferido}
                  onChange={(e) => setSaldoConferido(e.target.value)}
                />
              </div>

              {isAdmin && saldoConferido !== '' && (
                <div className="mono" style={{ fontSize: '0.8rem' }}>
                  Diferença:{' '}
                  <strong
                    style={{
                      color:
                        Number(saldoConferido) - Number(sessao.saldoEsperadoDinheiro) === 0
                          ? '#4ade80'
                          : '#fbbf24',
                    }}
                  >
                    {formatCurrency(Number(saldoConferido) - Number(sessao.saldoEsperadoDinheiro))}
                  </strong>
                </div>
              )}

              <div className="form-field" style={{ marginBottom: 0 }}>
                <label>Observação de fechamento (opcional)</label>
                <ReasonPresets
                  options={CLOSE_CAIXA_OBS}
                  value={obsFechamento}
                  onSelect={setObsFechamento}
                />
                <input
                  value={obsFechamento}
                  onChange={(e) => setObsFechamento(e.target.value)}
                  placeholder="Ex: Tudo conferido e entregue ao gerente"
                />
              </div>

              <div className="admin-modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setCloseModalOpen(false)}>
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={closeMode === 'TROCA_TURNO' ? { background: '#2563eb', borderColor: '#3b82f6' } : undefined}
                  disabled={closingCaixa}
                >
                  {closeMode === 'TROCA_TURNO' ? <FaExchangeAlt /> : <FaLock />}{' '}
                  {closingCaixa
                    ? 'Fechando turno...'
                    : closeMode === 'TROCA_TURNO'
                      ? 'Fechar Turno e Trocar Operador'
                      : 'Fechar Caixa e Imprimir Resumo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL TROCA RÁPIDA DE OPERADOR (TROCA DE TURNO) ==================== */}
      {switchOpModalOpen && (
        <div className="admin-modal-backdrop" onClick={() => !switchingOp && setSwitchOpModalOpen(false)}>
          <div className="admin-modal panel" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <FaExchangeAlt style={{ color: '#60a5fa' }} /> Troca de Turno · {getTerminalLabel(selectedTerminal)}
              </h2>
              <button
                type="button"
                className="admin-modal-close"
                disabled={switchingOp}
                onClick={() => setSwitchOpModalOpen(false)}
              >
                <FaTimes />
              </button>
            </div>
            <form onSubmit={handleSwitchOperatorSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div
                className="mono"
                style={{
                  padding: '10px 12px',
                  borderRadius: 6,
                  border: '1px solid rgba(59, 130, 246, 0.35)',
                  background: 'rgba(37, 99, 235, 0.1)',
                  fontSize: '0.76rem',
                  color: '#dbeafe',
                  lineHeight: 1.5,
                }}
              >
                {previousOpName && (
                  <div>Operador anterior: <strong>{previousOpName}</strong> (turno encerrado)</div>
                )}
                <div>
                  Terminal selecionado: <strong>{getTerminalLabel(selectedTerminal)}</strong> · O Dia Operacional permanece <strong>ABERTO</strong> para o próximo operador continuar vendendo.
                </div>
              </div>

              <div className="form-field" style={{ marginBottom: 0 }}>
                <label htmlFor="switch-op-email">E-mail do próximo operador *</label>
                <input
                  id="switch-op-email"
                  type="email"
                  required
                  autoFocus
                  value={switchOpEmail}
                  onChange={(e) => setSwitchOpEmail(e.target.value)}
                  placeholder="operador@guinacar.com.br"
                  disabled={switchingOp}
                />
              </div>

              <div className="form-field" style={{ marginBottom: 0 }}>
                <label htmlFor="switch-op-senha">Senha do operador *</label>
                <input
                  id="switch-op-senha"
                  type="password"
                  required
                  value={switchOpSenha}
                  onChange={(e) => setSwitchOpSenha(e.target.value)}
                  placeholder="••••••••"
                  disabled={switchingOp}
                />
              </div>

              <div className="admin-modal-footer">
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={switchingOp}
                  onClick={() => setSwitchOpModalOpen(false)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ background: '#2563eb', borderColor: '#3b82f6' }}
                  disabled={switchingOp}
                >
                  <FaCheckCircle /> {switchingOp ? 'Autenticando...' : `Assumir ${getTerminalLabel(selectedTerminal)}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL CONSULTA DE ESTOQUE, DISPONIBILIDADE E APLICAÇÕES (F9) ==================== */}
      {stockModalOpen && (
        <div className="admin-modal-backdrop" onClick={() => setStockModalOpen(false)}>
          <div className="admin-modal admin-modal-xl panel" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h2>Consulta de Estoque, Disponibilidade &amp; Aplicações [F9]</h2>
              <button type="button" className="admin-modal-close" onClick={() => setStockModalOpen(false)}>
                <FaTimes />
              </button>
            </div>

            <form
              className="admin-toolbar panel"
              style={{ marginBottom: 14 }}
              onSubmit={(e) => {
                e.preventDefault()
                if (stockQuery.trim()) {
                  consultByBarcodeOrTerm(stockQuery.trim())
                }
              }}
            >
              <input
                className="admin-search-input"
                placeholder="Bipe o código de barras + Enter para abrir ficha, ou digite peça, SKU, OEM ou carro..."
                value={stockQuery}
                onChange={(e) => setStockQuery(e.target.value)}
                autoFocus
              />
              <select
                className="admin-select"
                value={stockFilter}
                onChange={(e) => setStockFilter(e.target.value)}
              >
                <option value="TODOS">Todos os itens</option>
                <option value="DISPONIVEIS">Disponíveis em estoque</option>
                <option value="BAIXO">Estoque baixo (1 a 5 un.)</option>
                <option value="ESGOTADOS">Esgotados (0 un.)</option>
                <option value="INATIVOS">Inativos no catálogo</option>
              </select>
            </form>

            {loadingStock ? (
              <div className="skeleton" style={{ height: 240 }} />
            ) : stockItems.length === 0 ? (
              <p className="admin-subtext">Nenhuma peça encontrada com os filtros informados.</p>
            ) : (
              <div style={{ maxHeight: '62vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
                {stockItems.map((item) => {
                  const isExpanded = expandedStockId === item.id
                  const badgeCls =
                    item.disponibilidade === 'DISPONIVEL'
                      ? 'admin-badge-green'
                      : item.disponibilidade === 'ESTOQUE_BAIXO'
                        ? 'admin-badge-amber'
                        : item.disponibilidade === 'INATIVO'
                          ? 'admin-badge-gray'
                          : 'admin-badge-red'
                  const badgeLabel =
                    item.disponibilidade === 'DISPONIVEL'
                      ? 'DISPONÍVEL'
                      : item.disponibilidade === 'ESTOQUE_BAIXO'
                        ? 'ESTOQUE BAIXO'
                        : item.disponibilidade === 'INATIVO'
                          ? 'INATIVO'
                          : 'ESGOTADO'

                  return (
                    <div
                      key={item.id}
                      style={{
                        padding: '12px 14px',
                        borderRadius: 8,
                        border: '1px solid var(--line)',
                        background: 'var(--surface-2)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 10,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                          {item.image && (
                            <img src={item.image} alt="" style={{ width: 52, height: 52, objectFit: 'cover', borderRadius: 6, border: '1px solid var(--line)' }} />
                          )}
                          <div style={{ minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                              <strong style={{ fontSize: '0.92rem', color: '#fff' }}>{item.name}</strong>
                              <span className={`admin-badge ${badgeCls}`}>{badgeLabel}</span>
                            </div>
                            <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--gray)', marginTop: 2 }}>
                              {item.manufacturer} · {item.categoryName}
                              {item.sku ? ` · SKU: ${item.sku}` : ''}
                              {item.codigoBarras ? ` · EAN: ${item.codigoBarras}` : ''}
                              {item.ncm ? ` · NCM: ${item.ncm}` : ''}
                              {item.localizacaoEstoque ? ` · Loc: ${item.localizacaoEstoque}` : ''}
                            </div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                          <div className="mono" style={{ textAlign: 'right' }}>
                            <strong style={{ fontSize: '0.98rem', color: '#fff' }}>{formatCurrency(Number(item.price))}</strong>
                            <div style={{ fontSize: '0.74rem', color: item.stock <= 0 ? '#f87171' : item.stock <= 5 ? '#fbbf24' : '#4ade80' }}>
                              Saldo: <strong>{item.stock} un.</strong>
                            </div>
                          </div>

                          <div className="admin-row-actions">
                            <button
                              type="button"
                              className="admin-icon-btn"
                              onClick={() => openProductPreview(item.id)}
                              title="Abrir prévia completa (somente leitura)"
                            >
                              <FaEye /> Prévia
                            </button>
                            <button
                              type="button"
                              className="admin-icon-btn"
                              onClick={() => setExpandedStockId(isExpanded ? null : item.id)}
                              title="Ver aplicações veiculares e especificações"
                            >
                              <FaCar /> {isExpanded ? 'Ocultar Ficha' : `Ficha (${item.compatibilidades?.length || 0})`}
                            </button>
                            <button
                              type="button"
                              className="admin-icon-btn is-primary"
                              onClick={() => {
                                setAdjustTarget(item)
                                setAdjustForm({ tipo: 'ENTRADA', quantidade: '1', motivo: '' })
                              }}
                            >
                              <FaPlus /> Estoque
                            </button>
                            <button
                              type="button"
                              className="admin-icon-btn"
                              onClick={() => handleToggleStockStatus(item)}
                              title={item.active ? 'Desativar no catálogo' : 'Ativar no catálogo'}
                            >
                              {item.active ? <FaToggleOn style={{ color: '#4ade80' }} /> : <FaToggleOff />}
                            </button>
                            {sessao && item.active && item.stock > 0 && (
                              <button
                                type="button"
                                className="admin-icon-btn is-primary"
                                onClick={() => {
                                  addProductToCart(item)
                                  toast.success(`+1 ${item.name} na venda`)
                                  setStockModalOpen(false)
                                }}
                              >
                                Lançar na Venda
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      {isExpanded && (
                        <div style={{ borderTop: '1px solid var(--line)', paddingTop: 10, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12, fontSize: '0.78rem' }}>
                          <div>
                            <strong className="mono" style={{ color: 'var(--red)' }}>APLICAÇÕES VEICULARES</strong>
                            {item.compatibilidades?.length > 0 ? (
                              <ul style={{ margin: '6px 0 0', paddingLeft: 16, color: 'var(--gray)', lineHeight: 1.5 }}>
                                {item.compatibilidades.map((c, idx) => (
                                  <li key={idx}>
                                    <strong style={{ color: '#fff' }}>{c.montadora} {c.modelo}</strong>{' '}
                                    ({c.anoInicio}{c.anoFim ? `–${c.anoFim}` : '+'})
                                    {c.motorizacao ? ` · ${c.motorizacao}` : ''}
                                    {c.versao ? ` · ${c.versao}` : ''}
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <p style={{ margin: '4px 0 0', color: 'var(--gray)' }}>Aplicação universal / sem veículo específico.</p>
                            )}
                          </div>
                          <div>
                            <strong className="mono" style={{ color: 'var(--red)' }}>ESPECIFICAÇÕES TÉCNICAS</strong>
                            {item.specs?.length > 0 ? (
                              <ul style={{ margin: '6px 0 0', paddingLeft: 16, color: 'var(--gray)', lineHeight: 1.5 }}>
                                {item.specs.map((s, idx) => (
                                  <li key={idx}>
                                    <strong>{s.label}:</strong> {s.value}
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <p style={{ margin: '4px 0 0', color: 'var(--gray)' }}>Sem especificações cadastradas.</p>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Submodal Ajuste Rápido de Estoque no PDV */}
      {adjustTarget && (
        <div className="admin-modal-backdrop" style={{ zIndex: 970 }} onClick={() => !savingAdjust && setAdjustTarget(null)}>
          <div className="admin-modal panel" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h2>Ajustar Estoque — {adjustTarget.name}</h2>
              <button type="button" className="admin-modal-close" onClick={() => setAdjustTarget(null)}>
                <FaTimes />
              </button>
            </div>
            <p className="mono" style={{ fontSize: '0.8rem', color: 'var(--gray)', marginTop: 0 }}>
              Saldo atual unificado (Site + Balcão): <strong style={{ color: '#fff' }}>{adjustTarget.stock} un.</strong>
            </p>
            <form onSubmit={handleAdjustStockSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div className="form-field" style={{ marginBottom: 0 }}>
                  <label>Operação</label>
                  <select value={adjustForm.tipo} onChange={(e) => setAdjustForm((p) => ({ ...p, tipo: e.target.value }))}>
                    <option value="ENTRADA">Entrada (+)</option>
                    <option value="SAIDA">Saída (-)</option>
                    <option value="DEFINIR">Definir Saldo Exato (=)</option>
                  </select>
                </div>
                <div className="form-field" style={{ marginBottom: 0 }}>
                  <label>Quantidade *</label>
                  <input
                    required
                    type="number"
                    min={adjustForm.tipo === 'DEFINIR' ? '0' : '1'}
                    className="mono"
                    value={adjustForm.quantidade}
                    onChange={(e) => setAdjustForm((p) => ({ ...p, quantidade: e.target.value }))}
                  />
                </div>
              </div>
              <div className="form-field" style={{ marginBottom: 0 }}>
                <label>Motivo do ajuste *</label>
                <ReasonPresets
                  options={STOCK_ADJUST_REASONS}
                  value={adjustForm.motivo}
                  onSelect={(m) => setAdjustForm((p) => ({ ...p, motivo: m }))}
                />
                <input
                  required
                  value={adjustForm.motivo}
                  onChange={(e) => setAdjustForm((p) => ({ ...p, motivo: e.target.value }))}
                  placeholder="Selecione acima ou digite o motivo (ex.: NF 4512)"
                  autoFocus
                />
              </div>
              <div className="admin-modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setAdjustTarget(null)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingAdjust}>
                  {savingAdjust ? 'Salvando...' : 'Confirmar Ajuste'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL VENDAS EM ESPERA (F5) ==================== */}
      {heldModalOpen && (
        <div className="admin-modal-backdrop" onClick={() => setHeldModalOpen(false)}>
          <div className="admin-modal panel" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h2>Vendas em Espera ({heldSales.length}) [F5]</h2>
              <button type="button" className="admin-modal-close" onClick={() => setHeldModalOpen(false)}>
                <FaTimes />
              </button>
            </div>
            {heldSales.length === 0 ? (
              <p className="admin-subtext">
                Nenhuma venda suspensa no momento. Quando tiver itens no carrinho, aperte <strong>F5</strong> para pausar o atendimento e chamar o próximo cliente.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: '60vh', overflowY: 'auto' }}>
                {heldSales.map((h) => (
                  <div key={h.id} className="pdv-pay-row">
                    <div>
                      <strong style={{ display: 'block', fontSize: '0.86rem' }}>
                        {h.selectedCustomer ? h.selectedCustomer.nome : 'Consumidor Final'} · {h.cart.length} item(ns)
                      </strong>
                      <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--gray)' }}>
                        {formatDateTime(h.createdAt)} · Total: <strong style={{ color: '#4ade80' }}>{formatCurrency(Number(h.total))}</strong>
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button type="button" className="admin-icon-btn is-primary" onClick={() => handleResumeHeldSale(h)}>
                        <FaPlayCircle /> Retomar
                      </button>
                      <button
                        type="button"
                        className="admin-icon-btn"
                        style={{ color: '#f87171' }}
                        onClick={() => saveHeldSalesStorage(heldSales.filter((x) => x.id !== h.id))}
                      >
                        <FaTrash />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== MODAL ORÇAMENTO CRIADO + IMPRESSÃO / WHATSAPP ==================== */}
      {createdQuoteModal && (
        <div className="admin-modal-backdrop" onClick={() => setCreatedQuoteModal(null)}>
          <div className="admin-modal panel" style={{ maxWidth: 460, textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
            <FaFileAlt size={40} style={{ color: '#60a5fa', marginBottom: 10 }} />
            <h2 style={{ marginBottom: 6 }}>Orçamento Salvo!</h2>
            <p className="mono" style={{ color: 'var(--gray)', margin: '0 0 16px' }}>
              <strong>{createdQuoteModal.codigo}</strong> · {formatCurrency(Number(createdQuoteModal.total))} · Sem baixa de estoque
            </p>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary" onClick={() => printPdvQuote(createdQuoteModal)}>
                <FaPrint /> Imprimir 80mm
              </button>
              <a
                href={buildQuoteWhatsAppUrl(createdQuoteModal)}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline"
                style={{ borderColor: '#22c55e', color: '#4ade80' }}
              >
                <FaWhatsapp /> Enviar WhatsApp
              </a>
              <button type="button" className="btn btn-outline" onClick={() => setCreatedQuoteModal(null)}>
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL ORÇAMENTOS / PRÉ-VENDA (F7) ==================== */}
      {quotesModalOpen && (
        <div className="admin-modal-backdrop" onClick={() => setQuotesModalOpen(false)}>
          <div className="admin-modal admin-modal-xl panel" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h2>Orçamentos &amp; Pré-Vendas [F7]</h2>
              <button type="button" className="admin-modal-close" onClick={() => setQuotesModalOpen(false)}>
                <FaTimes />
              </button>
            </div>

            <div className="admin-toolbar panel" style={{ marginBottom: 14 }}>
              <input
                className="admin-search-input"
                placeholder="Buscar orçamento por código (ORC-...), cliente, CPF ou telefone..."
                value={quotesSearch}
                onChange={(e) => setQuotesSearch(e.target.value)}
                autoFocus
              />
              <select
                className="admin-select"
                value={quotesStatusFilter}
                onChange={(e) => setQuotesStatusFilter(e.target.value)}
              >
                <option value="ABERTO">Em Aberto</option>
                <option value="CONVERTIDO">Convertidos em Venda</option>
                <option value="CANCELADO">Cancelados</option>
                <option value="TODOS">Todos</option>
              </select>
            </div>

            {loadingQuotes ? (
              <div className="skeleton" style={{ height: 220 }} />
            ) : quotesList.length === 0 ? (
              <p className="admin-subtext">Nenhum orçamento encontrado. Use o botão "Orçar" no carrinho do PDV para gerar um.</p>
            ) : (
              <div style={{ maxHeight: '60vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
                {quotesList.map((q) => (
                  <div
                    key={q.id}
                    style={{
                      padding: '12px 14px',
                      borderRadius: 8,
                      border: '1px solid var(--line)',
                      background: 'var(--surface-2)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 12,
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <strong className="mono">{q.codigo}</strong>
                        <span
                          className={`admin-badge ${
                            q.status === 'CONVERTIDO'
                              ? 'admin-badge-green'
                              : q.status === 'CANCELADO'
                                ? 'admin-badge-red'
                                : 'admin-badge-blue'
                          }`}
                        >
                          {q.status}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.84rem', marginTop: 3 }}>
                        <strong>{q.clienteNome}</strong> · {q.itens.length} item(ns) ·{' '}
                        <strong className="mono" style={{ color: '#4ade80' }}>{formatCurrency(Number(q.total))}</strong>
                      </div>
                      <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--gray)' }}>
                        Criado em {formatDateTime(q.criadoEm)} · Válido até {formatDateTime(q.validoAte)} · Por {q.operadorNome}
                      </div>
                    </div>

                    <div className="admin-row-actions">
                      <button type="button" className="admin-icon-btn" onClick={() => printPdvQuote(q)}>
                        <FaPrint /> Imprimir
                      </button>
                      <a
                        href={buildQuoteWhatsAppUrl(q)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="admin-icon-btn"
                        style={{ color: '#4ade80' }}
                      >
                        <FaWhatsapp /> WhatsApp
                      </a>
                      {q.status === 'ABERTO' && (
                        <>
                          <button
                            type="button"
                            className="admin-icon-btn is-primary"
                            onClick={() => handleConvertQuoteToSale(q)}
                          >
                            <FaCheckCircle /> Converter em Venda
                          </button>
                          <button
                            type="button"
                            className="admin-icon-btn"
                            style={{ color: '#f87171' }}
                            onClick={() => handleCancelQuote(q)}
                          >
                            <FaTimesCircle />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== MODAL RETIRADAS ONLINE NO BALCÃO (F10) ==================== */}
      {pickupsModalOpen && (
        <div className="admin-modal-backdrop" onClick={() => setPickupsModalOpen(false)}>
          <div className="admin-modal admin-modal-xl panel" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h2>Retiradas de Pedidos Online (E-commerce) [F10]</h2>
              <button type="button" className="admin-modal-close" onClick={() => setPickupsModalOpen(false)}>
                <FaTimes />
              </button>
            </div>

            <div className="admin-toolbar panel" style={{ marginBottom: 14 }}>
              <input
                className="admin-search-input"
                placeholder="Buscar pedido online para retirada por #id, nome do cliente ou CPF..."
                value={pickupsSearch}
                onChange={(e) => setPickupsSearch(e.target.value)}
                autoFocus
              />
            </div>

            {loadingPickups ? (
              <div className="skeleton" style={{ height: 220 }} />
            ) : pickupsList.length === 0 ? (
              <p className="admin-subtext">Nenhum pedido pago aguardando retirada na loja física no momento.</p>
            ) : (
              <div style={{ maxHeight: '60vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
                {pickupsList.map((ord) => (
                  <div
                    key={ord.id}
                    style={{
                      padding: '12px 14px',
                      borderRadius: 8,
                      border: '1px solid var(--line)',
                      background: 'var(--surface-2)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                      <div>
                        <strong className="mono">Pedido #{String(ord.id).padStart(4, '0')}</strong> ·{' '}
                        <strong>{ord.clienteNome}</strong>
                        <span className="admin-badge admin-badge-blue" style={{ marginLeft: 8 }}>{ord.status}</span>
                        <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--gray)', marginTop: 2 }}>
                          CPF: {ord.clienteCpf || '—'} · Tel: {ord.clienteTelefone || '—'} · Total: {formatCurrency(Number(ord.total))} ({ord.formaPagamento})
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <input
                          placeholder="Quem retirou (opcional)"
                          value={pickupReceiver[ord.id] || ''}
                          onChange={(e) => setPickupReceiver((p) => ({ ...p, [ord.id]: e.target.value }))}
                          style={{ padding: '6px 10px', borderRadius: 4, border: '1px solid var(--line)', background: 'var(--bg)', color: '#fff', fontSize: '0.78rem' }}
                        />
                        <button
                          type="button"
                          className="btn btn-primary"
                          style={{ padding: '7px 14px', fontSize: '0.78rem' }}
                          disabled={deliveringId === ord.id}
                          onClick={() => handleDeliverPickup(ord)}
                        >
                          <FaCheckCircle /> {deliveringId === ord.id ? 'Confirmando...' : 'Confirmar Entrega no Balcão'}
                        </button>
                      </div>
                    </div>
                    <div className="mono" style={{ fontSize: '0.74rem', color: 'var(--gray)', borderTop: '1px solid var(--line)', paddingTop: 6 }}>
                      Itens: {ord.itens.map((it) => `${it.quantidade}x ${it.nome}`).join(' · ')}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== MODAL AUTORIZAÇÃO DE GERENTE (OVERRIDE DESCONTO > 5%) ==================== */}
      {overrideModalOpen && (
        <div className="admin-modal-backdrop" style={{ zIndex: 980 }} onClick={() => !validatingOverride && setOverrideModalOpen(false)}>
          <div className="admin-modal panel" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h2>Autorização de Gerente (ADMIN)</h2>
              <button type="button" className="admin-modal-close" onClick={() => setOverrideModalOpen(false)}>
                <FaTimes />
              </button>
            </div>
            <form onSubmit={handleAuthorizeManager} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '10px 12px', borderRadius: 6, background: 'rgba(224,18,42,0.1)', border: '1px solid rgba(224,18,42,0.35)', fontSize: '0.8rem' }}>
                <FaShieldAlt style={{ color: 'var(--red)', fontSize: '1.2rem', flexShrink: 0 }} />
                <span>
                  Desconto de <strong>{discountPercentActual.toFixed(1)}%</strong> ({formatCurrency(discountValue)})
                  {hasItemDiscountAbove5 && discountPercentActual <= 5.01
                    ? ' possui item acima de 5%'
                    : ' excede o limite de 5% do operador'}. Solicite a assinatura do administrador abaixo.
                </span>
              </div>
              <div className="form-field" style={{ marginBottom: 0 }}>
                <label>Motivo do desconto *</label>
                <ReasonPresets
                  options={DISCOUNT_REASONS}
                  value={discountReason}
                  onSelect={(m) => {
                    setDiscountReason(m)
                    setCustomDiscountReason(false)
                  }}
                />
                <input
                  required
                  value={discountReason}
                  onChange={(e) => {
                    setDiscountReason(e.target.value)
                    setCustomDiscountReason(true)
                  }}
                  placeholder="Selecione acima ou informe a justificativa..."
                />
              </div>
              <div className="form-field" style={{ marginBottom: 0 }}>
                <label>E-mail do Administrador (ADMIN) *</label>
                <input
                  required
                  type="email"
                  value={overrideEmail}
                  onChange={(e) => setOverrideEmail(e.target.value)}
                  placeholder="admin@guinacar.com.br"
                  autoFocus
                />
              </div>
              <div className="form-field" style={{ marginBottom: 0 }}>
                <label>Senha do Administrador *</label>
                <input
                  required
                  type="password"
                  value={overrideSenha}
                  onChange={(e) => setOverrideSenha(e.target.value)}
                  placeholder="••••••••"
                />
              </div>
              <div className="admin-modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setOverrideModalOpen(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={validatingOverride}>
                  <FaShieldAlt /> {validatingOverride ? 'Validando...' : 'Autorizar Desconto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL CONSULTA POR LEITOR & PRÉVIA COMPLETA DA PEÇA [F3] ==================== */}
      {(previewModalOpen || previewLoading || previewProduct) && (
        <div
          className="admin-modal-backdrop"
          style={{ zIndex: 975 }}
          onClick={closeProductPreview}
        >
          <div className="admin-modal admin-modal-xl panel pdv-consult-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head" style={{ marginBottom: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', minWidth: 0 }}>
                <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <FaBarcode style={{ color: '#60a5fa' }} />
                  {previewProduct ? previewProduct.name : 'Consulta Rápida de Peça (Leitor) [F3]'}
                </h2>
                <span className="admin-badge admin-badge-blue">SOMENTE CONSULTA</span>
                {previewProduct && (
                  <span
                    className={`admin-badge ${
                      previewProduct.disponibilidade === 'DISPONIVEL'
                        ? 'admin-badge-green'
                        : previewProduct.disponibilidade === 'ESTOQUE_BAIXO'
                          ? 'admin-badge-amber'
                          : previewProduct.disponibilidade === 'INATIVO'
                            ? 'admin-badge-gray'
                            : 'admin-badge-red'
                    }`}
                  >
                    {previewProduct.disponibilidade === 'DISPONIVEL'
                      ? 'DISPONÍVEL'
                      : previewProduct.disponibilidade === 'ESTOQUE_BAIXO'
                        ? 'ESTOQUE BAIXO'
                        : previewProduct.disponibilidade === 'INATIVO'
                          ? 'INATIVO'
                          : 'ESGOTADO'}
                  </span>
                )}
              </div>
              <button
                type="button"
                className="admin-modal-close"
                onClick={closeProductPreview}
              >
                <FaTimes />
              </button>
            </div>

            {/* Barra do Leitor sempre ativa no topo para bipar peça atrás de peça sem fechar */}
            <form className="pdv-consult-scan-bar" onSubmit={handleConsultScanSubmit}>
              <FaBarcode style={{ color: '#60a5fa', fontSize: '1.25rem', flexShrink: 0 }} />
              <input
                ref={consultInputRef}
                type="text"
                value={consultScanInput}
                onChange={(e) => setConsultScanInput(e.target.value)}
                placeholder="Bipe o código de barras com o leitor ou digite SKU, Cód. OEM, nome ou carro + Enter..."
                autoFocus
              />
              {consultScanInput && (
                <button
                  type="button"
                  onClick={() => {
                    setConsultScanInput('')
                    consultInputRef.current?.focus()
                  }}
                  style={{ background: 'none', border: 'none', color: 'var(--gray)', cursor: 'pointer' }}
                >
                  <FaTimes />
                </button>
              )}
              <button type="submit" className="btn pdv-btn-consult" style={{ padding: '7px 14px', fontSize: '0.78rem' }}>
                <FaSearch /> Consultar
              </button>
            </form>

            {previewLoading ? (
              <div className="skeleton" style={{ height: 320 }} />
            ) : consultCandidates.length > 0 && !previewProduct ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="mono" style={{ fontSize: '0.76rem', color: '#93c5fd' }}>
                  Encontramos {consultCandidates.length} peça(s). Clique na peça desejada para ver a ficha completa:
                </div>
                <div style={{ maxHeight: '55vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {consultCandidates.map((cand) => (
                    <button
                      key={cand.id}
                      type="button"
                      className="pdv-consult-candidate"
                      onClick={() => {
                        setPreviewProduct(cand)
                        setConsultCandidates([])
                        setPreviewTab('RESUMO')
                        setPreviewActivePhoto(0)
                        setPreviewAddQty(1)
                        setTimeout(() => consultInputRef.current?.focus(), 60)
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                        {cand.image && (
                          <img src={cand.image} alt="" style={{ width: 46, height: 46, objectFit: 'cover', borderRadius: 6, border: '1px solid var(--line)', flexShrink: 0 }} />
                        )}
                        <div style={{ textAlign: 'left', minWidth: 0 }}>
                          <strong style={{ display: 'block', fontSize: '0.88rem', color: '#fff' }}>{cand.name}</strong>
                          <span className="mono" style={{ fontSize: '0.7rem', color: 'var(--gray)' }}>
                            {cand.manufacturer} · {cand.categoryName}
                            {cand.sku ? ` · SKU: ${cand.sku}` : ''}
                            {cand.codigoBarras ? ` · EAN: ${cand.codigoBarras}` : ''}
                            {cand.localizacaoEstoque ? ` · Loc: ${cand.localizacaoEstoque}` : ''}
                          </span>
                        </div>
                      </div>
                      <div className="mono" style={{ textAlign: 'right', flexShrink: 0 }}>
                        <strong style={{ display: 'block', fontSize: '0.92rem', color: '#4ade80' }}>
                          {formatCurrency(Number(cand.price))}
                        </strong>
                        <span style={{ fontSize: '0.7rem', color: cand.stock <= 0 ? '#f87171' : cand.stock <= 5 ? '#fbbf24' : '#4ade80' }}>
                          {cand.stock <= 0 ? 'ESGOTADO' : `${cand.stock} un.`}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ) : !previewProduct ? (
              <div className="pdv-consult-empty">
                <FaBarcode size={48} style={{ color: '#60a5fa', marginBottom: 12 }} />
                <h3>Pronto para bipar com o leitor!</h3>
                <p>
                  Aponte o leitor de código de barras para a etiqueta ou embalagem da peça e aperte o gatilho.
                  Você também pode digitar o <strong>SKU</strong>, <strong>Código OEM / Referência</strong>, <strong>nome da peça</strong> ou <strong>modelo do carro</strong> (ex.: Civic, Onix) acima e apertar <strong>Enter</strong>.
                </p>
                <div className="pdv-consult-tips mono">
                  <span>✓ Mostra Preço e Estoque na hora</span>
                  <span>✓ Mostra Localização na Prateleira</span>
                  <span>✓ Mostra Fotos, Aplicações e Referências</span>
                  <span>✓ Não lança nada na venda por acidente</span>
                </div>
              </div>
            ) : (
              <>
                {/* Cartão Hero: Foto + Preço Gigante + Estoque Gigante + Localização + Códigos */}
                <div className="pdv-consult-hero">
                  <div className="pdv-consult-photo-col">
                    <div className="pdv-consult-photo-box">
                      {previewProduct.images?.length > 0 ? (
                        <img
                          src={previewProduct.images[previewActivePhoto] || previewProduct.images[0]}
                          alt={previewProduct.name}
                        />
                      ) : (
                        <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--gray)' }}>Sem foto</span>
                      )}
                    </div>
                    {previewProduct.images?.length > 1 && (
                      <div className="pdv-consult-mini-thumbs">
                        {previewProduct.images.slice(0, 5).map((url, idx) => (
                          <button
                            key={idx}
                            type="button"
                            className={idx === previewActivePhoto ? 'is-active' : ''}
                            onClick={() => setPreviewActivePhoto(idx)}
                          >
                            <img src={url} alt={`Foto ${idx + 1}`} />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="pdv-consult-main-col">
                    <div className="pdv-consult-big-cards">
                      <div className="pdv-consult-price-card">
                        <span className="mono">PREÇO DE VENDA</span>
                        <strong className="mono">{formatCurrency(Number(previewProduct.price))}</strong>
                        {previewProduct.discountPercent > 0 ? (
                          <small className="mono">
                            De {formatCurrency(Number(previewProduct.originalPrice))} (-{previewProduct.discountPercent}%)
                          </small>
                        ) : (
                          <small className="mono">Unidade: {previewProduct.unidadeComercial || 'UN'}</small>
                        )}
                      </div>

                      <div
                        className={`pdv-consult-stock-card ${
                          !previewProduct.active
                            ? 'is-inactive'
                            : previewProduct.stock <= 0
                              ? 'is-out'
                              : previewProduct.stock <= 5
                                ? 'is-low'
                                : 'is-ok'
                        }`}
                      >
                        <span className="mono">DISPONIBILIDADE</span>
                        <strong className="mono">
                          {!previewProduct.active
                            ? 'INATIVO'
                            : previewProduct.stock <= 0
                              ? 'ESGOTADO'
                              : `${previewProduct.stock} un.`}
                        </strong>
                        <small className="mono">
                          {!previewProduct.active
                            ? 'Fora de venda no catálogo'
                            : previewProduct.stock <= 0
                              ? 'Sem unidades disponíveis'
                              : previewProduct.stock <= 5
                                ? 'Últimas unidades!'
                                : 'Pronta entrega (Site + Loja)'}
                        </small>
                      </div>
                    </div>

                    <div className="pdv-preview-loc-banner mono" style={{ marginBottom: 8 }}>
                      <FaMapMarkerAlt style={{ color: 'var(--red)', flexShrink: 0, fontSize: '1rem' }} />
                      <span style={{ fontSize: '0.82rem' }}>
                        LOCALIZAÇÃO NO ESTOQUE:{' '}
                        <strong style={{ color: previewProduct.localizacaoEstoque ? '#fff' : 'var(--gray)', fontSize: '0.9rem' }}>
                          {previewProduct.localizacaoEstoque || 'Não informada (cadastre em Admin > Produtos)'}
                        </strong>
                      </span>
                    </div>

                    {/* Códigos de Referência clicáveis para copiar */}
                    <div className="pdv-consult-codes mono">
                      <span><strong>Marca:</strong> {previewProduct.manufacturer || '—'}</span>
                      <span><strong>Categoria:</strong> {previewProduct.categoryName || '—'}</span>
                      {previewProduct.fornecedorNome && (
                        <span><strong>Fornecedor:</strong> {previewProduct.fornecedorNome}</span>
                      )}
                      {previewProduct.codigoBarras && (
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(previewProduct.codigoBarras)
                            toast.success('EAN copiado!')
                          }}
                          title="Clique para copiar EAN"
                        >
                          <strong>EAN:</strong> {previewProduct.codigoBarras} <FaCopy size={9} />
                        </button>
                      )}
                      {previewProduct.sku && (
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(previewProduct.sku)
                            toast.success('SKU copiado!')
                          }}
                          title="Clique para copiar SKU"
                        >
                          <strong>SKU:</strong> {previewProduct.sku} <FaCopy size={9} />
                        </button>
                      )}
                      {(previewProduct.specs || [])
                        .filter((s) => /oem|ref|c[oó]d|original|equival/i.test(s.label || ''))
                        .map((s, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(s.value)
                              toast.success(`${s.label} copiado!`)
                            }}
                            title={`Clique para copiar ${s.label}`}
                          >
                            <strong>{s.label}:</strong> {s.value} <FaCopy size={9} />
                          </button>
                        ))}
                    </div>

                    {/* Botão discreto para mostrar/ocultar Preço de Compra e Margem (protege contra cliente olhando a tela) */}
                    <div className="pdv-consult-cost-row mono">
                      <button type="button" className="pdv-top-btn" onClick={toggleShowCostInPreview}>
                        {showCostInPreview ? <FaEyeSlash /> : <FaEye />}{' '}
                        {showCostInPreview ? 'Ocultar Custo e Margem' : 'Ver Custo e Margem'}
                      </button>
                      {showCostInPreview && (
                        <div className="pdv-consult-cost-values">
                          <span>
                            Compra:{' '}
                            <strong>
                              {previewProduct.precoCusto != null
                                ? formatCurrency(Number(previewProduct.precoCusto))
                                : 'Não informado'}
                            </strong>
                          </span>
                          {previewProduct.lucroUnitario != null && (
                            <span style={{ color: Number(previewProduct.lucroUnitario) >= 0 ? '#4ade80' : '#f87171' }}>
                              Lucro: <strong>{formatCurrency(Number(previewProduct.lucroUnitario))}</strong> (Margem{' '}
                              {Number(previewProduct.margemLucroPercentual || 0).toFixed(1)}% · Markup{' '}
                              {Number(previewProduct.markupPercentual || 0).toFixed(1)}%)
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Abas de Detalhes */}
                <div className="product-modal-tabs" role="tablist" style={{ marginBottom: 12 }}>
                  <button
                    type="button"
                    role="tab"
                    className={`product-modal-tab ${previewTab === 'RESUMO' ? 'is-active' : ''}`}
                    onClick={() => setPreviewTab('RESUMO')}
                  >
                    <FaBoxOpen /> Visão Completa
                  </button>
                  <button
                    type="button"
                    role="tab"
                    className={`product-modal-tab ${previewTab === 'APLICACOES' ? 'is-active' : ''}`}
                    onClick={() => setPreviewTab('APLICACOES')}
                  >
                    <FaCar /> Aplicações
                    <span className="product-tab-count mono">{previewProduct.compatibilidades?.length || 0}</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    className={`product-modal-tab ${previewTab === 'SPECS' ? 'is-active' : ''}`}
                    onClick={() => setPreviewTab('SPECS')}
                  >
                    <FaClipboardList /> Especificações
                    <span className="product-tab-count mono">{previewProduct.specs?.length || 0}</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    className={`product-modal-tab ${previewTab === 'FOTOS' ? 'is-active' : ''}`}
                    onClick={() => setPreviewTab('FOTOS')}
                  >
                    <FaImages /> Fotos
                    <span className="product-tab-count mono">{previewProduct.images?.length || 0}</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    className={`product-modal-tab ${previewTab === 'GERAL' ? 'is-active' : ''}`}
                    onClick={() => setPreviewTab('GERAL')}
                  >
                    <FaFileInvoice /> Fiscal &amp; Medidas
                  </button>
                </div>

                <div style={{ maxHeight: '34vh', overflowY: 'auto', paddingRight: 4 }}>
                  {previewTab === 'RESUMO' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <div className="pdv-consult-summary-grid">
                        <div className="pdv-preview-field">
                          <span className="mono"><FaCar style={{ color: 'var(--red)', marginRight: 4 }} /> Aplicações Veiculares ({previewProduct.compatibilidades?.length || 0})</span>
                          {previewProduct.compatibilidades?.length > 0 ? (
                            <ul className="pdv-consult-list">
                              {previewProduct.compatibilidades.map((c, idx) => (
                                <li key={idx}>
                                  <strong style={{ color: '#fff' }}>{c.montadora} {c.modelo}</strong>{' '}
                                  ({c.anoInicio}{c.anoFim ? `–${c.anoFim}` : '+'})
                                  {c.motorizacao ? ` · ${c.motorizacao}` : ''}
                                  {c.versao ? ` · ${c.versao}` : ''}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <small style={{ color: 'var(--gray)', marginTop: 4 }}>Aplicação universal ou sem veículo específico.</small>
                          )}
                        </div>

                        <div className="pdv-preview-field">
                          <span className="mono"><FaClipboardList style={{ color: 'var(--red)', marginRight: 4 }} /> Especificações &amp; Referências ({previewProduct.specs?.length || 0})</span>
                          {previewProduct.specs?.length > 0 ? (
                            <ul className="pdv-consult-list">
                              {previewProduct.specs.map((s, idx) => (
                                <li key={idx}>
                                  <strong style={{ color: '#fff' }}>{s.label}:</strong> {s.value}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <small style={{ color: 'var(--gray)', marginTop: 4 }}>Sem especificações cadastradas.</small>
                          )}
                        </div>
                      </div>

                      {previewProduct.description && (
                        <div className="pdv-preview-field">
                          <span className="mono">Descrição do Produto</span>
                          <p style={{ margin: '4px 0 0', fontSize: '0.8rem', color: 'var(--gray-light, #d4d4d8)', lineHeight: 1.48, whiteSpace: 'pre-line' }}>
                            {previewProduct.description}
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {previewTab === 'GERAL' && (
                    <div className="pdv-preview-info-grid">
                      <div className="pdv-preview-field">
                        <span className="mono">Fabricante</span>
                        <strong>{previewProduct.manufacturer || '—'}</strong>
                      </div>
                      <div className="pdv-preview-field">
                        <span className="mono">Categoria</span>
                        <strong>{previewProduct.categoryName || '—'}</strong>
                      </div>
                      <div className="pdv-preview-field">
                        <span className="mono">Fornecedor</span>
                        <strong>{previewProduct.fornecedorNome || 'Não vinculado'}</strong>
                      </div>
                      <div className="pdv-preview-field">
                        <span className="mono">SKU / Cód. Interno</span>
                        <strong className="mono">{previewProduct.sku || '—'}</strong>
                      </div>
                      <div className="pdv-preview-field">
                        <span className="mono">Código de Barras (EAN)</span>
                        <strong className="mono">{previewProduct.codigoBarras || '—'}</strong>
                      </div>
                      <div className="pdv-preview-field">
                        <span className="mono">NCM / CEST / CFOP</span>
                        <strong className="mono">
                          {previewProduct.ncm || '—'} · {previewProduct.cest || '—'} · {previewProduct.cfop || '5102'}
                        </strong>
                      </div>
                      <div className="pdv-preview-field">
                        <span className="mono">CSOSN / Origem / Unid.</span>
                        <strong className="mono">
                          {previewProduct.csosn || '102'} · Orig. {previewProduct.origem || '0'} · {previewProduct.unidadeComercial || 'UN'}
                        </strong>
                      </div>
                      <div className="pdv-preview-field">
                        <span className="mono">Peso &amp; Dimensões</span>
                        <strong className="mono">
                          {previewProduct.pesoKg ?? 1} kg · {previewProduct.alturaCm ?? 15}×{previewProduct.larguraCm ?? 20}×{previewProduct.comprimentoCm ?? 25} cm
                        </strong>
                      </div>
                    </div>
                  )}

                  {previewTab === 'FOTOS' && (
                    <div>
                      {previewProduct.images?.length > 0 ? (
                        <div className="pdv-preview-gallery">
                          <div className="pdv-preview-main-img">
                            <img
                              src={previewProduct.images[previewActivePhoto] || previewProduct.images[0]}
                              alt={previewProduct.name}
                            />
                          </div>
                          {previewProduct.images.length > 1 && (
                            <div className="pdv-preview-thumbs">
                              {previewProduct.images.map((url, idx) => (
                                <button
                                  key={idx}
                                  type="button"
                                  className={idx === previewActivePhoto ? 'is-active' : ''}
                                  onClick={() => setPreviewActivePhoto(idx)}
                                >
                                  <img src={url} alt={`Foto ${idx + 1}`} />
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : (
                        <p className="admin-subtext">Nenhuma foto cadastrada para este produto.</p>
                      )}
                    </div>
                  )}

                  {previewTab === 'SPECS' && (
                    <div>
                      {previewProduct.specs?.length > 0 ? (
                        <div className="pdv-preview-info-grid">
                          {previewProduct.specs.map((s, idx) => (
                            <div key={idx} className="pdv-preview-field">
                              <span className="mono">{s.label}</span>
                              <strong>{s.value}</strong>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="admin-subtext">Nenhuma especificação técnica cadastrada.</p>
                      )}
                    </div>
                  )}

                  {previewTab === 'APLICACOES' && (
                    <div>
                      {previewProduct.compatibilidades?.length > 0 ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                          {previewProduct.compatibilidades.map((c, idx) => (
                            <div key={idx} className="pdv-pay-row">
                              <div>
                                <strong style={{ fontSize: '0.86rem', color: '#fff' }}>
                                  {c.montadora} {c.modelo}
                                </strong>
                                <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--gray)', marginTop: 2 }}>
                                  Ano: {c.anoInicio}{c.anoFim ? ` até ${c.anoFim}` : ' em diante'}
                                  {c.motorizacao ? ` · Motor: ${c.motorizacao}` : ''}
                                  {c.versao ? ` · Versão: ${c.versao}` : ''}
                                </div>
                                {c.observacoesTecnicas && (
                                  <div style={{ fontSize: '0.74rem', color: '#fbbf24', marginTop: 2 }}>
                                    Obs: {c.observacoesTecnicas}
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="admin-subtext">Aplicação universal ou sem veículos específicos cadastrados.</p>
                      )}
                    </div>
                  )}
                </div>

                <div className="admin-modal-footer" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={closeProductPreview}
                  >
                    Fechar [ESC]
                  </button>
                  {sessao && previewProduct.active && previewProduct.stock > 0 && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <div className="pdv-qty-ctrl mono" style={{ height: 36 }}>
                        <button
                          type="button"
                          style={{ width: 28, height: 34 }}
                          onClick={() => setPreviewAddQty((q) => Math.max(1, q - 1))}
                        >
                          −
                        </button>
                        <span style={{ minWidth: 28 }}>{previewAddQty}</span>
                        <button
                          type="button"
                          style={{ width: 28, height: 34 }}
                          onClick={() => setPreviewAddQty((q) => Math.min(previewProduct.stock, q + 1))}
                        >
                          +
                        </button>
                      </div>
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => {
                          const added = addProductToCart(previewProduct, previewAddQty)
                          if (added) {
                            toast.success(`+${previewAddQty} ${previewProduct.name} na venda`)
                            closeProductPreview()
                            setStockModalOpen(false)
                          }
                        }}
                      >
                        <FaPlus /> Lançar na Venda ({previewAddQty}x)
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
      <PdvOficinaModal
        open={oficinaModalOpen}
        onClose={() => {
          setOficinaModalOpen(false)
          loadOficinaPendentesCount()
        }}
        sessaoAberta={Boolean(sessao)}
        onReceived={() => {
          loadOficinaPendentesCount()
          loadCaixaAtual(selectedTerminal)
        }}
      />
    </div>
  )
}
