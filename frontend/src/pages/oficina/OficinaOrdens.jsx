import { useState, useEffect, useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  FaPlus,
  FaWrench,
  FaCar,
  FaCubes,
  FaTools,
  FaCamera,
  FaTimes,
  FaTrash,
  FaPrint,
  FaWhatsapp,
  FaCheckCircle,
  FaCashRegister,
  FaSave,
  FaUpload,
  FaHistory,
  FaSearch,
  FaBan,
  FaArrowLeft,
  FaArrowRight,
  FaUserPlus,
  FaLink,
  FaCopy,
  FaExternalLinkAlt,
  FaClipboardCheck,
  FaCalendarCheck,
  FaBolt,
  FaLock,
  FaComments,
} from 'react-icons/fa'
import AdminLayout from '../../components/AdminLayout'
import CarThumbnail from '../../components/CarThumbnail'
import ServiceStageTimeline from '../../components/oficina/ServiceStageTimeline'
import ChatModal from '../../components/chat/ChatModal'
import { AnimatedSwitchPanel, AnimatedLightbox } from '../../components/MotionPrimitives'
import { adminFetch, adminUpload } from '../../services/adminApi'
import { formatCurrency } from '../../utils/formatCurrency'
import {
  CAR_COLORS,
  CARROCERIAS,
  OS_STATUS_META,
  PAGAMENTO_OS_META,
  ETAPAS_FOTO,
  NIVEIS_COMBUSTIVEL,
  BOXES_OFICINA,
  PERTENCES_ENTRADA,
  SEMAFORO_ITENS,
  COMBOS_REVISAO_RAPIDOS,
  createEmptyChecklist,
  parseChecklistJson,
  countSemaforo,
  buildPublicOsUrl,
  formatPlaca,
  inferirCarroceria,
  fmtDateTime,
  printOrdemServicoA4,
  buildOsWhatsAppUrl,
  formatDocCliente,
  maskDocInput,
  getServiceStageInfo,
} from '../../utils/oficinaUtils'

const EMPTY_OS_FORM = {
  veiculoId: '',
  clienteId: '',
  mecanicoId: '',
  boxElevador: '',
  status: 'ORCAMENTO',
  kmEntrada: '',
  nivelCombustivel: '1/2',
  queixaCliente: '',
  diagnosticoTecnico: '',
  observacoesInternas: '',
  previsaoEntrega: '',
  garantiaDias: '90',
  proximaRevisaoData: '',
  proximaRevisaoKm: '',
  desconto: '0',
  checklist: createEmptyChecklist(),
  itens: [],
}

const EMPTY_NEW_ENTRY = {
  modoCliente: 'NOVO', // 'NOVO' | 'EXISTENTE'
  clienteId: '',
  clienteTipoPessoa: 'PF', // 'PF' | 'PJ'
  clienteNome: '',
  clienteRazaoSocial: '',
  clienteTelefone: '',
  clienteCpf: '',
  clienteCnpj: '',
  clienteEmail: '',
  placa: '',
  montadora: '',
  modelo: '',
  carroceria: 'HATCH',
  cor: 'PRATA',
  anoModelo: new Date().getFullYear(),
  kmAtual: '',
  combustivel: 'FLEX',
}

const WIZARD_STEPS = [
  { num: 1, label: 'Cliente e Carro' },
  { num: 2, label: 'Entrada do Carro' },
  { num: 3, label: 'Peças e Serviços' },
  { num: 4, label: 'Pagamento e Entrega' },
]

function parseNum(val, fallback = 0) {
  if (val === '' || val === null || val === undefined) return fallback
  const n = Number(String(val).replace(',', '.'))
  return Number.isFinite(n) ? n : fallback
}

export default function OficinaOrdens() {
  const [searchParams, setSearchParams] = useSearchParams()
  const statusParam = (searchParams.get('status') || '').toUpperCase()
  const acaoParam = (searchParams.get('acao') || '').toUpperCase()
  const osIdParam = searchParams.get('osId')
  const veiculoIdParam = searchParams.get('veiculoId')

  const [ordens, setOrdens] = useState([])
  const [loading, setLoading] = useState(true)
  const [busca, setBusca] = useState('')
  const [statusFilter, setStatusFilter] = useState(statusParam || 'TODOS')
  const [mecanicoFilter, setMecanicoFilter] = useState('')

  // Catálogos auxiliares
  const [veiculos, setVeiculos] = useState([])
  const [mecanicos, setMecanicos] = useState([])
  const [servicosCatalogo, setServicosCatalogo] = useState([])
  const [montadoras, setMontadoras] = useState([])
  const [clientesOpt, setClientesOpt] = useState([])
  const [clienteBusca, setClienteBusca] = useState('')

  // Modal Assistente 4 Passos
  const [modalOpen, setModalOpen] = useState(false)
  const [chatOsId, setChatOsId] = useState(null)
  const [step, setStep] = useState(1) // 1 | 2 | 3 | 4
  const [stepDir, setStepDir] = useState(1)
  const [step2SubTab, setStep2SubTab] = useState('ENTRADA') // 'ENTRADA' | 'SEMAFORO'
  const [editingOs, setEditingOs] = useState(null)
  const [form, setFormState] = useState(EMPTY_OS_FORM)
  const [isDirty, setIsDirty] = useState(false)
  const [saving, setSaving] = useState(false)

  const setForm = useCallback((updater) => {
    setIsDirty(true)
    setFormState(updater)
  }, [])

  // Passo 1: Busca de carro existente vs Cadastro Novo (Cliente + Carro)
  const [carPickerMode, setCarPickerMode] = useState('BUSCAR') // 'BUSCAR' | 'NOVO'
  const [carSearch, setCarSearch] = useState('')
  const [newEntry, setNewEntry] = useState(EMPTY_NEW_ENTRY)
  const [savingNewEntry, setSavingNewEntry] = useState(false)

  // Passo 3: Peças, Serviços e Fotos
  const [pecaBusca, setPecaBusca] = useState('')
  const [pecaResultados, setPecaResultados] = useState([])
  const [buscandoPeca, setBuscandoPeca] = useState(false)

  const [avulsaNome, setAvulsaNome] = useState('')
  const [avulsaQtd, setAvulsaQtd] = useState('1')
  const [avulsaValor, setAvulsaValor] = useState('')

  const [servSelectId, setServSelectId] = useState('')
  const [servAvulsoNome, setServAvulsoNome] = useState('')
  const [servAvulsoValor, setServAvulsoValor] = useState('')

  const [fotoEtapa, setFotoEtapa] = useState('ENTRADA')
  const [fotoLegenda, setFotoLegenda] = useState('')
  const [uploadingFoto, setUploadingFoto] = useState(false)
  const [lightboxUrl, setLightboxUrl] = useState(null)

  // Passo 4: Pagamento Direto na OS
  const [payForm, setPayForm] = useState({ formaPagamento: 'PIX', parcelas: 1, detalhesPagamento: '' })
  const [processingPay, setProcessingPay] = useState(false)

  const loadOrdens = useCallback(async () => {
    setLoading(true)
    try {
      const list = await adminFetch('/api/admin/oficina/ordens', {
        params: {
          status: statusFilter === 'TODOS' ? '' : statusFilter,
          mecanicoId: mecanicoFilter || '',
          busca,
        },
      })
      setOrdens(Array.isArray(list) ? list : [])
    } catch (err) {
      toast.error(err.message || 'Erro ao carregar Ordens de Serviço')
    } finally {
      setLoading(false)
    }
  }, [statusFilter, mecanicoFilter, busca])

  useEffect(() => {
    const t = setTimeout(loadOrdens, 220)
    return () => clearTimeout(t)
  }, [loadOrdens])

  useEffect(() => {
    setStatusFilter(statusParam || 'TODOS')
  }, [statusParam])

  const loadAuxiliares = useCallback(async () => {
    try {
      const [vList, mList, sList, montList] = await Promise.all([
        adminFetch('/api/admin/oficina/veiculos'),
        adminFetch('/api/admin/oficina/mecanicos'),
        adminFetch('/api/admin/oficina/servicos', { params: { ativo: true } }),
        adminFetch('/api/veiculos/montadoras'),
      ])
      setVeiculos(Array.isArray(vList) ? vList : [])
      setMecanicos(Array.isArray(mList) ? mList : [])
      setServicosCatalogo(Array.isArray(sList) ? sList : [])
      setMontadoras(Array.isArray(montList) ? montList : [])
    } catch {
      // ignore
    }
  }, [])

  useEffect(() => {
    loadAuxiliares()
  }, [loadAuxiliares])

  useEffect(() => {
    if (!modalOpen || carPickerMode !== 'NOVO' || newEntry.modoCliente !== 'EXISTENTE') return
    const t = setTimeout(() => {
      adminFetch('/api/pdv/clientes/buscar', { params: { q: clienteBusca } })
        .then((res) => setClientesOpt(Array.isArray(res) ? res : []))
        .catch(() => setClientesOpt([]))
    }, 200)
    return () => clearTimeout(t)
  }, [modalOpen, carPickerMode, newEntry.modoCliente, clienteBusca])

  useEffect(() => {
    if (!modalOpen || step !== 3) return
    if (!pecaBusca.trim()) {
      setPecaResultados([])
      return
    }
    const t = setTimeout(async () => {
      setBuscandoPeca(true)
      try {
        const res = await adminFetch('/api/pdv/produtos/buscar', { params: { q: pecaBusca.trim() } })
        setPecaResultados(Array.isArray(res) ? res.slice(0, 8) : [])
      } catch {
        setPecaResultados([])
      } finally {
        setBuscandoPeca(false)
      }
    }, 220)
    return () => clearTimeout(t)
  }, [modalOpen, step, pecaBusca])

  const hydrateFormFromOs = (os) => {
    setEditingOs(os)
    setIsDirty(false)
    setFormState({
      veiculoId: String(os.veiculo?.id || ''),
      clienteId: String(os.clienteId || ''),
      mecanicoId: os.mecanicoId ? String(os.mecanicoId) : '',
      boxElevador: os.boxElevador || '',
      status: os.status || 'ORCAMENTO',
      kmEntrada: os.kmEntrada != null ? String(os.kmEntrada) : '',
      nivelCombustivel: os.nivelCombustivel || '1/2',
      queixaCliente: os.queixaCliente || '',
      diagnosticoTecnico: os.diagnosticoTecnico || '',
      observacoesInternas: os.observacoesInternas || '',
      previsaoEntrega: os.previsaoEntrega ? String(os.previsaoEntrega).slice(0, 16) : '',
      garantiaDias: String(os.garantiaDias ?? 90),
      proximaRevisaoData: os.proximaRevisaoData ? String(os.proximaRevisaoData).slice(0, 10) : '',
      proximaRevisaoKm: os.proximaRevisaoKm != null ? String(os.proximaRevisaoKm) : '',
      desconto: os.desconto != null ? String(os.desconto) : '0',
      checklist: parseChecklistJson(os.checklistJson),
      itens: (os.itens || []).map((i) => ({
        _key: `db-${i.id}`,
        id: i.id,
        tipo: i.tipo,
        produtoId: i.produtoId,
        servicoCatalogoId: i.servicoCatalogoId,
        codigoReferencia: i.codigoReferencia || '',
        descricao: i.descricao || '',
        quantidade: String(Number(i.quantidade || 1)),
        valorUnitario: String(Number(i.valorUnitario || 0)),
        desconto: String(Number(i.desconto || 0)),
        estoqueBaixadoQtd: Number(i.estoqueBaixadoQtd || 0),
        mecanicoExecutorId: i.mecanicoExecutorId ? String(i.mecanicoExecutorId) : '',
        observacao: i.observacao || '',
      })),
    })
  }

  const openNewOs = useCallback(
    (preVehicleId = '') => {
      setEditingOs(null)
      setIsDirty(false)
      const vid = preVehicleId ? String(preVehicleId) : ''
      const v = vid ? veiculos.find((x) => String(x.id) === vid) : null
      setFormState({
        ...EMPTY_OS_FORM,
        veiculoId: vid,
        clienteId: v ? String(v.clienteId) : '',
        kmEntrada: v?.kmAtual ? String(v.kmAtual) : '',
      })
      // Se já veio com veículo da Garagem, pula direto para o Passo 2 (Entrada & Diagnóstico)!
      setStep(vid ? 2 : 1)
      setStep2SubTab('ENTRADA')
      setCarPickerMode('BUSCAR')
      setCarSearch('')
      setNewEntry(EMPTY_NEW_ENTRY)
      setPecaBusca('')
      setPecaResultados([])
      setPayForm({ formaPagamento: 'PIX', parcelas: 1, detalhesPagamento: '' })
      setModalOpen(true)
    },
    [veiculos]
  )

  // Completa cliente/KM quando a lista de veículos chega após abrir via ?veiculoId=
  useEffect(() => {
    if (!modalOpen || editingOs || !form.veiculoId || veiculos.length === 0) return
    const v = veiculos.find((x) => String(x.id) === String(form.veiculoId))
    if (v && (!form.clienteId || String(form.clienteId) !== String(v.clienteId))) {
      setForm((p) => ({
        ...p,
        clienteId: String(v.clienteId || ''),
        kmEntrada: p.kmEntrada !== '' ? p.kmEntrada : (v.kmAtual ? String(v.kmAtual) : ''),
      }))
    }
  }, [modalOpen, editingOs, form.veiculoId, form.clienteId, veiculos])

  const openExistingOs = useCallback(async (id, initialStep = null) => {
    try {
      const full = await adminFetch(`/api/admin/oficina/ordens/${id}`)
      hydrateFormFromOs(full)
      // Se já está pronta para retirada ou concluída, abre direto no Passo 4 (Entrega & Pagamento); senão no Passo 3 (Peças & Serviços)
      const autoStep =
        initialStep ||
        (full.status === 'PRONTO_RETIRADA' || full.status === 'CONCLUIDA' || full.statusPagamento === 'PAGO' ? 4 : 3)
      setStep(autoStep)
      setStep2SubTab('ENTRADA')
      setCarPickerMode('BUSCAR')
      setPecaBusca('')
      setPecaResultados([])
      setPayForm({ formaPagamento: 'PIX', parcelas: 1, detalhesPagamento: '' })
      setModalOpen(true)
    } catch (err) {
      toast.error(err.message || 'Não foi possível abrir a Ordem de Serviço')
    }
  }, [])

  useEffect(() => {
    if (acaoParam === 'NOVA') {
      openNewOs(veiculoIdParam || '')
      const next = new URLSearchParams(searchParams)
      next.delete('acao')
      next.delete('veiculoId')
      setSearchParams(next, { replace: true })
    } else if (osIdParam) {
      openExistingOs(osIdParam)
      const next = new URLSearchParams(searchParams)
      next.delete('osId')
      setSearchParams(next, { replace: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [acaoParam, osIdParam])

  const selectedVehicle = useMemo(() => {
    if (form.veiculoId) {
      const found = veiculos.find((v) => String(v.id) === String(form.veiculoId))
      if (found) return found
    }
    return editingOs?.veiculo || null
  }, [form.veiculoId, veiculos, editingOs])

  const filteredVeiculos = useMemo(() => {
    const q = carSearch.trim().toLowerCase()
    const qPlaca = carSearch.replace(/[^A-Za-z0-9]/g, '').toUpperCase()
    if (!q) return veiculos
    return veiculos.filter((v) => {
      const placa = String(v.placa || '').toUpperCase()
      const modelo = `${v.montadora || ''} ${v.modelo || ''}`.toLowerCase()
      const cli = String(v.clienteNome || '').toLowerCase()
      return (qPlaca && placa.includes(qPlaca)) || modelo.includes(q) || cli.includes(q)
    })
  }, [veiculos, carSearch])

  const isLocked = editingOs?.status === 'CANCELADA' || editingOs?.statusPagamento === 'PAGO'

  const totals = useMemo(() => {
    let pecas = 0
    let servicos = 0
    form.itens.forEach((it) => {
      const liq = Math.max(
        0,
        parseNum(it.quantidade, 0) * parseNum(it.valorUnitario, 0) - parseNum(it.desconto, 0)
      )
      if (it.tipo === 'SERVICO') servicos += liq
      else pecas += liq
    })
    const desc = Math.min(pecas + servicos, Math.max(0, parseNum(form.desconto, 0)))
    return {
      pecas,
      servicos,
      desconto: desc,
      total: Math.max(0, pecas + servicos - desc),
    }
  }, [form.itens, form.desconto])

  // Passo 1 -> Cadastrar Cliente Novo (se necessário) + Veículo em 1 único clique e avançar para Passo 2
  const handleCreateNewClientAndCar = async (e) => {
    e.preventDefault()
    if (newEntry.modoCliente === 'NOVO' && !newEntry.clienteNome.trim()) {
      toast.error('Informe o nome do cliente.')
      return
    }
    if (newEntry.modoCliente === 'EXISTENTE' && !newEntry.clienteId) {
      toast.error('Selecione o cliente na lista.')
      return
    }
    if (!newEntry.placa.trim() || !newEntry.montadora.trim() || !newEntry.modelo.trim()) {
      toast.error('Preencha Placa, Montadora e Modelo do carro.')
      return
    }

    setSavingNewEntry(true)
    try {
      let clienteIdFinal = newEntry.clienteId ? Number(newEntry.clienteId) : null

      if (newEntry.modoCliente === 'NOVO') {
        const isPj = newEntry.clienteTipoPessoa === 'PJ'
        if (isPj && !newEntry.clienteCnpj.trim()) {
          toast.error('Informe o CNPJ da empresa.')
          setSavingNewEntry(false)
          return
        }
        const clienteCriado = await adminFetch('/api/admin/oficina/clientes/rapido', {
          method: 'POST',
          body: {
            nome: newEntry.clienteNome.trim(),
            telefone: newEntry.clienteTelefone.trim() || null,
            tipoPessoa: newEntry.clienteTipoPessoa,
            cpf: isPj ? null : newEntry.clienteCpf.trim() || null,
            cnpj: isPj ? newEntry.clienteCnpj.trim() : null,
            razaoSocial: isPj ? newEntry.clienteRazaoSocial.trim() || null : null,
            email: newEntry.clienteEmail.trim() || null,
          },
        })
        clienteIdFinal = clienteCriado.id
      }

      const carroCriado = await adminFetch('/api/admin/oficina/veiculos', {
        method: 'POST',
        body: {
          clienteId: clienteIdFinal,
          placa: newEntry.placa.trim(),
          montadora: newEntry.montadora.trim(),
          modelo: newEntry.modelo.trim(),
          carroceria: newEntry.carroceria || inferirCarroceria(newEntry.modelo),
          cor: newEntry.cor || 'PRATA',
          anoFabricacao: Number(newEntry.anoModelo) || null,
          anoModelo: Number(newEntry.anoModelo) || null,
          kmAtual: newEntry.kmAtual !== '' ? Number(newEntry.kmAtual) : 0,
          combustivel: newEntry.combustivel || 'FLEX',
        },
      })

      await loadAuxiliares()
      setForm((p) => ({
        ...p,
        veiculoId: String(carroCriado.id),
        clienteId: String(carroCriado.clienteId),
        kmEntrada: carroCriado.kmAtual ? String(carroCriado.kmAtual) : '',
      }))
      setNewEntry(EMPTY_NEW_ENTRY)
      setCarPickerMode('BUSCAR')
      toast.success(`Cliente e veículo ${formatPlaca(carroCriado.placa)} registrados! Agora informe o que será feito.`)
      setStep(2)
    } catch (err) {
      toast.error(err.message || 'Erro ao cadastrar cliente e veículo')
    } finally {
      setSavingNewEntry(false)
    }
  }

  // Salvar OS no backend (retorna a OS salva)
  const buildOsPayload = () => {
    const prevRaw = (form.previsaoEntrega || '').trim()
    const previsaoIso = prevRaw ? (prevRaw.length === 16 ? `${prevRaw}:00` : prevRaw) : null
    return {
      veiculoId: form.veiculoId ? Number(form.veiculoId) : null,
      clienteId: form.clienteId ? Number(form.clienteId) : null,
      mecanicoId: form.mecanicoId ? Number(form.mecanicoId) : null,
      status: form.status,
      kmEntrada: form.kmEntrada !== '' ? Math.max(0, Math.round(parseNum(form.kmEntrada, 0))) : null,
      nivelCombustivel: form.nivelCombustivel,
      queixaCliente: form.queixaCliente,
      diagnosticoTecnico: form.diagnosticoTecnico,
      observacoesInternas: form.observacoesInternas,
      previsaoEntrega: previsaoIso,
      garantiaDias: Math.max(0, Math.round(parseNum(form.garantiaDias, 90))),
      desconto: Math.max(0, parseNum(form.desconto, 0)),
      boxElevador: form.boxElevador || null,
      checklistJson: JSON.stringify(form.checklist || createEmptyChecklist()),
      proximaRevisaoData: form.proximaRevisaoData || null,
      proximaRevisaoKm: form.proximaRevisaoKm !== '' ? Math.max(0, Math.round(parseNum(form.proximaRevisaoKm, 0))) : null,
      itens: form.itens.map((it) => ({
        id: it.id || null,
        tipo: it.tipo,
        produtoId: it.produtoId || null,
        servicoCatalogoId: it.servicoCatalogoId || null,
        codigoReferencia: it.codigoReferencia || null,
        descricao: it.descricao,
        quantidade: Math.max(0.1, parseNum(it.quantidade, 1)),
        valorUnitario: Math.max(0, parseNum(it.valorUnitario, 0)),
        desconto: Math.max(0, parseNum(it.desconto, 0)),
        mecanicoExecutorId: it.mecanicoExecutorId ? Number(it.mecanicoExecutorId) : null,
        observacao: it.observacao || null,
      })),
    }
  }

  const saveOsSilentlyOrToast = async (silent = false) => {
    if (!form.veiculoId) {
      toast.error('Selecione ou cadastre o carro no Passo 1 primeiro.')
      setStep(1)
      return null
    }
    if (isLocked) return editingOs
    setSaving(true)
    try {
      let saved
      if (editingOs) {
        saved = await adminFetch(`/api/admin/oficina/ordens/${editingOs.id}`, {
          method: 'PUT',
          body: buildOsPayload(),
        })
        if (!silent) toast.success(`OS ${saved.numeroOs} salva!`)
      } else {
        saved = await adminFetch('/api/admin/oficina/ordens', {
          method: 'POST',
          body: buildOsPayload(),
        })
        if (!silent) toast.success(`OS ${saved.numeroOs} aberta com sucesso!`)
      }
      hydrateFormFromOs(saved)
      loadOrdens()
      return saved
    } catch (err) {
      toast.error(err.message || 'Erro ao salvar Ordem de Serviço')
      return null
    } finally {
      setSaving(false)
    }
  }

  const handleGoToStep = async (targetStep) => {
    if (targetStep === step) return
    if (targetStep > 1 && !form.veiculoId) {
      toast.error('Escolha ou cadastre o veículo no Passo 1 primeiro.')
      return
    }
    // Salva automaticamente sempre que avançar para Passo 3/4 OU sair de um passo com alterações pendentes
    const shouldAutoSave =
      !isLocked &&
      Boolean(form.veiculoId) &&
      (targetStep === 3 || targetStep === 4 || (editingOs && isDirty))

    if (shouldAutoSave) {
      const saved = await saveOsSilentlyOrToast(true)
      if (!saved) return
    }
    setStepDir(targetStep > step ? 1 : -1)
    setStep(targetStep)
  }

  const handleCloseModal = async () => {
    if (saving || uploadingFoto || processingPay) return
    if (isDirty && !isLocked && form.veiculoId) {
      const querSalvar = window.confirm(
        'Você fez alterações nesta Ordem de Serviço que ainda não foram salvas. Deseja SALVAR antes de fechar?'
      )
      if (querSalvar) {
        const saved = await saveOsSilentlyOrToast(false)
        if (!saved) return
      }
    }
    setIsDirty(false)
    setModalOpen(false)
  }

  // Itens da OS
  const addPecaEstoque = (prod) => {
    const existingIdx = form.itens.findIndex(
      (i) => i.tipo === 'PECA_ESTOQUE' && Number(i.produtoId) === Number(prod.id)
    )
    if (existingIdx >= 0) {
      setForm((p) => ({
        ...p,
        itens: p.itens.map((it, idx) =>
          idx === existingIdx ? { ...it, quantidade: String(parseNum(it.quantidade, 1) + 1) } : it
        ),
      }))
    } else {
      setForm((p) => ({
        ...p,
        itens: [
          ...p.itens,
          {
            _key: `pe-${prod.id}-${Date.now()}`,
            tipo: 'PECA_ESTOQUE',
            produtoId: prod.id,
            codigoReferencia: prod.sku || prod.codigoBarras || '',
            descricao: prod.name,
            quantidade: '1',
            valorUnitario: String(Number(prod.price || 0)),
            desconto: '0',
            estoqueBaixadoQtd: 0,
            mecanicoExecutorId: '',
            observacao: '',
          },
        ],
      }))
    }
    setPecaBusca('')
    setPecaResultados([])
    toast.success(`Peça "${prod.name}" adicionada!`, { duration: 1300 })
  }

  const addPecaAvulsa = () => {
    if (!avulsaNome.trim()) {
      toast.error('Digite o nome da peça.')
      return
    }
    const nome = avulsaNome.trim()
    setForm((p) => ({
      ...p,
      itens: [
        ...p.itens,
        {
          _key: `pa-${Date.now()}`,
          tipo: 'PECA_AVULSA',
          produtoId: null,
          codigoReferencia: '',
          descricao: nome,
          quantidade: String(Math.max(0.1, parseNum(avulsaQtd, 1))),
          valorUnitario: String(Math.max(0, parseNum(avulsaValor, 0))),
          desconto: '0',
          estoqueBaixadoQtd: 0,
          mecanicoExecutorId: '',
          observacao: '',
        },
      ],
    }))
    setAvulsaNome('')
    setAvulsaQtd('1')
    setAvulsaValor('')
    toast.success(`Peça avulsa "${nome}" adicionada!`, { duration: 1400 })
  }

  const addServicoCatalogo = (directId = null) => {
    const targetId = directId || servSelectId
    const s = servicosCatalogo.find((x) => String(x.id) === String(targetId))
    if (!s) return
    setForm((p) => ({
      ...p,
      itens: [
        ...p.itens,
        {
          _key: `sc-${s.id}-${Date.now()}`,
          tipo: 'SERVICO',
          servicoCatalogoId: s.id,
          codigoReferencia: s.categoria || '',
          descricao: s.nome,
          quantidade: '1',
          valorUnitario: String(Number(s.precoPadrao || 0)),
          desconto: '0',
          estoqueBaixadoQtd: 0,
          mecanicoExecutorId: form.mecanicoId || '',
          observacao: '',
        },
      ],
    }))
    setServSelectId('')
    toast.success(`Serviço "${s.nome}" adicionado!`, { duration: 1400 })
  }

  const addServicoAvulso = () => {
    if (!servAvulsoNome.trim()) {
      toast.error('Digite o nome do serviço.')
      return
    }
    const nome = servAvulsoNome.trim()
    setForm((p) => ({
      ...p,
      itens: [
        ...p.itens,
        {
          _key: `sa-${Date.now()}`,
          tipo: 'SERVICO',
          servicoCatalogoId: null,
          codigoReferencia: '',
          descricao: nome,
          quantidade: '1',
          valorUnitario: String(Math.max(0, parseNum(servAvulsoValor, 0))),
          desconto: '0',
          estoqueBaixadoQtd: 0,
          mecanicoExecutorId: form.mecanicoId || '',
          observacao: '',
        },
      ],
    }))
    setServAvulsoNome('')
    setServAvulsoValor('')
    toast.success(`Serviço "${nome}" adicionado!`, { duration: 1400 })
  }

  const updateItemField = (key, field, value) => {
    setForm((p) => ({
      ...p,
      itens: p.itens.map((it) => (it._key === key ? { ...it, [field]: value } : it)),
    }))
  }

  const removeItem = (key) => {
    setForm((p) => ({
      ...p,
      itens: p.itens.filter((it) => it._key !== key),
    }))
  }

  // ---- Helpers do Checklist de Entrada & Inspeção Multipontos Semáforo ----
  const togglePertence = (key) => {
    if (isLocked) return
    setForm((p) => {
      const curr = p.checklist?.pertences || []
      const next = curr.includes(key) ? curr.filter((k) => k !== key) : [...curr, key]
      return { ...p, checklist: { ...p.checklist, pertences: next } }
    })
  }

  const setSemaforoItem = (key, status, notaOverride = undefined) => {
    if (isLocked) return
    setForm((p) => {
      const prevSem = p.checklist?.semaforo || {}
      const existing = prevSem[key] || {}
      const nextStatus = status === null ? undefined : status
      const nextSem = { ...prevSem }
      if (!nextStatus) {
        delete nextSem[key]
      } else {
        nextSem[key] = {
          status: nextStatus,
          nota: notaOverride !== undefined ? notaOverride : (existing.nota || ''),
        }
      }
      return { ...p, checklist: { ...p.checklist, semaforo: nextSem } }
    })
  }

  const marcarTodosSemaforoOk = () => {
    if (isLocked) return
    setForm((p) => {
      const nextSem = { ...(p.checklist?.semaforo || {}) }
      SEMAFORO_ITENS.forEach((it) => {
        if (!nextSem[it.key]) {
          nextSem[it.key] = { status: 'OK', nota: '' }
        }
      })
      return { ...p, checklist: { ...p.checklist, semaforo: nextSem } }
    })
    toast.success('Itens pendentes marcados como OK (Verde)! Ajuste apenas o que precisar de atenção.')
  }

  const aplicarComboRevisao = (combo) => {
    if (isLocked) return
    const novosItens = combo.servicos.map((s, idx) => ({
      _key: `combo-${combo.id}-${Date.now()}-${idx}`,
      tipo: 'SERVICO',
      servicoCatalogoId: null,
      codigoReferencia: 'COMBO',
      descricao: s.descricao,
      quantidade: '1',
      valorUnitario: String(Number(s.valorUnitario || 0)),
      desconto: '0',
      estoqueBaixadoQtd: 0,
      mecanicoExecutorId: form.mecanicoId || '',
      observacao: '',
    }))
    setForm((p) => ({ ...p, itens: [...p.itens, ...novosItens] }))
    toast.success(`Pacote "${combo.label}" adicionado! Você pode ajustar valores na tabela abaixo.`)
  }

  const aplicarPresetProximaRevisao = (meses, addKm) => {
    if (isLocked) return
    const d = new Date()
    d.setMonth(d.getMonth() + meses)
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    const kmBase = Number(form.kmEntrada || selectedVehicle?.kmAtual || 0)
    const proxKm = kmBase > 0 ? String(kmBase + addKm) : ''
    setForm((p) => ({
      ...p,
      proximaRevisaoData: iso,
      proximaRevisaoKm: proxKm || p.proximaRevisaoKm,
    }))
    toast.success(`Próxima revisão definida para +${meses} meses${proxKm ? ` (${Number(proxKm).toLocaleString('pt-BR')} km)` : ''}!`)
  }

  const copiarLinkPublicoOs = async () => {
    const url = buildPublicOsUrl(editingOs?.tokenPublico)
    if (!url) {
      toast.error('Salve a OS primeiro para gerar o link do cliente.')
      return
    }
    try {
      await navigator.clipboard.writeText(url)
      toast.success('Link de acompanhamento copiado! Agora é só colar no WhatsApp do cliente.')
    } catch {
      window.prompt('Copie o link abaixo para enviar ao cliente:', url)
    }
  }

  const semaforoStats = useMemo(() => countSemaforo(form.checklist), [form.checklist])

  // Upload de fotos na OS (sempre salva peças/serviços pendentes antes e NUNCA sobrescreve o formulário local!)
  const handleUploadOsFotos = async (e) => {
    const files = e.target.files
    if (!files || files.length === 0) return

    let targetOs = editingOs
    if (!targetOs || (isDirty && !isLocked)) {
      targetOs = await saveOsSilentlyOrToast(true)
      if (!targetOs) {
        e.target.value = ''
        return
      }
    }

    setUploadingFoto(true)
    try {
      const up = await adminUpload('/api/admin/uploads/oficina', files)
      const urls = up?.urls || (up?.url ? [up.url] : [])
      if (urls.length === 0) {
        toast.error('Nenhuma foto válida foi enviada.')
        return
      }
      let latest = targetOs
      for (const url of urls) {
        latest = await adminFetch(`/api/admin/oficina/ordens/${targetOs.id}/fotos`, {
          method: 'POST',
          body: { url, etapa: fotoEtapa, legenda: fotoLegenda },
        })
      }
      // Atualiza SOMENTE fotos/eventos da OS sem jamais apagar serviços/peças digitados no formulário
      setEditingOs((prev) =>
        prev
          ? { ...prev, fotos: latest.fotos, eventos: latest.eventos, atualizadoEm: latest.atualizadoEm }
          : latest
      )
      setFotoLegenda('')
      loadOrdens()
      toast.success(`${urls.length} foto(s) salva(s) na OS!`)
    } catch (err) {
      toast.error(err.message || 'Erro ao anexar fotos')
    } finally {
      setUploadingFoto(false)
      e.target.value = ''
    }
  }

  const handleRemoverFoto = async (fotoId) => {
    if (!editingOs) return
    try {
      const updated = await adminFetch(`/api/admin/oficina/ordens/${editingOs.id}/fotos/${fotoId}`, {
        method: 'DELETE',
      })
      // Preserva intactos os itens/serviços não salvos no formulário
      setEditingOs((prev) =>
        prev
          ? { ...prev, fotos: updated.fotos, eventos: updated.eventos, atualizadoEm: updated.atualizadoEm }
          : updated
      )
      loadOrdens()
      toast.success('Foto removida.')
    } catch (err) {
      toast.error(err.message || 'Erro ao remover foto')
    }
  }

  // Excluir OS definitivamente (ADMIN e FUNCIONARIO) — estorna peças reservadas ao estoque
  const excluirOsPorId = async (osId, numeroOs) => {
    const ok = window.confirm(
      `EXCLUIR DEFINITIVAMENTE a ${numeroOs || 'OS'}?\n\n` +
        'Esta ação não pode ser desfeita. As peças reservadas voltam ao estoque automaticamente e todo o histórico/fotos da OS serão apagados.\n\n' +
        'Se o cliente só desistiu, prefira "Cancelar OS" para manter o registro.'
    )
    if (!ok) return false
    setSaving(true)
    try {
      await adminFetch(`/api/admin/oficina/ordens/${osId}`, { method: 'DELETE' })
      toast.success(`${numeroOs || 'OS'} excluída e peças devolvidas ao estoque.`)
      loadOrdens()
      return true
    } catch (err) {
      toast.error(err.message || 'Não foi possível excluir a OS')
      return false
    } finally {
      setSaving(false)
    }
  }

  const handleExcluirOsAberta = async () => {
    if (!editingOs) return
    const done = await excluirOsPorId(editingOs.id, editingOs.numeroOs)
    if (done) {
      setIsDirty(false)
      setModalOpen(false)
    }
  }

  // Mudança rápida de etapa pela Linha do Tempo (salva itens pendentes antes e atualiza em 1 clique)
  const handleChangeOsStage = async (novoStatus, irParaPasso4 = false) => {
    if (!editingOs || isLocked) return
    setSaving(true)
    try {
      let targetOs = editingOs
      if (isDirty) {
        const saved = await saveOsSilentlyOrToast(true)
        if (!saved) return
        targetOs = saved
      }
      const updated = await adminFetch(`/api/admin/oficina/ordens/${targetOs.id}/status`, {
        method: 'PATCH',
        body: { status: novoStatus },
      })
      hydrateFormFromOs(updated)
      loadOrdens()
      if (novoStatus === 'PRONTO_RETIRADA') {
        toast.success('Serviço finalizado (Pronto p/ Retirar)! O pagamento já está liberado.')
        if (irParaPasso4) {
          setStepDir(1)
          setStep(4)
        }
      } else {
        toast.success(`Etapa atualizada para: ${OS_STATUS_META[novoStatus]?.label || novoStatus}`)
      }
    } catch (err) {
      toast.error(err.message || 'Não foi possível alterar a etapa da OS')
    } finally {
      setSaving(false)
    }
  }

  // Avanço rápido de etapa direto na tabela de listagem
  const handleQuickAdvanceInTable = async (osRow, novoStatus) => {
    setSaving(true)
    try {
      await adminFetch(`/api/admin/oficina/ordens/${osRow.id}/status`, {
        method: 'PATCH',
        body: { status: novoStatus },
      })
      toast.success(
        novoStatus === 'PRONTO_RETIRADA'
          ? `${osRow.numeroOs} marcada como Pronto p/ Retirar! Pagamento liberado.`
          : `${osRow.numeroOs} avançou para ${OS_STATUS_META[novoStatus]?.label || novoStatus}`
      )
      loadOrdens()
    } catch (err) {
      toast.error(err.message || 'Não foi possível avançar a etapa')
    } finally {
      setSaving(false)
    }
  }

  // Cancelar OS
  const handleCancelarOs = async () => {
    if (!editingOs) return
    const motivo = window.prompt('Motivo do cancelamento (as peças reservadas voltarão ao estoque automaticamente):')
    if (motivo === null) return
    setSaving(true)
    try {
      const updated = await adminFetch(`/api/admin/oficina/ordens/${editingOs.id}/status`, {
        method: 'PATCH',
        body: { status: 'CANCELADA', observacao: motivo },
      })
      hydrateFormFromOs(updated)
      loadOrdens()
      toast.success('Ordem de Serviço cancelada e peças devolvidas ao estoque.')
    } catch (err) {
      toast.error(err.message || 'Erro ao cancelar OS')
    } finally {
      setSaving(false)
    }
  }

  // Pagamento Direto na OS (Passo 4) — garante que próxima revisão e alterações pendentes sejam salvas antes
  const handleConfirmPayInOs = async (e) => {
    e.preventDefault()
    if (!editingOs) return
    setProcessingPay(true)
    try {
      let targetOs = editingOs
      if (isDirty && !isLocked) {
        const saved = await saveOsSilentlyOrToast(true)
        if (!saved) return
        targetOs = saved
      }
      const updated = await adminFetch(`/api/admin/oficina/ordens/${targetOs.id}/receber`, {
        method: 'POST',
        body: {
          formaPagamento: payForm.formaPagamento,
          parcelas: Number(payForm.parcelas) || 1,
          detalhesPagamento: payForm.detalhesPagamento || null,
        },
      })
      hydrateFormFromOs(updated)
      loadOrdens()
      toast.success(`OS ${updated.numeroOs} paga e concluída! Já pode imprimir a OS quitada para o cliente.`)
    } catch (err) {
      toast.error(err.message || 'Erro ao finalizar pagamento da OS')
    } finally {
      setProcessingPay(false)
    }
  }

  // Enviar para Caixa PDV (Passo 4) — garante que próxima revisão e alterações pendentes sejam salvas antes
  const handleEnviarPdv = async () => {
    if (!editingOs) return
    setSaving(true)
    try {
      let targetOs = editingOs
      if (isDirty && !isLocked) {
        const saved = await saveOsSilentlyOrToast(true)
        if (!saved) return
        targetOs = saved
      }
      const updated = await adminFetch(`/api/admin/oficina/ordens/${targetOs.id}/enviar-pdv`, {
        method: 'POST',
      })
      hydrateFormFromOs(updated)
      loadOrdens()
      toast.success(`OS ${updated.numeroOs} enviada para o Caixa PDV! Abra "OS Oficina" no PDV para receber.`)
    } catch (err) {
      toast.error(err.message || 'Erro ao enviar ao PDV')
    } finally {
      setSaving(false)
    }
  }

  const handlePrintCurrentOs = async () => {
    let targetOs = editingOs
    if (isDirty && !isLocked && form.veiculoId) {
      const saved = await saveOsSilentlyOrToast(true)
      if (!saved) return
      targetOs = saved
    }
    if (targetOs) printOrdemServicoA4(targetOs)
  }

  const handleWhatsAppCurrentOs = async () => {
    let targetOs = editingOs
    if (isDirty && !isLocked && form.veiculoId) {
      const saved = await saveOsSilentlyOrToast(true)
      if (!saved) return
      targetOs = saved
    }
    if (targetOs) window.open(buildOsWhatsAppUrl(targetOs), '_blank', 'noopener,noreferrer')
  }

  const newEntryMontadoraObj = montadoras.find(
    (m) => m.name.toLowerCase() === String(newEntry.montadora || '').toLowerCase()
  )

  return (
    <AdminLayout
      eyebrow="Centro Automotivo · Atendimento & Serviços"
      title="Ordens de Serviço & Orçamentos"
      subtitle="Receba o carro, lance peças e serviços, e receba o pagamento."
      actions={
        <button
          type="button"
          className="btn btn-primary"
          style={{ background: '#d97706', borderColor: '#f59e0b' }}
          onClick={() => openNewOs()}
        >
          <FaPlus /> Receber carro
        </button>
      }
    >
      {/* Filtros da lista */}
      <div className="admin-toolbar panel" style={{ flexWrap: 'wrap', gap: 10 }}>
        <input
          className="admin-search-input"
          placeholder="Buscar por placa, cliente ou modelo..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        <select
          className="admin-select"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value)
            setSearchParams({ status: e.target.value }, { replace: true })
          }}
        >
          <option value="TODOS">Todas as situações</option>
          {Object.entries(OS_STATUS_META).map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </select>
        <select
          className="admin-select"
          value={mecanicoFilter}
          onChange={(e) => setMecanicoFilter(e.target.value)}
        >
          <option value="">Todos os mecânicos</option>
          {mecanicos.map((m) => (
            <option key={m.id} value={m.id}>{m.nome}</option>
          ))}
        </select>
      </div>

      {/* Lista de OS */}
      <div className="admin-card panel">
        {loading ? (
          <div className="skeleton" style={{ height: 280 }} />
        ) : ordens.length === 0 ? (
          <div style={{ padding: 40, textAlign: 'center', color: 'var(--gray)' }}>
            <p style={{ marginBottom: 14, fontSize: '0.95rem' }}>
              Nenhuma Ordem de Serviço encontrada. Clique abaixo para receber o primeiro carro!
            </p>
            <button
              type="button"
              className="btn btn-primary"
              style={{ background: '#d97706', borderColor: '#f59e0b' }}
              onClick={() => openNewOs()}
            >
              <FaPlus /> Receber carro
            </button>
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Veículo</th>
                  <th>Nº OS / Cliente</th>
                  <th>Mecânico</th>
                  <th>Situação</th>
                  <th>Pagamento</th>
                  <th>Total</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {ordens.map((o) => {
                  const pg = PAGAMENTO_OS_META[o.statusPagamento] || PAGAMENTO_OS_META.PENDENTE
                  const stageInfo = getServiceStageInfo(o.status, o.statusPagamento)
                  return (
                    <tr key={o.id} style={{ cursor: 'pointer' }} onClick={() => openExistingOs(o.id)}>
                      <td style={{ width: 130 }}>
                        <CarThumbnail
                          montadora={o.montadora}
                          modelo={o.modelo}
                          carroceria={o.carroceria}
                          cor={o.cor}
                          placa={o.placa}
                          fotoUrl={o.veiculoFotoUrl}
                          size="sm"
                        />
                      </td>
                      <td>
                        <strong className="mono" style={{ color: '#fbbf24' }}>{o.numeroOs}</strong>
                        <span className="admin-subtext" style={{ color: 'var(--white)', fontWeight: 600 }}>
                          {o.montadora} {o.modelo} {o.anoModelo || ''}
                        </span>
                        <span className="admin-subtext">
                          {o.clienteNome} · {fmtDateTime(o.criadoEm)}
                        </span>
                      </td>
                      <td>
                        <strong>{o.mecanicoNome || 'Não atribuído'}</strong>
                        <span className="admin-subtext mono">
                          {o.quantidadeItens} item(ns) · {o.quantidadeFotos} foto(s)
                        </span>
                      </td>
                      <td style={{ minWidth: 165 }}>
                        <ServiceStageTimeline
                          mode="compact"
                          status={o.status}
                          statusPagamento={o.statusPagamento}
                        />
                        {o.estoqueBaixado && (
                          <span className="admin-subtext mono" style={{ color: '#86efac', marginTop: 4 }}>
                            ✓ Peças reservadas
                          </span>
                        )}
                      </td>
                      <td>
                        <span className={`admin-badge ${pg.cls}`}>{pg.label}</span>
                        {o.formaPagamento && <span className="admin-subtext mono">{o.formaPagamento}</span>}
                      </td>
                      <td className="mono">
                        <span className="admin-subtext">
                          {o.quantidadeItens} item(ns)
                        </span>
                        <strong style={{ color: '#4ade80', fontSize: '0.98rem' }}>
                          {formatCurrency(Number(o.total || 0))}
                        </strong>
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <div className="ofc-patio-actions">
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => openExistingOs(o.id, 3)}
                          >
                            Abrir OS
                          </button>
                          <button
                            type="button"
                            className="admin-icon-btn"
                            style={{ borderColor: 'rgba(245, 158, 11, 0.45)', color: '#fde68a' }}
                            title="Abrir chat com o cliente sobre esta OS"
                            onClick={() => setChatOsId(o.id)}
                          >
                            <FaComments /> Chat
                          </button>
                          {stageInfo.canPay ? (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              style={{ background: '#16a34a', borderColor: '#16a34a' }}
                              onClick={() => openExistingOs(o.id, 4)}
                            >
                              Receber e Entregar
                            </button>
                          ) : stageInfo.nextAction && !stageInfo.isPaid && !stageInfo.isCanceled ? (
                            <button
                              type="button"
                              className="admin-icon-btn"
                              style={{
                                borderColor:
                                  stageInfo.nextAction.nextStatus === 'PRONTO_RETIRADA'
                                    ? 'rgba(34,197,94,0.55)'
                                    : 'rgba(245,158,11,0.55)',
                                color:
                                  stageInfo.nextAction.nextStatus === 'PRONTO_RETIRADA'
                                    ? '#86efac'
                                    : '#fde68a',
                              }}
                              disabled={saving}
                              onClick={() => handleQuickAdvanceInTable(o, stageInfo.nextAction.nextStatus)}
                              title={`Avançar etapa para: ${stageInfo.nextAction.label}`}
                            >
                              {stageInfo.nextAction.shortLabel} →
                            </button>
                          ) : null}
                          <button
                            type="button"
                            className="admin-icon-btn"
                            style={{ color: '#f87171' }}
                            title="Excluir OS definitivamente"
                            disabled={saving}
                            onClick={() => excluirOsPorId(o.id, o.numeroOs)}
                          >
                            <FaTrash /> Excluir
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

      {/* ==================== ASSISTENTE GUIADO DE 4 PASSOS DA OS ==================== */}
      {modalOpen && (
        <div className="admin-modal-backdrop" onClick={handleCloseModal}>
          <div className="admin-modal ofc-os-modal panel" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <FaWrench style={{ color: '#f59e0b' }} />
                  {editingOs ? `${editingOs.numeroOs} — ${selectedVehicle?.montadora || ''} ${selectedVehicle?.modelo || ''}` : 'Receber carro (Nova OS)'}
                </h2>
                {editingOs && (
                  <>
                    <span className={`admin-badge ${OS_STATUS_META[editingOs.status]?.cls || 'admin-badge-gray'}`}>
                      {OS_STATUS_META[editingOs.status]?.label || editingOs.status}
                    </span>
                    <span className={`admin-badge ${PAGAMENTO_OS_META[editingOs.statusPagamento]?.cls || 'admin-badge-amber'}`}>
                      {PAGAMENTO_OS_META[editingOs.statusPagamento]?.label || editingOs.statusPagamento}
                    </span>
                  </>
                )}
                {isDirty && !isLocked && (
                  <span className="admin-badge admin-badge-amber" title="Clique em Salvar Rascunho ou avance para gravar">
                    ● Alterações não salvas
                  </span>
                )}
              </div>
              <button type="button" className="admin-modal-close" onClick={handleCloseModal}>
                <FaTimes />
              </button>
            </div>

            {/* LINHA DO TEMPO INTERATIVA DA SITUAÇÃO DO SERVIÇO (1 CLIQUE PARA ADMIN E MECÂNICO) */}
            {editingOs && (
              <ServiceStageTimeline
                mode="interactive"
                status={editingOs.status}
                statusPagamento={editingOs.statusPagamento}
                busy={saving || processingPay}
                disabled={isLocked}
                onChangeStatus={(novoSt) => handleChangeOsStage(novoSt, false)}
                onGoToPayment={() => handleGoToStep(4)}
              />
            )}

            {/* ABAS DOS 4 PASSOS DE PREENCHIMENTO DA OS */}
            <div className="ofc-wizard-steps" role="tablist">
              {WIZARD_STEPS.map((st) => {
                const isActive = step === st.num
                const isDone =
                  (st.num === 1 && Boolean(form.veiculoId) && step > 1) ||
                  (st.num === 2 && Boolean(editingOs) && step > 2) ||
                  (st.num === 3 && Boolean(editingOs) && step > 3) ||
                  (st.num === 4 && editingOs?.statusPagamento === 'PAGO')
                const disabled = st.num > 1 && !form.veiculoId
                return (
                  <button
                    key={st.num}
                    type="button"
                    disabled={disabled}
                    className={`ofc-wizard-step ${isActive ? 'is-active' : isDone ? 'is-done' : ''}`}
                    onClick={() => handleGoToStep(st.num)}
                  >
                    <span className="ofc-wizard-dot">{isDone && !isActive ? '✓' : st.num}</span>
                    <span className="ofc-wizard-step-label">{st.label}</span>
                  </button>
                )
              })}
            </div>

            {/* ==================== PASSOS ANIMADOS DO ASSISTENTE ==================== */}
            <AnimatedSwitchPanel activeKey={`step-${step}`} direction={stepDir}>
            {/* ==================== PASSO 1: CLIENTE & CARRO ==================== */}
            {step === 1 && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '1.05rem' }}>Passo 1 · Qual é o carro?</h3>
                    <span className="admin-subtext">
                      Digite a placa se o carro já veio antes. Se não, toque em <strong>Cliente ou Carro Novo</strong>.
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className={`btn btn-sm ${carPickerMode === 'BUSCAR' ? 'btn-primary' : 'btn-outline'}`}
                      onClick={() => setCarPickerMode('BUSCAR')}
                    >
                      <FaSearch /> Carro já cadastrado ({veiculos.length})
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${carPickerMode === 'NOVO' ? 'btn-primary' : 'btn-outline'}`}
                      style={carPickerMode === 'NOVO' ? { background: '#d97706', borderColor: '#f59e0b' } : { borderColor: 'rgba(245,158,11,0.5)', color: '#fde68a' }}
                      onClick={() => setCarPickerMode('NOVO')}
                    >
                      <FaUserPlus /> + Cliente ou Carro Novo
                    </button>
                  </div>
                </div>

                {carPickerMode === 'BUSCAR' ? (
                  <div>
                    <div style={{ position: 'relative', marginBottom: 14 }}>
                      <FaSearch style={{ position: 'absolute', left: 12, top: 13, color: 'var(--gray)' }} />
                      <input
                        style={{ width: '100%', paddingLeft: 36, fontSize: '0.95rem', height: 42 }}
                        placeholder="Digite a PLACA (ex: ABC1D23) ou o NOME do cliente..."
                        value={carSearch}
                        onChange={(e) => setCarSearch(e.target.value)}
                      />
                    </div>

                    {filteredVeiculos.length === 0 ? (
                      <div className="panel" style={{ padding: 28, textAlign: 'center', background: 'var(--surface-2)' }}>
                        <p style={{ margin: '0 0 12px', color: 'var(--gray)' }}>
                          Nenhum carro encontrado {carSearch ? `para "${carSearch}"` : 'na garagem'}.
                        </p>
                        <button
                          type="button"
                          className="btn btn-primary"
                          style={{ background: '#d97706', borderColor: '#f59e0b' }}
                          onClick={() => {
                            setNewEntry((p) => ({ ...p, placa: carSearch.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 7) }))
                            setCarPickerMode('NOVO')
                          }}
                        >
                          <FaUserPlus /> Cadastrar Cliente e Carro Agora
                        </button>
                      </div>
                    ) : (
                      <div className="ofc-car-picker-grid">
                        {filteredVeiculos.map((v) => {
                          const isSel = String(form.veiculoId) === String(v.id)
                          return (
                            <button
                              key={v.id}
                              type="button"
                              className={`ofc-car-picker-card ${isSel ? 'is-selected' : ''}`}
                              onClick={() => {
                                setForm((p) => ({
                                  ...p,
                                  veiculoId: String(v.id),
                                  clienteId: String(v.clienteId || ''),
                                  kmEntrada: v.kmAtual ? String(v.kmAtual) : p.kmEntrada,
                                }))
                              }}
                            >
                              <CarThumbnail
                                montadora={v.montadora}
                                modelo={v.modelo}
                                carroceria={v.carroceria}
                                cor={v.cor}
                                placa={v.placa}
                                fotoUrl={v.fotoUrl}
                                size="md"
                              />
                              <div>
                                <strong style={{ display: 'block', fontSize: '0.92rem' }}>
                                  {v.montadora} {v.modelo} {v.anoModelo || ''}
                                </strong>
                                <span className="admin-subtext">{v.clienteNome}</span>
                                <span className="admin-subtext mono">{Number(v.kmAtual || 0).toLocaleString('pt-BR')} km</span>
                              </div>
                            </button>
                          )
                        })}
                      </div>
                    )}

                    <div className="ofc-os-footer">
                      <span className="admin-subtext">
                        {selectedVehicle
                          ? `Selecionado: ${selectedVehicle.montadora} ${selectedVehicle.modelo} (${formatPlaca(selectedVehicle.placa)}) — ${selectedVehicle.clienteNome}`
                          : 'Toque no cartão do carro acima para continuar.'}
                      </span>
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={!form.veiculoId}
                        onClick={() => handleGoToStep(2)}
                      >
                        Continuar para Entrada <FaArrowRight />
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleCreateNewClientAndCar}>
                    <div className="ofc-os-grid-geral">
                      {/* Preview da miniatura */}
                      <div className="panel" style={{ padding: 14, background: 'var(--surface-2)' }}>
                        <CarThumbnail
                          montadora={newEntry.montadora}
                          modelo={newEntry.modelo}
                          carroceria={newEntry.carroceria}
                          cor={newEntry.cor}
                          placa={newEntry.placa || 'ABC1D23'}
                          size="lg"
                        />
                        <p className="admin-subtext" style={{ marginTop: 10, textAlign: 'center' }}>
                          O cliente <strong>não precisa criar senha nem e-mail</strong>. Informe apenas Nome, Telefone e os dados do carro!
                        </p>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                        {/* Bloco 1: Cliente */}
                        <div className="panel" style={{ padding: 14, background: 'var(--surface-2)' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                            <strong style={{ color: '#fde68a' }}>1. Dados do Cliente</strong>
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button
                                type="button"
                                className={`admin-icon-btn ${newEntry.modoCliente === 'NOVO' ? 'is-active' : ''}`}
                                style={newEntry.modoCliente === 'NOVO' ? { borderColor: '#f59e0b', color: '#fff', background: 'rgba(245,158,11,0.16)' } : undefined}
                                onClick={() => setNewEntry((p) => ({ ...p, modoCliente: 'NOVO' }))}
                              >
                                Cliente Novo (na hora)
                              </button>
                              <button
                                type="button"
                                className={`admin-icon-btn ${newEntry.modoCliente === 'EXISTENTE' ? 'is-active' : ''}`}
                                style={newEntry.modoCliente === 'EXISTENTE' ? { borderColor: '#f59e0b', color: '#fff', background: 'rgba(245,158,11,0.16)' } : undefined}
                                onClick={() => setNewEntry((p) => ({ ...p, modoCliente: 'EXISTENTE' }))}
                              >
                                Já é cliente da loja
                              </button>
                            </div>
                          </div>

                          {newEntry.modoCliente === 'NOVO' ? (
                            <div className="admin-form-grid">
                              <div className="form-field admin-form-full" style={{ marginBottom: 2 }}>
                                <div style={{ display: 'flex', gap: 8 }}>
                                  <button
                                    type="button"
                                    className="admin-icon-btn"
                                    style={
                                      newEntry.clienteTipoPessoa !== 'PJ'
                                        ? { borderColor: '#f59e0b', color: '#fff', background: 'rgba(245,158,11,0.18)', fontWeight: 700 }
                                        : undefined
                                    }
                                    onClick={() => setNewEntry((p) => ({ ...p, clienteTipoPessoa: 'PF' }))}
                                  >
                                    Pessoa Física (CPF opcional)
                                  </button>
                                  <button
                                    type="button"
                                    className="admin-icon-btn"
                                    style={
                                      newEntry.clienteTipoPessoa === 'PJ'
                                        ? { borderColor: '#f59e0b', color: '#fde68a', background: 'rgba(245,158,11,0.18)', fontWeight: 700 }
                                        : undefined
                                    }
                                    onClick={() => setNewEntry((p) => ({ ...p, clienteTipoPessoa: 'PJ' }))}
                                  >
                                    Empresa / Frota (CNPJ)
                                  </button>
                                </div>
                              </div>

                              <div className="form-field">
                                <label>
                                  {newEntry.clienteTipoPessoa === 'PJ'
                                    ? 'Nome Fantasia / Responsável *'
                                    : 'Nome do Cliente *'}
                                </label>
                                <input
                                  placeholder={
                                    newEntry.clienteTipoPessoa === 'PJ'
                                      ? 'Ex: Locadora Alfa / Marcos'
                                      : 'Ex: José da Silva'
                                  }
                                  value={newEntry.clienteNome}
                                  onChange={(e) => setNewEntry((p) => ({ ...p, clienteNome: e.target.value }))}
                                  required
                                />
                              </div>

                              <div className="form-field">
                                <label>WhatsApp / Telefone (opcional)</label>
                                <input
                                  placeholder="(11) 99999-0000"
                                  value={newEntry.clienteTelefone}
                                  onChange={(e) => setNewEntry((p) => ({ ...p, clienteTelefone: e.target.value }))}
                                />
                              </div>

                              {newEntry.clienteTipoPessoa === 'PJ' ? (
                                <>
                                  <div className="form-field">
                                    <label>CNPJ da Empresa *</label>
                                    <input
                                      className="mono"
                                      placeholder="00.000.000/0000-00"
                                      value={newEntry.clienteCnpj}
                                      onChange={(e) =>
                                        setNewEntry((p) => ({
                                          ...p,
                                          clienteCnpj: maskDocInput(e.target.value, 'PJ'),
                                        }))
                                      }
                                      required
                                    />
                                  </div>
                                  <div className="form-field">
                                    <label>Razão Social (opcional)</label>
                                    <input
                                      placeholder="Ex: Alfa Locação de Veículos LTDA"
                                      value={newEntry.clienteRazaoSocial}
                                      onChange={(e) =>
                                        setNewEntry((p) => ({ ...p, clienteRazaoSocial: e.target.value }))
                                      }
                                    />
                                  </div>
                                </>
                              ) : (
                                <div className="form-field">
                                  <label>CPF (opcional — fica em branco se não informado)</label>
                                  <input
                                    className="mono"
                                    placeholder="000.000.000-00 (opcional)"
                                    value={newEntry.clienteCpf}
                                    onChange={(e) =>
                                      setNewEntry((p) => ({
                                        ...p,
                                        clienteCpf: maskDocInput(e.target.value, 'PF'),
                                      }))
                                    }
                                  />
                                </div>
                              )}

                              <div className="form-field">
                                <label>E-mail (opcional — fica em branco se não informado)</label>
                                <input
                                  type="email"
                                  placeholder="opcional"
                                  value={newEntry.clienteEmail}
                                  onChange={(e) => setNewEntry((p) => ({ ...p, clienteEmail: e.target.value }))}
                                />
                              </div>
                            </div>
                          ) : (
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.3fr', gap: 8 }}>
                              <input
                                placeholder="Filtrar cliente por nome, CPF, CNPJ ou telefone..."
                                value={clienteBusca}
                                onChange={(e) => setClienteBusca(e.target.value)}
                              />
                              <select
                                value={newEntry.clienteId}
                                onChange={(e) => setNewEntry((p) => ({ ...p, clienteId: e.target.value }))}
                                required
                              >
                                <option value="">Selecione o cliente...</option>
                                {clientesOpt.map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.tipoPessoa === 'PJ' || c.cnpj ? '[CNPJ] ' : ''}
                                    {c.nome}
                                    {c.cnpj || c.cpf ? ` · ${formatDocCliente(c.cpf, c.cnpj)}` : ''}
                                    {c.telefone ? ` · ${c.telefone}` : ''}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                        </div>

                        {/* Bloco 2: Carro */}
                        <div className="panel" style={{ padding: 14, background: 'var(--surface-2)' }}>
                          <strong style={{ display: 'block', color: '#fde68a', marginBottom: 10 }}>2. Dados do Carro</strong>
                          <div className="admin-form-grid">
                            <div className="form-field">
                              <label>Placa *</label>
                              <input
                                className="mono"
                                style={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em' }}
                                placeholder="ABC-1D23"
                                maxLength={8}
                                value={newEntry.placa}
                                onChange={(e) => setNewEntry((p) => ({ ...p, placa: e.target.value.toUpperCase() }))}
                                required
                              />
                            </div>
                            <div className="form-field">
                              <label>Montadora *</label>
                              <input
                                list="new-entry-montadoras"
                                placeholder="Ex: Chevrolet, Fiat, VW..."
                                value={newEntry.montadora}
                                onChange={(e) => setNewEntry((p) => ({ ...p, montadora: e.target.value }))}
                                required
                              />
                              <datalist id="new-entry-montadoras">
                                {montadoras.map((m) => <option key={m.id} value={m.name} />)}
                              </datalist>
                            </div>
                            <div className="form-field">
                              <label>Modelo *</label>
                              <input
                                list="new-entry-modelos"
                                placeholder="Ex: Onix, Gol, Corolla..."
                                value={newEntry.modelo}
                                onChange={(e) => {
                                  const val = e.target.value
                                  setNewEntry((p) => ({ ...p, modelo: val, carroceria: inferirCarroceria(val) }))
                                }}
                                required
                              />
                              <datalist id="new-entry-modelos">
                                {(newEntryMontadoraObj?.modelos || []).map((m) => <option key={m.id} value={m.nome} />)}
                              </datalist>
                            </div>
                            <details className="ofc-more admin-form-full"><summary>Mais dados do carro (opcional): ano, KM, cor e tipo</summary><div className="admin-form-grid" style={{ marginTop: 14 }}>
                            <div className="form-field">
                              <label>Ano / KM Atual</label>
                              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                                <input
                                  type="number"
                                  className="mono"
                                  placeholder="Ano"
                                  value={newEntry.anoModelo}
                                  onChange={(e) => setNewEntry((p) => ({ ...p, anoModelo: e.target.value }))}
                                />
                                <input
                                  type="number"
                                  className="mono"
                                  placeholder="KM"
                                  value={newEntry.kmAtual}
                                  onChange={(e) => setNewEntry((p) => ({ ...p, kmAtual: e.target.value }))}
                                />
                              </div>
                            </div>
                            <div className="form-field admin-form-full">
                              <label>Cor do Carro</label>
                              <div className="ofc-color-grid">
                                {CAR_COLORS.map((c) => (
                                  <button
                                    key={c.key}
                                    type="button"
                                    className={`ofc-color-chip ${newEntry.cor === c.key ? 'is-selected' : ''}`}
                                    onClick={() => setNewEntry((p) => ({ ...p, cor: c.key }))}
                                  >
                                    <span className="ofc-color-dot" style={{ background: c.hex }} />
                                    {c.label}
                                  </button>
                                ))}
                              </div>
                            </div>
                            <div className="form-field">
                              <label>Tipo de Carroceria</label>
                              <select
                                value={newEntry.carroceria}
                                onChange={(e) => setNewEntry((p) => ({ ...p, carroceria: e.target.value }))}
                              >
                                {CARROCERIAS.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                              </select>
                            </div>
                            </div></details>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="ofc-os-footer">
                      <button type="button" className="btn btn-outline" onClick={() => setCarPickerMode('BUSCAR')}>
                        <FaArrowLeft /> Voltar à Busca
                      </button>
                      <button
                        type="submit"
                        className="btn btn-primary"
                        style={{ background: '#d97706', borderColor: '#f59e0b' }}
                        disabled={savingNewEntry}
                      >
                        {savingNewEntry ? 'Cadastrando...' : 'Cadastrar e Continuar para Entrada'} <FaArrowRight />
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {/* ==================== PASSO 2: ENTRADA, CHECKLIST & INSPEÇÃO SEMÁFORO ==================== */}
            {step === 2 && (
              <div>
                {/* Sub-abas limpas dentro do Passo 2 para manter zero poluição visual */}
                <div className="ofc-tabs" style={{ marginBottom: 20 }}>
                  <button
                    type="button"
                    className={`ofc-tab-btn ${step2SubTab === 'ENTRADA' ? 'is-active' : ''}`}
                    onClick={() => setStep2SubTab('ENTRADA')}
                  >
                    <FaCar /> Dados da Entrada
                  </button>
                  <button
                    type="button"
                    className={`ofc-tab-btn ${step2SubTab === 'SEMAFORO' ? 'is-active' : ''}`}
                    onClick={() => setStep2SubTab('SEMAFORO')}
                  >
                    <FaClipboardCheck /> Inspeção do Carro (opcional)
                    {semaforoStats.total > 0 && (
                      <span className="admin-badge admin-badge-amber" style={{ marginLeft: 4 }}>
                        {semaforoStats.total}/16
                      </span>
                    )}
                  </button>
                </div>

                <AnimatedSwitchPanel activeKey={step2SubTab}>
                {step2SubTab === 'ENTRADA' ? (
                  <div className="ofc-os-grid-geral">
                    {/* Resumo fixo do carro selecionado */}
                    <div className="panel" style={{ padding: 18, background: 'var(--surface-2)' }}>
                      <CarThumbnail
                        montadora={selectedVehicle?.montadora || ''}
                        modelo={selectedVehicle?.modelo || ''}
                        carroceria={selectedVehicle?.carroceria}
                        cor={selectedVehicle?.cor || 'PRATA'}
                        placa={selectedVehicle?.placa || ''}
                        fotoUrl={selectedVehicle?.fotoUrl}
                        size="lg"
                      />
                      {selectedVehicle && (
                        <div style={{ marginTop: 14, fontSize: '0.88rem', display: 'flex', flexDirection: 'column', gap: 5 }}>
                          <strong style={{ color: '#fff', fontSize: '1.05rem' }}>
                            {selectedVehicle.montadora} {selectedVehicle.modelo} {selectedVehicle.anoModelo || ''}
                          </strong>
                          <span className="mono" style={{ color: '#fbbf24' }}>
                            Placa: {formatPlaca(selectedVehicle.placa)} · Cor: {selectedVehicle.cor}
                          </span>
                          <span style={{ color: 'var(--gray)' }}>
                            Cliente: <strong style={{ color: '#fff' }}>{selectedVehicle.clienteNome}</strong>
                          </span>
                          {selectedVehicle.clienteTelefone && (
                            <span className="mono" style={{ color: 'var(--gray)' }}>
                              WhatsApp: {selectedVehicle.clienteTelefone}
                            </span>
                          )}
                        </div>
                      )}
                      {!isLocked && (
                        <button
                          type="button"
                          className="btn btn-outline ofc-preview-btn"
                          onClick={() => handleGoToStep(1)}
                        >
                          <FaCar /> Trocar Carro / Cliente
                        </button>
                      )}
                    </div>

                    {/* Campos claros da entrada na oficina */}
                    <div className="admin-form-grid">
                      <div className="form-field admin-form-full">
                        <label>O que o cliente relatou ao chegar? (Queixa / Pedido)</label>
                        <textarea
                          rows={2}
                          disabled={isLocked}
                          placeholder="Ex: Barulho ao frear na dianteira, luz de injeção acesa, revisão dos 60.000 km..."
                          value={form.queixaCliente}
                          onChange={(e) => setForm((p) => ({ ...p, queixaCliente: e.target.value }))}
                        />
                      </div>

                      <div className="form-field">
                        <label>Mecânico Responsável</label>
                        <select
                          value={form.mecanicoId}
                          disabled={isLocked}
                          onChange={(e) => setForm((p) => ({ ...p, mecanicoId: e.target.value }))}
                        >
                          <option value="">Selecionar mecânico...</option>
                          {mecanicos.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.nome} {m.mecanico ? `· Mecânico (${Number(m.comissaoPct || 0)}%)` : ''}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="form-field">
                        <label>KM na Entrada da Oficina</label>
                        <input
                          type="number"
                          min="0"
                          className="mono"
                          disabled={isLocked}
                          placeholder="Ex: 74200"
                          value={form.kmEntrada}
                          onChange={(e) => setForm((p) => ({ ...p, kmEntrada: e.target.value }))}
                        />
                      </div>

                      <div className="form-field">
                        <label>Previsão de Entrega</label>
                        <input
                          type="datetime-local"
                          disabled={isLocked}
                          value={form.previsaoEntrega}
                          onChange={(e) => setForm((p) => ({ ...p, previsaoEntrega: e.target.value }))}
                        />
                      </div>

                      <details className="ofc-more admin-form-full" open={Boolean(editingOs)}>
                        <summary>Mais detalhes (opcional): box, garantia, combustível, pertences, avarias e diagnóstico</summary>
                        <div className="admin-form-grid" style={{ marginTop: 14 }}>
                      <div className="form-field">
                        <label>Box / Elevador (Local no Pátio)</label>
                        <select
                          value={form.boxElevador}
                          disabled={isLocked}
                          onChange={(e) => setForm((p) => ({ ...p, boxElevador: e.target.value }))}
                        >
                          <option value="">Sem box definido</option>
                          {BOXES_OFICINA.map((b) => (
                            <option key={b} value={b}>{b}</option>
                          ))}
                        </select>
                      </div>

                      <div className="form-field">
                        <label>Garantia do Serviço (dias)</label>
                        <input
                          type="number"
                          min="0"
                          className="mono"
                          disabled={isLocked}
                          value={form.garantiaDias}
                          onChange={(e) => setForm((p) => ({ ...p, garantiaDias: e.target.value }))}
                        />
                      </div>

                      <div className="form-field admin-form-full">
                        <label>Combustível no Tanque na Entrada</label>
                        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 4 }}>
                          {NIVEIS_COMBUSTIVEL.map((n) => (
                            <button
                              key={n}
                              type="button"
                              disabled={isLocked}
                              className={`ofc-color-chip ${form.nivelCombustivel === n ? 'is-selected' : ''}`}
                              style={{ padding: '8px 14px', fontSize: '0.84rem' }}
                              onClick={() => setForm((p) => ({ ...p, nivelCombustivel: n }))}
                            >
                              {n}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Checklist Rápido de Pertences na Recepção (proteção jurídica) */}
                      <div className="form-field admin-form-full">
                        <label>Checklist de Recepção — Itens Conferidos na Entrada (opcional)</label>
                        <div className="ofc-check-chips" style={{ marginTop: 6 }}>
                          {PERTENCES_ENTRADA.map((pItem) => {
                            const checked = (form.checklist?.pertences || []).includes(pItem.key)
                            return (
                              <button
                                key={pItem.key}
                                type="button"
                                disabled={isLocked}
                                className={`ofc-check-chip ${checked ? 'is-checked' : ''}`}
                                onClick={() => togglePertence(pItem.key)}
                              >
                                {checked ? '✓' : '+'} {pItem.label}
                              </button>
                            )
                          })}
                        </div>
                      </div>

                      <div className="form-field admin-form-full">
                        <label>Avarias / Riscos observados na entrada (sai na OS impressa)</label>
                        <input
                          disabled={isLocked}
                          placeholder="Ex: Pequeno risco no para-choque traseiro direito, calota dianteira esquerda riscada..."
                          value={form.checklist?.avariasEntrada || ''}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              checklist: { ...p.checklist, avariasEntrada: e.target.value },
                            }))
                          }
                        />
                      </div>

                      <div className="form-field admin-form-full">
                        <label>Diagnóstico Técnico / Resumo do que foi feito (sai na OS e no link do cliente)</label>
                        <textarea
                          rows={3}
                          disabled={isLocked}
                          placeholder="Descreva o defeito encontrado, medições e serviços executados no veículo..."
                          value={form.diagnosticoTecnico}
                          onChange={(e) => setForm((p) => ({ ...p, diagnosticoTecnico: e.target.value }))}
                        />
                      </div>
                        </div>
                      </details>
                    </div>
                  </div>
                ) : (
                  /* ---- SUB-ABA 2B: INSPEÇÃO MULTIPONTOS SEMÁFORO (HIGH TORQUE / KAIZEN) ---- */
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                    <div className="ofc-semaforo-header">
                      <div>
                        <strong style={{ display: 'block', fontSize: '1rem' }}>
                          Inspeção Multipontos &ldquo;Semáforo&rdquo; (Laudo Visual do Cliente)
                        </strong>
                        <span className="admin-subtext">
                          Marque o estado de cada sistema do carro. Esse laudo colorido sai na OS impressa e no link de aprovação online!
                        </span>
                      </div>
                      <div className="ofc-semaforo-pills">
                        <span className="ofc-semaforo-pill is-ok">🟢 {semaforoStats.ok} OK</span>
                        <span className="ofc-semaforo-pill is-atencao">🟡 {semaforoStats.atencao} Atenção</span>
                        <span className="ofc-semaforo-pill is-critico">🔴 {semaforoStats.critico} Crítico</span>
                        {!isLocked && (
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={marcarTodosSemaforoOk}
                          >
                            ✓ Marcar Restantes como OK
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="ofc-semaforo-grid">
                      {SEMAFORO_ITENS.map((item) => {
                        const val = form.checklist?.semaforo?.[item.key]
                        const st = typeof val === 'string' ? val : val?.status || ''
                        const nota = typeof val === 'object' ? val?.nota || '' : ''
                        return (
                          <div
                            key={item.key}
                            className={`ofc-semaforo-item ${
                              st === 'OK' ? 'is-ok' : st === 'ATENCAO' ? 'is-atencao' : st === 'CRITICO' ? 'is-critico' : ''
                            }`}
                          >
                            <div className="ofc-semaforo-row">
                              <div>
                                <span className="mono" style={{ fontSize: '0.68rem', color: 'var(--gray)', display: 'block' }}>
                                  {item.grupo}
                                </span>
                                <strong style={{ fontSize: '0.9rem' }}>{item.label}</strong>
                              </div>
                              <div className="ofc-semaforo-btns">
                                <button
                                  type="button"
                                  disabled={isLocked}
                                  className={`ofc-semaforo-btn is-ok ${st === 'OK' ? 'is-active' : ''}`}
                                  onClick={() => setSemaforoItem(item.key, st === 'OK' ? null : 'OK')}
                                >
                                  OK
                                </button>
                                <button
                                  type="button"
                                  disabled={isLocked}
                                  className={`ofc-semaforo-btn is-atencao ${st === 'ATENCAO' ? 'is-active' : ''}`}
                                  onClick={() => setSemaforoItem(item.key, st === 'ATENCAO' ? null : 'ATENCAO')}
                                >
                                  Atenção
                                </button>
                                <button
                                  type="button"
                                  disabled={isLocked}
                                  className={`ofc-semaforo-btn is-critico ${st === 'CRITICO' ? 'is-active' : ''}`}
                                  onClick={() => setSemaforoItem(item.key, st === 'CRITICO' ? null : 'CRITICO')}
                                >
                                  Crítico
                                </button>
                              </div>
                            </div>
                            {(st === 'ATENCAO' || st === 'CRITICO' || nota) && (
                              <input
                                disabled={isLocked}
                                placeholder="Nota técnica rápida (ex: pastilha com 2mm, vazando retentor)..."
                                value={nota}
                                onChange={(e) => setSemaforoItem(item.key, st || 'ATENCAO', e.target.value)}
                              />
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}
                </AnimatedSwitchPanel>

                <div className="ofc-os-footer">
                  <button type="button" className="btn btn-outline" onClick={() => handleGoToStep(1)}>
                    <FaArrowLeft /> Voltar
                  </button>
                  <div className="ofc-os-footer-group">
                    {step2SubTab === 'ENTRADA' && (
                      <button
                        type="button"
                        className="btn btn-outline"
                        style={{ borderColor: 'rgba(245,158,11,0.5)', color: '#fde68a' }}
                        onClick={() => setStep2SubTab('SEMAFORO')}
                      >
                        <FaClipboardCheck /> Inspeção do carro (opcional)
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={saving}
                      onClick={() => handleGoToStep(3)}
                    >
                      {saving ? 'Salvando...' : 'Salvar e Lançar Peças & Serviços'} <FaArrowRight />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== PASSO 3: PEÇAS, SERVIÇOS & FOTOS ==================== */}
            {step === 3 && (
              <div>
                {!isLocked && (
                  <div className="panel" style={{ padding: 16, background: 'var(--surface-2)', marginBottom: 18 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                      <strong style={{ color: '#fde68a', display: 'flex', alignItems: 'center', gap: 7, fontSize: '0.92rem' }}>
                        <FaBolt /> Serviços prontos (1 toque)
                      </strong>
                      <span className="admin-subtext" style={{ margin: 0 }}>
                        Toque para adicionar. Você pode mudar o valor na lista abaixo.
                      </span>
                    </div>
                    <div className="ofc-combo-strip">
                      {COMBOS_REVISAO_RAPIDOS.map((combo) => (
                        <button
                          key={combo.id}
                          type="button"
                          className="ofc-combo-btn"
                          onClick={() => aplicarComboRevisao(combo)}
                        >
                          <FaPlus size={11} /> {combo.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {!isLocked && (
                  <div className="ofc-os-grid-itens">
                    {/* Bloco Peças */}
                    <div className="panel" style={{ padding: 14, background: 'var(--surface-2)' }}>
                      <h4 style={{ margin: '0 0 10px', display: 'flex', alignItems: 'center', gap: 6, color: '#fca5a5' }}>
                        <FaCubes /> Peças
                      </h4>
                      <div style={{ position: 'relative', marginBottom: 10 }}>
                        <FaSearch style={{ position: 'absolute', left: 11, top: 13, color: 'var(--gray)', fontSize: '0.8rem', pointerEvents: 'none' }} />
                        <input
                          style={{ width: '100%', paddingLeft: 32 }}
                          placeholder="Buscar peça pelo nome ou código..."
                          value={pecaBusca}
                          onChange={(e) => setPecaBusca(e.target.value)}
                        />
                        {buscandoPeca && <span className="admin-subtext">Buscando...</span>}
                        {pecaResultados.length > 0 && (
                          <div
                            className="panel"
                            style={{
                              position: 'absolute',
                              zIndex: 20,
                              left: 0,
                              right: 0,
                              top: '100%',
                              marginTop: 4,
                              maxHeight: 220,
                              overflowY: 'auto',
                              padding: 6,
                              background: '#141416',
                              borderColor: 'var(--red)',
                            }}
                          >
                            {pecaResultados.map((prod) => (
                              <button
                                key={prod.id}
                                type="button"
                                onClick={() => addPecaEstoque(prod)}
                                style={{
                                  width: '100%',
                                  textAlign: 'left',
                                  padding: '8px 10px',
                                  background: 'transparent',
                                  border: 'none',
                                  borderBottom: '1px solid rgba(255,255,255,0.06)',
                                  color: '#fff',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  gap: 8,
                                }}
                              >
                                <span>
                                  <strong>{prod.name}</strong>
                                  <span className="admin-subtext mono">
                                    SKU: {prod.sku || '—'} · Estoque: {prod.stock} un.
                                  </span>
                                </span>
                                <strong className="mono" style={{ color: '#4ade80', whiteSpace: 'nowrap' }}>
                                  {formatCurrency(Number(prod.price || 0))}
                                </strong>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 10 }}>
                        <span className="admin-subtext" style={{ display: 'block', marginBottom: 6 }}>
                          Peça que não está no estoque (comprada fora):
                        </span>
                        <div className="ofc-inline-add-3">
                          <input
                            placeholder="Nome da peça"
                            value={avulsaNome}
                            onChange={(e) => setAvulsaNome(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault()
                                addPecaAvulsa()
                              }
                            }}
                          />
                          <input
                            type="number"
                            step="0.5"
                            min="0.1"
                            placeholder="Qtd"
                            className="mono"
                            value={avulsaQtd}
                            onChange={(e) => setAvulsaQtd(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault()
                                addPecaAvulsa()
                              }
                            }}
                          />
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="R$ Unit"
                            className="mono"
                            value={avulsaValor}
                            onChange={(e) => setAvulsaValor(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault()
                                addPecaAvulsa()
                              }
                            }}
                          />
                          <button
                            type="button"
                            className={`btn btn-sm ${avulsaNome.trim() ? 'btn-primary' : 'btn-outline'}`}
                            style={{ height: 38 }}
                            onClick={addPecaAvulsa}
                            title="Adicionar peça avulsa"
                          >
                            <FaPlus />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Bloco Serviços */}
                    <div className="panel" style={{ padding: 14, background: 'var(--surface-2)' }}>
                      <h4 style={{ margin: '0 0 10px', display: 'flex', alignItems: 'center', gap: 6, color: '#fcd34d' }}>
                        <FaTools /> Serviços (mão de obra)
                      </h4>
                      <div style={{ display: 'flex', gap: 8, marginBottom: 10, alignItems: 'center' }}>
                        <select
                          style={{ flex: 1, minWidth: 0 }}
                          value={servSelectId}
                          onChange={(e) => {
                            const val = e.target.value
                            if (val) {
                              addServicoCatalogo(val)
                            } else {
                              setServSelectId('')
                            }
                          }}
                        >
                          <option value="">Escolher serviço da tabela (inclui na hora)...</option>
                          {servicosCatalogo.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.nome} — {formatCurrency(Number(s.precoPadrao || 0))}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 10 }}>
                        <span className="admin-subtext" style={{ display: 'block', marginBottom: 6 }}>
                          Ou digitar serviço avulso (aperte Enter ou clique em +):
                        </span>
                        <div className="ofc-inline-add-2">
                          <input
                            placeholder="Descrição da mão de obra"
                            value={servAvulsoNome}
                            onChange={(e) => setServAvulsoNome(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault()
                                addServicoAvulso()
                              }
                            }}
                          />
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="R$ Valor"
                            className="mono"
                            value={servAvulsoValor}
                            onChange={(e) => setServAvulsoValor(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault()
                                addServicoAvulso()
                              }
                            }}
                          />
                          <button
                            type="button"
                            className={`btn btn-sm ${servAvulsoNome.trim() ? 'btn-primary' : 'btn-outline'}`}
                            style={{ height: 38 }}
                            onClick={addServicoAvulso}
                            title="Adicionar serviço"
                          >
                            <FaPlus />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Tabela de Itens */}
                {form.itens.length > 0 && (
                  <div className="admin-table-wrap" style={{ marginBottom: 14 }}>
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>O quê</th>
                          <th>Descrição</th>
                          <th style={{ width: 84 }}>Qtd</th>
                          <th style={{ width: 115 }}>Valor (R$)</th>
                          <th style={{ width: 100 }}>Desconto</th>
                          <th style={{ width: 115 }}>Total</th>
                          {!isLocked && <th style={{ width: 46 }}></th>}
                        </tr>
                      </thead>
                      <tbody>
                        {form.itens.map((it) => {
                          const liq = Math.max(
                            0,
                            parseNum(it.quantidade, 0) * parseNum(it.valorUnitario, 0) - parseNum(it.desconto, 0)
                          )
                          return (
                            <tr key={it._key}>
                              <td>
                                <span className={`admin-badge ${it.tipo === 'SERVICO' ? 'admin-badge-amber' : it.tipo === 'PECA_ESTOQUE' ? 'admin-badge-blue' : 'admin-badge-gray'}`}>
                                  {it.tipo === 'SERVICO' ? 'Mão de Obra' : it.tipo === 'PECA_ESTOQUE' ? 'Peça' : 'Peça (fora)'}
                                </span>
                                {it.estoqueBaixadoQtd > 0 && (
                                  <span className="admin-subtext mono" style={{ color: '#86efac' }}>
                                    Reservado: {it.estoqueBaixadoQtd}
                                  </span>
                                )}
                              </td>
                              <td>
                                <input
                                  value={it.descricao}
                                  disabled={isLocked}
                                  onChange={(e) => updateItemField(it._key, 'descricao', e.target.value)}
                                  style={{ width: '100%' }}
                                />
                              </td>
                              <td>
                                <input
                                  type="number"
                                  step="0.5"
                                  min="0.1"
                                  className="mono"
                                  disabled={isLocked}
                                  value={it.quantidade}
                                  onChange={(e) => updateItemField(it._key, 'quantidade', e.target.value)}
                                  style={{ width: 72 }}
                                />
                              </td>
                              <td>
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  className="mono"
                                  disabled={isLocked}
                                  value={it.valorUnitario}
                                  onChange={(e) => updateItemField(it._key, 'valorUnitario', e.target.value)}
                                  style={{ width: 102 }}
                                />
                              </td>
                              <td>
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  className="mono"
                                  disabled={isLocked}
                                  value={it.desconto}
                                  onChange={(e) => updateItemField(it._key, 'desconto', e.target.value)}
                                  style={{ width: 88 }}
                                />
                              </td>
                              <td className="mono" style={{ color: '#4ade80', fontWeight: 700 }}>
                                {formatCurrency(liq)}
                              </td>
                              {!isLocked && (
                                <td>
                                  <button type="button" className="admin-icon-btn" onClick={() => removeItem(it._key)} title="Remover">
                                    <FaTrash />
                                  </button>
                                </td>
                              )}
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Resumo Financeiro */}
                <div className="ofc-summary-bar" style={{ marginBottom: 18 }}>
                  <div className="ofc-summary-cell">
                    <span>Peças</span>
                    <strong className="mono" style={{ color: '#fca5a5' }}>{formatCurrency(totals.pecas)}</strong>
                  </div>
                  <div className="ofc-summary-cell">
                    <span>Mão de obra</span>
                    <strong className="mono" style={{ color: '#fcd34d' }}>{formatCurrency(totals.servicos)}</strong>
                  </div>
                  <div className="ofc-summary-cell">
                    <span>Desconto (R$)</span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className="mono"
                      disabled={isLocked}
                      value={form.desconto}
                      onChange={(e) => setForm((p) => ({ ...p, desconto: e.target.value }))}
                      style={{ width: 120, marginTop: 4 }}
                    />
                  </div>
                  <div className="ofc-summary-cell">
                    <span>Total a pagar</span>
                    <strong className="mono" style={{ color: '#4ade80', fontSize: '1.35rem' }}>
                      {formatCurrency(totals.total)}
                    </strong>
                  </div>
                </div>

                {/* Bloco de Fotos Integrado */}
                <details className="ofc-more" open={(editingOs?.fotos?.length || 0) > 0} style={{ marginBottom: 18 }}>
                  <summary>Fotos do carro (opcional) · {editingOs?.fotos?.length || 0} foto(s)</summary>
                  <div style={{ marginTop: 12 }}>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
                    <select value={fotoEtapa} onChange={(e) => setFotoEtapa(e.target.value)}>
                      {ETAPAS_FOTO.map((e) => <option key={e.key} value={e.key}>{e.label}</option>)}
                    </select>
                    <input
                      style={{ flex: '1 1 220px' }}
                      placeholder="Legenda opcional (ex: Foto do painel/KM, Pastilha gasta...)"
                      value={fotoLegenda}
                      onChange={(e) => setFotoLegenda(e.target.value)}
                    />
                    <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer', margin: 0, height: 38 }}>
                      <FaUpload /> {uploadingFoto ? 'Enviando...' : 'Anexar Foto(s)'}
                      <input
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp"
                        hidden
                        disabled={uploadingFoto}
                        onChange={handleUploadOsFotos}
                      />
                    </label>
                  </div>

                  {(editingOs?.fotos || []).length > 0 && (
                    <div className="ofc-photo-grid">
                      {editingOs.fotos.map((f) => (
                        <div key={f.id} className="ofc-photo-card">
                          <img src={f.url} alt={f.legenda || 'Foto OS'} onClick={() => setLightboxUrl(f.url)} />
                          <div className="ofc-photo-meta">
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span className="admin-badge admin-badge-amber">{f.etapa}</span>
                              <button type="button" className="admin-icon-btn" onClick={() => handleRemoverFoto(f.id)} title="Excluir">
                                <FaTrash size={11} />
                              </button>
                            </div>
                            {f.legenda && <div style={{ color: '#fff', marginTop: 4 }}>{f.legenda}</div>}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  </div>
                </details>

                <div className="ofc-os-footer">
                  <button type="button" className="btn btn-outline" onClick={() => handleGoToStep(2)}>
                    <FaArrowLeft /> Voltar
                  </button>
                  <div className="ofc-os-footer-group">
                    {!isLocked && (
                      <button type="button" className="btn btn-outline" disabled={saving} onClick={() => saveOsSilentlyOrToast(false)}>
                        <FaSave /> {saving ? 'Salvando...' : 'Salvar'}
                      </button>
                    )}
                    {editingOs &&
                      !isLocked &&
                      editingOs.status !== 'PRONTO_RETIRADA' &&
                      editingOs.status !== 'CONCLUIDA' &&
                      form.itens.length > 0 && (
                        <button
                          type="button"
                          className="btn btn-primary"
                          style={{ background: '#16a34a', borderColor: '#22c55e' }}
                          disabled={saving}
                          onClick={() => handleChangeOsStage('PRONTO_RETIRADA', true)}
                        >
                          <FaCheckCircle /> Serviço Terminado · Pronto p/ Retirar
                        </button>
                      )}
                    <button
                      type="button"
                      className={
                        editingOs?.status === 'PRONTO_RETIRADA' ? 'btn btn-primary' : 'btn btn-outline'
                      }
                      style={
                        editingOs?.status === 'PRONTO_RETIRADA'
                          ? { background: '#16a34a', borderColor: '#16a34a' }
                          : { borderColor: 'rgba(245,158,11,0.55)', color: '#fde68a' }
                      }
                      disabled={saving}
                      onClick={() => handleGoToStep(4)}
                    >
                      {editingOs?.status === 'PRONTO_RETIRADA'
                        ? 'Ir para Pagamento e Entrega'
                        : 'Imprimir / Enviar OS ou Ver Entrega'}{' '}
                      <FaArrowRight />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== PASSO 4: ENTREGA, OS DETALHADA & PAGAMENTO ==================== */}
            {step === 4 && editingOs && (
              <div className="ofc-step4">
                {/* Cabeçalho Resumo do Carro & Serviço para conferência rápida com o cliente */}
                <div className="panel ofc-s4-head" style={{ padding: 16, background: 'var(--surface-2)', marginBottom: 16 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '150px 1fr auto', gap: 16, alignItems: 'center' }}>
                    <CarThumbnail
                      montadora={editingOs.veiculo?.montadora || ''}
                      modelo={editingOs.veiculo?.modelo || ''}
                      carroceria={editingOs.veiculo?.carroceria}
                      cor={editingOs.veiculo?.cor || 'PRATA'}
                      placa={editingOs.veiculo?.placa || ''}
                      fotoUrl={editingOs.veiculo?.fotoUrl}
                      size="sm"
                    />
                    <div>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                        <strong className="mono" style={{ color: '#fbbf24', fontSize: '1rem' }}>{editingOs.numeroOs}</strong>
                        <strong style={{ color: '#fff', fontSize: '1.05rem' }}>
                          {editingOs.veiculo?.montadora} {editingOs.veiculo?.modelo} ({formatPlaca(editingOs.veiculo?.placa)})
                        </strong>
                      </div>
                      <div className="admin-subtext" style={{ marginTop: 4 }}>
                        Cliente: <strong style={{ color: '#fff' }}>{editingOs.clienteNome}</strong>
                        {editingOs.clienteTelefone ? ` · WhatsApp: ${editingOs.clienteTelefone}` : ''}
                        {editingOs.mecanicoNome ? ` · Mecânico: ${editingOs.mecanicoNome}` : ''}
                      </div>
                      <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--gray)', marginTop: 3 }}>
                        Entrada: {Number(editingOs.kmEntrada || 0).toLocaleString('pt-BR')} km · Combustível: {editingOs.nivelCombustivel || '—'} · Garantia: {editingOs.garantiaDias || 90} dias · {editingOs.itens?.length || 0} item(ns) · {editingOs.fotos?.length || 0} foto(s)
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--gray)', display: 'block' }}>TOTAL DA OS</span>
                      <strong className="mono" style={{ fontSize: '1.6rem', color: '#4ade80' }}>
                        {formatCurrency(Number(editingOs.total || 0))}
                      </strong>
                    </div>
                  </div>
                </div>

                {/* Bloco 1: Entregar / Imprimir OS Detalhada + Link Online de Acompanhamento & Aprovação */}
                <div className="panel ofc-s4-print" style={{ padding: 20, marginBottom: 18, borderColor: 'rgba(245,158,11,0.4)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 8 }}>
                    <h4 style={{ margin: 0, color: '#fde68a' }}>
                      Imprimir ou enviar a OS ao cliente
                    </h4>
                    {editingOs.aprovadoOnlinePor && (
                      <span className="admin-badge admin-badge-green">
                        ✓ Aprovado online por {editingOs.aprovadoOnlinePor}
                      </span>
                    )}
                  </div>
                  <p className="admin-subtext" style={{ margin: '0 0 14px' }}>
                    Imprima a OS ou envie pelo WhatsApp. O cliente vê as fotos e aprova pelo celular, sem criar conta.
                  </p>
                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={saving}
                      onClick={handlePrintCurrentOs}
                    >
                      <FaPrint /> Imprimir OS
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline"
                      style={{ color: '#4ade80', borderColor: 'rgba(34,197,94,0.5)' }}
                      disabled={saving}
                      onClick={handleWhatsAppCurrentOs}
                    >
                      <FaWhatsapp /> Enviar para o cliente (WhatsApp)
                    </button>
                    {editingOs.tokenPublico && (
                      <>
                        <button
                          type="button"
                          className="btn btn-outline"
                          onClick={copiarLinkPublicoOs}
                        >
                          <FaCopy /> Copiar Link do Cliente
                        </button>
                        <a
                          href={buildPublicOsUrl(editingOs.tokenPublico)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-outline"
                          title="Abrir exatamente como o cliente vê no celular"
                        >
                          <FaLink /> Ver como o cliente vê <FaExternalLinkAlt size={11} />
                        </a>
                      </>
                    )}
                  </div>
                </div>

                {/* Bloco 1.5: Programar Próxima Revisão Preventiva (Pós-Venda / Retorno) */}
                {!isLocked && (
                  <div className="panel ofc-s4-revisao" style={{ padding: 18, marginBottom: 18, background: 'var(--surface-2)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
                      <div>
                        <strong style={{ color: '#fff', display: 'flex', alignItems: 'center', gap: 7, fontSize: '0.94rem' }}>
                          <FaCalendarCheck style={{ color: '#4ade80' }} /> Lembrar o cliente da próxima revisão (opcional)
                        </strong>
                        <span className="admin-subtext">
                          Sai impresso na OS e aparece na aba &ldquo;Revisões &amp; Pós-Venda&rdquo; para chamar o cliente de volta no WhatsApp.
                        </span>
                      </div>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button type="button" className="admin-icon-btn" onClick={() => aplicarPresetProximaRevisao(6, 10000)}>
                          +6 meses / +10 mil km
                        </button>
                        <button type="button" className="admin-icon-btn" onClick={() => aplicarPresetProximaRevisao(6, 5000)}>
                          +6 meses / +5 mil km
                        </button>
                        <button type="button" className="admin-icon-btn" onClick={() => aplicarPresetProximaRevisao(12, 10000)}>
                          +1 ano / +10 mil km
                        </button>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                      <div className="form-field" style={{ marginBottom: 0, minWidth: 180 }}>
                        <label>Data Próxima Revisão</label>
                        <input
                          type="date"
                          value={form.proximaRevisaoData}
                          onChange={(e) => setForm((p) => ({ ...p, proximaRevisaoData: e.target.value }))}
                        />
                      </div>
                      <div className="form-field" style={{ marginBottom: 0, minWidth: 180 }}>
                        <label>KM Próxima Revisão</label>
                        <input
                          type="number"
                          className="mono"
                          placeholder="Ex: 84200"
                          value={form.proximaRevisaoKm}
                          onChange={(e) => setForm((p) => ({ ...p, proximaRevisaoKm: e.target.value }))}
                        />
                      </div>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        style={{ minHeight: 38 }}
                        disabled={saving}
                        onClick={() => saveOsSilentlyOrToast(false)}
                      >
                        <FaSave /> Salvar Revisão na OS
                      </button>
                    </div>
                  </div>
                )}

                {/* Bloco 2: Pagamento e Liberação */}
                <div className="ofc-s4-pay">
                {editingOs.statusPagamento === 'PAGO' ? (
                  <div
                    className="panel"
                    style={{ padding: 20, borderColor: 'rgba(34,197,94,0.55)', background: 'rgba(34,197,94,0.08)', marginBottom: 16 }}
                  >
                    <h3 style={{ margin: '0 0 6px', color: '#4ade80', display: 'flex', alignItems: 'center', gap: 8 }}>
                      <FaCheckCircle /> Ordem de Serviço Paga e Concluída!
                    </h3>
                    <p style={{ margin: 0, color: '#dcfce7', fontSize: '0.9rem' }}>
                      Pago em <strong className="mono">{fmtDateTime(editingOs.pagoEm)}</strong> · {editingOs.detalhesPagamento || editingOs.formaPagamento}
                    </p>
                  </div>
                ) : editingOs.status === 'CANCELADA' ? (
                  <div
                    className="panel"
                    style={{ padding: 18, borderColor: 'rgba(239,68,68,0.5)', background: 'rgba(239,68,68,0.08)', marginBottom: 16 }}
                  >
                    <strong style={{ color: '#fca5a5' }}>Esta Ordem de Serviço foi cancelada.</strong>
                    {editingOs.motivoCancelamento && <p className="admin-subtext" style={{ margin: '4px 0 0' }}>Motivo: {editingOs.motivoCancelamento}</p>}
                  </div>
                ) : editingOs.status !== 'PRONTO_RETIRADA' ? (
                  <div className="ofc-pay-locked-card">
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                      <div
                        style={{
                          width: 40,
                          height: 40,
                          borderRadius: 10,
                          background: 'rgba(245,158,11,0.18)',
                          border: '1px solid rgba(245,158,11,0.45)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#fbbf24',
                          flexShrink: 0,
                        }}
                      >
                        <FaLock size={17} />
                      </div>
                      <div>
                        <h4 style={{ margin: '0 0 4px', color: '#fde68a', fontSize: '1.02rem' }}>
                          Pagamento liberado somente quando o serviço estiver terminado (Pronto p/ Retirar)
                        </h4>
                        <p className="admin-subtext" style={{ margin: 0, color: '#e4e4e7', lineHeight: 1.5 }}>
                          Este veículo está atualmente em{' '}
                          <strong style={{ color: '#fbbf24' }}>
                            {OS_STATUS_META[editingOs.status]?.label || editingOs.status}
                          </strong>
                          . Você já pode <strong>imprimir o orçamento/OS</strong> ou{' '}
                          <strong>enviar o link no WhatsApp</strong> abaixo, mas o recebimento só é habilitado
                          assim que o mecânico concluir o serviço.
                        </p>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                      {(editingOs.itens?.length || 0) === 0 && Number(editingOs.total || 0) <= 0 ? (
                        <button
                          type="button"
                          className="btn btn-primary"
                          style={{ background: '#d97706', borderColor: '#f59e0b' }}
                          onClick={() => handleGoToStep(3)}
                        >
                          <FaArrowLeft /> Voltar ao Passo 3 para lançar Peças e Serviços
                        </button>
                      ) : (
                        <>
                          {(editingOs.status === 'ORCAMENTO' ||
                            editingOs.status === 'AGUARDANDO_APROVACAO') && (
                            <button
                              type="button"
                              className="btn btn-outline"
                              style={{ borderColor: 'rgba(245,158,11,0.6)', color: '#fde68a' }}
                              disabled={saving}
                              onClick={() => handleChangeOsStage('EM_EXECUCAO', false)}
                            >
                              <FaWrench /> Aprovar e Iniciar Serviço no Box
                            </button>
                          )}
                          {editingOs.status === 'APROVADA' && (
                            <button
                              type="button"
                              className="btn btn-outline"
                              style={{ borderColor: 'rgba(245,158,11,0.6)', color: '#fde68a' }}
                              disabled={saving}
                              onClick={() => handleChangeOsStage('EM_EXECUCAO', false)}
                            >
                              <FaWrench /> Iniciar Serviço no Box
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-primary"
                            style={{ background: '#16a34a', borderColor: '#22c55e' }}
                            disabled={saving}
                            onClick={() => handleChangeOsStage('PRONTO_RETIRADA', false)}
                          >
                            <FaCheckCircle />{' '}
                            {saving
                              ? 'Atualizando...'
                              : 'Serviço Terminado — Marcar como Pronto p/ Retirar e Liberar Pagamento'}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ) : (
                  <div style={{ marginBottom: 16 }}>
                    <h4 style={{ margin: '0 0 10px', color: '#86efac', display: 'flex', alignItems: 'center', gap: 8 }}>
                      <FaCheckCircle /> Veículo Pronto p/ Retirar — Como o cliente vai pagar?
                    </h4>
                    <div className="ofc-delivery-pay-grid">
                      {/* Opção A: Receber direto aqui na Oficina */}
                      <form className="ofc-choice-box" style={{ borderColor: 'rgba(34,197,94,0.45)' }} onSubmit={handleConfirmPayInOs}>
                        <strong style={{ color: '#86efac', fontSize: '0.96rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                          <FaCheckCircle /> Receber agora (aqui na oficina)
                        </strong>
                        <span className="admin-subtext">
                          Registra o pagamento na hora e conclui a OS (entra no faturamento da Oficina e nos relatórios).
                        </span>
                        <div className="form-field" style={{ marginBottom: 0 }}>
                          <label>Forma de Pagamento</label>
                          <select
                            value={payForm.formaPagamento}
                            onChange={(e) => setPayForm((p) => ({ ...p, formaPagamento: e.target.value }))}
                          >
                            <option value="PIX">PIX</option>
                            <option value="DINHEIRO">Dinheiro</option>
                            <option value="CARTAO_DEBITO">Cartão de Débito</option>
                            <option value="CARTAO_CREDITO">Cartão de Crédito</option>
                            <option value="MISTO">Pagamento Misto</option>
                          </select>
                        </div>
                        {payForm.formaPagamento === 'CARTAO_CREDITO' && (
                          <div className="form-field" style={{ marginBottom: 0 }}>
                            <label>Parcelas</label>
                            <select
                              value={payForm.parcelas}
                              onChange={(e) => setPayForm((p) => ({ ...p, parcelas: Number(e.target.value) }))}
                            >
                              {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((n) => (
                                <option key={n} value={n}>{n}x</option>
                              ))}
                            </select>
                          </div>
                        )}
                        <button
                          type="submit"
                          className="btn btn-primary"
                          style={{ background: '#16a34a', borderColor: '#16a34a', marginTop: 'auto' }}
                          disabled={processingPay}
                        >
                          <FaCheckCircle /> {processingPay ? 'Finalizando...' : `Confirmar Pagamento (${formatCurrency(Number(editingOs.total || 0))})`}
                        </button>
                      </form>

                      {/* Opção B: Enviar para o Caixa PDV */}
                      <div className="ofc-choice-box" style={{ borderColor: 'rgba(59,130,246,0.45)' }}>
                        <strong style={{ color: '#93c5fd', fontSize: '0.96rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                          <FaCashRegister /> Mandar para o Caixa
                        </strong>
                        <span className="admin-subtext">
                          Envia esta OS para a fila do caixa no balcão (botão <strong>OS Oficina</strong> no PDV) para registrar o recebimento na gaveta e na Redução Z do turno.
                        </span>
                        {editingOs.statusPagamento === 'ENVIADO_PDV' && (
                          <div className="admin-badge admin-badge-blue" style={{ alignSelf: 'flex-start' }}>
                            ✓ Já está na fila do Caixa PDV aguardando recebimento
                          </div>
                        )}
                        <button
                          type="button"
                          className="btn btn-outline"
                          style={{ borderColor: 'rgba(59,130,246,0.6)', color: '#93c5fd', marginTop: 'auto' }}
                          disabled={saving}
                          onClick={handleEnviarPdv}
                        >
                          <FaCashRegister /> {editingOs.statusPagamento === 'ENVIADO_PDV' ? 'Reenviar / Atualizar no Caixa PDV' : 'Enviar para o Caixa PDV'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                </div>
                {/* Histórico resumido da OS */}
                {(editingOs.eventos || []).length > 0 && (
                  <details className="panel" style={{ padding: 12, background: 'var(--surface-2)' }}>
                    <summary style={{ cursor: 'pointer', fontSize: '0.84rem', color: 'var(--gray)', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <FaHistory style={{ color: '#f59e0b' }} /> Ver Histórico Completo desta OS ({editingOs.eventos.length} registros)
                    </summary>
                    <div style={{ marginTop: 10, maxHeight: 160, overflowY: 'auto' }}>
                      {editingOs.eventos.map((ev) => (
                        <div key={ev.id} style={{ padding: '5px 0', borderBottom: '1px solid rgba(255,255,255,0.06)', fontSize: '0.78rem' }}>
                          <span className="mono" style={{ color: '#fbbf24', marginRight: 8 }}>{fmtDateTime(ev.criadoEm)}</span>
                          <strong style={{ color: '#fff' }}>{ev.descricao}</strong>
                          {ev.autorNome && <span style={{ color: 'var(--gray)' }}> · {ev.autorNome}</span>}
                        </div>
                      ))}
                    </div>
                  </details>
                )}

                <div className="ofc-os-footer">
                  <div className="ofc-os-footer-group">
                    <button type="button" className="btn btn-outline" onClick={() => handleGoToStep(3)}>
                      <FaArrowLeft /> Voltar
                    </button>
                    {!isLocked && (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        style={{ color: '#fca5a5', borderColor: 'rgba(239,68,68,0.4)' }}
                        disabled={saving}
                        onClick={handleCancelarOs}
                      >
                        <FaBan /> Cancelar OS
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      style={{ color: '#fca5a5', borderColor: 'rgba(239,68,68,0.4)' }}
                      disabled={saving}
                      onClick={handleExcluirOsAberta}
                      title="Excluir esta OS definitivamente"
                    >
                      <FaTrash /> Excluir OS
                    </button>
                  </div>
                  <button type="button" className="btn btn-outline" onClick={handleCloseModal}>
                    Fechar
                  </button>
                </div>
              </div>
            )}
            </AnimatedSwitchPanel>
          </div>
        </div>
      )}

      {/* Lightbox Foto Animado */}
      <AnimatedLightbox url={lightboxUrl} onClose={() => setLightboxUrl(null)} alt="Foto ampliada da OS" />

      <ChatModal
        open={Boolean(chatOsId)}
        onClose={() => setChatOsId(null)}
        contextoTipo="ORDEM_SERVICO"
        contextoId={chatOsId}
        perspective="EQUIPE"
      />
    </AdminLayout>
  )
}
