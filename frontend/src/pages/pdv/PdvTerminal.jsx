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
} from 'react-icons/fa'
import { useAuth } from '../../context/AuthContext'
import { adminFetch } from '../../services/adminApi'
import { formatCurrency } from '../../utils/formatCurrency'
import { printPdvReceipt, printCashCloseReport } from '../../utils/pdvReceipt'
import './PdvTerminal.css'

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

export default function PdvTerminal() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  const searchInputRef = useRef(null)
  const discountInputRef = useRef(null)

  const [loadingCaixa, setLoadingCaixa] = useState(true)
  const [sessao, setSessao] = useState(null)
  const [historicoCaixas, setHistoricoCaixas] = useState([])

  // Abertura de caixa
  const [saldoInicial, setSaldoInicial] = useState('200.00')
  const [obsAbertura, setObsAbertura] = useState('')
  const [abrindoCaixa, setAbrindoCaixa] = useState(false)

  // Busca de produtos e carrinho do caixa
  const [searchTerm, setSearchTerm] = useState('')
  const [products, setProducts] = useState([])
  const [searching, setSearching] = useState(false)
  const [cart, setCart] = useState([])
  const [discountType, setDiscountType] = useState('PCT') // PCT | VAL
  const [discountInput, setDiscountInput] = useState('')
  const [saleObs, setSaleObs] = useState('')

  // Cliente da venda
  const [selectedCustomer, setSelectedCustomer] = useState(null)
  const [cpfAvulso, setCpfAvulso] = useState('')
  const [customerModalOpen, setCustomerModalOpen] = useState(false)
  const [customerTab, setCustomerTab] = useState('BUSCAR') // BUSCAR | NOVO
  const [customerSearch, setCustomerSearch] = useState('')
  const [customerResults, setCustomerResults] = useState([])
  const [newCustomer, setNewCustomer] = useState({ nome: '', cpf: '', telefone: '', email: '' })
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

  // Modal Fechamento de Caixa
  const [closeModalOpen, setCloseModalOpen] = useState(false)
  const [saldoConferido, setSaldoConferido] = useState('')
  const [obsFechamento, setObsFechamento] = useState('')
  const [closingCaixa, setClosingCaixa] = useState(false)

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

  const loadCaixaAtual = useCallback(async () => {
    setLoadingCaixa(true)
    try {
      const [atual, hist] = await Promise.all([
        adminFetch('/api/pdv/caixa/atual'),
        adminFetch('/api/pdv/caixa/historico'),
      ])
      setSessao(atual?.aberto ? atual.sessao : null)
      setHistoricoCaixas(Array.isArray(hist) ? hist : [])
    } catch (err) {
      toast.error(err.message || 'Erro ao carregar estado do caixa')
    } finally {
      setLoadingCaixa(false)
    }
  }, [])

  useEffect(() => {
    loadCaixaAtual()
  }, [loadCaixaAtual])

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

  // Cálculos da venda atual
  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + Number(item.price) * item.quantidade, 0),
    [cart]
  )

  const discountValue = useMemo(() => {
    const raw = Number(String(discountInput).replace(',', '.')) || 0
    if (raw <= 0 || subtotal <= 0) return 0
    const val = discountType === 'PCT' ? (subtotal * raw) / 100 : raw
    return Math.min(subtotal, Math.max(0, Number(val.toFixed(2))))
  }, [discountInput, discountType, subtotal])

  const discountPercentActual = subtotal > 0 ? (discountValue / subtotal) * 100 : 0
  const totalSale = Math.max(0, Number((subtotal - discountValue).toFixed(2)))

  const addProductToCart = useCallback((prod) => {
    if (!prod || (prod.stock ?? 0) <= 0) {
      toast.error('Peça sem estoque disponível!')
      return
    }
    setCart((prev) => {
      const existing = prev.find((i) => i.id === prod.id)
      if (existing) {
        if (existing.quantidade + 1 > prod.stock) {
          toast.error(`Estoque máximo disponível: ${prod.stock} un.`)
          return prev
        }
        return prev.map((i) => (i.id === prod.id ? { ...i, quantidade: i.quantidade + 1 } : i))
      }
      return [...prev, { ...prod, quantidade: 1 }]
    })
  }, [])

  const updateCartQty = (prodId, delta) => {
    setCart((prev) =>
      prev
        .map((i) => {
          if (i.id !== prodId) return i
          const next = i.quantidade + delta
          if (next <= 0) return null
          if (next > i.stock) {
            toast.error(`Estoque disponível: ${i.stock} un.`)
            return i
          }
          return { ...i, quantidade: next }
        })
        .filter(Boolean)
    )
  }

  const removeCartItem = (prodId) => {
    setCart((prev) => prev.filter((i) => i.id !== prodId))
  }

  const clearCurrentSale = () => {
    setCart([])
    setSelectedCustomer(null)
    setCpfAvulso('')
    setDiscountInput('')
    setSaleObs('')
    setPaymentsList([])
    searchInputRef.current?.focus()
  }

  // Enter no campo de busca: se der match exato de código de barras / SKU (ou único resultado), já adiciona ao carrinho!
  const handleSearchSubmit = async (e) => {
    e.preventDefault()
    const clean = searchTerm.trim()
    if (!clean) return
    const list = await loadProducts(clean)
    if (list.length === 1 || (list.length > 0 && list[0].exactMatch)) {
      addProductToCart(list[0])
      toast.success(`+1 ${list[0].name}`, { duration: 1500 })
      setSearchTerm('')
      searchInputRef.current?.focus()
    }
  }

  const openPaymentModal = useCallback(() => {
    if (cart.length === 0) {
      toast.error('Adicione ao menos uma peça antes de finalizar.')
      return
    }
    if (!isAdmin && discountPercentActual > 5.01) {
      toast.error('Funcionários podem conceder até 5% de desconto no balcão.')
      return
    }
    setPaymentsList([])
    setPayMethod('DINHEIRO')
    setPayAmount(totalSale.toFixed(2))
    setPayParcelas(1)
    setPayNsu('')
    setPayModalOpen(true)
  }, [cart.length, isAdmin, discountPercentActual, totalSale])

  // Atalhos de teclado profissionais do PDV (F2, F4, F6, F8, F9, F12, ESC)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'F9') {
        e.preventDefault()
        setStockModalOpen(true)
        return
      }
      if (e.key === 'Escape') {
        setPayModalOpen(false)
        setCustomerModalOpen(false)
        setMovModalOpen(false)
        setSalesModalOpen(false)
        setCloseModalOpen(false)
        setStockModalOpen(false)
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
      } else if (e.key === 'F6') {
        e.preventDefault()
        setCustomerModalOpen(true)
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
  }, [sessao, cart, openPaymentModal])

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
          saldoInicial: Number(String(saldoInicial).replace(',', '.')) || 0,
          observacao: obsAbertura.trim() || null,
        },
      })
      setSessao(opened)
      setObsAbertura('')
      toast.success(`Caixa #${opened.id} aberto com sucesso!`)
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
    setClosingCaixa(true)
    try {
      const closed = await adminFetch('/api/pdv/caixa/fechar', {
        method: 'POST',
        body: {
          saldoInformado: Number(String(saldoConferido).replace(',', '.')),
          observacao: obsFechamento.trim() || null,
        },
      })
      toast.success(`Caixa #${closed.id} fechado com sucesso!`)
      printCashCloseReport(closed)
      setCloseModalOpen(false)
      setSaldoConferido('')
      setObsFechamento('')
      clearCurrentSale()
      loadCaixaAtual()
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
      const created = await adminFetch('/api/pdv/clientes/rapido', {
        method: 'POST',
        body: newCustomer,
      })
      setSelectedCustomer(created)
      setCpfAvulso(created.cpf || '')
      setNewCustomer({ nome: '', cpf: '', telefone: '', email: '' })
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
          itens: cart.map((i) => ({ produtoId: i.id, produtoSlug: i.slug, quantidade: i.quantidade })),
          clienteId: selectedCustomer?.id || null,
          clienteNomeAvulso: selectedCustomer?.nome || null,
          cpfNota: cpfAvulso.trim() || selectedCustomer?.cpf || null,
          descontoValor: discountValue > 0 ? discountValue : null,
          pagamentos: finalPayments,
          valorRecebidoDinheiro: totalSubmitted,
          observacao: saleObs.trim() || null,
        },
      })
      setPayModalOpen(false)
      setLastCompletedSale(sale)
      clearCurrentSale()
      loadCaixaAtual()
      loadProducts('')
      toast.success(`Venda ${sale.numeroCupom} finalizada! Estoque atualizado.`)
    } catch (err) {
      toast.error(err.message || 'Erro ao finalizar venda')
    } finally {
      setFinalizing(false)
    }
  }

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
            <span className="pdv-brand-pill">BALCÃO</span>
          </div>

          {sessao ? (
            <span className="pdv-status-chip is-open mono">
              ● CAIXA #{sessao.id} ABERTO · Gaveta: {formatCurrency(Number(sessao.saldoEsperadoDinheiro))}
            </span>
          ) : (
            <span className="pdv-status-chip is-closed mono">● CAIXA FECHADO</span>
          )}

          <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--gray)' }}>
            Operador: <strong style={{ color: '#fff' }}>{user?.nome}</strong> ({user?.role})
          </span>
        </div>

        <div className="pdv-topbar-actions">
          <button type="button" className="pdv-top-btn" onClick={() => setStockModalOpen(true)}>
            <FaBoxes /> Estoque &amp; Consulta [F9]
          </button>
          {sessao && (
            <>
              <button type="button" className="pdv-top-btn" onClick={() => setMovModalOpen(true)}>
                <FaExchangeAlt /> Sangria / Suprimento
              </button>
              <button type="button" className="pdv-top-btn" onClick={openTurnSalesModal}>
                <FaReceipt /> Vendas do Turno ({sessao.quantidadeVendas})
              </button>
              <button
                type="button"
                className="pdv-top-btn is-danger"
                onClick={() => {
                  setSaldoConferido(Number(sessao.saldoEsperadoDinheiro || 0).toFixed(2))
                  setCloseModalOpen(true)
                }}
              >
                <FaLock /> Fechar Caixa
              </button>
            </>
          )}
          <Link to={isAdmin ? '/admin' : '/admin/pedidos'} className="pdv-top-btn">
            <FaArrowLeft /> Painel Admin
          </Link>
        </div>
      </header>

      {/* Conteúdo Principal: Abertura ou Terminal Ativo */}
      {loadingCaixa ? (
        <div style={{ padding: 40, maxWidth: 900, margin: '0 auto', width: '100%' }}>
          <div className="skeleton" style={{ height: 280 }} />
        </div>
      ) : !sessao ? (
        <div className="pdv-open-wrap">
          <form className="pdv-open-card panel" onSubmit={handleAbrirCaixa}>
            <span className="eyebrow">Início de Turno</span>
            <h2>Abrir Caixa do Balcão</h2>
            <p>
              Informe o fundo de troco disponível na gaveta para iniciar o atendimento presencial.
              Todas as vendas dão baixa automática no mesmo estoque do site.
            </p>

            <div className="form-field">
              <label htmlFor="pdv-saldo-ini">Fundo de Troco Inicial em Dinheiro (R$)</label>
              <input
                id="pdv-saldo-ini"
                type="number"
                step="0.01"
                min="0"
                className="mono"
                value={saldoInicial}
                onChange={(e) => setSaldoInicial(e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="pdv-obs-ini">Observação de abertura (opcional)</label>
              <input
                id="pdv-obs-ini"
                value={obsAbertura}
                onChange={(e) => setObsAbertura(e.target.value)}
                placeholder="Ex: Turno manhã · Caixa 01"
              />
            </div>

            <button type="submit" className="btn btn-primary btn-block" disabled={abrindoCaixa}>
              <FaCashRegister /> {abrindoCaixa ? 'Abrindo caixa...' : 'Abrir Caixa e Iniciar Vendas'}
            </button>
          </form>

          <div className="pdv-open-card panel">
            <span className="eyebrow">Histórico Recente</span>
            <h2>Últimos Fechamentos de Caixa</h2>
            {historicoCaixas.length === 0 ? (
              <p>Nenhum caixa anterior registrado ainda.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {historicoCaixas.slice(0, 6).map((cx) => (
                  <div
                    key={cx.id}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 6,
                      border: '1px solid var(--line)',
                      background: 'var(--surface-2)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 8,
                      fontSize: '0.8rem',
                    }}
                  >
                    <div>
                      <strong className="mono">Caixa #{cx.id}</strong> · {cx.operadorNome}
                      <div className="mono" style={{ color: 'var(--gray)', fontSize: '0.72rem' }}>
                        {formatDateTime(cx.abertoEm)} · {cx.quantidadeVendas} venda(s)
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
      ) : (
        <>
          <main className="pdv-main">
            {/* COLUNA ESQUERDA: BUSCA + CATÁLOGO RÁPIDO */}
            <section className="pdv-left">
              <div className="pdv-search-box panel">
                <form className="pdv-search-form" onSubmit={handleSearchSubmit}>
                  <FaBarcode style={{ color: 'var(--red)', fontSize: '1.25rem' }} />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Bipe o código de barras (EAN), digite o SKU ou nome da peça... [F2]"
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
                  <button type="submit" className="btn btn-primary" style={{ padding: '8px 16px', fontSize: '0.8rem' }}>
                    <FaSearch /> Buscar
                  </button>
                </form>
                <div className="pdv-search-hint mono">
                  <span>Leitor USB pronto: bipe o código e aperte Enter para adicionar direto ao caixa</span>
                  <span>{searching ? 'Buscando...' : `${products.length} peça(s) exibida(s)`}</span>
                </div>
              </div>

              <div className="pdv-products-grid">
                {products.map((prod) => {
                  const stock = prod.stock ?? 0
                  const stockCls = stock <= 0 ? 'is-out' : stock <= 5 ? 'is-low' : 'is-ok'
                  return (
                    <button
                      key={prod.id}
                      type="button"
                      className="pdv-prod-card"
                      disabled={stock <= 0}
                      onClick={() => addProductToCart(prod)}
                    >
                      <div className="pdv-prod-top">
                        {prod.image && <img src={prod.image} alt="" className="pdv-prod-thumb" />}
                        <div className="pdv-prod-meta">
                          <strong>{prod.name}</strong>
                          <span>{prod.manufacturer} · {prod.categoryName}</span>
                        </div>
                      </div>
                      {(prod.sku || prod.codigoBarras) && (
                        <div className="pdv-prod-codes mono">
                          {prod.sku && <span>SKU: {prod.sku}</span>}
                          {prod.codigoBarras && <span>EAN: {prod.codigoBarras}</span>}
                        </div>
                      )}
                      <div className="pdv-prod-bottom mono">
                        <span className="pdv-prod-price">{formatCurrency(Number(prod.price))}</span>
                        <span className={`pdv-prod-stock ${stockCls}`}>
                          {stock <= 0 ? 'ESGOTADO' : `${stock} un.`}
                        </span>
                      </div>
                    </button>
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
                    cart.map((item) => (
                      <div key={item.id} className="pdv-cart-row">
                        <div className="pdv-cart-name">
                          <strong title={item.name}>{item.name}</strong>
                          <span className="mono">{formatCurrency(Number(item.price))} un.</span>
                        </div>
                        <div className="pdv-qty-ctrl mono">
                          <button type="button" onClick={() => updateCartQty(item.id, -1)}>−</button>
                          <span>{item.quantidade}</span>
                          <button type="button" onClick={() => updateCartQty(item.id, 1)}>+</button>
                        </div>
                        <span className="pdv-cart-sub mono">
                          {formatCurrency(Number(item.price) * item.quantidade)}
                        </span>
                        <button
                          type="button"
                          className="pdv-cart-del"
                          onClick={() => removeCartItem(item.id)}
                          title="Remover item"
                        >
                          <FaTrash size={12} />
                        </button>
                      </div>
                    ))
                  )}
                </div>

                {/* Desconto */}
                <div className="pdv-discount-row">
                  <label htmlFor="pdv-disc" className="mono">
                    <FaPercentage /> Desconto [F8]:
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
                    <span className="mono" style={{ fontSize: '0.68rem', color: 'var(--gray)', marginLeft: 'auto' }}>
                      Máx. 5%
                    </span>
                  )}
                </div>

                {/* Totais */}
                <div className="pdv-totals-box">
                  <div className="pdv-total-line mono">
                    <span>Itens ({cart.reduce((s, i) => s + i.quantidade, 0)} un.)</span>
                    <span>{formatCurrency(subtotal)}</span>
                  </div>
                  {discountValue > 0 && (
                    <div className="pdv-total-line mono" style={{ color: '#4ade80' }}>
                      <span>Desconto ({discountPercentActual.toFixed(1)}%)</span>
                      <span>- {formatCurrency(discountValue)}</span>
                    </div>
                  )}
                  <div className="pdv-total-grand">
                    <span>TOTAL A PAGAR</span>
                    <strong className="mono">{formatCurrency(totalSale)}</strong>
                  </div>
                </div>

                {/* Botões Finais */}
                <div className="pdv-finish-actions">
                  <button
                    type="button"
                    className="btn btn-outline"
                    disabled={cart.length === 0}
                    onClick={clearCurrentSale}
                    title="Limpar venda atual"
                  >
                    <FaTrash /> Limpar
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary pdv-finish-btn"
                    disabled={cart.length === 0}
                    onClick={openPaymentModal}
                  >
                    <FaCheckCircle /> Receber / Finalizar [F12]
                  </button>
                </div>
              </div>
            </aside>
          </main>

          {/* Barra Fixa de Atalhos */}
          <footer className="pdv-shortcuts-bar mono">
            <div className="pdv-shortcut-keys">
              <span><kbd>F2</kbd> Buscar / Bipar</span>
              <span><kbd>F4</kbd> +1 Último Item</span>
              <span><kbd>F6</kbd> Cliente / CPF</span>
              <span><kbd>F8</kbd> Desconto</span>
              <span><kbd>F9</kbd> Estoque/Consulta</span>
              <span><kbd>F12</kbd> Finalizar Venda</span>
              <span><kbd>ESC</kbd> Fechar Modal</span>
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
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => printPdvReceipt(lastCompletedSale)}
              >
                <FaPrint /> Imprimir Cupom 80mm
              </button>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  setLastCompletedSale(null)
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
              <h2>Identificar Cliente / CPF na Nota</h2>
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
                <FaUserPlus /> Cadastro Rápido
              </button>
            </div>

            {customerTab === 'BUSCAR' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="form-field" style={{ marginBottom: 0 }}>
                  <label>Buscar cliente cadastrado (CPF, nome, telefone ou e-mail)</label>
                  <input
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder="Digite CPF ou nome..."
                    autoFocus
                  />
                </div>
                <div style={{ maxHeight: 220, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {customerResults.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className="pdv-pay-row"
                      style={{ cursor: 'pointer', textAlign: 'left', color: 'inherit' }}
                      onClick={() => {
                        setSelectedCustomer(c)
                        setCpfAvulso(c.cpf || '')
                        setCustomerModalOpen(false)
                        toast.success(`Cliente ${c.nome} vinculado!`)
                      }}
                    >
                      <div>
                        <strong style={{ display: 'block', fontSize: '0.86rem' }}>{c.nome}</strong>
                        <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--gray)' }}>
                          CPF: {c.cpf || '—'} · Tel: {c.telefone || '—'}
                        </span>
                      </div>
                      <span className="mono" style={{ color: 'var(--red)', fontSize: '0.72rem' }}>Selecionar</span>
                    </button>
                  ))}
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
                        placeholder="000.000.000-00"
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
                <div className="form-field" style={{ marginBottom: 0 }}>
                  <label>Nome Completo *</label>
                  <input
                    required
                    value={newCustomer.nome}
                    onChange={(e) => setNewCustomer((p) => ({ ...p, nome: e.target.value }))}
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div className="form-field" style={{ marginBottom: 0 }}>
                    <label>CPF *</label>
                    <input
                      required
                      className="mono"
                      placeholder="Somente números"
                      value={newCustomer.cpf}
                      onChange={(e) => setNewCustomer((p) => ({ ...p, cpf: e.target.value }))}
                    />
                  </div>
                  <div className="form-field" style={{ marginBottom: 0 }}>
                    <label>WhatsApp / Telefone</label>
                    <input
                      className="mono"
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
                    placeholder="Se vazio, gera e-mail técnico do balcão"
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
                <input
                  required
                  value={movForm.motivo}
                  onChange={(e) => setMovForm((p) => ({ ...p, motivo: e.target.value }))}
                  placeholder="Ex: Retirada para depósito bancário / Reforço de troco"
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
                <input
                  required
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Ex: Cliente desistiu / Lançamento duplicado"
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
                <input
                  required
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                  placeholder="Ex: Peça incompatível com modelo do veículo"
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

      {/* ==================== MODAL FECHAMENTO DE CAIXA ==================== */}
      {closeModalOpen && sessao && (
        <div className="admin-modal-backdrop" onClick={() => !closingCaixa && setCloseModalOpen(false)}>
          <div className="admin-modal panel" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h2>Fechamento de Caixa #{sessao.id}</h2>
              <button type="button" className="admin-modal-close" onClick={() => setCloseModalOpen(false)}>
                <FaTimes />
              </button>
            </div>
            <form onSubmit={handleFecharCaixa} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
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

              <div className="form-field" style={{ marginBottom: 0 }}>
                <label>Valor conferido em dinheiro na gaveta (R$) *</label>
                <input
                  required
                  type="number"
                  step="0.01"
                  min="0"
                  className="mono"
                  value={saldoConferido}
                  onChange={(e) => setSaldoConferido(e.target.value)}
                />
              </div>

              {saldoConferido !== '' && (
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
                <button type="submit" className="btn btn-primary" disabled={closingCaixa}>
                  <FaLock /> {closingCaixa ? 'Fechando...' : 'Fechar Caixa e Imprimir Resumo'}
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

            <div className="admin-toolbar panel" style={{ marginBottom: 14 }}>
              <input
                className="admin-search-input"
                placeholder="Buscar por peça, fabricante, SKU, código de barras, NCM ou carro (ex: Civic, Onix)..."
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
            </div>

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
                <input
                  required
                  value={adjustForm.motivo}
                  onChange={(e) => setAdjustForm((p) => ({ ...p, motivo: e.target.value }))}
                  placeholder="Ex: Chegada de mercadoria NF 4512 / Inventário"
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
    </div>
  )
}
