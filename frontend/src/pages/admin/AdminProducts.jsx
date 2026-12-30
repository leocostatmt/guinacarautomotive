import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  FaPlus,
  FaEdit,
  FaTrash,
  FaTimes,
  FaToggleOn,
  FaToggleOff,
  FaExclamationTriangle,
  FaUpload,
  FaStar,
  FaCar,
  FaClipboardList,
  FaImages,
  FaBoxOpen,
  FaLink,
  FaChevronLeft,
  FaChevronRight,
  FaGripVertical,
  FaMagic,
  FaFileCode,
  FaCheckCircle,
  FaRobot,
  FaSearch,
  FaBolt,
  FaFileInvoice,
} from 'react-icons/fa'
import AdminLayout from '../../components/AdminLayout'
import AdminExportButtons from '../../components/AdminExportButtons'
import { AnimatedSwitchPanel } from '../../components/MotionPrimitives'
import { useAuth } from '../../context/AuthContext'
import { adminFetch, adminUpload, adminUploadFile } from '../../services/adminApi'
import { formatCurrency } from '../../utils/formatCurrency'
import {
  PRODUCT_REFERENCE_GALLERY,
  isReferenceImageUrl,
  buildGoogleImageSearchUrl,
} from '../../utils/productReferenceImages'

const QUICK_SPECS = [
  'Posição',
  'Lado',
  'Material',
  'Código OEM',
  'Garantia',
  'Voltagem',
  'Peso',
  'Aplicação',
]

const CURRENT_YEAR = new Date().getFullYear()
const YEAR_OPTIONS = Array.from(
  { length: CURRENT_YEAR + 1 - 1970 + 1 },
  (_, idx) => CURRENT_YEAR + 1 - idx
)

const MARGIN_PRESETS = [30, 40, 50, 60, 80, 100]
// Embalagens de atacado/distribuidor que normalmente são vendidas por unidade na autopeças (auto-convertidas p/ UN)
const AUTO_SPLIT_PACK_UNITS = new Set(['CX', 'CXA', 'FD', 'PCT', 'EMB', 'DP', 'DZ', 'SC', 'BOX', 'CT'])
const PACK_UNITS = new Set(['CX', 'CXA', 'FD', 'PCT', 'EMB', 'KIT', 'JG', 'DP', 'DZ', 'SC', 'RL', 'BOX', 'PAR', 'CT', 'BD', 'GL'])
const PACK_FACTOR_PRESETS = [2, 4, 6, 12, 24]

function detectPackFromNfeItem(nameRaw, unitRaw) {
  const unit = String(unitRaw || 'UN').trim().toUpperCase()
  const name = String(nameRaw || '').toUpperCase()
  const isPackUnit = PACK_UNITS.has(unit)
  const autoSplitByUnit = AUTO_SPLIT_PACK_UNITS.has(unit)

  // Tenta detectar quantidade na descrição (ex: "Cx 12x1L", "Cx 12x", "CX C/ 12", "C/12", "12X1L", "CAIXA 24", "12 UN")
  const patterns = [
    /(?:CX|CXA|CAIXA|FD|FARDO|PCT|PACOTE|EMB|DP|DISPLAY)\s*(?:C\/|COM|DE)?\s*(\d{1,3})\s*(?:[X×]|\b)/,
    /\bC\/\s*(\d{1,3})\s*(?:UN|PC|FR|LT|L|[X×]|\b)/,
    /\b(\d{1,3})\s*[X×]\s*\d*(?:[.,]\d+)?\s*(?:L|LT|ML|G|KG|UN|PC)?\b/,
    /\b(\d{1,3})\s*(?:UN|UNID|UNIDADES|PCS|PECAS|FRASCOS|LITROS)\b/,
  ]
  for (const regex of patterns) {
    const m = name.match(regex)
    if (m && m[1]) {
      const n = Number(m[1])
      if (Number.isFinite(n) && n >= 2 && n <= 500) {
        const shouldAutoSplit = autoSplitByUnit || /(?:CX|CXA|CAIXA|FD|FARDO|PCT|PACOTE)\s*(?:C\/|COM|DE)?\s*\d/.test(name)
        return { isPackUnit: true, autoSplit: shouldAutoSplit, suggestedFactor: n }
      }
    }
  }
  if (unit === 'DZ') return { isPackUnit: true, autoSplit: true, suggestedFactor: 12 }
  if (unit === 'PAR') return { isPackUnit: true, autoSplit: false, suggestedFactor: 2 }
  if (isPackUnit) return { isPackUnit: true, autoSplit: autoSplitByUnit, suggestedFactor: 12 }
  return { isPackUnit: false, autoSplit: false, suggestedFactor: 12 }
}

function round2(val) {
  return Math.round((Number(val) + Number.EPSILON) * 100) / 100
}

function formatCleanPercent(val) {
  const n = Number(val)
  if (!Number.isFinite(n)) return ''
  return round2(n).toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1')
}

function sanitizeMaxTwoDecimals(raw) {
  if (raw === '' || raw === null || raw === undefined) return ''
  const str = String(raw).replace(',', '.')
  if (!/^-?\d*(\.\d*)?$/.test(str)) return str
  const parts = str.split('.')
  if (parts.length === 2 && parts[1].length > 2) {
    return `${parts[0]}.${parts[1].slice(0, 2)}`
  }
  return str
}

function calcMarkupFromCostAndPrice(costRaw, priceRaw) {
  const custo = Number(costRaw)
  const venda = Number(priceRaw)
  if (!Number.isFinite(custo) || !Number.isFinite(venda) || custo <= 0 || venda <= 0) return ''
  const markup = ((venda - custo) / custo) * 100
  return formatCleanPercent(markup)
}

function calcPriceFromCostAndMarkup(costRaw, markupRaw) {
  const custo = Number(costRaw)
  const markup = Number(markupRaw)
  if (!Number.isFinite(custo) || !Number.isFinite(markup) || custo <= 0 || markup < 0 || markup > 10000) return ''
  return round2(custo * (1 + markup / 100)).toFixed(2)
}

const EMPTY_PRODUCT = {
  name: '',
  slug: '',
  manufacturer: '',
  sku: '',
  codigoBarras: '',
  ncm: '',
  cest: '',
  cfop: '5102',
  csosn: '102',
  origem: '0',
  unidadeComercial: 'UN',
  precoCusto: '',
  margemLucro: '',
  localizacaoEstoque: '',
  categoryId: '',
  fornecedorId: '',
  price: '',
  stock: 0,
  pesoKg: '1.000',
  alturaCm: 15,
  larguraCm: 20,
  comprimentoCm: 25,
  images: [],
  description: '',
  active: true,
  specs: [{ label: '', value: '' }],
  compatibilidades: [],
}

export default function AdminProducts() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  const fileInputRef = useRef(null)
  const [searchParams, setSearchParams] = useSearchParams()
  const viewParam = (searchParams.get('view') || '').toUpperCase()
  const acaoParam = (searchParams.get('acao') || '').toUpperCase()

  const [busca, setBusca] = useState('')
  const [categoriaId, setCategoriaId] = useState('')
  const [ativoFilter, setAtivoFilter] = useState(() => (viewParam === 'INATIVOS' ? 'false' : ''))
  const [estoqueBaixo, setEstoqueBaixo] = useState(() => viewParam === 'ESTOQUE_BAIXO')
  const [page, setPage] = useState(0)

  const [categories, setCategories] = useState([])
  const [suppliers, setSuppliers] = useState([])
  const [montadoras, setMontadoras] = useState([])
  const [appOptions, setAppOptions] = useState({
    motorizacoes: [],
    versoes: [],
    sistemas: [],
  })
  const [pageData, setPageData] = useState({ content: [], totalElements: 0, totalPages: 0 })
  const [loading, setLoading] = useState(true)

  const [modalOpen, setModalOpen] = useState(false)
  const [activeTab, setActiveTab] = useState('GERAL') // GERAL | FOTOS | SPECS | APLICACOES
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(EMPTY_PRODUCT)
  const [saving, setSaving] = useState(false)

  // Upload e reordenação de fotos
  const [uploading, setUploading] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [urlInput, setUrlInput] = useState('')
  const [draggingPhotoIdx, setDraggingPhotoIdx] = useState(null)
  const [dragTargetPhotoIdx, setDragTargetPhotoIdx] = useState(null)

  // Seletor Completo de Aplicações de Veículos
  const [selMontadoraId, setSelMontadoraId] = useState('')
  const [selModeloId, setSelModeloId] = useState('')
  const [selAnoInicio, setSelAnoInicio] = useState(String(Math.max(2016, CURRENT_YEAR - 6)))
  const [selAnoFim, setSelAnoFim] = useState('')
  const [selMotorizacao, setSelMotorizacao] = useState('')
  const [selVersao, setSelVersao] = useState('')
  const [selObservacoes, setSelObservacoes] = useState('')

  // Criação rápida inline (Montadora, Modelo, Motorização, Versão, Sistema)
  const [addingMontadora, setAddingMontadora] = useState(false)
  const [newMontadoraName, setNewMontadoraName] = useState('')
  const [addingModel, setAddingModel] = useState(false)
  const [newModelName, setNewModelName] = useState('')
  const [addingMotor, setAddingMotor] = useState(false)
  const [newMotorName, setNewMotorName] = useState('')
  const [addingVersao, setAddingVersao] = useState(false)
  const [newVersaoName, setNewVersaoName] = useState('')
  const [addingSistema, setAddingSistema] = useState(false)
  const [newSistemaName, setNewSistemaName] = useState('')

  // Assistente Inteligente (IA Gemini + Motor Local)
  const [aiStatus, setAiStatus] = useState({ geminiConfigurado: false, modeloIa: 'Motor Local Autopeças', descricaoModo: '' })
  const [aiQuery, setAiQuery] = useState('')
  const [aiLoading, setAiLoading] = useState(false)
  const [aiNotice, setAiNotice] = useState(null)

  // Importador de XML NF-e de Compra
  const xmlInputRef = useRef(null)
  const [nfeModalOpen, setNfeModalOpen] = useState(false)
  const [nfeMarkup, setNfeMarkup] = useState('60')
  const [nfeLoadingXml, setNfeLoadingXml] = useState(false)
  const [nfePreview, setNfePreview] = useState(null)
  const [nfeItems, setNfeItems] = useState([])
  const [nfeCriarFornecedor, setNfeCriarFornecedor] = useState(true)
  const [nfeEnriquecerNovos, setNfeEnriquecerNovos] = useState(true)
  const [nfePreencherFoto, setNfePreencherFoto] = useState(true)
  const [nfeConfirming, setNfeConfirming] = useState(false)

  // Fotos automáticas por tipo de peça (Galeria Pronta + Preenchimento em Massa)
  const [showRefGallery, setShowRefGallery] = useState(false)
  const [autoPhotoLoading, setAutoPhotoLoading] = useState(false)
  const [fillingMissingPhotos, setFillingMissingPhotos] = useState(false)

  const loadAuxData = useCallback(async () => {
    try {
      const [cats, monts, opcoes, forns, iaSt] = await Promise.all([
        adminFetch('/api/admin/categorias'),
        adminFetch('/api/admin/montadoras'),
        adminFetch('/api/admin/aplicacoes/opcoes'),
        adminFetch('/api/admin/fornecedores/resumo').catch(() => []),
        adminFetch('/api/admin/produtos/assistente-ia/status').catch(() => null),
      ])
      setCategories(Array.isArray(cats) ? cats : [])
      setMontadoras(Array.isArray(monts) ? monts : [])
      setSuppliers(Array.isArray(forns) ? forns : [])
      if (iaSt) setAiStatus(iaSt)
      if (opcoes && typeof opcoes === 'object') {
        setAppOptions({
          motorizacoes: Array.isArray(opcoes.motorizacoes) ? opcoes.motorizacoes : [],
          versoes: Array.isArray(opcoes.versoes) ? opcoes.versoes : [],
          sistemas: Array.isArray(opcoes.sistemas) ? opcoes.sistemas : [],
        })
      }
    } catch {
      // silencioso
    }
  }, [])

  useEffect(() => {
    loadAuxData()
  }, [loadAuxData])

  const loadProducts = useCallback(async () => {
    setLoading(true)
    try {
      const res = await adminFetch('/api/admin/produtos', {
        params: {
          busca,
          categoriaId,
          ativo: ativoFilter,
          estoqueBaixo: estoqueBaixo ? true : '',
          page,
          size: 12,
        },
      })
      setPageData(res || { content: [], totalElements: 0, totalPages: 0 })
    } catch (err) {
      toast.error(err.message || 'Erro ao carregar produtos')
    } finally {
      setLoading(false)
    }
  }, [busca, categoriaId, ativoFilter, estoqueBaixo, page])

  useEffect(() => {
    const t = setTimeout(loadProducts, 220)
    return () => clearTimeout(t)
  }, [loadProducts])

  const resetApplicationBuilder = () => {
    if (montadoras.length > 0) {
      setSelMontadoraId(String(montadoras[0].id))
      setSelModeloId(montadoras[0].modelos?.[0]?.id ? String(montadoras[0].modelos[0].id) : '')
    }
    setSelAnoInicio(String(Math.max(2016, CURRENT_YEAR - 6)))
    setSelAnoFim('')
    setSelMotorizacao('')
    setSelVersao('')
    setSelObservacoes('')
    setAddingMontadora(false)
    setAddingModel(false)
    setAddingMotor(false)
    setAddingVersao(false)
    setAddingSistema(false)
  }

  const openCreateModal = () => {
    setEditingId(null)
    setActiveTab('GERAL')
    setUrlInput('')
    setForm({
      ...EMPTY_PRODUCT,
      categoryId: categories[0]?.id || '',
      specs: [{ label: '', value: '' }],
      compatibilidades: [],
    })
    resetApplicationBuilder()
    setModalOpen(true)
  }

  const openEditModal = (prod) => {
    setEditingId(prod.id)
    setActiveTab('GERAL')
    setUrlInput('')
    const imgs =
      prod.images && prod.images.length > 0
        ? [...prod.images]
        : prod.image
          ? [prod.image]
          : []
    setForm({
      name: prod.name || '',
      slug: prod.slug || '',
      manufacturer: prod.manufacturer || '',
      sku: prod.sku || '',
      codigoBarras: prod.codigoBarras || '',
      ncm: prod.ncm || '',
      cest: prod.cest || '',
      cfop: prod.cfop || '5102',
      csosn: prod.csosn || '102',
      origem: prod.origem || '0',
      unidadeComercial: prod.unidadeComercial || 'UN',
      precoCusto: prod.precoCusto != null ? round2(prod.precoCusto).toFixed(2) : '',
      margemLucro: calcMarkupFromCostAndPrice(prod.precoCusto, prod.originalPrice ?? prod.price),
      localizacaoEstoque: prod.localizacaoEstoque || '',
      categoryId: prod.category?.id || '',
      fornecedorId: prod.fornecedor?.id ? String(prod.fornecedor.id) : '',
      price: (prod.originalPrice ?? prod.price) != null ? round2(prod.originalPrice ?? prod.price).toFixed(2) : '',
      stock: prod.stock ?? 0,
      pesoKg: prod.pesoKg != null ? String(prod.pesoKg) : '1.000',
      alturaCm: prod.alturaCm ?? 15,
      larguraCm: prod.larguraCm ?? 20,
      comprimentoCm: prod.comprimentoCm ?? 25,
      images: imgs,
      description: prod.description || '',
      active: Boolean(prod.active),
      specs: prod.specs?.length ? prod.specs.map((s) => ({ ...s })) : [{ label: '', value: '' }],
      compatibilidades: (prod.compatibilidades || []).map((c) => ({
        modeloId: c.modeloId,
        montadora: c.montadora,
        modelo: c.modelo,
        anoInicio: c.anoInicio,
        anoFim: c.anoFim,
        motorizacao: c.motorizacao || '',
        versao: c.versao || '',
        observacoesTecnicas: c.observacoesTecnicas || '',
      })),
    })
    resetApplicationBuilder()
    setModalOpen(true)
  }

  const handleCostChange = (rawVal) => {
    const cleanCost = sanitizeMaxTwoDecimals(rawVal)
    setForm((prev) => {
      const next = { ...prev, precoCusto: cleanCost }
      const custo = Number(cleanCost)
      if (!Number.isFinite(custo) || custo <= 0) {
        return next
      }
      const markup = Number(prev.margemLucro)
      const venda = Number(prev.price)
      if (prev.margemLucro !== '' && Number.isFinite(markup) && markup >= 0 && (!Number.isFinite(venda) || venda <= 0)) {
        next.price = calcPriceFromCostAndMarkup(custo, markup)
      } else if (Number.isFinite(venda) && venda > 0) {
        next.margemLucro = calcMarkupFromCostAndPrice(custo, venda)
      }
      return next
    })
  }

  const handlePriceChange = (rawVal) => {
    const cleanPrice = sanitizeMaxTwoDecimals(rawVal)
    setForm((prev) => {
      const next = { ...prev, price: cleanPrice }
      const custo = Number(prev.precoCusto)
      const venda = Number(cleanPrice)
      if (Number.isFinite(custo) && custo > 0 && Number.isFinite(venda) && venda > 0) {
        next.margemLucro = calcMarkupFromCostAndPrice(custo, venda)
      } else if (!cleanPrice) {
        next.margemLucro = ''
      }
      return next
    })
  }

  const handleMarginChange = (rawVal) => {
    const cleanMargin = sanitizeMaxTwoDecimals(rawVal)
    setForm((prev) => {
      const next = { ...prev, margemLucro: cleanMargin }
      const custo = Number(prev.precoCusto)
      const markup = Number(cleanMargin)
      if (Number.isFinite(custo) && custo > 0 && cleanMargin !== '' && Number.isFinite(markup) && markup >= 0) {
        next.price = calcPriceFromCostAndMarkup(custo, markup)
      }
      return next
    })
  }

  const applyMarginPreset = (pct) => {
    setForm((prev) => {
      const next = { ...prev, margemLucro: String(pct) }
      const custo = Number(prev.precoCusto)
      if (Number.isFinite(custo) && custo > 0) {
        next.price = calcPriceFromCostAndMarkup(custo, pct)
      }
      return next
    })
  }

  // ---- Fotos e Sequência ----
  const handleFilesSelected = useCallback(async (fileList) => {
    if (!fileList || fileList.length === 0) return
    setUploading(true)
    try {
      const res = await adminUpload('/api/admin/uploads/produtos', fileList)
      const uploadedUrls = res?.urls || (res?.url ? [res.url] : [])
      if (uploadedUrls.length > 0) {
        setForm((prev) => {
          // Se havia apenas foto ilustrativa automática, substitui pela foto real enviada como capa #1
          const semIlustrativas =
            prev.images.length > 0 && prev.images.every((u) => isReferenceImageUrl(u))
              ? []
              : prev.images
          return {
            ...prev,
            images: [...semIlustrativas, ...uploadedUrls.filter((u) => !semIlustrativas.includes(u))],
          }
        })
        toast.success(
          uploadedUrls.length === 1
            ? 'Foto real enviada com sucesso!'
            : `${uploadedUrls.length} fotos reais enviadas com sucesso!`
        )
      }
    } catch (err) {
      toast.error(err.message || 'Erro ao enviar foto')
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }, [])

  // Suporte a Ctrl+V (Colar imagem direto da área de transferência no cadastro de produto)
  useEffect(() => {
    if (!modalOpen) return undefined
    const onPaste = (e) => {
      const items = e.clipboardData?.items
      if (!items) return
      const imageFiles = []
      for (let i = 0; i < items.length; i += 1) {
        if (items[i].type && items[i].type.startsWith('image/')) {
          const f = items[i].getAsFile()
          if (f) imageFiles.push(f)
        }
      }
      if (imageFiles.length > 0) {
        e.preventDefault()
        setActiveTab('FOTOS')
        handleFilesSelected(imageFiles)
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [modalOpen, handleFilesSelected])

  const handleApplyAutoReferencePhoto = async () => {
    const termo = form.name.trim() || aiQuery.trim() || form.sku.trim()
    const selectedCat = categories.find((c) => String(c.id) === String(form.categoryId))
    setAutoPhotoLoading(true)
    try {
      const sug = await adminFetch('/api/admin/produtos/fotos-referencia/sugerir', {
        params: {
          termo: termo || undefined,
          ncm: form.ncm.trim() || undefined,
          categoria: selectedCat?.slug || undefined,
        },
      })
      if (sug?.url) {
        setForm((prev) => {
          const semRefAntiga = prev.images.filter((u) => !isReferenceImageUrl(u))
          return { ...prev, images: [sug.url, ...semRefAntiga] }
        })
        toast.success(`Capa automática aplicada: ${sug.label}!`)
      }
    } catch (err) {
      toast.error(err.message || 'Não foi possível sugerir a foto automática')
    } finally {
      setAutoPhotoLoading(false)
    }
  }

  const handlePickReferencePhoto = (item) => {
    setForm((prev) => {
      const semRefAntiga = prev.images.filter((u) => !isReferenceImageUrl(u))
      return { ...prev, images: [item.url, ...semRefAntiga] }
    })
    toast.success(`Capa de referência definida: ${item.label}`)
  }

  const handleFillMissingPhotosBulk = async () => {
    setFillingMissingPhotos(true)
    try {
      const res = await adminFetch('/api/admin/produtos/preencher-fotos-faltantes', { method: 'POST' })
      toast.success(res?.mensagem || 'Fotos faltantes preenchidas!')
      if (res?.atualizados > 0) loadProducts()
    } catch (err) {
      toast.error(err.message || 'Erro ao preencher fotos faltantes')
    } finally {
      setFillingMissingPhotos(false)
    }
  }

  const handleAddImageUrl = () => {
    const clean = urlInput.trim()
    if (!clean) return
    if (!/^https?:\/\//i.test(clean)) {
      toast.error('Informe uma URL válida começando com http:// ou https://')
      return
    }
    setForm((prev) => ({
      ...prev,
      images: prev.images.includes(clean) ? prev.images : [...prev.images, clean],
    }))
    setUrlInput('')
    toast.success('Imagem adicionada à galeria!')
  }

  const moveImageToPosition = (fromIdx, toIdx) => {
    setForm((prev) => {
      if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || toIdx >= prev.images.length) {
        return prev
      }
      const next = [...prev.images]
      const [moved] = next.splice(fromIdx, 1)
      next.splice(toIdx, 0, moved)
      return { ...prev, images: next }
    })
  }

  const setCoverImage = (idx) => {
    moveImageToPosition(idx, 0)
    toast.success('Foto movida para a posição 1 (Capa)!')
  }

  const removeImage = (idx) => {
    setForm((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== idx),
    }))
  }

  // ---- Especificações ----
  const handleSpecChange = (idx, field, val) => {
    setForm((prev) => ({
      ...prev,
      specs: prev.specs.map((s, i) => (i === idx ? { ...s, [field]: val } : s)),
    }))
  }

  const addSpecRow = (presetLabel = '') => {
    setForm((prev) => {
      if (presetLabel) {
        const emptyIdx = prev.specs.findIndex((s) => !s.label.trim() && !s.value.trim())
        if (emptyIdx !== -1) {
          const next = [...prev.specs]
          next[emptyIdx] = { label: presetLabel, value: '' }
          return { ...prev, specs: next }
        }
      }
      return { ...prev, specs: [...prev.specs, { label: presetLabel, value: '' }] }
    })
  }

  const removeSpecRow = (idx) => {
    setForm((prev) => {
      const next = prev.specs.filter((_, i) => i !== idx)
      return { ...prev, specs: next.length ? next : [{ label: '', value: '' }] }
    })
  }

  // ---- Aplicações de Veículos ----
  const currentMontadora = montadoras.find((m) => String(m.id) === String(selMontadoraId))
  const availableModelos = currentMontadora?.modelos || []

  const endYearOptions = useMemo(() => {
    const startYear = Number(selAnoInicio) || 1970
    return YEAR_OPTIONS.filter((y) => y >= startYear)
  }, [selAnoInicio])

  const handleMontadoraChange = (newMontId) => {
    setSelMontadoraId(newMontId)
    const found = montadoras.find((m) => String(m.id) === String(newMontId))
    setSelModeloId(found?.modelos?.[0]?.id ? String(found.modelos[0].id) : '')
  }

  const handleAnoInicioChange = (newStart) => {
    setSelAnoInicio(newStart)
    if (selAnoFim && Number(selAnoFim) < Number(newStart)) {
      setSelAnoFim('')
    }
  }

  const activeSystemsList = useMemo(() => {
    return selObservacoes
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  }, [selObservacoes])

  const toggleSystemChip = (chipValue) => {
    const exists = activeSystemsList.some((s) => s.toLowerCase() === chipValue.toLowerCase())
    const nextList = exists
      ? activeSystemsList.filter((s) => s.toLowerCase() !== chipValue.toLowerCase())
      : [...activeSystemsList, chipValue]
    setSelObservacoes(nextList.join(', '))
  }

  const handleCreateMontadora = async () => {
    if (newMontadoraName.trim().length < 2) {
      toast.error('Informe o nome da nova montadora.')
      return
    }
    try {
      const created = await adminFetch('/api/admin/montadoras', {
        method: 'POST',
        body: { nome: newMontadoraName.trim() },
      })
      toast.success(`Montadora "${created.name}" cadastrada!`)
      setNewMontadoraName('')
      setAddingMontadora(false)
      await loadAuxData()
      setSelMontadoraId(String(created.id))
      setSelModeloId('')
    } catch (err) {
      toast.error(err.message || 'Não foi possível cadastrar a montadora')
    }
  }

  const handleCreateVehicleModel = async () => {
    if (!selMontadoraId || newModelName.trim().length < 2) {
      toast.error('Selecione a montadora e informe o nome do novo modelo.')
      return
    }
    try {
      const created = await adminFetch(`/api/admin/montadoras/${selMontadoraId}/modelos`, {
        method: 'POST',
        body: { nome: newModelName.trim() },
      })
      toast.success(`Modelo "${created.nome}" cadastrado!`)
      setNewModelName('')
      setAddingModel(false)
      await loadAuxData()
      setSelModeloId(String(created.id))
    } catch (err) {
      toast.error(err.message || 'Não foi possível cadastrar o modelo')
    }
  }

  const handleCreateAppOption = async (tipo, valor, onSuccess) => {
    if (!valor || valor.trim().length < 2) {
      toast.error('Informe pelo menos 2 caracteres.')
      return
    }
    try {
      const res = await adminFetch('/api/admin/aplicacoes/opcoes', {
        method: 'POST',
        body: { tipo, valor: valor.trim() },
      })
      toast.success(`"${res.valor}" salvo no catálogo!`)
      await loadAuxData()
      onSuccess(res.valor)
    } catch (err) {
      toast.error(err.message || 'Não foi possível salvar a opção')
    }
  }

  const handleAddApplication = () => {
    if (!selModeloId) {
      toast.error('Selecione o modelo do veículo.')
      return
    }
    const anoIni = Number(selAnoInicio)
    const anoFim = selAnoFim.trim() ? Number(selAnoFim) : null
    if (!anoIni || anoIni < 1950 || anoIni > 2035) {
      toast.error('Selecione um ano inicial válido.')
      return
    }
    if (anoFim !== null && (anoFim < anoIni || anoFim > 2035)) {
      toast.error('Ano final deve ser maior ou igual ao ano inicial.')
      return
    }

    const modeloObj = availableModelos.find((m) => String(m.id) === String(selModeloId))
    if (!modeloObj || !currentMontadora) return

    const motorLimpo = selMotorizacao.trim()
    const versaoLimpa = selVersao.trim()
    const obsLimpa = selObservacoes.trim()

    const exists = form.compatibilidades.some(
      (c) =>
        Number(c.modeloId) === Number(modeloObj.id) &&
        Number(c.anoInicio) === anoIni &&
        (c.anoFim ?? null) === anoFim &&
        (c.motorizacao || '') === motorLimpo &&
        (c.versao || '') === versaoLimpa &&
        (c.observacoesTecnicas || '') === obsLimpa
    )
    if (exists) {
      toast.error('Esta aplicação exata já foi adicionada.')
      return
    }

    setForm((prev) => ({
      ...prev,
      compatibilidades: [
        ...prev.compatibilidades,
        {
          modeloId: modeloObj.id,
          montadora: currentMontadora.name,
          modelo: modeloObj.nome,
          anoInicio: anoIni,
          anoFim,
          motorizacao: motorLimpo,
          versao: versaoLimpa,
          observacoesTecnicas: obsLimpa,
        },
      ],
    }))
    toast.success(`Aplicação ${currentMontadora.name} ${modeloObj.nome} adicionada!`)
  }

  const removeApplication = (idx) => {
    setForm((prev) => ({
      ...prev,
      compatibilidades: prev.compatibilidades.filter((_, i) => i !== idx),
    }))
  }

  // ---- Salvar Produto ----
  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.name.trim() || !form.manufacturer.trim() || !form.categoryId || !form.price) {
      setActiveTab('GERAL')
      toast.error('Preencha nome, fabricante, categoria e preço na aba Dados Gerais.')
      return
    }
    setSaving(true)
    try {
      const payload = {
        name: form.name.trim(),
        slug: form.slug.trim(),
        manufacturer: form.manufacturer.trim(),
        sku: form.sku.trim() || null,
        codigoBarras: form.codigoBarras.trim() || null,
        ncm: form.ncm.trim() || null,
        cest: form.cest.trim() || null,
        cfop: form.cfop.trim() || '5102',
        csosn: form.csosn.trim() || '102',
        origem: form.origem.trim() || '0',
        unidadeComercial: form.unidadeComercial.trim() || 'UN',
        precoCusto: form.precoCusto !== '' ? round2(form.precoCusto) : null,
        localizacaoEstoque: form.localizacaoEstoque.trim() || null,
        categoryId: Number(form.categoryId),
        fornecedorId: form.fornecedorId ? Number(form.fornecedorId) : null,
        price: round2(form.price),
        stock: Number(form.stock),
        pesoKg: form.pesoKg ? Number(form.pesoKg) : 1.0,
        alturaCm: form.alturaCm ? Number(form.alturaCm) : 15,
        larguraCm: form.larguraCm ? Number(form.larguraCm) : 20,
        comprimentoCm: form.comprimentoCm ? Number(form.comprimentoCm) : 25,
        image: form.images[0] || null,
        images: form.images,
        description: form.description.trim() || null,
        active: Boolean(form.active),
        specs: form.specs.filter((s) => s.label.trim() && s.value.trim()),
        compatibilidades: form.compatibilidades.map((c) => ({
          modeloId: Number(c.modeloId),
          anoInicio: Number(c.anoInicio),
          anoFim: c.anoFim ? Number(c.anoFim) : null,
          motorizacao: c.motorizacao?.trim() || null,
          versao: c.versao?.trim() || null,
          observacoesTecnicas: c.observacoesTecnicas?.trim() || null,
        })),
      }

      if (editingId) {
        await adminFetch(`/api/admin/produtos/${editingId}`, { method: 'PUT', body: payload })
        toast.success('Produto atualizado com sucesso!')
      } else {
        await adminFetch('/api/admin/produtos', { method: 'POST', body: payload })
        toast.success('Produto cadastrado com sucesso!')
      }
      setModalOpen(false)
      loadProducts()
    } catch (err) {
      toast.error(err.message || 'Não foi possível salvar o produto')
    } finally {
      setSaving(false)
    }
  }

  const handleAiAutofill = async (rawMode = 'ALL') => {
    const mode = typeof rawMode === 'string' ? rawMode : 'ALL'
    const termo = aiQuery.trim() || form.name.trim() || form.sku.trim() || form.codigoBarras.trim()
    if (!termo) {
      toast.error('Digite o nome da peça, código OEM/SKU ou código de barras para preencher com IA.')
      return
    }
    setAiLoading(true)
    setAiNotice(null)
    try {
      const sug = await adminFetch('/api/admin/produtos/assistente-ia', {
        method: 'POST',
        body: {
          termo,
          manufacturer: form.manufacturer.trim() || null,
          sku: form.sku.trim() || null,
          codigoBarras: form.codigoBarras.trim() || null,
          ncm: form.ncm.trim() || null,
          description: form.description.trim() || null,
        },
      })

      let specsAdded = 0
      let compatsAdded = 0

      setForm((prev) => {
        // Mescla specs sugeridas sem apagar as já preenchidas manualmente
        const existingSpecs = (prev.specs || []).filter((s) => s.label.trim() && s.value.trim())
        const existingLabels = new Set(existingSpecs.map((s) => s.label.trim().toLowerCase()))
        const mergedSpecs = [...existingSpecs]
        if (mode === 'ALL' || mode === 'SPECS') {
          ;(sug.specs || []).forEach((s) => {
            if (s.label && s.value && !existingLabels.has(s.label.trim().toLowerCase())) {
              mergedSpecs.push({ label: s.label, value: s.value })
              existingLabels.add(s.label.trim().toLowerCase())
              specsAdded++
            }
          })
        }

        // Mescla compatibilidades sugeridas sem duplicar
        const existingComps = [...(prev.compatibilidades || [])]
        if (mode === 'ALL' || mode === 'APLICACOES') {
          ;(sug.compatibilidades || []).forEach((c) => {
            if (!c.modeloId) return
            const dup = existingComps.some(
              (ec) =>
                Number(ec.modeloId) === Number(c.modeloId) &&
                Number(ec.anoInicio) === Number(c.anoInicio) &&
                String(ec.anoFim || '') === String(c.anoFim || '') &&
                String(ec.motorizacao || '').trim().toLowerCase() === String(c.motorizacao || '').trim().toLowerCase()
            )
            if (!dup) {
              existingComps.push({
                modeloId: c.modeloId,
                montadora: c.montadora,
                modelo: c.modelo,
                anoInicio: c.anoInicio,
                anoFim: c.anoFim,
                motorizacao: c.motorizacao || '',
                versao: c.versao || '',
                observacoesTecnicas: c.observacoesTecnicas || '',
              })
              compatsAdded++
            }
          })
        }

        if (mode === 'SPECS') {
          return {
            ...prev,
            specs: mergedSpecs.length > 0 ? mergedSpecs : [{ label: '', value: '' }],
          }
        }
        if (mode === 'APLICACOES') {
          return {
            ...prev,
            compatibilidades: existingComps,
          }
        }

        const nextImages =
          sug.imagemSugerida &&
          (prev.images.length === 0 || prev.images.every((u) => isReferenceImageUrl(u)))
            ? [sug.imagemSugerida]
            : prev.images

        return {
          ...prev,
          name: prev.name.trim() ? prev.name : sug.name || prev.name,
          manufacturer: prev.manufacturer.trim() ? prev.manufacturer : sug.manufacturer || prev.manufacturer,
          categoryId: prev.categoryId ? prev.categoryId : sug.categoryId ? String(sug.categoryId) : prev.categoryId,
          description: prev.description.trim() ? prev.description : sug.description || prev.description,
          ncm: prev.ncm.trim() ? prev.ncm : sug.ncm || prev.ncm,
          cest: prev.cest.trim() ? prev.cest : sug.cest || prev.cest,
          cfop: sug.cfop || prev.cfop,
          csosn: sug.csosn || prev.csosn,
          origem: sug.origem || prev.origem,
          unidadeComercial: sug.unidadeComercial || prev.unidadeComercial,
          pesoKg: sug.pesoKg != null ? String(sug.pesoKg) : prev.pesoKg,
          alturaCm: sug.alturaCm != null ? sug.alturaCm : prev.alturaCm,
          larguraCm: sug.larguraCm != null ? sug.larguraCm : prev.larguraCm,
          comprimentoCm: sug.comprimentoCm != null ? sug.comprimentoCm : prev.comprimentoCm,
          images: nextImages,
          specs: mergedSpecs.length > 0 ? mergedSpecs : [{ label: '', value: '' }],
          compatibilidades: existingComps,
        }
      })

      if (compatsAdded > 0) {
        loadAuxData()
      }

      setAiNotice({ fonte: sug.fonte, modeloIa: sug.modeloIa, aviso: sug.aviso })
      const origemLabel = sug.fonte === 'GEMINI_AI' ? sug.modeloIa : 'Motor Local'
      if (mode === 'SPECS') {
        toast.success(
          specsAdded > 0
            ? `${specsAdded} especificação(ões) técnica(s) preenchida(s) via ${origemLabel}!`
            : `Nenhuma especificação nova adicionada (${origemLabel}).`
        )
      } else if (mode === 'APLICACOES') {
        toast.success(
          compatsAdded > 0
            ? `${compatsAdded} aplicação(ões) de veículos preenchida(s) via ${origemLabel}!`
            : `Nenhuma aplicação específica identificada com segurança (${origemLabel}). Informe o código OEM ou modelo no nome da peça.`
        )
      } else {
        const resumoExtra = []
        if (specsAdded > 0) resumoExtra.push(`${specsAdded} spec(s)`)
        if (compatsAdded > 0) resumoExtra.push(`${compatsAdded} aplicação(ões)`)
        if (sug.imagemSugeridaLabel) resumoExtra.push(`capa "${sug.imagemSugeridaLabel}"`)
        const extraTxt = resumoExtra.length > 0 ? ` (+${resumoExtra.join(', ')})` : ''
        toast.success(`Preenchido com ${origemLabel}${extraTxt}! Revise antes de salvar.`)
      }
    } catch (err) {
      toast.error(err.message || 'Erro ao executar preenchimento inteligente')
    } finally {
      setAiLoading(false)
    }
  }

  // ---- Handlers Importador XML NF-e ----
  const openNfeModal = () => {
    setNfePreview(null)
    setNfeItems([])
    setNfeCriarFornecedor(true)
    setNfeEnriquecerNovos(true)
    setNfeModalOpen(true)
  }

  // Sincroniza visão (?view=TODOS|ESTOQUE_BAIXO|INATIVOS) e ações rápidas (?acao=NOVO|IMPORTAR_XML) do menu ERP
  useEffect(() => {
    if (viewParam === 'ESTOQUE_BAIXO') {
      setEstoqueBaixo(true)
      setAtivoFilter('')
      setPage(0)
    } else if (viewParam === 'INATIVOS') {
      setEstoqueBaixo(false)
      setAtivoFilter('false')
      setPage(0)
    } else if (viewParam === 'TODOS') {
      setEstoqueBaixo(false)
      setAtivoFilter('')
      setPage(0)
    }
  }, [viewParam])

  useEffect(() => {
    if (!acaoParam) return
    if (acaoParam === 'NOVO') {
      openCreateModal()
    } else if (acaoParam === 'IMPORTAR_XML') {
      openNfeModal()
    }
    const next = new URLSearchParams(searchParams)
    next.delete('acao')
    setSearchParams(next, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [acaoParam])

  useEffect(() => {
    if (modalOpen && !editingId && !form.categoryId && categories.length > 0) {
      setForm((prev) => ({ ...prev, categoryId: categories[0].id }))
    }
  }, [modalOpen, editingId, form.categoryId, categories])

  const handleUploadNfeXml = async (file) => {
    if (!file) return
    setNfeLoadingXml(true)
    try {
      const data = await adminUploadFile('/api/admin/produtos/importar-nfe/preview', file, {
        markup: Number(nfeMarkup) || 60,
      })
      setNfePreview(data)
      const defaultMarkupVal = Number(nfeMarkup)
      const defaultMarkupNum = Number.isFinite(defaultMarkupVal) && defaultMarkupVal >= 0 ? defaultMarkupVal : 60
      const defaultMarkupStr = formatCleanPercent(defaultMarkupNum)
      const fatorMarkupInicial = 1 + defaultMarkupNum / 100
      let autoSplitCount = 0

      setNfeItems(
        (data.itens || []).map((it) => {
          const unidadeXml = (it.unidadeComercial || 'UN').toUpperCase()
          const quantidadeXml = Math.max(1, Number(it.quantidadeComprada) || 1)
          const precoCustoXml = it.precoCusto != null ? round2(it.precoCusto) : 0
          const packInfo = detectPackFromNfeItem(it.name, unidadeXml)
          const autoSplit = Boolean(packInfo.autoSplit && packInfo.suggestedFactor > 1)
          if (autoSplit) autoSplitCount++

          const fatorInicial = packInfo.suggestedFactor || 12
          const qtdEntrada = autoSplit ? quantidadeXml * fatorInicial : quantidadeXml
          const custoUnit = autoSplit && precoCustoXml > 0 ? round2(precoCustoXml / fatorInicial) : precoCustoXml
          const unidadeFinal = autoSplit ? 'UN' : unidadeXml

          const precoVendaInicial =
            it.acaoSugerida === 'ATUALIZAR_ESTOQUE'
              ? (it.precoVendaSugerido != null ? round2(it.precoVendaSugerido).toFixed(2) : '')
              : (custoUnit > 0
                  ? round2(custoUnit * fatorMarkupInicial).toFixed(2)
                  : (it.precoVendaSugerido != null ? round2(it.precoVendaSugerido).toFixed(2) : ''))

          const markupInicial =
            it.acaoSugerida === 'ATUALIZAR_ESTOQUE'
              ? calcMarkupFromCostAndPrice(custoUnit, precoVendaInicial) || defaultMarkupStr
              : defaultMarkupStr

          return {
            ...it,
            selecionado: true,
            acao: it.acaoSugerida,
            cfop: it.cfopSaidaSugerido || '5102',
            csosn: it.csosnSugerido || '102',
            localizacaoEstoque: '',
            unidadeXml,
            quantidadeXml,
            precoCustoXml,
            isPackDetected: packInfo.isPackUnit,
            venderPorUnidade: autoSplit,
            unidadesPorEmbalagem: fatorInicial,
            unidadeComercial: unidadeFinal,
            quantidadeEntrada: qtdEntrada,
            precoCusto: custoUnit,
            markupPercent: markupInicial,
            precoVenda: precoVendaInicial,
            atualizarDadosFiscaisECusto: true,
          }
        })
      )
      toast.success(
        autoSplitCount > 0
          ? `NF-e Nº ${data.numeroNota || '—'} lida! ${autoSplitCount} caixa(s) convertida(s) automaticamente para venda por Unidade (UN).`
          : `NF-e Nº ${data.numeroNota || '—'} lida com ${data.itens?.length || 0} item(ns)!`
      )
    } catch (err) {
      toast.error(err.message || 'Erro ao ler o arquivo XML da NF-e')
    } finally {
      setNfeLoadingXml(false)
    }
  }

  const recalcNfeItemBySaleMode = (item, venderPorUnidade, unidadesPorEmbalagemRaw) => {
    const fator = Math.max(1, Math.round(Number(unidadesPorEmbalagemRaw) || 1))
    const itemMarkupRaw = item.markupPercent !== '' && item.markupPercent != null ? Number(item.markupPercent) : Number(nfeMarkup)
    const markupPct = Number.isFinite(itemMarkupRaw) && itemMarkupRaw >= 0 ? itemMarkupRaw : 60
    const fatorMarkup = 1 + markupPct / 100

    if (venderPorUnidade) {
      const novaQtd = item.quantidadeXml * fator
      const novoCusto = item.precoCustoXml > 0 ? round2(item.precoCustoXml / fator) : 0
      const novaVenda =
        item.acao === 'CRIAR_NOVO' && novoCusto > 0
          ? round2(novoCusto * fatorMarkup).toFixed(2)
          : item.precoVenda
      const novoMarkup =
        item.acao === 'ATUALIZAR_ESTOQUE' && novoCusto > 0 && Number(novaVenda) > 0
          ? calcMarkupFromCostAndPrice(novoCusto, novaVenda)
          : formatCleanPercent(markupPct)
      return {
        ...item,
        venderPorUnidade: true,
        unidadesPorEmbalagem: fator,
        unidadeComercial: 'UN',
        quantidadeEntrada: novaQtd,
        precoCusto: novoCusto,
        markupPercent: novoMarkup,
        precoVenda: novaVenda,
      }
    }

    const custoOrig = round2(item.precoCustoXml)
    const vendaOrig =
      item.acao === 'CRIAR_NOVO' && custoOrig > 0
        ? round2(custoOrig * fatorMarkup).toFixed(2)
        : item.precoVenda
    const markupOrig =
      item.acao === 'ATUALIZAR_ESTOQUE' && custoOrig > 0 && Number(vendaOrig) > 0
        ? calcMarkupFromCostAndPrice(custoOrig, vendaOrig)
        : formatCleanPercent(markupPct)
    return {
      ...item,
      venderPorUnidade: false,
      unidadesPorEmbalagem: fator,
      unidadeComercial: item.unidadeXml,
      quantidadeEntrada: item.quantidadeXml,
      precoCusto: custoOrig,
      markupPercent: markupOrig,
      precoVenda: vendaOrig,
    }
  }

  const toggleNfeItemUnitSale = (idx, venderPorUnidade) => {
    setNfeItems((prev) =>
      prev.map((it, i) =>
        i === idx
          ? recalcNfeItemBySaleMode(it, venderPorUnidade, it.unidadesPorEmbalagem || 12)
          : it
      )
    )
  }

  const changeNfeItemPackFactor = (idx, rawFactor) => {
    if (rawFactor === '') {
      updateNfeItem(idx, { unidadesPorEmbalagem: '' })
      return
    }
    const fator = Math.max(1, Math.min(9999, Math.round(Number(rawFactor) || 1)))
    setNfeItems((prev) =>
      prev.map((it, i) =>
        i === idx ? recalcNfeItemBySaleMode(it, true, fator) : it
      )
    )
  }

  const handleNfeItemMarkupChange = (idx, rawVal) => {
    const clean = sanitizeMaxTwoDecimals(rawVal)
    setNfeItems((prev) =>
      prev.map((it, i) => {
        if (i !== idx) return it
        const custo = Number(it.precoCusto) || 0
        const pct = Number(clean)
        const nextPrice =
          clean !== '' && Number.isFinite(pct) && pct >= 0 && custo > 0
            ? round2(custo * (1 + pct / 100)).toFixed(2)
            : it.precoVenda
        return {
          ...it,
          markupPercent: clean,
          precoVenda: nextPrice,
        }
      })
    )
  }

  const handleNfeItemPriceChange = (idx, rawVal) => {
    const clean = sanitizeMaxTwoDecimals(rawVal)
    setNfeItems((prev) =>
      prev.map((it, i) => {
        if (i !== idx) return it
        const custo = Number(it.precoCusto) || 0
        const venda = Number(clean)
        const nextMarkup =
          custo > 0 && Number.isFinite(venda) && venda > 0
            ? calcMarkupFromCostAndPrice(custo, venda)
            : ''
        return {
          ...it,
          precoVenda: clean,
          markupPercent: nextMarkup,
        }
      })
    )
  }

  const convertAllDetectedPacksToUnit = (toUnit) => {
    setNfeItems((prev) =>
      prev.map((it) => {
        if (!it.isPackDetected && it.unidadeXml === 'UN') return it
        return recalcNfeItemBySaleMode(it, toUnit, it.unidadesPorEmbalagem || 12)
      })
    )
    toast.success(
      toUnit
        ? 'Embalagens convertidas para venda por Unidade (UN)! Confira a quantidade por caixa de cada item.'
        : 'Itens restaurados para a embalagem original da NF-e.'
    )
  }

  const applyMarkupToAllNfeItems = (pctRaw) => {
    const pct = Number(pctRaw)
    if (!Number.isFinite(pct) || pct < 0 || pct > 10000) {
      toast.error('Informe um percentual de markup válido (ex: 60).')
      return
    }
    const cleanPct = formatCleanPercent(pct)
    setNfeMarkup(cleanPct)
    const fator = 1 + pct / 100
    setNfeItems((prev) =>
      prev.map((it) => {
        const custo = Number(it.precoCusto) || 0
        return {
          ...it,
          markupPercent: cleanPct,
          precoVenda: custo > 0 ? round2(custo * fator).toFixed(2) : it.precoVenda,
        }
      })
    )
    toast.success(`Markup de +${cleanPct}% aplicado em todos os ${nfeItems.length} produto(s) da NF-e!`)
  }

  const updateNfeItem = (idx, patch) => {
    setNfeItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)))
  }

  const handleConfirmNfeImport = async () => {
    const selecionados = nfeItems.filter((it) => it.selecionado)
    if (selecionados.length === 0) {
      toast.error('Selecione ao menos 1 item da nota fiscal para importar.')
      return
    }
    setNfeConfirming(true)
    try {
      const payload = {
        criarFornecedorSeNaoExistir: nfeCriarFornecedor,
        enriquecerNovosComAssistente: nfeEnriquecerNovos,
        preencherFotoAutomatica: nfePreencherFoto,
        fornecedor: nfePreview?.fornecedor || null,
        itens: nfeItems.map((it) => ({
          selecionado: Boolean(it.selecionado),
          acao: it.acao,
          produtoExistenteId: it.produtoExistenteId || null,
          sku: it.sku || null,
          codigoBarras: it.codigoBarras || null,
          name: it.name,
          manufacturer: it.manufacturer || 'Original',
          categoryId: it.categoryId ? Number(it.categoryId) : null,
          ncm: it.ncm || null,
          cest: it.cest || null,
          cfop: it.cfop || '5102',
          csosn: it.csosn || '102',
          origem: it.origem || '0',
          unidadeComercial: it.unidadeComercial || 'UN',
          localizacaoEstoque: it.localizacaoEstoque || null,
          quantidadeEntrada: Number(it.quantidadeEntrada) || 0,
          precoCusto: it.precoCusto != null && it.precoCusto !== '' ? Number(it.precoCusto) : null,
          precoVenda: it.precoVenda != null && it.precoVenda !== '' ? Number(it.precoVenda) : null,
          atualizarDadosFiscaisECusto: Boolean(it.atualizarDadosFiscaisECusto),
          imagemUrl: it.imagemSugerida || null,
        })),
      }
      const res = await adminFetch('/api/admin/produtos/importar-nfe/confirmar', {
        method: 'POST',
        body: payload,
      })
      toast.success(res?.mensagem || 'Importação concluída!')
      setNfeModalOpen(false)
      setNfePreview(null)
      setNfeItems([])
      loadProducts()
      loadAuxData()
    } catch (err) {
      toast.error(err.message || 'Erro ao confirmar importação da NF-e')
    } finally {
      setNfeConfirming(false)
    }
  }

  const handleToggleActive = async (prod) => {
    try {
      await adminFetch(`/api/admin/produtos/${prod.id}/status`, {
        method: 'PATCH',
        body: { ativo: !prod.active },
      })
      toast.success(prod.active ? 'Produto desativado.' : 'Produto ativado.')
      loadProducts()
    } catch (err) {
      toast.error(err.message || 'Erro ao alterar status')
    }
  }

  const handleDelete = async (prod) => {
    if (!window.confirm(`Tem certeza que deseja excluir "${prod.name}"?`)) return
    try {
      await adminFetch(`/api/admin/produtos/${prod.id}`, { method: 'DELETE' })
      toast.success('Produto excluído.')
      loadProducts()
    } catch (err) {
      toast.error(err.message || 'Não foi possível excluir o produto')
    }
  }

  const validSpecsCount = form.specs.filter((s) => s.label.trim() && s.value.trim()).length

  return (
    <AdminLayout
      eyebrow="Catálogo & Estoque"
      title="Gestão de Produtos"
      subtitle="Cadastre peças com galeria ordenada de fotos, especificações técnicas e ficha completa de aplicações de veículos."
      actions={
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          {isAdmin && <AdminExportButtons modulo="produtos" />}
          <button
            type="button"
            className="btn btn-outline"
            style={{ borderColor: 'rgba(245, 158, 11, 0.5)', color: '#fde68a' }}
            onClick={handleFillMissingPhotosBulk}
            disabled={fillingMissingPhotos}
            title="Colocar automaticamente uma foto de capa ilustrativa em todas as peças do estoque que ainda estão sem foto"
          >
            <FaMagic /> {fillingMissingPhotos ? 'Preenchendo...' : 'Preencher Fotos Faltantes'}
          </button>
          <button
            type="button"
            className="btn btn-outline"
            style={{ borderColor: '#3b82f6', color: '#93c5fd' }}
            onClick={openNfeModal}
            title="Importar produtos, NCM, CEST, EAN, custo e estoque direto do XML da NF-e do fornecedor"
          >
            <FaFileCode /> Importar XML NF-e
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setAiQuery('')
              setAiNotice(null)
              openCreateModal()
            }}
          >
            <FaPlus /> Novo Produto
          </button>
        </div>
      }
    >
      <div className="admin-toolbar panel">
        <input
          className="admin-search-input"
          placeholder="Buscar por nome, fabricante ou descrição..."
          value={busca}
          onChange={(e) => {
            setBusca(e.target.value)
            setPage(0)
          }}
        />
        <select
          className="admin-select"
          value={categoriaId}
          onChange={(e) => {
            setCategoriaId(e.target.value)
            setPage(0)
          }}
        >
          <option value="">Todas categorias</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          className="admin-select"
          value={ativoFilter}
          onChange={(e) => {
            const val = e.target.value
            setAtivoFilter(val)
            setPage(0)
            const next = new URLSearchParams(searchParams)
            if (val === 'false') next.set('view', 'INATIVOS')
            else if (estoqueBaixo) next.set('view', 'ESTOQUE_BAIXO')
            else next.set('view', 'TODOS')
            setSearchParams(next, { replace: true })
          }}
        >
          <option value="">Todos status</option>
          <option value="true">Ativos</option>
          <option value="false">Inativos</option>
        </select>
        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            fontSize: '0.82rem',
            color: 'var(--gray)',
            cursor: 'pointer',
          }}
        >
          <input
            type="checkbox"
            checked={estoqueBaixo}
            onChange={(e) => {
              const checked = e.target.checked
              setEstoqueBaixo(checked)
              setPage(0)
              const next = new URLSearchParams(searchParams)
              if (checked) next.set('view', 'ESTOQUE_BAIXO')
              else if (ativoFilter === 'false') next.set('view', 'INATIVOS')
              else next.set('view', 'TODOS')
              setSearchParams(next, { replace: true })
            }}
            style={{ accentColor: 'var(--red)' }}
          />
          Estoque baixo (≤ 5)
        </label>
      </div>

      <div className="admin-card panel">
        {loading ? (
          <div className="skeleton" style={{ height: 260 }} />
        ) : pageData.content.length === 0 ? (
          <p className="admin-subtext">Nenhum produto encontrado.</p>
        ) : (
          <>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Produto</th>
                    <th>Categoria</th>
                    <th>Ficha</th>
                    <th>Preço</th>
                    <th>Estoque</th>
                    <th>Status</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {pageData.content.map((prod) => (
                    <tr key={prod.id}>
                      <td>
                        <div className="admin-prod-cell">
                          {prod.image && (
                            <img src={prod.image} alt={prod.name} className="admin-prod-thumb" />
                          )}
                          <div>
                            <strong>{prod.name}</strong>
                            <span className="admin-subtext mono">
                              {prod.manufacturer} · {prod.slug}
                              {prod.fornecedor?.nome ? ` · Forn: ${prod.fornecedor.nome}` : ''}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td>{prod.category?.name || '—'}</td>
                      <td>
                        <span className="admin-subtext mono">
                          {prod.specs?.length || 0} specs · {prod.compatibilidades?.length || 0}{' '}
                          veículos
                        </span>
                      </td>
                      <td className="mono">
                        {prod.discountPercent > 0 ? (
                          <div className="admin-price-promo">
                            <span className="admin-price-old">
                              {formatCurrency(Number(prod.originalPrice))}
                            </span>
                            <strong style={{ color: '#4ade80' }}>
                              {formatCurrency(Number(prod.price))}
                            </strong>
                            <span className="admin-price-off">-{prod.discountPercent}%</span>
                          </div>
                        ) : (
                          formatCurrency(Number(prod.price))
                        )}
                      </td>
                      <td>
                        <span
                          className={`admin-badge ${prod.stock <= 5 ? 'admin-badge-amber' : 'admin-badge-gray'}`}
                        >
                          {prod.stock <= 5 && <FaExclamationTriangle />} {prod.stock} un.
                        </span>
                      </td>
                      <td>
                        <span
                          className={`admin-badge ${prod.active ? 'admin-badge-green' : 'admin-badge-red'}`}
                        >
                          {prod.active ? 'Ativo' : 'Inativo'}
                        </span>
                      </td>
                      <td>
                        <div className="admin-row-actions">
                          <button
                            type="button"
                            className="admin-icon-btn"
                            onClick={() => openEditModal(prod)}
                            title="Editar produto"
                          >
                            <FaEdit /> Editar
                          </button>
                          <button
                            type="button"
                            className="admin-icon-btn"
                            onClick={() => handleToggleActive(prod)}
                            title={prod.active ? 'Desativar' : 'Ativar'}
                          >
                            {prod.active ? <FaToggleOn /> : <FaToggleOff />}
                          </button>
                          {isAdmin && (
                            <button
                              type="button"
                              className="admin-icon-btn"
                              onClick={() => handleDelete(prod)}
                              title="Excluir produto"
                            >
                              <FaTrash />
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
                Total: {pageData.totalElements} produto(s) · Página {page + 1} de{' '}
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

      {/* Modal Criar / Editar Produto com 4 Abas */}
      {modalOpen && (
        <div className="admin-modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="admin-modal admin-modal-xl panel" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h2>{editingId ? 'Editar Produto' : 'Cadastrar Novo Produto'}</h2>
              <button
                type="button"
                className="admin-modal-close"
                onClick={() => setModalOpen(false)}
              >
                <FaTimes />
              </button>
            </div>

            {/* Assistente de Preenchimento Inteligente (IA Gemini + Motor Local) */}
            <div
              style={{
                padding: '12px 14px',
                marginBottom: 14,
                borderRadius: 8,
                border: '1px solid rgba(59, 130, 246, 0.45)',
                background: 'linear-gradient(90deg, rgba(37, 99, 235, 0.14) 0%, rgba(18, 18, 22, 0.96) 75%)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: '0.86rem', color: '#dbeafe' }}>
                  <FaRobot style={{ color: '#60a5fa' }} /> Preenchimento Inteligente (Tributação, Specs, Descrição &amp; Aplicações)
                </strong>
                <span
                  className="mono"
                  style={{
                    fontSize: '0.68rem',
                    padding: '2px 8px',
                    borderRadius: 999,
                    border: `1px solid ${aiStatus.geminiConfigurado ? 'rgba(34, 197, 94, 0.5)' : 'rgba(96, 165, 250, 0.45)'}`,
                    background: aiStatus.geminiConfigurado ? 'rgba(34, 197, 94, 0.12)' : 'rgba(37, 99, 235, 0.14)',
                    color: aiStatus.geminiConfigurado ? '#4ade80' : '#93c5fd',
                  }}
                >
                  {aiStatus.geminiConfigurado ? `● Gemini IA (${aiStatus.modeloIa})` : '● Motor Inteligente Local (R$ 0,00)'}
                </span>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input
                  type="text"
                  value={aiQuery}
                  onChange={(e) => setAiQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      handleAiAutofill()
                    }
                  }}
                  placeholder="Digite nome/código da peça (ex: Pastilha Freio Dianteira Bosch Civic 2006-2011) ou use os campos abaixo..."
                  style={{
                    flex: 1,
                    minWidth: 220,
                    background: 'var(--bg)',
                    border: '1px solid var(--line)',
                    borderRadius: 6,
                    color: '#fff',
                    padding: '8px 10px',
                    fontSize: '0.82rem',
                  }}
                />
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ background: '#2563eb', borderColor: '#3b82f6', padding: '8px 16px', fontSize: '0.8rem' }}
                  disabled={aiLoading}
                  onClick={() => handleAiAutofill('ALL')}
                >
                  <FaMagic /> {aiLoading ? 'Analisando peça...' : 'Preencher com IA'}
                </button>
              </div>
              {aiNotice && (
                <div
                  className="mono"
                  style={{
                    fontSize: '0.72rem',
                    color: '#fde68a',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <FaCheckCircle style={{ color: '#4ade80', flexShrink: 0 }} />
                  <span>{aiNotice.aviso}</span>
                </div>
              )}
            </div>

            {/* Navegação de Abas */}
            <div className="product-modal-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                className={`product-modal-tab ${activeTab === 'GERAL' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('GERAL')}
              >
                <FaBoxOpen /> Essencial &amp; Preço
              </button>

              <button
                type="button"
                role="tab"
                className={`product-modal-tab ${activeTab === 'FOTOS' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('FOTOS')}
              >
                <FaImages /> Fotos
                <span className="product-tab-count mono">{form.images.length}</span>
              </button>

              <button
                type="button"
                role="tab"
                className={`product-modal-tab ${activeTab === 'SPECS' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('SPECS')}
              >
                <FaClipboardList /> Especificações
                <span className="product-tab-count mono">{validSpecsCount}</span>
              </button>

              <button
                type="button"
                role="tab"
                className={`product-modal-tab ${activeTab === 'APLICACOES' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('APLICACOES')}
              >
                <FaCar /> Aplicações
                <span className="product-tab-count mono">{form.compatibilidades.length}</span>
              </button>

              <button
                type="button"
                role="tab"
                className={`product-modal-tab ${activeTab === 'FISCAL' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('FISCAL')}
              >
                <FaFileInvoice /> Fiscal &amp; Frete
                <span className="product-tab-count mono">{form.ncm?.replace(/\D/g, '').length === 8 ? '✓' : '•'}</span>
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <AnimatedSwitchPanel activeKey={activeTab}>
              {/* ABA 1: ESSENCIAL & PREÇO (ENXUTA PARA O DIA A DIA) */}
              {activeTab === 'GERAL' && (
                <div className="admin-form-grid">
                  <div className="form-field admin-form-full">
                    <label htmlFor="p-name">Nome da Peça *</label>
                    <input
                      id="p-name"
                      value={form.name}
                      onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                      placeholder="Ex: Pastilha de Freio Cerâmica Bosch"
                      required
                    />
                  </div>

                  <div className="form-field">
                    <label htmlFor="p-manufacturer">Fabricante *</label>
                    <input
                      id="p-manufacturer"
                      value={form.manufacturer}
                      onChange={(e) => setForm((p) => ({ ...p, manufacturer: e.target.value }))}
                      placeholder="Ex: Bosch, Cofap, Moura"
                      required
                    />
                  </div>

                  <div className="form-field">
                    <label htmlFor="p-category">Categoria *</label>
                    <select
                      id="p-category"
                      value={form.categoryId}
                      onChange={(e) => setForm((p) => ({ ...p, categoryId: e.target.value }))}
                      required
                    >
                      <option value="">Selecione...</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* SEÇÃO 1: PRECIFICAÇÃO, MARGEM AUTOMÁTICA & ESTOQUE */}
                  <div className="admin-form-full prod-section-card is-pricing">
                    <div className="prod-section-head">
                      <strong>Precificação, Markup &amp; Estoque</strong>
                      <span>Preencha Custo + Markup (%) para somar sobre o custo, ou Custo + Venda para calcular o %</span>
                    </div>

                    <div className="prod-grid-3">
                      <div className="form-field">
                        <label htmlFor="p-custo">Preço de Custo (R$)</label>
                        <input
                          id="p-custo"
                          type="number"
                          step="0.01"
                          min="0"
                          className="mono"
                          value={form.precoCusto}
                          onChange={(e) => handleCostChange(e.target.value)}
                          onBlur={() => {
                            if (form.precoCusto !== '' && Number.isFinite(Number(form.precoCusto))) {
                              setForm((p) => ({ ...p, precoCusto: round2(p.precoCusto).toFixed(2) }))
                            }
                          }}
                          placeholder="Ex: 110.00"
                        />
                      </div>

                      <div className="form-field">
                        <label htmlFor="p-margem">Markup s/ Custo (%)</label>
                        <input
                          id="p-margem"
                          type="number"
                          step="0.01"
                          min="0"
                          max="10000"
                          className="mono"
                          value={form.margemLucro}
                          onChange={(e) => handleMarginChange(e.target.value)}
                          onBlur={() => {
                            if (form.margemLucro !== '' && Number.isFinite(Number(form.margemLucro))) {
                              const clamped = Math.min(10000, Math.max(-100, Number(form.margemLucro)))
                              setForm((p) => ({ ...p, margemLucro: formatCleanPercent(clamped) }))
                            }
                          }}
                          placeholder="Ex: 60"
                        />
                        <div className="prod-margin-chips mono">
                          {MARGIN_PRESETS.map((pct) => (
                            <button
                              key={pct}
                              type="button"
                              className={`prod-margin-chip ${Number(form.margemLucro) === pct ? 'is-active' : ''}`}
                              onClick={() => applyMarginPreset(pct)}
                              title={`Aplicar +${pct}% sobre o preço de custo`}
                            >
                              +{pct}%
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="form-field">
                        <label htmlFor="p-price">Preço de Venda (R$) *</label>
                        <input
                          id="p-price"
                          type="number"
                          step="0.01"
                          min="0.01"
                          className="mono"
                          style={{ borderColor: 'rgba(34, 197, 94, 0.45)', color: '#4ade80', fontWeight: 700 }}
                          value={form.price}
                          onChange={(e) => handlePriceChange(e.target.value)}
                          onBlur={() => {
                            if (form.price !== '' && Number.isFinite(Number(form.price))) {
                              setForm((p) => ({ ...p, price: round2(p.price).toFixed(2) }))
                            }
                          }}
                          placeholder="Ex: 189.90"
                          required
                        />
                      </div>
                    </div>

                    {Number(form.price) > 0 && Number(form.precoCusto) > 0 && (() => {
                      const venda = round2(form.price)
                      const custo = round2(form.precoCusto)
                      const lucro = round2(venda - custo)
                      const margem = round2((lucro / venda) * 100)
                      const markup = round2((lucro / custo) * 100)
                      return (
                        <div
                          className="prod-profit-summary mono"
                          style={{ color: lucro >= 0 ? '#4ade80' : '#f87171' }}
                        >
                          <span>Lucro unitário: <strong>{formatCurrency(lucro)}</strong></span>
                          <span>Markup s/ custo: <strong>{formatCleanPercent(markup)}%</strong></span>
                          <span>Margem real s/ venda: <strong>{formatCleanPercent(margem)}%</strong></span>
                        </div>
                      )
                    })()}

                    <div className="prod-grid-2">
                      <div className="form-field">
                        <label htmlFor="p-stock">Estoque Atual *</label>
                        <input
                          id="p-stock"
                          type="number"
                          min="0"
                          className="mono"
                          value={form.stock}
                          onChange={(e) => setForm((p) => ({ ...p, stock: e.target.value }))}
                          required
                        />
                      </div>

                      <div className="form-field">
                        <label htmlFor="p-localizacao">Localização no Estoque</label>
                        <input
                          id="p-localizacao"
                          maxLength={80}
                          value={form.localizacaoEstoque}
                          onChange={(e) => setForm((p) => ({ ...p, localizacaoEstoque: e.target.value }))}
                          placeholder="Ex: Corredor A · Prateleira 03 · Gaveta 02"
                        />
                      </div>
                    </div>
                  </div>

                  {/* SEÇÃO 2: IDENTIFICAÇÃO PDV (BALCÃO) */}
                  <div className="admin-form-full prod-section-card">
                    <div className="prod-section-head">
                      <strong>Identificação PDV (Balcão)</strong>
                      <span>Código interno SKU e código de barras para o leitor USB</span>
                    </div>
                    <div className="prod-grid-2">
                      <div className="form-field">
                        <label htmlFor="p-sku">SKU / Código Interno</label>
                        <input
                          id="p-sku"
                          className="mono"
                          value={form.sku}
                          onChange={(e) => setForm((p) => ({ ...p, sku: e.target.value.toUpperCase() }))}
                          placeholder="Ex: GC-FREIO-001"
                        />
                      </div>
                      <div className="form-field">
                        <label htmlFor="p-ean">Código de Barras (EAN / GTIN)</label>
                        <input
                          id="p-ean"
                          className="mono"
                          value={form.codigoBarras}
                          onChange={(e) => setForm((p) => ({ ...p, codigoBarras: e.target.value }))}
                          placeholder="Bipe com o leitor ou digite o EAN-13"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="form-field admin-form-full">
                    <label htmlFor="p-desc">Descrição Comercial</label>
                    <textarea
                      id="p-desc"
                      value={form.description}
                      onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                      placeholder="Detalhes da peça, benefícios, recomendações de instalação e garantia..."
                    />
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
                        checked={form.active}
                        onChange={(e) => setForm((p) => ({ ...p, active: e.target.checked }))}
                        style={{ accentColor: 'var(--red)', width: 16, height: 16 }}
                      />
                      Produto ativo e visível no catálogo
                    </label>
                  </div>
                </div>
              )}

              {/* ABA 5: FISCAL, FRETE & FORNECEDOR (SEPARADA PARA NÃO POLUIR O CADASTRO RÁPIDO) */}
              {activeTab === 'FISCAL' && (
                <div className="admin-form-grid">
                  <div className="form-field">
                    <label htmlFor="p-fornecedor">Fornecedor vinculado</label>
                    <select
                      id="p-fornecedor"
                      value={form.fornecedorId}
                      onChange={(e) => setForm((p) => ({ ...p, fornecedorId: e.target.value }))}
                    >
                      <option value="">Sem fornecedor vinculado (opcional)</option>
                      {suppliers.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.nome}{s.cnpj ? ` — ${s.cnpj}` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-field">
                    <label htmlFor="p-slug">Slug / Código URL (opcional — gerado do nome)</label>
                    <input
                      id="p-slug"
                      className="mono"
                      value={form.slug}
                      onChange={(e) => setForm((p) => ({ ...p, slug: e.target.value }))}
                      placeholder="pastilha-freio-bosch"
                    />
                  </div>

                  {/* SEÇÃO FISCAL (NFC-e / NF-e) */}
                  <div className="admin-form-full prod-section-card is-fiscal">
                    <div className="prod-section-head">
                      <strong>Dados Fiscais (NFC-e / NF-e)</strong>
                      <span>Tributação usada automaticamente nas notas do PDV e E-commerce</span>
                    </div>
                    <div className="prod-grid-2">
                      <div className="form-field">
                        <label htmlFor="p-ncm">NCM (8 dígitos)</label>
                        <input
                          id="p-ncm"
                          className="mono"
                          maxLength={10}
                          value={form.ncm}
                          onChange={(e) => setForm((p) => ({ ...p, ncm: e.target.value }))}
                          placeholder="Ex: 87083019"
                        />
                      </div>
                      <div className="form-field">
                        <label htmlFor="p-cest">CEST (ICMS-ST)</label>
                        <input
                          id="p-cest"
                          className="mono"
                          maxLength={10}
                          value={form.cest}
                          onChange={(e) => setForm((p) => ({ ...p, cest: e.target.value }))}
                          placeholder="Ex: 0107600 (opcional)"
                        />
                      </div>
                      <div className="form-field">
                        <label htmlFor="p-cfop">CFOP Padrão</label>
                        <select
                          id="p-cfop"
                          className="mono"
                          value={form.cfop}
                          onChange={(e) => setForm((p) => ({ ...p, cfop: e.target.value }))}
                        >
                          <option value="5102">5102 · Venda Tributada</option>
                          <option value="5405">5405 · Substituição Tributária (ST)</option>
                          <option value="5101">5101 · Venda Produção Própria</option>
                        </select>
                      </div>
                      <div className="form-field">
                        <label htmlFor="p-csosn">CSOSN / CST ICMS</label>
                        <select
                          id="p-csosn"
                          className="mono"
                          value={form.csosn}
                          onChange={(e) => setForm((p) => ({ ...p, csosn: e.target.value }))}
                        >
                          <option value="102">102 · Simples Tributada s/ crédito</option>
                          <option value="500">500 · Simples ICMS-ST cobrado</option>
                          <option value="101">101 · Simples com crédito</option>
                          <option value="300">300 · Imune</option>
                          <option value="400">400 · Não tributada</option>
                          <option value="00">00 · Regime Normal Tributada</option>
                          <option value="60">60 · Regime Normal ST</option>
                        </select>
                      </div>
                      <div className="form-field">
                        <label htmlFor="p-origem">Origem da Mercadoria</label>
                        <select
                          id="p-origem"
                          className="mono"
                          value={form.origem}
                          onChange={(e) => setForm((p) => ({ ...p, origem: e.target.value }))}
                        >
                          <option value="0">0 · Nacional</option>
                          <option value="1">1 · Estrangeira (Importação Direta)</option>
                          <option value="2">2 · Estrangeira (Mercado Interno)</option>
                          <option value="3">3 · Nacional &gt; 40% Importado</option>
                          <option value="5">5 · Nacional ≤ 40% Importado</option>
                        </select>
                      </div>
                      <div className="form-field">
                        <label htmlFor="p-unidade">Unidade Comercial (NFC-e)</label>
                        <select
                          id="p-unidade"
                          className="mono"
                          value={form.unidadeComercial}
                          onChange={(e) => setForm((p) => ({ ...p, unidadeComercial: e.target.value }))}
                        >
                          <option value="UN">UN (Unidade)</option>
                          <option value="PAR">PAR (Par)</option>
                          <option value="PR">PR (Par)</option>
                          <option value="JG">JG (Jogo)</option>
                          <option value="KIT">KIT (Kit)</option>
                          <option value="KT">KT (Kit)</option>
                          <option value="PC">PC (Peça)</option>
                          <option value="LT">LT (Litro)</option>
                          <option value="L">L (Litro)</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Dimensões & Peso para Melhor Envio */}
                  <div
                    className="admin-form-full"
                    style={{
                      padding: '14px 16px',
                      borderRadius: 10,
                      border: '1px solid rgba(255,255,255,0.08)',
                      background: 'rgba(255,255,255,0.02)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 8,
                        marginBottom: 10,
                      }}
                    >
                      <strong style={{ fontSize: '0.78rem', letterSpacing: '0.08em', textTransform: 'uppercase', color: '#fff' }}>
                        Peso e Dimensões da Embalagem (Frete / Melhor Envio)
                      </strong>
                      <span style={{ fontSize: '0.75rem', color: 'var(--gray)' }}>
                        Usado para cotação exata em Correios, Jadlog e transportadoras
                      </span>
                    </div>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
                        gap: 12,
                      }}
                    >
                      <div className="form-field">
                        <label htmlFor="p-peso">Peso (kg)</label>
                        <input
                          id="p-peso"
                          type="number"
                          step="0.01"
                          min="0.05"
                          className="mono"
                          value={form.pesoKg}
                          onChange={(e) => setForm((p) => ({ ...p, pesoKg: e.target.value }))}
                          placeholder="1.00"
                        />
                      </div>
                      <div className="form-field">
                        <label htmlFor="p-altura">Altura (cm)</label>
                        <input
                          id="p-altura"
                          type="number"
                          min="1"
                          className="mono"
                          value={form.alturaCm}
                          onChange={(e) => setForm((p) => ({ ...p, alturaCm: e.target.value }))}
                          placeholder="15"
                        />
                      </div>
                      <div className="form-field">
                        <label htmlFor="p-largura">Largura (cm)</label>
                        <input
                          id="p-largura"
                          type="number"
                          min="1"
                          className="mono"
                          value={form.larguraCm}
                          onChange={(e) => setForm((p) => ({ ...p, larguraCm: e.target.value }))}
                          placeholder="20"
                        />
                      </div>
                      <div className="form-field">
                        <label htmlFor="p-comprimento">Comprimento (cm)</label>
                        <input
                          id="p-comprimento"
                          type="number"
                          min="1"
                          className="mono"
                          value={form.comprimentoCm}
                          onChange={(e) => setForm((p) => ({ ...p, comprimentoCm: e.target.value }))}
                          placeholder="25"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ABA 2: FOTOS DO PRODUTO COM SELETOR DE SEQUÊNCIA */}
              {activeTab === 'FOTOS' && (
                <div className="product-tab-section">
                  {/* Barra Rápida de Foto Automática + Galeria Pronta + Google / Ctrl+V */}
                  <div
                    style={{
                      padding: '12px 14px',
                      borderRadius: 10,
                      border: '1px solid rgba(245, 158, 11, 0.35)',
                      background: 'rgba(245, 158, 11, 0.06)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <div>
                        <strong style={{ color: '#fde68a', fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: 7 }}>
                          <FaBolt /> Foto de Capa Automática (sem precisar baixar imagens!)
                        </strong>
                        <span style={{ fontSize: '0.78rem', color: '#d4d4d8' }}>
                          Detecta o formato da peça pelo nome ou escolha da galeria pronta. Também pode copiar uma imagem no Google e apertar <strong>Ctrl+V</strong> aqui!
                        </span>
                      </div>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          style={{ background: '#d97706', borderColor: '#f59e0b' }}
                          onClick={handleApplyAutoReferencePhoto}
                          disabled={autoPhotoLoading}
                        >
                          <FaMagic /> {autoPhotoLoading ? 'Detectando...' : 'Foto Automática (1 clique)'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => setShowRefGallery((v) => !v)}
                        >
                          <FaImages /> {showRefGallery ? 'Ocultar Galeria' : 'Galeria Pronta (18 peças)'}
                        </button>
                        <a
                          href={buildGoogleImageSearchUrl(form)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-outline btn-sm"
                          style={{ borderColor: 'rgba(59, 130, 246, 0.5)', color: '#93c5fd' }}
                          title="Abre o Google Imagens já pesquisado. Copie a foto com botão direito e aperte Ctrl+V aqui!"
                        >
                          <FaSearch /> Buscar no Google
                        </a>
                      </div>
                    </div>

                    {showRefGallery && (
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fill, minmax(112px, 1fr))',
                          gap: 8,
                          paddingTop: 10,
                          borderTop: '1px solid rgba(255, 255, 255, 0.1)',
                          maxHeight: 290,
                          overflowY: 'auto',
                        }}
                      >
                        {PRODUCT_REFERENCE_GALLERY.map((item) => {
                          const isSelected = form.images[0] === item.url
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handlePickReferencePhoto(item)}
                              style={{
                                padding: 6,
                                borderRadius: 8,
                                border: isSelected ? '2px solid #f59e0b' : '1px solid #2a2a33',
                                background: isSelected ? 'rgba(245, 158, 11, 0.14)' : '#121216',
                                color: '#e4e4e7',
                                cursor: 'pointer',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                gap: 5,
                                textAlign: 'center',
                              }}
                            >
                              <img
                                src={item.url}
                                alt={item.label}
                                style={{ width: '100%', aspectRatio: '1 / 1', objectFit: 'cover', borderRadius: 6 }}
                              />
                              <span style={{ fontSize: '0.68rem', lineHeight: 1.2, fontWeight: 600 }}>
                                {item.label}
                              </span>
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </div>

                  <div
                    className={`upload-dropzone ${dragOver ? 'is-dragover' : ''}`}
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={(e) => {
                      e.preventDefault()
                      setDragOver(true)
                    }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={(e) => {
                      e.preventDefault()
                      setDragOver(false)
                      handleFilesSelected(e.dataTransfer.files)
                    }}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      multiple
                      hidden
                      onChange={(e) => handleFilesSelected(e.target.files)}
                    />
                    <FaUpload className="upload-dropzone-icon" />
                    <strong>
                      {uploading
                        ? 'Enviando imagens...'
                        : 'Arraste fotos reais aqui, clique para escolher ou aperte Ctrl+V para colar'}
                    </strong>
                    <span>Formatos aceitos: JPG, PNG, WEBP ou GIF (até 10 MB por foto) · Ao enviar uma foto real, ela substitui a foto ilustrativa</span>
                  </div>

                  <div className="upload-url-row">
                    <input
                      className="admin-search-input"
                      placeholder="Ou cole a URL de uma imagem externa (https://...)"
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                    />
                    <button type="button" className="btn btn-outline" onClick={handleAddImageUrl}>
                      <FaLink /> Adicionar URL
                    </button>
                  </div>

                  {form.images.length === 0 ? (
                    <p className="admin-subtext">
                      Nenhuma foto adicionada ainda. A 1ª foto da sequência será usada como capa do
                      anúncio.
                    </p>
                  ) : (
                    <>
                      <p className="admin-subtext photo-order-hint">
                        Arraste os cards ou escolha a <strong>posição numérica</strong> de cada foto
                        para definir a sequência exata na vitrine. A posição <strong>#1</strong> é a
                        capa do produto.
                      </p>

                      <div className="upload-gallery">
                        {form.images.map((url, idx) => (
                          <div
                            key={`${url}-${idx}`}
                            draggable
                            onDragStart={() => setDraggingPhotoIdx(idx)}
                            onDragOver={(e) => {
                              e.preventDefault()
                              if (dragTargetPhotoIdx !== idx) setDragTargetPhotoIdx(idx)
                            }}
                            onDragLeave={() => {
                              if (dragTargetPhotoIdx === idx) setDragTargetPhotoIdx(null)
                            }}
                            onDrop={(e) => {
                              e.preventDefault()
                              if (draggingPhotoIdx !== null && draggingPhotoIdx !== idx) {
                                moveImageToPosition(draggingPhotoIdx, idx)
                              }
                              setDraggingPhotoIdx(null)
                              setDragTargetPhotoIdx(null)
                            }}
                            onDragEnd={() => {
                              setDraggingPhotoIdx(null)
                              setDragTargetPhotoIdx(null)
                            }}
                            className={`upload-thumb-card ${idx === 0 ? 'is-cover' : ''} ${
                              draggingPhotoIdx === idx ? 'is-dragging' : ''
                            } ${dragTargetPhotoIdx === idx && draggingPhotoIdx !== idx ? 'is-drop-target' : ''}`}
                          >
                            <div className="upload-thumb-media">
                              <img src={url} alt={`Foto ${idx + 1}`} />
                              <span
                                className={`upload-pos-badge mono ${idx === 0 ? 'is-cover' : ''}`}
                              >
                                <FaGripVertical /> #{idx + 1}
                                {idx === 0 ? ' · CAPA' : ''}
                              </span>
                            </div>

                            <div className="upload-order-bar">
                              <select
                                className="upload-pos-select mono"
                                value={idx}
                                aria-label={`Posição da foto ${idx + 1}`}
                                onChange={(e) => moveImageToPosition(idx, Number(e.target.value))}
                              >
                                {form.images.map((_, pos) => (
                                  <option key={pos} value={pos}>
                                    {pos === 0 ? 'Posição 1 (Capa)' : `Posição ${pos + 1}`}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="upload-thumb-actions">
                              <div className="upload-move-btns">
                                <button
                                  type="button"
                                  className="admin-icon-btn"
                                  disabled={idx === 0}
                                  onClick={() => moveImageToPosition(idx, idx - 1)}
                                  title="Mover para posição anterior"
                                >
                                  <FaChevronLeft />
                                </button>
                                <button
                                  type="button"
                                  className="admin-icon-btn"
                                  disabled={idx === form.images.length - 1}
                                  onClick={() => moveImageToPosition(idx, idx + 1)}
                                  title="Mover para próxima posição"
                                >
                                  <FaChevronRight />
                                </button>
                              </div>

                              <div className="upload-move-btns">
                                {idx !== 0 && (
                                  <button
                                    type="button"
                                    className="admin-icon-btn"
                                    onClick={() => setCoverImage(idx)}
                                    title="Definir como capa (Posição 1)"
                                  >
                                    <FaStar />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className="admin-icon-btn"
                                  onClick={() => removeImage(idx)}
                                  title="Remover foto"
                                >
                                  <FaTrash />
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* ABA 3: ESPECIFICAÇÕES TÉCNICAS */}
              {activeTab === 'SPECS' && (
                <div className="product-tab-section">
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      flexWrap: 'wrap',
                      padding: '10px 12px',
                      borderRadius: 8,
                      border: '1px solid rgba(59, 130, 246, 0.35)',
                      background: 'rgba(37, 99, 235, 0.08)',
                    }}
                  >
                    <span style={{ fontSize: '0.78rem', color: '#dbeafe' }}>
                      Peça mecânica (motor, suspensão, freios, transmissão...)? A IA gera as especificações técnicas automaticamente usando o nome/SKU.
                    </span>
                    <button
                      type="button"
                      className="admin-icon-btn"
                      disabled={aiLoading}
                      onClick={() => handleAiAutofill('SPECS')}
                      style={{
                        borderColor: '#3b82f6',
                        background: 'rgba(37, 99, 235, 0.22)',
                        color: '#dbeafe',
                        fontWeight: 600,
                      }}
                    >
                      <FaMagic /> {aiLoading ? 'Gerando...' : 'Gerar Specs com IA'}
                    </button>
                  </div>

                  <div className="quick-specs-bar">
                    <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--gray)' }}>
                      ATALHOS RÁPIDOS:
                    </span>
                    <div className="quick-specs-chips">
                      {QUICK_SPECS.map((label) => (
                        <button
                          key={label}
                          type="button"
                          className="quick-spec-chip"
                          onClick={() => addSpecRow(label)}
                        >
                          + {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    {form.specs.map((spec, idx) => (
                      <div key={idx} className="admin-specs-row">
                        <input
                          className="admin-search-input"
                          placeholder="Atributo (ex: Posição, Código OEM)"
                          value={spec.label}
                          onChange={(e) => handleSpecChange(idx, 'label', e.target.value)}
                        />
                        <input
                          className="admin-search-input"
                          placeholder="Valor (ex: Dianteira, 0986BB0456)"
                          value={spec.value}
                          onChange={(e) => handleSpecChange(idx, 'value', e.target.value)}
                        />
                        <button
                          type="button"
                          className="admin-icon-btn"
                          onClick={() => removeSpecRow(idx)}
                          title="Remover linha"
                        >
                          <FaTimes />
                        </button>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    className="admin-icon-btn"
                    style={{ alignSelf: 'flex-start' }}
                    onClick={() => addSpecRow('')}
                  >
                    <FaPlus /> Nova especificação
                  </button>
                </div>
              )}

              {/* ABA 4: APLICAÇÕES COMPLETAS DE VEÍCULOS */}
              {activeTab === 'APLICACOES' && (
                <div className="product-tab-section">
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      flexWrap: 'wrap',
                      padding: '10px 12px',
                      borderRadius: 8,
                      border: '1px solid rgba(59, 130, 246, 0.35)',
                      background: 'rgba(37, 99, 235, 0.08)',
                    }}
                  >
                    <span style={{ fontSize: '0.78rem', color: '#dbeafe' }}>
                      Preencha automaticamente os veículos, anos e motorizações compatíveis com esta peça mecânica (ex.: código OEM, fabricante e nome).
                    </span>
                    <button
                      type="button"
                      className="admin-icon-btn"
                      disabled={aiLoading}
                      onClick={() => handleAiAutofill('APLICACOES')}
                      style={{
                        borderColor: '#3b82f6',
                        background: 'rgba(37, 99, 235, 0.22)',
                        color: '#dbeafe',
                        fontWeight: 600,
                      }}
                    >
                      <FaMagic /> {aiLoading ? 'Buscando aplicações...' : 'Preencher Aplicações com IA'}
                    </button>
                  </div>

                  <div className="application-builder">
                    <div className="admin-form-grid">
                      {/* 1. Montadora */}
                      <div className="form-field">
                        <label htmlFor="app-montadora">
                          Marca do Veículo (Montadora) *{' '}
                          <button
                            type="button"
                            className="inline-link-btn"
                            onClick={() => setAddingMontadora((v) => !v)}
                          >
                            {addingMontadora ? 'Cancelar' : '+ Nova montadora'}
                          </button>
                        </label>
                        {addingMontadora ? (
                          <div className="inline-add-row">
                            <input
                              value={newMontadoraName}
                              onChange={(e) => setNewMontadoraName(e.target.value)}
                              placeholder="Ex: Subaru, Jaguar, GWM..."
                            />
                            <button
                              type="button"
                              className="admin-icon-btn is-primary"
                              onClick={handleCreateMontadora}
                            >
                              Salvar
                            </button>
                          </div>
                        ) : (
                          <select
                            id="app-montadora"
                            value={selMontadoraId}
                            onChange={(e) => handleMontadoraChange(e.target.value)}
                          >
                            <option value="">Selecione a montadora...</option>
                            {montadoras.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.name}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>

                      {/* 2. Modelo */}
                      <div className="form-field">
                        <label htmlFor="app-modelo">
                          Modelo *{' '}
                          <button
                            type="button"
                            className="inline-link-btn"
                            onClick={() => setAddingModel((v) => !v)}
                          >
                            {addingModel ? 'Cancelar' : '+ Novo modelo'}
                          </button>
                        </label>
                        {addingModel ? (
                          <div className="inline-add-row">
                            <input
                              value={newModelName}
                              onChange={(e) => setNewModelName(e.target.value)}
                              placeholder="Ex: Tracker, T-Cross, Pulse..."
                            />
                            <button
                              type="button"
                              className="admin-icon-btn is-primary"
                              onClick={handleCreateVehicleModel}
                            >
                              Salvar
                            </button>
                          </div>
                        ) : (
                          <select
                            id="app-modelo"
                            value={selModeloId}
                            onChange={(e) => setSelModeloId(e.target.value)}
                          >
                            <option value="">Selecione o modelo...</option>
                            {availableModelos.map((mod) => (
                              <option key={mod.id} value={mod.id}>
                                {mod.nome}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>

                      {/* 3. Ano Inicial (Selecionável) */}
                      <div className="form-field">
                        <label htmlFor="app-ano-ini">Ano Inicial *</label>
                        <select
                          id="app-ano-ini"
                          className="mono"
                          value={selAnoInicio}
                          onChange={(e) => handleAnoInicioChange(e.target.value)}
                        >
                          {YEAR_OPTIONS.map((y) => (
                            <option key={y} value={String(y)}>
                              {y}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* 4. Ano Final (Selecionável ou Atual) */}
                      <div className="form-field">
                        <label htmlFor="app-ano-fim">Ano Final</label>
                        <select
                          id="app-ano-fim"
                          className="mono"
                          value={selAnoFim}
                          onChange={(e) => setSelAnoFim(e.target.value)}
                        >
                          <option value="">Atual (em produção)</option>
                          {endYearOptions.map((y) => (
                            <option key={y} value={String(y)}>
                              {y}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* 5. Motorização e Código do Motor */}
                      <div className="form-field">
                        <label htmlFor="app-motor">
                          Motorização / Código do Motor{' '}
                          <button
                            type="button"
                            className="inline-link-btn"
                            onClick={() => setAddingMotor((v) => !v)}
                          >
                            {addingMotor ? 'Cancelar' : '+ Nova motorização'}
                          </button>
                        </label>
                        {addingMotor ? (
                          <div className="inline-add-row">
                            <input
                              value={newMotorName}
                              onChange={(e) => setNewMotorName(e.target.value)}
                              placeholder="Ex: 1.6 16V EA111, 2.0 Turbo..."
                            />
                            <button
                              type="button"
                              className="admin-icon-btn is-primary"
                              onClick={() =>
                                handleCreateAppOption('MOTORIZACAO', newMotorName, (val) => {
                                  setSelMotorizacao(val)
                                  setNewMotorName('')
                                  setAddingMotor(false)
                                })
                              }
                            >
                              Salvar
                            </button>
                          </div>
                        ) : (
                          <select
                            id="app-motor"
                            value={selMotorizacao}
                            onChange={(e) => setSelMotorizacao(e.target.value)}
                          >
                            <option value="">Qualquer motorização (opcional)</option>
                            {appOptions.motorizacoes.map((m) => (
                              <option key={m} value={m}>
                                {m}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>

                      {/* 6. Versão / Acabamento */}
                      <div className="form-field">
                        <label htmlFor="app-versao">
                          Versão / Acabamento{' '}
                          <button
                            type="button"
                            className="inline-link-btn"
                            onClick={() => setAddingVersao((v) => !v)}
                          >
                            {addingVersao ? 'Cancelar' : '+ Nova versão'}
                          </button>
                        </label>
                        {addingVersao ? (
                          <div className="inline-add-row">
                            <input
                              value={newVersaoName}
                              onChange={(e) => setNewVersaoName(e.target.value)}
                              placeholder="Ex: LTZ, Highline, Cabine Dupla..."
                            />
                            <button
                              type="button"
                              className="admin-icon-btn is-primary"
                              onClick={() =>
                                handleCreateAppOption('VERSAO', newVersaoName, (val) => {
                                  setSelVersao(val)
                                  setNewVersaoName('')
                                  setAddingVersao(false)
                                })
                              }
                            >
                              Salvar
                            </button>
                          </div>
                        ) : (
                          <select
                            id="app-versao"
                            value={selVersao}
                            onChange={(e) => setSelVersao(e.target.value)}
                          >
                            <option value="">Qualquer versão (opcional)</option>
                            {appOptions.versoes.map((v) => (
                              <option key={v} value={v}>
                                {v}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>

                      {/* 7. Sistemas e Observações Técnicas */}
                      <div className="form-field admin-form-full">
                        <label htmlFor="app-obs">
                          Sistemas e Observações Técnicas{' '}
                          <button
                            type="button"
                            className="inline-link-btn"
                            onClick={() => setAddingSistema((v) => !v)}
                          >
                            {addingSistema ? 'Cancelar' : '+ Novo sistema'}
                          </button>
                        </label>

                        {addingSistema && (
                          <div className="inline-add-row" style={{ marginBottom: 8 }}>
                            <input
                              value={newSistemaName}
                              onChange={(e) => setNewSistemaName(e.target.value)}
                              placeholder="Ex: Freio Eletrônico EPB, Suspensão Multi-Link..."
                            />
                            <button
                              type="button"
                              className="admin-icon-btn is-primary"
                              onClick={() =>
                                handleCreateAppOption('SISTEMA', newSistemaName, (val) => {
                                  toggleSystemChip(val)
                                  setNewSistemaName('')
                                  setAddingSistema(false)
                                })
                              }
                            >
                              Salvar
                            </button>
                          </div>
                        )}

                        <input
                          id="app-obs"
                          value={selObservacoes}
                          onChange={(e) => setSelObservacoes(e.target.value)}
                          placeholder="Ex: Com ABS, Câmbio Automático, Direção Hidráulica (ou clique nos chips abaixo)"
                        />

                        {appOptions.sistemas.length > 0 && (
                          <div className="quick-specs-chips" style={{ marginTop: 8 }}>
                            {appOptions.sistemas.map((sis) => {
                              const isSelected = activeSystemsList.some(
                                (s) => s.toLowerCase() === sis.toLowerCase()
                              )
                              return (
                                <button
                                  key={sis}
                                  type="button"
                                  className={`quick-spec-chip ${isSelected ? 'is-selected' : ''}`}
                                  onClick={() => toggleSystemChip(sis)}
                                >
                                  {isSelected ? '✓ ' : '+ '}
                                  {sis}
                                </button>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn btn-outline"
                      style={{ marginTop: 14 }}
                      onClick={handleAddApplication}
                    >
                      <FaPlus /> Adicionar Aplicação
                    </button>
                  </div>

                  {form.compatibilidades.length === 0 ? (
                    <p className="admin-subtext">
                      Nenhuma aplicação de veículo vinculada ainda. Preencha acima os dados do
                      veículo compatível com esta peça.
                    </p>
                  ) : (
                    <div className="admin-table-wrap">
                      <table className="admin-table">
                        <thead>
                          <tr>
                            <th>Montadora / Modelo</th>
                            <th>Anos</th>
                            <th>Motorização</th>
                            <th>Versão</th>
                            <th>Sistemas / Obs.</th>
                            <th></th>
                          </tr>
                        </thead>
                        <tbody>
                          {form.compatibilidades.map((c, idx) => (
                            <tr key={`${c.modeloId}-${c.anoInicio}-${idx}`}>
                              <td>
                                <strong>{c.montadora}</strong>{' '}
                                <span style={{ color: 'var(--gray)' }}>{c.modelo}</span>
                              </td>
                              <td className="mono" style={{ whiteSpace: 'nowrap' }}>
                                {c.anoInicio} — {c.anoFim ? c.anoFim : 'Atual'}
                              </td>
                              <td>{c.motorizacao || <span className="admin-subtext">—</span>}</td>
                              <td>{c.versao || <span className="admin-subtext">—</span>}</td>
                              <td>
                                {c.observacoesTecnicas || <span className="admin-subtext">—</span>}
                              </td>
                              <td style={{ textAlign: 'right' }}>
                                <button
                                  type="button"
                                  className="admin-icon-btn"
                                  onClick={() => removeApplication(idx)}
                                  title="Remover aplicação"
                                >
                                  <FaTrash />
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
              </AnimatedSwitchPanel>

              <div className="admin-modal-footer">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setModalOpen(false)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Salvando...' : editingId ? 'Salvar Alterações' : 'Cadastrar Produto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL IMPORTADOR DE XML NF-e DE COMPRA ==================== */}
      {nfeModalOpen && (
        <div className="admin-modal-backdrop" onClick={() => setNfeModalOpen(false)}>
          <div
            className="admin-modal admin-modal-wide panel"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="admin-modal-head">
              <div>
                <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <FaFileCode style={{ color: '#60a5fa' }} /> Importar Produtos via XML da NF-e do Fornecedor
                </h2>
                <span className="admin-subtext mono">
                  Custo R$ 0,00 · Lê automaticamente NCM, CEST, CFOP, CSOSN, Origem, EAN, SKU, Preço de Custo, Quantidade e Fornecedor em lote.
                </span>
              </div>
              <button
                type="button"
                className="admin-modal-close"
                onClick={() => setNfeModalOpen(false)}
              >
                <FaTimes />
              </button>
            </div>

            {!nfePreview ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <label className="mono" style={{ fontSize: '0.78rem', color: 'var(--gray)' }}>
                    Markup padrão para sugerir Preço de Venda em peças novas (%):
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="500"
                    className="admin-select mono"
                    style={{ width: 90 }}
                    value={nfeMarkup}
                    onChange={(e) => setNfeMarkup(e.target.value)}
                  />
                  {[40, 60, 80, 100].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      className={`admin-icon-btn ${String(nfeMarkup) === String(pct) ? 'is-primary' : ''}`}
                      onClick={() => setNfeMarkup(String(pct))}
                    >
                      +{pct}%
                    </button>
                  ))}
                </div>

                <div
                  onClick={() => xmlInputRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault()
                    const f = e.dataTransfer.files?.[0]
                    if (f) handleUploadNfeXml(f)
                  }}
                  style={{
                    border: '2px dashed rgba(96, 165, 250, 0.5)',
                    borderRadius: 10,
                    background: 'rgba(37, 99, 235, 0.06)',
                    padding: '38px 20px',
                    textAlign: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <FaUpload size={34} style={{ color: '#60a5fa', marginBottom: 10 }} />
                  <h3 style={{ margin: '0 0 6px' }}>
                    {nfeLoadingXml ? 'Lendo XML da NF-e...' : 'Clique ou arraste o arquivo .xml da Nota Fiscal aqui'}
                  </h3>
                  <p className="admin-subtext" style={{ maxWidth: 520, margin: '0 auto' }}>
                    Envie o XML oficial da NF-e enviado pela sua distribuidora/fornecedor. Produtos que já existem pelo EAN ou SKU terão o estoque somado; peças novas serão cadastradas já com tributação oficial e enriquecidas automaticamente.
                  </p>
                  <input
                    ref={xmlInputRef}
                    type="file"
                    accept=".xml,text/xml,application/xml"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (f) handleUploadNfeXml(f)
                      e.target.value = ''
                    }}
                  />
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {/* Cabeçalho da NF-e Lida */}
                <div
                  style={{
                    padding: '12px 14px',
                    borderRadius: 8,
                    border: '1px solid var(--line)',
                    background: 'var(--surface-2)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 12,
                  }}
                >
                  <div>
                    <strong style={{ color: '#fff', fontSize: '0.92rem' }}>
                      NF-e Nº {nfePreview.numeroNota || '—'} · Série {nfePreview.serieNota || '1'}
                    </strong>
                    <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--gray)', marginTop: 2 }}>
                      Fornecedor: <strong style={{ color: '#e4e4e7' }}>{nfePreview.fornecedor?.razaoSocial || '—'}</strong>
                      {nfePreview.fornecedor?.cnpj ? ` · CNPJ: ${nfePreview.fornecedor.cnpj}` : ''}{' '}
                      {nfePreview.fornecedor?.fornecedorExistenteId ? (
                        <span className="admin-badge admin-badge-green" style={{ marginLeft: 4 }}>Já cadastrado</span>
                      ) : (
                        <span className="admin-badge admin-badge-blue" style={{ marginLeft: 4 }}>Novo fornecedor</span>
                      )}
                    </div>
                  </div>
                  <div className="mono" style={{ textAlign: 'right' }}>
                    <strong style={{ color: '#4ade80', fontSize: '0.98rem' }}>
                      Total NF-e: {formatCurrency(Number(nfePreview.valorTotalNota || 0))}
                    </strong>
                    <div style={{ fontSize: '0.72rem', color: 'var(--gray)' }}>
                      {nfeItems.filter((i) => i.selecionado).length} de {nfeItems.length} item(ns) selecionado(s)
                    </div>
                  </div>
                </div>

                {/* Opções da Importação + Markup Rápido */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                  <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: '0.8rem' }}>
                    {!nfePreview.fornecedor?.fornecedorExistenteId && (
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={nfeCriarFornecedor}
                          onChange={(e) => setNfeCriarFornecedor(e.target.checked)}
                          style={{ accentColor: 'var(--red)' }}
                        />
                        Cadastrar fornecedor automaticamente
                      </label>
                    )}
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={nfeEnriquecerNovos}
                        onChange={(e) => setNfeEnriquecerNovos(e.target.checked)}
                        style={{ accentColor: '#3b82f6' }}
                      />
                      Enriquecer peças novas (descrição, specs, aplicações e medidas)
                    </label>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer', color: '#fde68a' }}>
                      <input
                        type="checkbox"
                        checked={nfePreencherFoto}
                        onChange={(e) => setNfePreencherFoto(e.target.checked)}
                        style={{ accentColor: '#f59e0b' }}
                      />
                      Preencher foto de capa automática para peças novas/sem foto
                    </label>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--gray)' }}>Markup p/ todos (%):</span>
                    <input
                      type="number"
                      min="0"
                      max="10000"
                      step="1"
                      className="mono"
                      value={nfeMarkup}
                      onChange={(e) => setNfeMarkup(sanitizeMaxTwoDecimals(e.target.value))}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          applyMarkupToAllNfeItems(nfeMarkup)
                        }
                      }}
                      style={{
                        width: 66,
                        background: 'var(--bg)',
                        border: '1px solid var(--line)',
                        color: '#fff',
                        borderRadius: 4,
                        padding: '4px 6px',
                        fontSize: '0.75rem',
                      }}
                    />
                    <button
                      type="button"
                      className="admin-icon-btn"
                      style={{ borderColor: 'rgba(34, 197, 94, 0.55)', color: '#4ade80' }}
                      onClick={() => applyMarkupToAllNfeItems(nfeMarkup)}
                    >
                      Aplicar a todos
                    </button>
                    {[30, 40, 50, 60, 80, 100].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        className="admin-icon-btn"
                        onClick={() => applyMarkupToAllNfeItems(pct)}
                        title={`Aplicar +${pct}% de markup em todos os produtos da nota`}
                      >
                        +{pct}%
                      </button>
                    ))}
                  </div>
                </div>

                {/* Aviso inteligente quando há itens em embalagem fechada (CX, FD, PCT...) */}
                {nfeItems.some((it) => it.isPackDetected || it.unidadeXml !== 'UN') && (
                  <div
                    style={{
                      padding: '10px 14px',
                      borderRadius: 8,
                      border: nfeItems.some((it) => it.venderPorUnidade)
                        ? '1px solid rgba(34, 197, 94, 0.45)'
                        : '1px solid rgba(245, 158, 11, 0.4)',
                      background: nfeItems.some((it) => it.venderPorUnidade)
                        ? 'rgba(34, 197, 94, 0.08)'
                        : 'rgba(245, 158, 11, 0.08)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ fontSize: '0.82rem', color: nfeItems.some((it) => it.venderPorUnidade) ? '#bbf7d0' : '#fde68a', lineHeight: 1.45 }}>
                      {nfeItems.some((it) => it.venderPorUnidade) ? (
                        <>
                          <strong>Venda por Unidade (UN) ativa para caixas/embalagens:</strong> o estoque foi multiplicado e o custo/preço de venda foram divididos pela quantidade da caixa automaticamente. Confira abaixo ou ajuste o fator de cada item.
                        </>
                      ) : (
                        <>
                          <strong>Embalagens fechadas detectadas na NF-e:</strong> itens comprados em caixa/fardo/pacote podem ser desmembrados para <strong>venda por unidade (UN)</strong> — o sistema multiplica o estoque e divide o custo automaticamente.
                        </>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                      <button
                        type="button"
                        className="admin-icon-btn"
                        style={{ borderColor: 'rgba(34, 197, 94, 0.6)', color: '#4ade80' }}
                        onClick={() => convertAllDetectedPacksToUnit(true)}
                      >
                        Converter Embalagens p/ Unidade (UN)
                      </button>
                      {nfeItems.some((it) => it.venderPorUnidade) && (
                        <button
                          type="button"
                          className="admin-icon-btn"
                          onClick={() => convertAllDetectedPacksToUnit(false)}
                        >
                          Restaurar Caixa da NF-e
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Tabela Editável dos Itens da NF-e (7 colunas limpas e espaçosas, sem cortar na horizontal) */}
                <div className="admin-table-wrap nfe-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th style={{ width: 34 }}>
                          <input
                            type="checkbox"
                            checked={nfeItems.length > 0 && nfeItems.every((i) => i.selecionado)}
                            onChange={(e) => {
                              const checked = e.target.checked
                              setNfeItems((prev) => prev.map((it) => ({ ...it, selecionado: checked })))
                            }}
                          />
                        </th>
                        <th>Ação</th>
                        <th style={{ minWidth: 320 }}>Produto, Categoria &amp; Dados Fiscais</th>
                        <th>Forma de Venda</th>
                        <th>Qtd Entrada</th>
                        <th>Custo Unit.</th>
                        <th>Markup (%)</th>
                        <th>Preço Venda (R$)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {nfeItems.map((it, idx) => (
                        <tr key={idx} style={{ opacity: it.selecionado ? 1 : 0.45 }}>
                          <td>
                            <input
                              type="checkbox"
                              checked={it.selecionado}
                              onChange={(e) => updateNfeItem(idx, { selecionado: e.target.checked })}
                            />
                          </td>
                          <td>
                            {it.acao === 'ATUALIZAR_ESTOQUE' ? (
                              <div>
                                <span className="admin-badge admin-badge-blue">+ESTOQUE</span>
                                <span className="admin-subtext mono">
                                  Atual: {it.estoqueAtual} → {Number(it.estoqueAtual || 0) + Number(it.quantidadeEntrada || 0)}
                                </span>
                              </div>
                            ) : (
                              <span className="admin-badge admin-badge-green">NOVO</span>
                            )}
                          </td>
                          <td style={{ minWidth: 340 }}>
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                              {it.imagemSugerida && (
                                <img
                                  src={it.imagemSugerida}
                                  alt={it.name}
                                  title="Capa automática sugerida para esta peça"
                                  style={{
                                    width: 44,
                                    height: 44,
                                    borderRadius: 6,
                                    objectFit: 'cover',
                                    border: '1px solid #2d2d35',
                                    flexShrink: 0,
                                    background: '#141418',
                                  }}
                                />
                              )}
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <input
                                  value={it.name}
                                  onChange={(e) => updateNfeItem(idx, { name: e.target.value })}
                                  disabled={it.acao === 'ATUALIZAR_ESTOQUE'}
                                  style={{
                                    width: '100%',
                                    background: 'var(--bg)',
                                    border: '1px solid var(--line)',
                                    color: '#fff',
                                    borderRadius: 5,
                                    padding: '7px 10px',
                                    fontSize: '0.84rem',
                                    fontWeight: 500,
                                    marginBottom: 8,
                                  }}
                                />
                              </div>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                              <select
                                value={it.categoryId || ''}
                                onChange={(e) => updateNfeItem(idx, { categoryId: e.target.value })}
                                disabled={it.acao === 'ATUALIZAR_ESTOQUE'}
                                style={{
                                  background: 'var(--bg)',
                                  border: '1px solid var(--line)',
                                  color: '#fff',
                                  borderRadius: 4,
                                  padding: '4px 8px',
                                  fontSize: '0.75rem',
                                }}
                              >
                                {categories.map((c) => (
                                  <option key={c.id} value={c.id}>{c.name}</option>
                                ))}
                              </select>
                              <span className="mono" style={{ fontSize: '0.7rem', color: 'var(--gray)' }}>
                                SKU: <strong style={{ color: '#e4e4e7' }}>{it.sku || '—'}</strong> · EAN: {it.codigoBarras || 'Sem GTIN'}
                              </span>
                            </div>
                            <div className="mono" style={{ fontSize: '0.68rem', color: 'var(--gray)', marginTop: 5 }}>
                              NCM: <strong style={{ color: '#e4e4e7' }}>{it.ncm || '—'}</strong>
                              {it.cest ? ` · CEST: ${it.cest}` : ''} · CFOP {it.cfop} · CSOSN {it.csosn} · Orig {it.origem} · Venda: <strong style={{ color: it.venderPorUnidade ? '#4ade80' : '#93c5fd' }}>{it.unidadeComercial}</strong>
                            </div>
                          </td>
                          <td style={{ minWidth: 196 }}>
                            <div style={{ display: 'flex', gap: 4, marginBottom: it.venderPorUnidade ? 6 : 0 }}>
                              <button
                                type="button"
                                className="admin-icon-btn"
                                onClick={() => toggleNfeItemUnitSale(idx, false)}
                                title={`Manter exatamente como veio na NF-e (${it.unidadeXml})`}
                                style={{
                                  padding: '4px 7px',
                                  fontSize: '0.7rem',
                                  borderColor: !it.venderPorUnidade ? 'rgba(96, 165, 250, 0.7)' : 'var(--line)',
                                  background: !it.venderPorUnidade ? 'rgba(37, 99, 235, 0.22)' : 'transparent',
                                  color: !it.venderPorUnidade ? '#93c5fd' : 'var(--gray)',
                                  fontWeight: !it.venderPorUnidade ? 700 : 400,
                                }}
                              >
                                NF-e ({it.unidadeXml})
                              </button>
                              <button
                                type="button"
                                className="admin-icon-btn"
                                onClick={() => toggleNfeItemUnitSale(idx, true)}
                                title="Desmembrar embalagem para vender por unidade (UN)"
                                style={{
                                  padding: '4px 7px',
                                  fontSize: '0.7rem',
                                  borderColor: it.venderPorUnidade
                                    ? 'rgba(34, 197, 94, 0.75)'
                                    : it.isPackDetected
                                      ? 'rgba(245, 158, 11, 0.55)'
                                      : 'var(--line)',
                                  background: it.venderPorUnidade
                                    ? 'rgba(34, 197, 94, 0.18)'
                                    : it.isPackDetected
                                      ? 'rgba(245, 158, 11, 0.10)'
                                      : 'transparent',
                                  color: it.venderPorUnidade
                                    ? '#4ade80'
                                    : it.isPackDetected
                                      ? '#fde68a'
                                      : 'var(--gray)',
                                  fontWeight: it.venderPorUnidade ? 700 : 500,
                                }}
                              >
                                Por Unidade
                              </button>
                            </div>

                            {it.venderPorUnidade && (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.7rem' }} className="mono">
                                  <span style={{ color: 'var(--gray)' }}>1 {it.unidadeXml} =</span>
                                  <input
                                    type="number"
                                    min="1"
                                    max="9999"
                                    value={it.unidadesPorEmbalagem}
                                    onChange={(e) => changeNfeItemPackFactor(idx, e.target.value)}
                                    onBlur={() => {
                                      if (!it.unidadesPorEmbalagem || Number(it.unidadesPorEmbalagem) < 1) {
                                        changeNfeItemPackFactor(idx, 1)
                                      }
                                    }}
                                    style={{
                                      width: 52,
                                      background: 'var(--bg)',
                                      border: '1px solid rgba(34, 197, 94, 0.5)',
                                      color: '#4ade80',
                                      fontWeight: 700,
                                      borderRadius: 4,
                                      padding: '2px 5px',
                                      fontSize: '0.74rem',
                                    }}
                                  />
                                  <span style={{ color: '#4ade80' }}>UN</span>
                                </div>
                                <div style={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
                                  {PACK_FACTOR_PRESETS.map((f) => (
                                    <button
                                      key={f}
                                      type="button"
                                      className="mono"
                                      onClick={() => changeNfeItemPackFactor(idx, f)}
                                      style={{
                                        padding: '1px 5px',
                                        fontSize: '0.65rem',
                                        borderRadius: 4,
                                        cursor: 'pointer',
                                        border: Number(it.unidadesPorEmbalagem) === f
                                          ? '1px solid #4ade80'
                                          : '1px solid var(--line)',
                                        background: Number(it.unidadesPorEmbalagem) === f
                                          ? 'rgba(34, 197, 94, 0.2)'
                                          : 'var(--bg)',
                                        color: Number(it.unidadesPorEmbalagem) === f ? '#4ade80' : 'var(--gray)',
                                      }}
                                    >
                                      {f}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}
                          </td>
                          <td>
                            <input
                              type="number"
                              min="1"
                              className="mono"
                              value={it.quantidadeEntrada}
                              onChange={(e) => updateNfeItem(idx, { quantidadeEntrada: Number(e.target.value) })}
                              style={{
                                width: 64,
                                background: 'var(--bg)',
                                border: it.venderPorUnidade ? '1px solid rgba(34, 197, 94, 0.45)' : '1px solid var(--line)',
                                color: it.venderPorUnidade ? '#4ade80' : '#fff',
                                fontWeight: it.venderPorUnidade ? 700 : 400,
                                borderRadius: 4,
                                padding: '5px 6px',
                                fontSize: '0.78rem',
                              }}
                            />
                            <div className="mono" style={{ fontSize: '0.66rem', color: 'var(--gray)', marginTop: 2, whiteSpace: 'nowrap' }}>
                              {it.venderPorUnidade
                                ? `${it.quantidadeXml} ${it.unidadeXml} × ${it.unidadesPorEmbalagem || 1} UN`
                                : it.unidadeComercial}
                            </div>
                          </td>
                          <td className="mono" style={{ whiteSpace: 'nowrap' }}>
                            <div style={{ color: it.venderPorUnidade ? '#4ade80' : '#fff', fontWeight: it.venderPorUnidade ? 700 : 400 }}>
                              {formatCurrency(Number(it.precoCusto || 0))}
                              <span style={{ fontSize: '0.68rem', color: 'var(--gray)' }}> /{it.unidadeComercial}</span>
                            </div>
                            {it.venderPorUnidade && (
                              <div style={{ fontSize: '0.66rem', color: 'var(--gray)' }}>
                                XML: {formatCurrency(Number(it.precoCustoXml || 0))}/{it.unidadeXml}
                              </div>
                            )}
                          </td>
                          <td style={{ minWidth: 120 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                max="10000"
                                className="mono"
                                value={it.markupPercent ?? ''}
                                onChange={(e) => handleNfeItemMarkupChange(idx, e.target.value)}
                                onBlur={() => {
                                  if (it.markupPercent !== '' && Number.isFinite(Number(it.markupPercent))) {
                                    updateNfeItem(idx, { markupPercent: formatCleanPercent(it.markupPercent) })
                                  }
                                }}
                                placeholder="60"
                                title="Markup individual sobre o custo unitário deste item (%)"
                                style={{
                                  width: 66,
                                  background: 'var(--bg)',
                                  border: '1px solid var(--line)',
                                  color: '#fde68a',
                                  fontWeight: 600,
                                  borderRadius: 4,
                                  padding: '5px 6px',
                                  fontSize: '0.78rem',
                                }}
                              />
                              <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--gray)' }}>%</span>
                            </div>
                            <div style={{ display: 'flex', gap: 3, marginTop: 4, flexWrap: 'wrap' }}>
                              {[40, 60, 80, 100].map((pct) => (
                                <button
                                  key={pct}
                                  type="button"
                                  className="mono"
                                  onClick={() => handleNfeItemMarkupChange(idx, String(pct))}
                                  style={{
                                    padding: '1px 4px',
                                    fontSize: '0.62rem',
                                    borderRadius: 3,
                                    cursor: 'pointer',
                                    border: Number(it.markupPercent) === pct
                                      ? '1px solid #f59e0b'
                                      : '1px solid var(--line)',
                                    background: Number(it.markupPercent) === pct
                                      ? 'rgba(245, 158, 11, 0.2)'
                                      : 'var(--bg)',
                                    color: Number(it.markupPercent) === pct ? '#fde68a' : 'var(--gray)',
                                  }}
                                >
                                  +{pct}
                                </button>
                              ))}
                            </div>
                          </td>
                          <td>
                            <input
                              type="number"
                              step="0.01"
                              min="0.01"
                              className="mono"
                              value={it.precoVenda}
                              onChange={(e) => handleNfeItemPriceChange(idx, e.target.value)}
                              onBlur={() => {
                                if (it.precoVenda !== '' && Number.isFinite(Number(it.precoVenda))) {
                                  updateNfeItem(idx, { precoVenda: round2(it.precoVenda).toFixed(2) })
                                }
                              }}
                              style={{
                                width: 92,
                                background: 'var(--bg)',
                                border: '1px solid rgba(34, 197, 94, 0.45)',
                                color: '#4ade80',
                                fontWeight: 700,
                                borderRadius: 4,
                                padding: '5px 7px',
                                fontSize: '0.8rem',
                              }}
                            />
                            {Number(it.precoVenda) > 0 && Number(it.precoCusto) > 0 && (
                              <div className="mono" style={{ fontSize: '0.65rem', color: 'var(--gray)', marginTop: 2, whiteSpace: 'nowrap' }}>
                                Lucro: {formatCurrency(round2(Number(it.precoVenda) - Number(it.precoCusto)))}
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="admin-modal-footer" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => {
                      setNfePreview(null)
                      setNfeItems([])
                    }}
                  >
                    Carregar Outro XML
                  </button>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => setNfeModalOpen(false)}
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={nfeConfirming}
                      onClick={handleConfirmNfeImport}
                    >
                      <FaCheckCircle />{' '}
                      {nfeConfirming
                        ? 'Importando produtos...'
                        : `Importar ${nfeItems.filter((i) => i.selecionado).length} Item(ns) da NF-e`}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
