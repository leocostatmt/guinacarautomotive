import { useState, useEffect, useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  FaTags,
  FaTicketAlt,
  FaPlus,
  FaEdit,
  FaTrash,
  FaTimes,
  FaToggleOn,
  FaToggleOff,
  FaCopy,
  FaMagic,
  FaSearch,
  FaCheckSquare,
  FaRegSquare,
  FaFire,
  FaPercent,
  FaCrown,
  FaEnvelope,
  FaPaperPlane,
  FaEye,
} from 'react-icons/fa'
import AdminLayout from '../../components/AdminLayout'
import AdminExportButtons from '../../components/AdminExportButtons'
import { AnimatedSwitchPanel } from '../../components/MotionPrimitives'
import { adminFetch } from '../../services/adminApi'
import { formatCurrency } from '../../utils/formatCurrency'

const BADGE_PRESETS = [
  'CLUBE GUINACAR',
  'OFERTA DO DIA',
  'SUPER OFERTA',
  'QUEIMA DE ESTOQUE',
  'RELÂMPAGO',
  'DESTAQUE',
  'OFERTA',
]

const EMPTY_PROMO = {
  nome: '',
  badge: 'OFERTA DO DIA',
  tipoDesconto: 'PERCENTUAL',
  valorDesconto: '',
  dataInicio: '',
  dataFim: '',
  ativa: true,
  exclusivaClube: false,
  mensagemEmail: '',
  enviarEmailAoSalvar: false,
  produtoIds: [],
}

const EMPTY_COUPON = {
  codigo: '',
  descricao: '',
  tipoDesconto: 'PERCENTUAL',
  valorDesconto: '',
  valorMinimoPedido: '',
  descontoMaximo: '',
  limiteUso: '',
  dataInicio: '',
  dataFim: '',
  ativo: true,
  exclusivoClube: false,
}

function toDatetimeLocal(iso) {
  if (!iso) return ''
  return String(iso).slice(0, 16)
}

function fromDatetimeLocal(val) {
  if (!val || !val.trim()) return null
  return val.length === 16 ? `${val}:00` : val
}

function formatDateBr(iso) {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function calcPreviewPrice(basePrice, tipo, valor) {
  const base = Number(basePrice) || 0
  const val = Number(valor) || 0
  if (base <= 0 || val <= 0) return { finalPrice: base, pct: 0 }
  let disc = tipo === 'PERCENTUAL' ? (base * val) / 100 : val
  let finalPrice = Math.max(0.01, Math.round((base - disc) * 100) / 100)
  if (finalPrice >= base) return { finalPrice: base, pct: 0 }
  const pct = Math.min(99, Math.max(1, Math.round(((base - finalPrice) / base) * 100)))
  return { finalPrice, pct }
}

function getStatusBadgeClass(status) {
  switch (status) {
    case 'ATIVA':
    case 'ATIVO':
      return 'admin-badge-green'
    case 'AGENDADA':
    case 'AGENDADO':
      return 'admin-badge-blue'
    case 'EXPIRADA':
    case 'EXPIRADO':
    case 'ESGOTADO':
      return 'admin-badge-amber'
    default:
      return 'admin-badge-red'
  }
}

export default function AdminPromotions() {
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = (searchParams.get('tab') || '').toUpperCase()
  const clubeParam = searchParams.get('clube') === '1'
  const acaoParam = (searchParams.get('acao') || '').toUpperCase()

  const [activeTab, setActiveTabState] = useState(() => (tabParam === 'CUPONS' ? 'CUPONS' : 'PROMOCOES'))
  const [somenteClube, setSomenteClubeState] = useState(() => clubeParam)
  const [promocoes, setPromocoes] = useState([])
  const [cupons, setCupons] = useState([])
  const [allProducts, setAllProducts] = useState([])
  const [clubeResumo, setClubeResumo] = useState({ totalClientesClube: 0, totalPromocoesClube: 0, smtpConfigurado: false })
  const [loading, setLoading] = useState(true)

  // Modal Prévia / Envio de E-mail Clube GuinaCar
  const [emailPreviewModal, setEmailPreviewModal] = useState(null)
  const [loadingEmailPreview, setLoadingEmailPreview] = useState(false)
  const [sendingEmailId, setSendingEmailId] = useState(null)

  // Modal Promoção
  const [promoModalOpen, setPromoModalOpen] = useState(false)
  const [editingPromoId, setEditingPromoId] = useState(null)
  const [promoForm, setPromoForm] = useState(EMPTY_PROMO)
  const [productSearch, setProductSearch] = useState('')
  const [savingPromo, setSavingPromo] = useState(false)

  // Modal Cupom
  const [couponModalOpen, setCouponModalOpen] = useState(false)
  const [editingCouponId, setEditingCouponId] = useState(null)
  const [couponForm, setCouponForm] = useState(EMPTY_COUPON)
  const [savingCoupon, setSavingCoupon] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [promosData, cuponsData, productsPage, resumoClubeData] = await Promise.all([
        adminFetch('/api/admin/promocoes'),
        adminFetch('/api/admin/cupons'),
        adminFetch('/api/admin/produtos', { params: { page: 0, size: 100 } }),
        adminFetch('/api/admin/promocoes/clube/resumo').catch(() => ({ totalClientesClube: 0, totalPromocoesClube: 0, smtpConfigurado: false })),
      ])
      setPromocoes(Array.isArray(promosData) ? promosData : [])
      setCupons(Array.isArray(cuponsData) ? cuponsData : [])
      setAllProducts(productsPage?.content || [])
      if (resumoClubeData) setClubeResumo(resumoClubeData)
    } catch (err) {
      toast.error(err.message || 'Erro ao carregar promoções e cupons')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  // KPIs
  const kpis = useMemo(() => {
    const promosAtivas = promocoes.filter((p) => p.statusVigencia === 'ATIVA')
    const uniquePromoProducts = new Set()
    promosAtivas.forEach((p) => (p.produtos || []).forEach((prod) => uniquePromoProducts.add(prod.id)))
    const cuponsAtivos = cupons.filter((c) => c.statusVigencia === 'ATIVO').length
    const totalUsosCupons = cupons.reduce((acc, c) => acc + (Number(c.usosAtuais) || 0), 0)
    return {
      promosAtivas: promosAtivas.length,
      produtosEmOferta: uniquePromoProducts.size,
      cuponsAtivos,
      totalUsosCupons,
    }
  }, [promocoes, cupons])

  // Produtos filtrados no picker do modal de promoção
  const filteredPickerProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase()
    if (!q) return allProducts
    return allProducts.filter(
      (p) =>
        p.name?.toLowerCase().includes(q) ||
        p.manufacturer?.toLowerCase().includes(q) ||
        p.category?.name?.toLowerCase().includes(q) ||
        p.slug?.toLowerCase().includes(q)
    )
  }, [allProducts, productSearch])

  // ---- Handlers Promoções ----
  const openCreatePromo = (clubeDefault = false) => {
    setEditingPromoId(null)
    setPromoForm({
      ...EMPTY_PROMO,
      exclusivaClube: Boolean(clubeDefault),
      badge: clubeDefault ? 'CLUBE GUINACAR' : 'OFERTA DO DIA',
      enviarEmailAoSalvar: Boolean(clubeDefault),
    })
    setProductSearch('')
    setPromoModalOpen(true)
  }

  const openEditPromo = (promo) => {
    setEditingPromoId(promo.id)
    setPromoForm({
      nome: promo.nome || '',
      badge: promo.badge || 'OFERTA',
      tipoDesconto: promo.tipoDesconto || 'PERCENTUAL',
      valorDesconto: String(promo.valorDesconto ?? ''),
      dataInicio: toDatetimeLocal(promo.dataInicio),
      dataFim: toDatetimeLocal(promo.dataFim),
      ativa: Boolean(promo.ativa),
      exclusivaClube: Boolean(promo.exclusivaClube),
      mensagemEmail: promo.mensagemEmail || '',
      enviarEmailAoSalvar: false,
      produtoIds: (promo.produtos || []).map((p) => p.id),
    })
    setProductSearch('')
    setPromoModalOpen(true)
  }

  const handleOpenEmailPreview = async (promo) => {
    setLoadingEmailPreview(true)
    setEmailPreviewModal({ promo, data: null })
    try {
      const data = await adminFetch(`/api/admin/promocoes/${promo.id}/preview-email`)
      setEmailPreviewModal({ promo, data })
    } catch (err) {
      toast.error(err.message || 'Erro ao gerar prévia do e-mail')
      setEmailPreviewModal(null)
    } finally {
      setLoadingEmailPreview(false)
    }
  }

  const handleSendPromoEmail = async (promo) => {
    const qtd = clubeResumo.totalClientesClube || 0
    if (
      !window.confirm(
        `Enviar e-mail promocional da campanha "${promo.nome}" para ${qtd} cliente(s) cadastrado(s) no Clube GuinaCar?`
      )
    ) {
      return
    }
    setSendingEmailId(promo.id)
    try {
      const res = await adminFetch(`/api/admin/promocoes/${promo.id}/enviar-email`, { method: 'POST' })
      if (res?.enviado) {
        toast.success(res.mensagem || 'E-mails enviados aos clientes Clube GuinaCar!')
        setEmailPreviewModal(null)
        loadData()
      } else {
        toast(res?.mensagem || 'SMTP ainda não configurado no servidor.', { icon: '⚠️', duration: 6000 })
      }
    } catch (err) {
      toast.error(err.message || 'Erro ao disparar e-mails promocionais')
    } finally {
      setSendingEmailId(null)
    }
  }

  const toggleProductSelection = (prodId) => {
    setPromoForm((prev) => {
      const exists = prev.produtoIds.includes(prodId)
      return {
        ...prev,
        produtoIds: exists
          ? prev.produtoIds.filter((id) => id !== prodId)
          : [...prev.produtoIds, prodId],
      }
    })
  }

  const selectAllVisibleProducts = () => {
    const visibleIds = filteredPickerProducts.map((p) => p.id)
    setPromoForm((prev) => ({
      ...prev,
      produtoIds: Array.from(new Set([...prev.produtoIds, ...visibleIds])),
    }))
  }

  const clearSelectedProducts = () => {
    setPromoForm((prev) => ({ ...prev, produtoIds: [] }))
  }

  const handleSavePromo = async (e) => {
    e.preventDefault()
    if (!promoForm.nome.trim() || !promoForm.valorDesconto) {
      toast.error('Informe o nome e o valor do desconto da promoção.')
      return
    }
    if (promoForm.produtoIds.length === 0) {
      toast.error('Selecione ao menos um produto para aplicar a promoção.')
      return
    }
    setSavingPromo(true)
    try {
      const payload = {
        nome: promoForm.nome.trim(),
        badge: promoForm.badge.trim().toUpperCase() || (promoForm.exclusivaClube ? 'CLUBE GUINACAR' : 'OFERTA'),
        tipoDesconto: promoForm.tipoDesconto,
        valorDesconto: Number(promoForm.valorDesconto),
        dataInicio: fromDatetimeLocal(promoForm.dataInicio),
        dataFim: fromDatetimeLocal(promoForm.dataFim),
        ativa: Boolean(promoForm.ativa),
        exclusivaClube: Boolean(promoForm.exclusivaClube),
        mensagemEmail: promoForm.mensagemEmail?.trim() || null,
        enviarEmailAoSalvar: Boolean(promoForm.enviarEmailAoSalvar),
        produtoIds: promoForm.produtoIds,
      }
      if (editingPromoId) {
        await adminFetch(`/api/admin/promocoes/${editingPromoId}`, { method: 'PUT', body: payload })
        toast.success(
          promoForm.enviarEmailAoSalvar
            ? 'Promoção atualizada e disparo ao Clube GuinaCar processado!'
            : 'Promoção atualizada com sucesso!'
        )
      } else {
        await adminFetch('/api/admin/promocoes', { method: 'POST', body: payload })
        toast.success(
          promoForm.enviarEmailAoSalvar
            ? 'Promoção Clube GuinaCar criada e e-mail disparado!'
            : 'Promoção criada e aplicada aos produtos!'
        )
      }
      setPromoModalOpen(false)
      loadData()
    } catch (err) {
      toast.error(err.message || 'Erro ao salvar promoção')
    } finally {
      setSavingPromo(false)
    }
  }

  const handleTogglePromo = async (promo) => {
    try {
      await adminFetch(`/api/admin/promocoes/${promo.id}/status`, {
        method: 'PATCH',
        body: { ativa: !promo.ativa },
      })
      toast.success(promo.ativa ? 'Promoção pausada.' : 'Promoção ativada!')
      loadData()
    } catch (err) {
      toast.error(err.message || 'Erro ao alterar status da promoção')
    }
  }

  const handleDeletePromo = async (promo) => {
    if (!window.confirm(`Deseja excluir a promoção "${promo.nome}"?`)) return
    try {
      await adminFetch(`/api/admin/promocoes/${promo.id}`, { method: 'DELETE' })
      toast.success('Promoção excluída.')
      loadData()
    } catch (err) {
      toast.error(err.message || 'Erro ao excluir promoção')
    }
  }

  // ---- Handlers Cupons ----
  const openCreateCoupon = () => {
    setEditingCouponId(null)
    setCouponForm(EMPTY_COUPON)
    setCouponModalOpen(true)
  }

  const openEditCoupon = (cupom) => {
    setEditingCouponId(cupom.id)
    setCouponForm({
      codigo: cupom.codigo || '',
      descricao: cupom.descricao || '',
      tipoDesconto: cupom.tipoDesconto || 'PERCENTUAL',
      valorDesconto: String(cupom.valorDesconto ?? ''),
      valorMinimoPedido:
        cupom.valorMinimoPedido && Number(cupom.valorMinimoPedido) > 0
          ? String(cupom.valorMinimoPedido)
          : '',
      descontoMaximo:
        cupom.descontoMaximo && Number(cupom.descontoMaximo) > 0
          ? String(cupom.descontoMaximo)
          : '',
      limiteUso: cupom.limiteUso ? String(cupom.limiteUso) : '',
      dataInicio: toDatetimeLocal(cupom.dataInicio),
      dataFim: toDatetimeLocal(cupom.dataFim),
      ativo: Boolean(cupom.ativo),
      exclusivoClube: Boolean(cupom.exclusivoClube),
    })
    setCouponModalOpen(true)
  }

  useEffect(() => {
    if (!acaoParam) return
    if (acaoParam === 'NOVA_PROMO') {
      setActiveTabState('PROMOCOES')
      openCreatePromo(false)
    } else if (acaoParam === 'NOVO_CUPOM') {
      setActiveTabState('CUPONS')
      openCreateCoupon()
    }
    const next = new URLSearchParams(searchParams)
    next.delete('acao')
    setSearchParams(next, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [acaoParam])

  const handleGenerateCode = () => {
    const prefixes = ['GUINA', 'MOTOR', 'TURBO', 'PISTA', 'AUTO']
    const prefix = prefixes[Math.floor(Math.random() * prefixes.length)]
    const suffix = Math.random().toString(36).substring(2, 6).toUpperCase()
    setCouponForm((prev) => ({ ...prev, codigo: `${prefix}${suffix}` }))
  }

  const handleCopyCoupon = (codigo) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(codigo)
      toast.success(`Cupom ${codigo} copiado!`)
    }
  }

  const handleSaveCoupon = async (e) => {
    e.preventDefault()
    if (!couponForm.codigo.trim() || !couponForm.valorDesconto) {
      toast.error('Informe o código e o valor do desconto do cupom.')
      return
    }
    setSavingCoupon(true)
    try {
      const payload = {
        codigo: couponForm.codigo.trim().toUpperCase().replace(/\s+/g, ''),
        descricao: couponForm.descricao.trim() || null,
        tipoDesconto: couponForm.tipoDesconto,
        valorDesconto: Number(couponForm.valorDesconto),
        valorMinimoPedido: couponForm.valorMinimoPedido
          ? Number(couponForm.valorMinimoPedido)
          : 0,
        descontoMaximo:
          couponForm.tipoDesconto === 'PERCENTUAL' && couponForm.descontoMaximo
            ? Number(couponForm.descontoMaximo)
            : null,
        limiteUso: couponForm.limiteUso ? Number(couponForm.limiteUso) : null,
        dataInicio: fromDatetimeLocal(couponForm.dataInicio),
        dataFim: fromDatetimeLocal(couponForm.dataFim),
        ativo: Boolean(couponForm.ativo),
        exclusivoClube: Boolean(couponForm.exclusivoClube),
      }
      if (editingCouponId) {
        await adminFetch(`/api/admin/cupons/${editingCouponId}`, { method: 'PUT', body: payload })
        toast.success('Cupom atualizado com sucesso!')
      } else {
        await adminFetch('/api/admin/cupons', { method: 'POST', body: payload })
        toast.success(`Cupom ${payload.codigo} criado!`)
      }
      setCouponModalOpen(false)
      loadData()
    } catch (err) {
      toast.error(err.message || 'Erro ao salvar cupom')
    } finally {
      setSavingCoupon(false)
    }
  }

  const handleToggleCoupon = async (cupom) => {
    try {
      await adminFetch(`/api/admin/cupons/${cupom.id}/status`, {
        method: 'PATCH',
        body: { ativo: !cupom.ativo },
      })
      toast.success(cupom.ativo ? `Cupom ${cupom.codigo} pausado.` : `Cupom ${cupom.codigo} habilitado!`)
      loadData()
    } catch (err) {
      toast.error(err.message || 'Erro ao alterar status do cupom')
    }
  }

  const setActiveTab = (nextTab) => {
    setActiveTabState(nextTab)
    const next = new URLSearchParams()
    next.set('tab', nextTab)
    if (nextTab === 'PROMOCOES' && somenteClube) next.set('clube', '1')
    setSearchParams(next, { replace: true })
  }

  const setSomenteClube = (flag) => {
    setSomenteClubeState(flag)
    const next = new URLSearchParams()
    next.set('tab', 'PROMOCOES')
    if (flag) next.set('clube', '1')
    setSearchParams(next, { replace: true })
  }

  useEffect(() => {
    if (tabParam === 'CUPONS' || tabParam === 'PROMOCOES') {
      setActiveTabState(tabParam)
    }
    setSomenteClubeState(clubeParam)
  }, [tabParam, clubeParam])

  const promocoesExibidas = useMemo(
    () => (somenteClube ? promocoes.filter((p) => Boolean(p.exclusivaClube)) : promocoes),
    [promocoes, somenteClube]
  )

  const handleDeleteCoupon = async (cupom) => {
    if (!window.confirm(`Deseja excluir o cupom "${cupom.codigo}"?`)) return
    try {
      await adminFetch(`/api/admin/cupons/${cupom.id}`, { method: 'DELETE' })
      toast.success('Cupom excluído.')
      loadData()
    } catch (err) {
      toast.error(err.message || 'Erro ao excluir cupom')
    }
  }

  return (
    <AdminLayout
      eyebrow="Marketing & Conversão"
      title="Promoções & Cupons"
      subtitle="Crie campanhas de desconto na vitrine, ofertas exclusivas para Clientes Clube GuinaCar com disparo por e-mail e cupons promocionais."
      actions={
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <AdminExportButtons modulo={activeTab === 'CUPONS' ? 'cupons' : 'promocoes'} />
          {activeTab === 'PROMOCOES' ? (
            <>
              <button
                type="button"
                className="btn btn-outline"
                style={{ borderColor: '#f59e0b', color: '#fcd34d' }}
                onClick={() => openCreatePromo(true)}
              >
                <FaCrown /> Promoção Clube GuinaCar
              </button>
              <button type="button" className="btn btn-primary" onClick={() => openCreatePromo(false)}>
                <FaPlus /> Nova Promoção
              </button>
            </>
          ) : (
            <button type="button" className="btn btn-primary" onClick={openCreateCoupon}>
              <FaPlus /> Novo Cupom
            </button>
          )}
        </div>
      }
    >
      {/* Banner Clube GuinaCar — Disparo de Ofertas por E-mail */}
      <div
        className="panel"
        style={{
          padding: '14px 18px',
          marginBottom: 16,
          border: '1px solid rgba(245, 158, 11, 0.42)',
          background: 'linear-gradient(90deg, rgba(245, 158, 11, 0.12) 0%, rgba(18, 18, 22, 0.96) 65%)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 8,
              background: 'rgba(245, 158, 11, 0.18)',
              border: '1px solid rgba(245, 158, 11, 0.45)',
              color: '#fcd34d',
              display: 'grid',
              placeItems: 'center',
              fontSize: '1.15rem',
              flexShrink: 0,
            }}
          >
            <FaCrown />
          </div>
          <div>
            <strong style={{ color: '#fef3c7', fontSize: '0.94rem' }}>
              Clube GuinaCar · Clientes Cadastrados ({clubeResumo.totalClientesClube} ativo(s))
            </strong>
            <div className="mono" style={{ fontSize: '0.74rem', color: 'var(--gray)', marginTop: 2 }}>
              {clubeResumo.totalPromocoesClube} campanha(s) exclusiva(s) do clube ·{' '}
              {clubeResumo.smtpConfigurado ? (
                <span style={{ color: '#4ade80' }}>● E-mail SMTP ativo (pronto para disparar ofertas)</span>
              ) : (
                <span style={{ color: '#fbbf24' }}>
                  ● SMTP não configurado (configure MAIL_USERNAME e MAIL_PASSWORD no backend para envio real)
                </span>
              )}
            </div>
          </div>
        </div>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          style={{ borderColor: '#f59e0b', color: '#fcd34d' }}
          onClick={() => openCreatePromo(true)}
        >
          <FaEnvelope /> Criar Oferta Clube + E-mail
        </button>
      </div>
      {/* KPIs de Marketing */}
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card panel">
          <div className="admin-kpi-top">
            <span className="admin-kpi-label">Promoções Ativas</span>
            <span className="admin-kpi-icon">
              <FaFire />
            </span>
          </div>
          <strong className="admin-kpi-value">{kpis.promosAtivas}</strong>
          <span className="admin-kpi-foot">{promocoes.length} campanha(s) cadastrada(s)</span>
        </div>

        <div className="admin-kpi-card panel">
          <div className="admin-kpi-top">
            <span className="admin-kpi-label">Produtos em Oferta</span>
            <span className="admin-kpi-icon is-amber">
              <FaPercent />
            </span>
          </div>
          <strong className="admin-kpi-value">{kpis.produtosEmOferta}</strong>
          <span className="admin-kpi-foot">Com preço riscado na vitrine</span>
        </div>

        <div className="admin-kpi-card panel">
          <div className="admin-kpi-top">
            <span className="admin-kpi-label">Cupons Habilitados</span>
            <span className="admin-kpi-icon is-green">
              <FaTicketAlt />
            </span>
          </div>
          <strong className="admin-kpi-value">{kpis.cuponsAtivos}</strong>
          <span className="admin-kpi-foot">{cupons.length} cupom(ns) no sistema</span>
        </div>

        <div className="admin-kpi-card panel">
          <div className="admin-kpi-top">
            <span className="admin-kpi-label">Resgates de Cupons</span>
            <span className="admin-kpi-icon is-blue">
              <FaTags />
            </span>
          </div>
          <strong className="admin-kpi-value">{kpis.totalUsosCupons}</strong>
          <span className="admin-kpi-foot">Pedidos fechados com cupom</span>
        </div>
      </div>

      {/* Abas Principais */}
      <div className="promo-page-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          className={`promo-page-tab ${activeTab === 'PROMOCOES' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('PROMOCOES')}
        >
          <FaTags /> Promoções em Produtos
          <span className="product-tab-count mono">{promocoes.length}</span>
        </button>

        <button
          type="button"
          role="tab"
          className={`promo-page-tab ${activeTab === 'CUPONS' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('CUPONS')}
        >
          <FaTicketAlt /> Cupons de Desconto
          <span className="product-tab-count mono">{cupons.length}</span>
        </button>
      </div>

      {/* ABA 1: PROMOÇÕES EM PRODUTOS */}
      <AnimatedSwitchPanel activeKey={`${activeTab}-${somenteClube ? 'CLUBE' : 'ALL'}`}>
      {activeTab === 'PROMOCOES' && (
        <div className="admin-card panel">
          <div className="admin-card-head" style={{ flexWrap: 'wrap', gap: 10 }}>
            <h2>
              <FaTags /> {somenteClube ? 'Ofertas Exclusivas · Clube GuinaCar' : 'Campanhas de Desconto em Anúncios'}
            </h2>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`admin-icon-btn ${!somenteClube ? 'is-primary' : ''}`}
                onClick={() => setSomenteClube(false)}
              >
                Todas ({promocoes.length})
              </button>
              <button
                type="button"
                className={`admin-icon-btn ${somenteClube ? 'is-primary' : ''}`}
                onClick={() => setSomenteClube(true)}
                style={somenteClube ? undefined : { borderColor: 'rgba(245, 158, 11, 0.45)', color: '#fcd34d' }}
              >
                <FaCrown /> Clube GuinaCar ({promocoes.filter((p) => p.exclusivaClube).length})
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => openCreatePromo(somenteClube)}>
                <FaPlus /> Criar Campanha
              </button>
            </div>
          </div>

          {loading ? (
            <div className="skeleton" style={{ height: 220 }} />
          ) : promocoesExibidas.length === 0 ? (
            <div className="promo-empty-state">
              <FaTags />
              <h3>{somenteClube ? 'Nenhuma oferta do Clube GuinaCar ainda' : 'Nenhuma promoção cadastrada ainda'}</h3>
              <p>
                {somenteClube
                  ? 'Crie campanhas exclusivas para clientes cadastrados no Clube GuinaCar com disparo de ofertas por e-mail.'
                  : 'Crie campanhas estilo Mercado Livre (ex: OFERTA DO DIA com 15% OFF) e selecione exatamente quais produtos terão preço riscado na loja.'}
              </p>
              <button type="button" className="btn btn-primary" onClick={() => openCreatePromo(somenteClube)}>
                <FaPlus /> {somenteClube ? 'Criar Oferta Clube GuinaCar' : 'Cadastrar Primeira Promoção'}
              </button>
            </div>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Campanha / Selo</th>
                    <th>Público / E-mail</th>
                    <th>Desconto</th>
                    <th>Produtos</th>
                    <th>Vigência</th>
                    <th>Status</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {promocoesExibidas.map((promo) => {
                    const ini = formatDateBr(promo.dataInicio)
                    const fim = formatDateBr(promo.dataFim)
                    return (
                      <tr key={promo.id}>
                        <td>
                          <div className="promo-name-cell">
                            <strong>{promo.nome}</strong>
                            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                              <span className="promo-tag-pill mono">{promo.badge || 'OFERTA'}</span>
                              {promo.exclusivaClube && (
                                <span
                                  className="mono"
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 4,
                                    padding: '2px 7px',
                                    borderRadius: 4,
                                    fontSize: '0.66rem',
                                    fontWeight: 700,
                                    background: 'rgba(245, 158, 11, 0.16)',
                                    border: '1px solid rgba(245, 158, 11, 0.5)',
                                    color: '#fcd34d',
                                  }}
                                >
                                  <FaCrown size={9} /> CLUBE GUINACAR
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td>
                          <div className="admin-subtext mono">
                            <strong style={{ color: promo.exclusivaClube ? '#fcd34d' : '#e4e4e7' }}>
                              {promo.exclusivaClube ? 'Clientes Cadastrados' : 'Todos os visitantes'}
                            </strong>
                            {promo.emailEnviadoEm ? (
                              <div style={{ color: '#4ade80' }}>
                                ✓ E-mail: {promo.totalEmailsEnviados || 0} env. ({formatDateBr(promo.emailEnviadoEm)})
                              </div>
                            ) : (
                              <div>E-mail ainda não enviado</div>
                            )}
                          </div>
                        </td>
                        <td className="mono">
                          <strong style={{ color: '#4ade80' }}>
                            {promo.tipoDesconto === 'PERCENTUAL'
                              ? `${Number(promo.valorDesconto)}% OFF`
                              : `${formatCurrency(Number(promo.valorDesconto))} OFF`}
                          </strong>
                        </td>
                        <td>
                          <div className="promo-products-summary">
                            <span className="admin-badge admin-badge-gray">
                              {promo.produtos?.length || 0} produto(s)
                            </span>
                            {promo.produtos?.length > 0 && (
                              <span className="admin-subtext">
                                {promo.produtos
                                  .slice(0, 2)
                                  .map((p) => p.name)
                                  .join(', ')}
                                {promo.produtos.length > 2
                                  ? ` +${promo.produtos.length - 2}`
                                  : ''}
                              </span>
                            )}
                          </div>
                        </td>
                        <td>
                          <div className="admin-subtext mono">
                            {!ini && !fim ? (
                              <span>Contínua (sem prazo)</span>
                            ) : (
                              <>
                                {ini && <div>Início: {ini}</div>}
                                {fim && <div>Fim: {fim}</div>}
                              </>
                            )}
                          </div>
                        </td>
                        <td>
                          <span className={`admin-badge ${getStatusBadgeClass(promo.statusVigencia)}`}>
                            {promo.statusVigencia}
                          </span>
                        </td>
                        <td>
                          <div className="admin-row-actions">
                            <button
                              type="button"
                              className="admin-icon-btn"
                              onClick={() => handleOpenEmailPreview(promo)}
                              title="Ver prévia do e-mail promocional para o Clube GuinaCar"
                            >
                              <FaEye /> E-mail
                            </button>
                            <button
                              type="button"
                              className="admin-icon-btn is-primary"
                              disabled={sendingEmailId === promo.id}
                              onClick={() => handleSendPromoEmail(promo)}
                              title="Disparar oferta por e-mail para todos os clientes Clube GuinaCar"
                            >
                              <FaPaperPlane /> {sendingEmailId === promo.id ? '...' : 'Enviar'}
                            </button>
                            <button
                              type="button"
                              className="admin-icon-btn"
                              onClick={() => openEditPromo(promo)}
                              title="Editar promoção"
                            >
                              <FaEdit />
                            </button>
                            <button
                              type="button"
                              className="admin-icon-btn"
                              onClick={() => handleTogglePromo(promo)}
                              title={promo.ativa ? 'Pausar promoção' : 'Ativar promoção'}
                            >
                              {promo.ativa ? <FaToggleOn /> : <FaToggleOff />}
                            </button>
                            <button
                              type="button"
                              className="admin-icon-btn"
                              onClick={() => handleDeletePromo(promo)}
                              title="Excluir promoção"
                            >
                              <FaTrash />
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
      )}

      {/* ABA 2: CUPONS DE DESCONTO */}
      {activeTab === 'CUPONS' && (
        <div className="admin-card panel">
          <div className="admin-card-head">
            <h2>
              <FaTicketAlt /> Cupons de Desconto para Clientes
            </h2>
            <button type="button" className="btn btn-outline btn-sm" onClick={openCreateCoupon}>
              <FaPlus /> Criar Cupom
            </button>
          </div>

          {loading ? (
            <div className="skeleton" style={{ height: 220 }} />
          ) : cupons.length === 0 ? (
            <div className="promo-empty-state">
              <FaTicketAlt />
              <h3>Nenhum cupom cadastrado ainda</h3>
              <p>
                Habilite códigos promocionais (ex: <strong>GUINA10</strong> ou{' '}
                <strong>FREIO50</strong>) com pedido mínimo, teto de desconto e limite de resgates.
              </p>
              <button type="button" className="btn btn-primary" onClick={openCreateCoupon}>
                <FaPlus /> Cadastrar Primeiro Cupom
              </button>
            </div>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Código / Descrição</th>
                    <th>Benefício</th>
                    <th>Pedido Mínimo</th>
                    <th>Utilizações</th>
                    <th>Vigência</th>
                    <th>Status</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {cupons.map((cupom) => {
                    const ini = formatDateBr(cupom.dataInicio)
                    const fim = formatDateBr(cupom.dataFim)
                    const pctUso =
                      cupom.limiteUso > 0
                        ? Math.min(100, Math.round(((cupom.usosAtuais || 0) / cupom.limiteUso) * 100))
                        : 0
                    return (
                      <tr key={cupom.id}>
                        <td>
                          <div className="promo-name-cell">
                            <div className="coupon-code-chip-row">
                              <span className="coupon-code-chip mono">{cupom.codigo}</span>
                              {cupom.exclusivoClube && (
                                <span
                                  className="mono"
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 4,
                                    padding: '2px 6px',
                                    borderRadius: 4,
                                    fontSize: '0.64rem',
                                    fontWeight: 700,
                                    background: 'rgba(245, 158, 11, 0.16)',
                                    border: '1px solid rgba(245, 158, 11, 0.45)',
                                    color: '#fcd34d',
                                  }}
                                >
                                  <FaCrown size={9} /> CLUBE
                                </span>
                              )}
                              <button
                                type="button"
                                className="coupon-copy-btn"
                                onClick={() => handleCopyCoupon(cupom.codigo)}
                                title="Copiar código"
                              >
                                <FaCopy />
                              </button>
                            </div>
                            {cupom.descricao && (
                              <span className="admin-subtext">{cupom.descricao}</span>
                            )}
                          </div>
                        </td>
                        <td className="mono">
                          <strong style={{ color: '#4ade80' }}>
                            {cupom.tipoDesconto === 'PERCENTUAL'
                              ? `${Number(cupom.valorDesconto)}% OFF`
                              : `${formatCurrency(Number(cupom.valorDesconto))} OFF`}
                          </strong>
                          {cupom.descontoMaximo && Number(cupom.descontoMaximo) > 0 && (
                            <div className="admin-subtext">
                              Máx. {formatCurrency(Number(cupom.descontoMaximo))}
                            </div>
                          )}
                        </td>
                        <td className="mono">
                          {Number(cupom.valorMinimoPedido) > 0
                            ? formatCurrency(Number(cupom.valorMinimoPedido))
                            : 'Sem mínimo'}
                        </td>
                        <td>
                          <div className="coupon-usage-cell mono">
                            <span>
                              {cupom.usosAtuais || 0} / {cupom.limiteUso ?? '∞'}
                            </span>
                            {cupom.limiteUso > 0 && (
                              <div className="coupon-usage-track">
                                <div
                                  className="coupon-usage-fill"
                                  style={{ width: `${pctUso}%` }}
                                />
                              </div>
                            )}
                          </div>
                        </td>
                        <td>
                          <div className="admin-subtext mono">
                            {!ini && !fim ? (
                              <span>Sem expiração</span>
                            ) : (
                              <>
                                {ini && <div>Início: {ini}</div>}
                                {fim && <div>Expira: {fim}</div>}
                              </>
                            )}
                          </div>
                        </td>
                        <td>
                          <span className={`admin-badge ${getStatusBadgeClass(cupom.statusVigencia)}`}>
                            {cupom.statusVigencia}
                          </span>
                        </td>
                        <td>
                          <div className="admin-row-actions">
                            <button
                              type="button"
                              className="admin-icon-btn"
                              onClick={() => openEditCoupon(cupom)}
                              title="Editar cupom"
                            >
                              <FaEdit /> Editar
                            </button>
                            <button
                              type="button"
                              className="admin-icon-btn"
                              onClick={() => handleToggleCoupon(cupom)}
                              title={cupom.ativo ? 'Desativar cupom' : 'Habilitar cupom'}
                            >
                              {cupom.ativo ? <FaToggleOn /> : <FaToggleOff />}
                            </button>
                            <button
                              type="button"
                              className="admin-icon-btn"
                              onClick={() => handleDeleteCoupon(cupom)}
                              title="Excluir cupom"
                            >
                              <FaTrash />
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
      )}
      </AnimatedSwitchPanel>

      {/* MODAL CRIAR / EDITAR PROMOÇÃO */}
      {promoModalOpen && (
        <div className="admin-modal-backdrop" onClick={() => setPromoModalOpen(false)}>
          <div className="admin-modal admin-modal-lg panel" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h2>{editingPromoId ? 'Editar Promoção' : 'Nova Promoção em Produtos'}</h2>
              <button
                type="button"
                className="admin-modal-close"
                onClick={() => setPromoModalOpen(false)}
              >
                <FaTimes />
              </button>
            </div>

            <form onSubmit={handleSavePromo}>
              <div className="admin-form-grid">
                <div className="form-field admin-form-full">
                  <label htmlFor="promo-nome">Nome da Campanha *</label>
                  <input
                    id="promo-nome"
                    value={promoForm.nome}
                    onChange={(e) => setPromoForm((p) => ({ ...p, nome: e.target.value }))}
                    placeholder="Ex: Semana do Freio e Suspensão GuinaCar"
                    required
                  />
                </div>

                <div className="form-field admin-form-full">
                  <label htmlFor="promo-badge">Selo de Destaque na Vitrine</label>
                  <input
                    id="promo-badge"
                    className="mono"
                    style={{ textTransform: 'uppercase' }}
                    maxLength={40}
                    value={promoForm.badge}
                    onChange={(e) =>
                      setPromoForm((p) => ({ ...p, badge: e.target.value }))
                    }
                    onBlur={(e) =>
                      setPromoForm((p) => ({ ...p, badge: e.target.value.trim().toUpperCase() }))
                    }
                    placeholder="OFERTA DO DIA"
                  />
                  <div className="quick-specs-chips" style={{ marginTop: 8 }}>
                    {BADGE_PRESETS.map((b) => (
                      <button
                        key={b}
                        type="button"
                        className={`quick-spec-chip ${promoForm.badge.trim().toUpperCase() === b ? 'is-selected' : ''}`}
                        onClick={() => setPromoForm((p) => ({ ...p, badge: b }))}
                      >
                        {b}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="form-field">
                  <label htmlFor="promo-tipo">Tipo de Desconto *</label>
                  <select
                    id="promo-tipo"
                    value={promoForm.tipoDesconto}
                    onChange={(e) =>
                      setPromoForm((p) => ({ ...p, tipoDesconto: e.target.value }))
                    }
                  >
                    <option value="PERCENTUAL">Percentual (% OFF)</option>
                    <option value="VALOR_FIXO">Valor Fixo (R$ de desconto)</option>
                  </select>
                </div>

                <div className="form-field">
                  <label htmlFor="promo-valor">
                    {promoForm.tipoDesconto === 'PERCENTUAL'
                      ? 'Percentual de Desconto (%) *'
                      : 'Desconto em Reais (R$) *'}
                  </label>
                  <input
                    id="promo-valor"
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={promoForm.tipoDesconto === 'PERCENTUAL' ? '90' : undefined}
                    className="mono"
                    value={promoForm.valorDesconto}
                    onChange={(e) =>
                      setPromoForm((p) => ({ ...p, valorDesconto: e.target.value }))
                    }
                    placeholder={promoForm.tipoDesconto === 'PERCENTUAL' ? '15' : '30.00'}
                    required
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="promo-ini">Início da Vigência (opcional)</label>
                  <input
                    id="promo-ini"
                    type="datetime-local"
                    className="mono"
                    value={promoForm.dataInicio}
                    onChange={(e) => setPromoForm((p) => ({ ...p, dataInicio: e.target.value }))}
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="promo-fim">Término da Vigência (opcional)</label>
                  <input
                    id="promo-fim"
                    type="datetime-local"
                    className="mono"
                    value={promoForm.dataFim}
                    onChange={(e) => setPromoForm((p) => ({ ...p, dataFim: e.target.value }))}
                  />
                </div>

                <div className="form-field admin-form-full">
                  <div
                    style={{
                      padding: '12px 14px',
                      borderRadius: 8,
                      border: `1px solid ${promoForm.exclusivaClube ? 'rgba(245, 158, 11, 0.6)' : 'var(--line)'}`,
                      background: promoForm.exclusivaClube ? 'rgba(245, 158, 11, 0.08)' : 'var(--surface-2)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                    }}
                  >
                    <label
                      style={{
                        display: 'flex',
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 8,
                        cursor: 'pointer',
                        color: promoForm.exclusivaClube ? '#fcd34d' : 'var(--white)',
                        textTransform: 'none',
                        fontWeight: 700,
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={promoForm.exclusivaClube}
                        onChange={(e) => {
                          const checked = e.target.checked
                          setPromoForm((p) => ({
                            ...p,
                            exclusivaClube: checked,
                            badge: checked && (p.badge === 'OFERTA DO DIA' || !p.badge) ? 'CLUBE GUINACAR' : p.badge,
                          }))
                        }}
                        style={{ accentColor: '#f59e0b', width: 16, height: 16 }}
                      />
                      <FaCrown style={{ color: '#f59e0b' }} />
                      Promoção Exclusiva para Clientes Cadastrados (Cliente Clube GuinaCar)
                    </label>
                    <span className="admin-subtext" style={{ marginTop: -4 }}>
                      Visitantes verão o selo Clube GuinaCar com convite para cadastro/login; clientes cadastrados logados recebem o desconto automaticamente na vitrine, carrinho e checkout.
                    </span>

                    <div className="form-field" style={{ marginBottom: 0 }}>
                      <label htmlFor="promo-msg-email">Mensagem do E-mail Promocional (opcional)</label>
                      <textarea
                        id="promo-msg-email"
                        rows={2}
                        maxLength={1000}
                        value={promoForm.mensagemEmail}
                        onChange={(e) => setPromoForm((p) => ({ ...p, mensagemEmail: e.target.value }))}
                        placeholder="Ex: Aproveite ofertas exclusivas desta semana para clientes Clube GuinaCar com descontos especiais em freios, filtros e suspensão!"
                        style={{
                          width: '100%',
                          background: 'var(--bg)',
                          border: '1px solid var(--line)',
                          color: 'var(--white)',
                          borderRadius: 6,
                          padding: '8px 10px',
                          fontSize: '0.84rem',
                          resize: 'vertical',
                        }}
                      />
                    </div>

                    <label
                      style={{
                        display: 'flex',
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 8,
                        cursor: 'pointer',
                        color: '#93c5fd',
                        textTransform: 'none',
                        fontSize: '0.82rem',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={promoForm.enviarEmailAoSalvar}
                        onChange={(e) => setPromoForm((p) => ({ ...p, enviarEmailAoSalvar: e.target.checked }))}
                        style={{ accentColor: '#3b82f6', width: 16, height: 16 }}
                      />
                      <FaEnvelope />
                      Disparar e-mail com estas ofertas para os {clubeResumo.totalClientesClube} cliente(s) Clube GuinaCar ao salvar
                    </label>
                  </div>
                </div>

                <div className="form-field admin-form-full">
                  <label
                    style={{
                      display: 'flex',
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 8,
                      cursor: 'pointer',
                      color: 'var(--white)',
                      textTransform: 'none',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={promoForm.ativa}
                      onChange={(e) => setPromoForm((p) => ({ ...p, ativa: e.target.checked }))}
                      style={{ accentColor: 'var(--red)', width: 16, height: 16 }}
                    />
                    Campanha ativa imediatamente dentro do período de vigência
                  </label>
                </div>

                {/* Seletor Multi-Produto estilo Mercado Livre */}
                <div className="form-field admin-form-full">
                  <div className="promo-picker-header">
                    <label style={{ margin: 0 }}>
                      Produtos Participantes * ({promoForm.produtoIds.length} selecionado(s))
                    </label>
                    <div className="promo-picker-actions">
                      <button
                        type="button"
                        className="inline-link-btn"
                        onClick={selectAllVisibleProducts}
                      >
                        Selecionar visíveis
                      </button>
                      <button
                        type="button"
                        className="inline-link-btn"
                        onClick={clearSelectedProducts}
                      >
                        Limpar seleção
                      </button>
                    </div>
                  </div>

                  <div className="promo-picker-search">
                    <FaSearch />
                    <input
                      type="text"
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                      placeholder="Filtrar produtos por nome, fabricante ou categoria..."
                    />
                  </div>

                  <div className="promo-picker-list">
                    {filteredPickerProducts.length === 0 ? (
                      <p className="admin-subtext" style={{ padding: 14, textAlign: 'center' }}>
                        Nenhum produto encontrado para o filtro informado.
                      </p>
                    ) : (
                      filteredPickerProducts.map((prod) => {
                        const selected = promoForm.produtoIds.includes(prod.id)
                        const basePrice = Number(prod.originalPrice ?? prod.price)
                        const preview = calcPreviewPrice(
                          basePrice,
                          promoForm.tipoDesconto,
                          promoForm.valorDesconto
                        )
                        return (
                          <button
                            key={prod.id}
                            type="button"
                            className={`promo-picker-item ${selected ? 'is-selected' : ''}`}
                            onClick={() => toggleProductSelection(prod.id)}
                          >
                            <span className="promo-picker-check">
                              {selected ? <FaCheckSquare /> : <FaRegSquare />}
                            </span>
                            {prod.image && (
                              <img
                                src={prod.image}
                                alt={prod.name}
                                className="promo-picker-thumb"
                              />
                            )}
                            <div className="promo-picker-info">
                              <strong>{prod.name}</strong>
                              <span className="admin-subtext mono">
                                {prod.manufacturer} · {prod.category?.name || 'Peça'}
                              </span>
                            </div>
                            <div className="promo-picker-price mono">
                              {preview.pct > 0 ? (
                                <>
                                  <span className="promo-preview-old">
                                    {formatCurrency(basePrice)}
                                  </span>
                                  <span className="promo-preview-new">
                                    {formatCurrency(preview.finalPrice)}
                                    <small>-{preview.pct}%</small>
                                  </span>
                                </>
                              ) : (
                                <span>{formatCurrency(basePrice)}</span>
                              )}
                            </div>
                          </button>
                        )
                      })
                    )}
                  </div>
                </div>
              </div>

              <div className="admin-modal-footer">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setPromoModalOpen(false)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingPromo}>
                  {savingPromo
                    ? 'Salvando...'
                    : editingPromoId
                      ? 'Salvar Alterações'
                      : 'Publicar Promoção'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL CRIAR / EDITAR CUPOM */}
      {couponModalOpen && (
        <div className="admin-modal-backdrop" onClick={() => setCouponModalOpen(false)}>
          <div className="admin-modal panel" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h2>{editingCouponId ? 'Editar Cupom de Desconto' : 'Novo Cupom de Desconto'}</h2>
              <button
                type="button"
                className="admin-modal-close"
                onClick={() => setCouponModalOpen(false)}
              >
                <FaTimes />
              </button>
            </div>

            <form onSubmit={handleSaveCoupon}>
              <div className="admin-form-grid">
                <div className="form-field admin-form-full">
                  <label htmlFor="c-codigo">Código do Cupom *</label>
                  <div className="coupon-code-input-row">
                    <input
                      id="c-codigo"
                      className="mono"
                      maxLength={40}
                      value={couponForm.codigo}
                      onChange={(e) =>
                        setCouponForm((p) => ({
                          ...p,
                          codigo: e.target.value,
                        }))
                      }
                      onBlur={(e) =>
                        setCouponForm((p) => ({
                          ...p,
                          codigo: e.target.value.trim().toUpperCase().replace(/\s+/g, ''),
                        }))
                      }
                      placeholder="EX: GUINA10"
                      required
                    />
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={handleGenerateCode}
                      title="Gerar código aleatório"
                    >
                      <FaMagic /> Gerar
                    </button>
                  </div>
                </div>

                <div className="form-field admin-form-full">
                  <label htmlFor="c-desc">Descrição (opcional)</label>
                  <input
                    id="c-desc"
                    maxLength={200}
                    value={couponForm.descricao}
                    onChange={(e) => setCouponForm((p) => ({ ...p, descricao: e.target.value }))}
                    placeholder="Ex: 10% OFF para compras acima de R$ 200"
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="c-tipo">Tipo de Desconto *</label>
                  <select
                    id="c-tipo"
                    value={couponForm.tipoDesconto}
                    onChange={(e) =>
                      setCouponForm((p) => ({ ...p, tipoDesconto: e.target.value }))
                    }
                  >
                    <option value="PERCENTUAL">Percentual (% OFF)</option>
                    <option value="VALOR_FIXO">Valor Fixo (R$ OFF)</option>
                  </select>
                </div>

                <div className="form-field">
                  <label htmlFor="c-valor">
                    {couponForm.tipoDesconto === 'PERCENTUAL'
                      ? 'Desconto (%) *'
                      : 'Desconto (R$) *'}
                  </label>
                  <input
                    id="c-valor"
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={couponForm.tipoDesconto === 'PERCENTUAL' ? '90' : undefined}
                    className="mono"
                    value={couponForm.valorDesconto}
                    onChange={(e) =>
                      setCouponForm((p) => ({ ...p, valorDesconto: e.target.value }))
                    }
                    placeholder={couponForm.tipoDesconto === 'PERCENTUAL' ? '10' : '50.00'}
                    required
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="c-min">Pedido Mínimo (R$)</label>
                  <input
                    id="c-min"
                    type="number"
                    step="0.01"
                    min="0"
                    className="mono"
                    value={couponForm.valorMinimoPedido}
                    onChange={(e) =>
                      setCouponForm((p) => ({ ...p, valorMinimoPedido: e.target.value }))
                    }
                    placeholder="0.00 (sem mínimo)"
                  />
                </div>

                {couponForm.tipoDesconto === 'PERCENTUAL' ? (
                  <div className="form-field">
                    <label htmlFor="c-max">Desconto Máximo (R$)</label>
                    <input
                      id="c-max"
                      type="number"
                      step="0.01"
                      min="0.01"
                      className="mono"
                      value={couponForm.descontoMaximo}
                      onChange={(e) =>
                        setCouponForm((p) => ({ ...p, descontoMaximo: e.target.value }))
                      }
                      placeholder="Opcional (sem teto)"
                    />
                  </div>
                ) : (
                  <div className="form-field">
                    <label htmlFor="c-limite-alt">Limite de Usos</label>
                    <input
                      id="c-limite-alt"
                      type="number"
                      min="1"
                      className="mono"
                      value={couponForm.limiteUso}
                      onChange={(e) =>
                        setCouponForm((p) => ({ ...p, limiteUso: e.target.value }))
                      }
                      placeholder="Vazio = ilimitado"
                    />
                  </div>
                )}

                {couponForm.tipoDesconto === 'PERCENTUAL' && (
                  <div className="form-field admin-form-full">
                    <label htmlFor="c-limite">Limite Total de Usos (opcional)</label>
                    <input
                      id="c-limite"
                      type="number"
                      min="1"
                      className="mono"
                      value={couponForm.limiteUso}
                      onChange={(e) =>
                        setCouponForm((p) => ({ ...p, limiteUso: e.target.value }))
                      }
                      placeholder="Ex: 100 (deixe vazio para ilimitado)"
                    />
                  </div>
                )}

                <div className="form-field">
                  <label htmlFor="c-ini">Válido a partir de (opcional)</label>
                  <input
                    id="c-ini"
                    type="datetime-local"
                    className="mono"
                    value={couponForm.dataInicio}
                    onChange={(e) => setCouponForm((p) => ({ ...p, dataInicio: e.target.value }))}
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="c-fim">Expira em (opcional)</label>
                  <input
                    id="c-fim"
                    type="datetime-local"
                    className="mono"
                    value={couponForm.dataFim}
                    onChange={(e) => setCouponForm((p) => ({ ...p, dataFim: e.target.value }))}
                  />
                </div>

                <div className="form-field admin-form-full" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <label
                    style={{
                      display: 'flex',
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 8,
                      cursor: 'pointer',
                      color: '#fcd34d',
                      textTransform: 'none',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={couponForm.exclusivoClube}
                      onChange={(e) => setCouponForm((p) => ({ ...p, exclusivoClube: e.target.checked }))}
                      style={{ accentColor: '#f59e0b', width: 16, height: 16 }}
                    />
                    <FaCrown style={{ color: '#f59e0b' }} />
                    Cupom exclusivo para Clientes Clube GuinaCar (exige login no site)
                  </label>
                  <label
                    style={{
                      display: 'flex',
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 8,
                      cursor: 'pointer',
                      color: 'var(--white)',
                      textTransform: 'none',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={couponForm.ativo}
                      onChange={(e) => setCouponForm((p) => ({ ...p, ativo: e.target.checked }))}
                      style={{ accentColor: 'var(--red)', width: 16, height: 16 }}
                    />
                    Cupom habilitado para resgate no carrinho e checkout
                  </label>
                </div>
              </div>

              <div className="admin-modal-footer">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setCouponModalOpen(false)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingCoupon}>
                  {savingCoupon
                    ? 'Salvando...'
                    : editingCouponId
                      ? 'Salvar Cupom'
                      : 'Habilitar Cupom'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* MODAL PRÉVIA E DISPARO DE E-MAIL CLUBE GUINACAR */}
      {emailPreviewModal && (
        <div className="admin-modal-backdrop" onClick={() => setEmailPreviewModal(null)}>
          <div className="admin-modal admin-modal-xl panel" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <div>
                <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <FaEnvelope style={{ color: '#f59e0b' }} /> Prévia do E-mail · Clube GuinaCar
                </h2>
                {emailPreviewModal.data && (
                  <span className="admin-subtext mono">
                    Assunto: <strong style={{ color: '#fff' }}>{emailPreviewModal.data.assunto}</strong> ·{' '}
                    Destinatários: <strong style={{ color: '#4ade80' }}>{emailPreviewModal.data.totalClientesClube} cliente(s) cadastrado(s)</strong>
                  </span>
                )}
              </div>
              <button
                type="button"
                className="admin-modal-close"
                onClick={() => setEmailPreviewModal(null)}
              >
                <FaTimes />
              </button>
            </div>

            {loadingEmailPreview || !emailPreviewModal.data ? (
              <div className="skeleton" style={{ height: 420 }} />
            ) : (
              <>
                {!emailPreviewModal.data.smtpConfigurado && (
                  <div
                    className="mono"
                    style={{
                      padding: '10px 12px',
                      marginBottom: 12,
                      borderRadius: 6,
                      border: '1px solid rgba(245, 158, 11, 0.45)',
                      background: 'rgba(245, 158, 11, 0.1)',
                      color: '#fde68a',
                      fontSize: '0.76rem',
                    }}
                  >
                    Atenção: o envio real requer as variáveis de ambiente <strong>MAIL_USERNAME</strong> e{' '}
                    <strong>MAIL_PASSWORD</strong> configuradas no backend (Render). Abaixo você vê exatamente o layout HTML que será entregue aos clientes Clube GuinaCar.
                  </div>
                )}

                <iframe
                  title="Prévia do e-mail Clube GuinaCar"
                  srcDoc={emailPreviewModal.data.html}
                  style={{
                    width: '100%',
                    height: 460,
                    border: '1px solid var(--line)',
                    borderRadius: 8,
                    background: '#09090b',
                  }}
                />

                <div className="admin-modal-footer">
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => setEmailPreviewModal(null)}
                  >
                    Fechar
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={sendingEmailId === emailPreviewModal.promo.id}
                    onClick={() => handleSendPromoEmail(emailPreviewModal.promo)}
                  >
                    <FaPaperPlane />{' '}
                    {sendingEmailId === emailPreviewModal.promo.id
                      ? 'Disparando e-mails...'
                      : `Disparar E-mail para ${emailPreviewModal.data.totalClientesClube} Cliente(s)`}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
