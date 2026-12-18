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
} from 'react-icons/fa'
import AdminLayout from '../../components/AdminLayout'
import CarThumbnail from '../../components/CarThumbnail'
import { adminFetch, adminUpload } from '../../services/adminApi'
import { formatCurrency } from '../../utils/formatCurrency'
import {
  CAR_COLORS,
  CARROCERIAS,
  OS_STATUS_META,
  PAGAMENTO_OS_META,
  ETAPAS_FOTO,
  NIVEIS_COMBUSTIVEL,
  formatPlaca,
  inferirCarroceria,
  fmtDateTime,
  printOrdemServicoA4,
  buildOsWhatsAppUrl,
} from '../../utils/oficinaUtils'

const EMPTY_OS_FORM = {
  veiculoId: '',
  clienteId: '',
  mecanicoId: '',
  status: 'ORCAMENTO',
  kmEntrada: '',
  nivelCombustivel: '1/2',
  queixaCliente: '',
  diagnosticoTecnico: '',
  observacoesInternas: '',
  previsaoEntrega: '',
  garantiaDias: '90',
  desconto: '0',
  itens: [],
}

const EMPTY_QUICK_CAR = {
  clienteId: '',
  placa: '',
  montadora: '',
  modelo: '',
  carroceria: 'HATCH',
  cor: 'PRATA',
  anoModelo: new Date().getFullYear(),
  kmAtual: '',
  motorizacao: '',
  combustivel: 'FLEX',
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

  // Modal principal de OS
  const [modalOpen, setModalOpen] = useState(false)
  const [activeTab, setActiveTab] = useState('GERAL') // GERAL | ITENS | FOTOS
  const [editingOs, setEditingOs] = useState(null) // OrdemServicoDetalheDTO ou null
  const [form, setForm] = useState(EMPTY_OS_FORM)
  const [saving, setSaving] = useState(false)

  // Cadastro rápido de veículo inline
  const [quickCarOpen, setQuickCarOpen] = useState(false)
  const [quickCar, setQuickCar] = useState(EMPTY_QUICK_CAR)
  const [savingQuickCar, setSavingQuickCar] = useState(false)

  // Busca de peças do estoque GuinaCar
  const [pecaBusca, setPecaBusca] = useState('')
  const [pecaResultados, setPecaResultados] = useState([])
  const [buscandoPeca, setBuscandoPeca] = useState(false)

  // Form rápido de Peça Avulsa / Serviço Avulso
  const [avulsaNome, setAvulsaNome] = useState('')
  const [avulsaCod, setAvulsaCod] = useState('')
  const [avulsaQtd, setAvulsaQtd] = useState('1')
  const [avulsaValor, setAvulsaValor] = useState('')

  const [servSelectId, setServSelectId] = useState('')
  const [servAvulsoNome, setServAvulsoNome] = useState('')
  const [servAvulsoValor, setServAvulsoValor] = useState('')

  // Upload de fotos na OS
  const [fotoEtapa, setFotoEtapa] = useState('ENTRADA')
  const [fotoLegenda, setFotoLegenda] = useState('')
  const [uploadingFoto, setUploadingFoto] = useState(false)
  const [lightboxUrl, setLightboxUrl] = useState(null)

  // Modal Receber Pagamento Direto na OS
  const [payModalOpen, setPayModalOpen] = useState(false)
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
    if (statusParam) {
      setStatusFilter(statusParam)
    } else {
      setStatusFilter('TODOS')
    }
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
    if (!quickCarOpen) return
    const t = setTimeout(() => {
      adminFetch('/api/pdv/clientes/buscar', { params: { q: clienteBusca } })
        .then((res) => setClientesOpt(Array.isArray(res) ? res : []))
        .catch(() => setClientesOpt([]))
    }, 200)
    return () => clearTimeout(t)
  }, [quickCarOpen, clienteBusca])

  // Busca de peças no estoque da loja
  useEffect(() => {
    if (!modalOpen || activeTab !== 'ITENS') return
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
  }, [modalOpen, activeTab, pecaBusca])

  const hydrateFormFromOs = (os) => {
    setEditingOs(os)
    setForm({
      veiculoId: String(os.veiculo?.id || ''),
      clienteId: String(os.clienteId || ''),
      mecanicoId: os.mecanicoId ? String(os.mecanicoId) : '',
      status: os.status || 'ORCAMENTO',
      kmEntrada: os.kmEntrada != null ? String(os.kmEntrada) : '',
      nivelCombustivel: os.nivelCombustivel || '1/2',
      queixaCliente: os.queixaCliente || '',
      diagnosticoTecnico: os.diagnosticoTecnico || '',
      observacoesInternas: os.observacoesInternas || '',
      previsaoEntrega: os.previsaoEntrega ? String(os.previsaoEntrega).slice(0, 16) : '',
      garantiaDias: String(os.garantiaDias ?? 90),
      desconto: os.desconto != null ? String(os.desconto) : '0',
      itens: (os.itens || []).map((i) => ({
        _key: `db-${i.id}`,
        id: i.id,
        tipo: i.tipo,
        produtoId: i.produtoId,
        servicoCatalogoId: i.servicoCatalogoId,
        codigoReferencia: i.codigoReferencia || '',
        descricao: i.descricao || '',
        quantidade: Number(i.quantidade || 1),
        valorUnitario: Number(i.valorUnitario || 0),
        desconto: Number(i.desconto || 0),
        estoqueBaixadoQtd: Number(i.estoqueBaixadoQtd || 0),
        mecanicoExecutorId: i.mecanicoExecutorId ? String(i.mecanicoExecutorId) : '',
        observacao: i.observacao || '',
      })),
    })
  }

  const openNewOs = useCallback(
    (preVehicleId = '') => {
      setEditingOs(null)
      const vid = preVehicleId ? String(preVehicleId) : ''
      const v = vid ? veiculos.find((x) => String(x.id) === vid) : null
      setForm({
        ...EMPTY_OS_FORM,
        veiculoId: vid,
        clienteId: v ? String(v.clienteId) : '',
        kmEntrada: v?.kmAtual ? String(v.kmAtual) : '',
      })
      setActiveTab('GERAL')
      setQuickCarOpen(false)
      setPecaBusca('')
      setPecaResultados([])
      setModalOpen(true)
    },
    [veiculos]
  )

  // Quando a lista de veículos termina de carregar após abrir via ?veiculoId=..., completa cliente e KM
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

  const openExistingOs = useCallback(async (id) => {
    try {
      const full = await adminFetch(`/api/admin/oficina/ordens/${id}`)
      hydrateFormFromOs(full)
      setActiveTab('GERAL')
      setQuickCarOpen(false)
      setPecaBusca('')
      setPecaResultados([])
      setModalOpen(true)
    } catch (err) {
      toast.error(err.message || 'Não foi possível abrir a Ordem de Serviço')
    }
  }, [])

  // Deep-links via query params (?acao=NOVA ou ?osId=123)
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

  const isLocked = editingOs?.status === 'CANCELADA' || editingOs?.statusPagamento === 'PAGO'

  // Totais calculados ao vivo no formulário
  const totals = useMemo(() => {
    let pecas = 0
    let servicos = 0
    form.itens.forEach((it) => {
      const liq = Math.max(0, Number(it.quantidade || 0) * Number(it.valorUnitario || 0) - Number(it.desconto || 0))
      if (it.tipo === 'SERVICO') servicos += liq
      else pecas += liq
    })
    const desc = Math.min(pecas + servicos, Math.max(0, Number(String(form.desconto).replace(',', '.')) || 0))
    return {
      pecas,
      servicos,
      desconto: desc,
      total: Math.max(0, pecas + servicos - desc),
    }
  }, [form.itens, form.desconto])

  // Adicionar itens
  const addPecaEstoque = (prod) => {
    const existingIdx = form.itens.findIndex(
      (i) => i.tipo === 'PECA_ESTOQUE' && Number(i.produtoId) === Number(prod.id)
    )
    if (existingIdx >= 0) {
      setForm((p) => ({
        ...p,
        itens: p.itens.map((it, idx) =>
          idx === existingIdx ? { ...it, quantidade: Number(it.quantidade || 1) + 1 } : it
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
            quantidade: 1,
            valorUnitario: Number(prod.price || 0),
            desconto: 0,
            estoqueBaixadoQtd: 0,
            mecanicoExecutorId: '',
            observacao: '',
          },
        ],
      }))
    }
    setPecaBusca('')
    setPecaResultados([])
    toast.success(`Peça "${prod.name}" adicionada!`, { duration: 1400 })
  }

  const addPecaAvulsa = () => {
    if (!avulsaNome.trim()) {
      toast.error('Informe o nome da peça avulsa.')
      return
    }
    setForm((p) => ({
      ...p,
      itens: [
        ...p.itens,
        {
          _key: `pa-${Date.now()}`,
          tipo: 'PECA_AVULSA',
          produtoId: null,
          codigoReferencia: avulsaCod.trim(),
          descricao: avulsaNome.trim(),
          quantidade: Math.max(0.1, Number(String(avulsaQtd).replace(',', '.')) || 1),
          valorUnitario: Math.max(0, Number(String(avulsaValor).replace(',', '.')) || 0),
          desconto: 0,
          estoqueBaixadoQtd: 0,
          mecanicoExecutorId: '',
          observacao: '',
        },
      ],
    }))
    setAvulsaNome('')
    setAvulsaCod('')
    setAvulsaQtd('1')
    setAvulsaValor('')
  }

  const addServicoCatalogo = () => {
    const s = servicosCatalogo.find((x) => String(x.id) === String(servSelectId))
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
          quantidade: 1,
          valorUnitario: Number(s.precoPadrao || 0),
          desconto: 0,
          estoqueBaixadoQtd: 0,
          mecanicoExecutorId: form.mecanicoId || '',
          observacao: '',
        },
      ],
    }))
    setServSelectId('')
  }

  const addServicoAvulso = () => {
    if (!servAvulsoNome.trim()) {
      toast.error('Informe a descrição do serviço / mão de obra.')
      return
    }
    setForm((p) => ({
      ...p,
      itens: [
        ...p.itens,
        {
          _key: `sa-${Date.now()}`,
          tipo: 'SERVICO',
          servicoCatalogoId: null,
          codigoReferencia: '',
          descricao: servAvulsoNome.trim(),
          quantidade: 1,
          valorUnitario: Math.max(0, Number(String(servAvulsoValor).replace(',', '.')) || 0),
          desconto: 0,
          estoqueBaixadoQtd: 0,
          mecanicoExecutorId: form.mecanicoId || '',
          observacao: '',
        },
      ],
    }))
    setServAvulsoNome('')
    setServAvulsoValor('')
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

  // Salvar veículo rápido inline
  const handleSaveQuickCar = async (e) => {
    e.preventDefault()
    if (!quickCar.clienteId || !quickCar.placa || !quickCar.montadora || !quickCar.modelo) {
      toast.error('Preencha Cliente, Placa, Montadora e Modelo.')
      return
    }
    setSavingQuickCar(true)
    try {
      const created = await adminFetch('/api/admin/oficina/veiculos', {
        method: 'POST',
        body: {
          ...quickCar,
          clienteId: Number(quickCar.clienteId),
          anoFabricacao: Number(quickCar.anoModelo) || null,
          anoModelo: Number(quickCar.anoModelo) || null,
          kmAtual: quickCar.kmAtual !== '' ? Number(quickCar.kmAtual) : 0,
        },
      })
      toast.success(`Veículo ${formatPlaca(created.placa)} cadastrado!`)
      await loadAuxiliares()
      setForm((p) => ({
        ...p,
        veiculoId: String(created.id),
        clienteId: String(created.clienteId),
        kmEntrada: created.kmAtual ? String(created.kmAtual) : p.kmEntrada,
      }))
      setQuickCar(EMPTY_QUICK_CAR)
      setQuickCarOpen(false)
    } catch (err) {
      toast.error(err.message || 'Erro ao cadastrar veículo')
    } finally {
      setSavingQuickCar(false)
    }
  }

  // Salvar OS (criar ou atualizar)
  const buildOsPayload = () => ({
    veiculoId: form.veiculoId ? Number(form.veiculoId) : null,
    clienteId: form.clienteId ? Number(form.clienteId) : null,
    mecanicoId: form.mecanicoId ? Number(form.mecanicoId) : null,
    status: form.status,
    kmEntrada: form.kmEntrada !== '' ? Number(form.kmEntrada) : null,
    nivelCombustivel: form.nivelCombustivel,
    queixaCliente: form.queixaCliente,
    diagnosticoTecnico: form.diagnosticoTecnico,
    observacoesInternas: form.observacoesInternas,
    previsaoEntrega: form.previsaoEntrega ? `${form.previsaoEntrega}:00` : null,
    garantiaDias: Number(form.garantiaDias) || 90,
    desconto: Number(String(form.desconto).replace(',', '.')) || 0,
    itens: form.itens.map((it) => ({
      id: it.id || null,
      tipo: it.tipo,
      produtoId: it.produtoId || null,
      servicoCatalogoId: it.servicoCatalogoId || null,
      codigoReferencia: it.codigoReferencia || null,
      descricao: it.descricao,
      quantidade: Number(it.quantidade || 1),
      valorUnitario: Number(it.valorUnitario || 0),
      desconto: Number(it.desconto || 0),
      mecanicoExecutorId: it.mecanicoExecutorId ? Number(it.mecanicoExecutorId) : null,
      observacao: it.observacao || null,
    })),
  })

  const handleSaveOs = async () => {
    if (!form.veiculoId) {
      toast.error('Selecione ou cadastre o veículo do cliente primeiro.')
      setActiveTab('GERAL')
      return null
    }
    setSaving(true)
    try {
      let saved
      if (editingOs) {
        saved = await adminFetch(`/api/admin/oficina/ordens/${editingOs.id}`, {
          method: 'PUT',
          body: buildOsPayload(),
        })
        toast.success(`OS ${saved.numeroOs} salva com sucesso!`)
      } else {
        saved = await adminFetch('/api/admin/oficina/ordens', {
          method: 'POST',
          body: buildOsPayload(),
        })
        toast.success(`OS ${saved.numeroOs} criada com sucesso!`)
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

  const handleAlterarStatus = async (novoStatus) => {
    if (!editingOs) return
    let observacao = null
    if (novoStatus === 'CANCELADA') {
      observacao = window.prompt('Informe o motivo do cancelamento (as peças reservadas serão devolvidas ao estoque):')
      if (observacao === null) return
    }
    setSaving(true)
    try {
      const updated = await adminFetch(`/api/admin/oficina/ordens/${editingOs.id}/status`, {
        method: 'PATCH',
        body: { status: novoStatus, observacao },
      })
      hydrateFormFromOs(updated)
      loadOrdens()
      toast.success(`Status alterado para ${OS_STATUS_META[novoStatus]?.label || novoStatus}!`)
    } catch (err) {
      toast.error(err.message || 'Erro ao alterar status')
    } finally {
      setSaving(false)
    }
  }

  // Upload de fotos da OS
  const handleUploadOsFotos = async (e) => {
    const files = e.target.files
    if (!files || files.length === 0 || !editingOs) return
    setUploadingFoto(true)
    try {
      const up = await adminUpload('/api/admin/uploads/oficina', files)
      const urls = up?.urls || (up?.url ? [up.url] : [])
      let latest = editingOs
      for (const url of urls) {
        latest = await adminFetch(`/api/admin/oficina/ordens/${editingOs.id}/fotos`, {
          method: 'POST',
          body: { url, etapa: fotoEtapa, legenda: fotoLegenda },
        })
      }
      hydrateFormFromOs(latest)
      setFotoLegenda('')
      loadOrdens()
      toast.success(`${urls.length} foto(s) anexada(s) à OS!`)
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
      hydrateFormFromOs(updated)
      loadOrdens()
      toast.success('Foto removida.')
    } catch (err) {
      toast.error(err.message || 'Erro ao remover foto')
    }
  }

  // Receber direto na OS
  const handleConfirmPayInOs = async (e) => {
    e.preventDefault()
    if (!editingOs) return
    setProcessingPay(true)
    try {
      const updated = await adminFetch(`/api/admin/oficina/ordens/${editingOs.id}/receber`, {
        method: 'POST',
        body: {
          formaPagamento: payForm.formaPagamento,
          parcelas: Number(payForm.parcelas) || 1,
          detalhesPagamento: payForm.detalhesPagamento || null,
        },
      })
      hydrateFormFromOs(updated)
      setPayModalOpen(false)
      loadOrdens()
      toast.success(`Pagamento registrado! OS ${updated.numeroOs} concluída.`)
    } catch (err) {
      toast.error(err.message || 'Erro ao finalizar pagamento da OS')
    } finally {
      setProcessingPay(false)
    }
  }

  // Enviar para recebimento no PDV
  const handleEnviarPdv = async () => {
    if (!editingOs) return
    setSaving(true)
    try {
      const updated = await adminFetch(`/api/admin/oficina/ordens/${editingOs.id}/enviar-pdv`, {
        method: 'POST',
      })
      hydrateFormFromOs(updated)
      loadOrdens()
      toast.success(`OS ${updated.numeroOs} enviada para a fila de recebimento do Caixa PDV!`)
    } catch (err) {
      toast.error(err.message || 'Não foi possível enviar ao PDV')
    } finally {
      setSaving(false)
    }
  }

  const quickMontadoraObj = montadoras.find(
    (m) => m.name.toLowerCase() === String(quickCar.montadora || '').toLowerCase()
  )

  return (
    <AdminLayout
      eyebrow="Centro Automotivo · Orçamentos & OS"
      title="Ordens de Serviço & Orçamentos"
      subtitle="Gerencie todo o ciclo de manutenção: orçamento com miniatura do carro, peças do estoque, mão de obra, fotos, impressão A4, WhatsApp e recebimento."
      actions={
        <button type="button" className="btn btn-primary" onClick={() => openNewOs()}>
          <FaPlus /> Nova OS / Orçamento
        </button>
      }
    >
      {/* Filtros */}
      <div className="admin-toolbar panel" style={{ flexWrap: 'wrap', gap: 10 }}>
        <input
          className="admin-search-input"
          placeholder="Buscar por nº OS, placa, modelo, cliente ou queixa..."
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
          <option value="TODOS">Todos os status</option>
          {Object.entries(OS_STATUS_META).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>
        <select
          className="admin-select"
          value={mecanicoFilter}
          onChange={(e) => setMecanicoFilter(e.target.value)}
        >
          <option value="">Todos os mecânicos</option>
          {mecanicos.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nome} {m.mecanico ? '(Mecânico)' : ''}
            </option>
          ))}
        </select>
      </div>

      {/* Tabela de OS */}
      <div className="admin-card panel">
        {loading ? (
          <div className="skeleton" style={{ height: 280 }} />
        ) : ordens.length === 0 ? (
          <div style={{ padding: 36, textAlign: 'center', color: 'var(--gray)' }}>
            <p style={{ marginBottom: 14 }}>Nenhuma Ordem de Serviço encontrada para os filtros atuais.</p>
            <button type="button" className="btn btn-primary" onClick={() => openNewOs()}>
              <FaPlus /> Criar Primeira Ordem de Serviço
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
                  <th>Status / Estoque</th>
                  <th>Pagamento</th>
                  <th>Peças / Serviços / Total</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {ordens.map((o) => {
                  const st = OS_STATUS_META[o.status] || OS_STATUS_META.ORCAMENTO
                  const pg = PAGAMENTO_OS_META[o.statusPagamento] || PAGAMENTO_OS_META.PENDENTE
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
                      <td>
                        <span className={`admin-badge ${st.cls}`}>{st.label}</span>
                        {o.estoqueBaixado && (
                          <span className="admin-subtext mono" style={{ color: '#86efac', marginTop: 4 }}>
                            ✓ Peças reservadas
                          </span>
                        )}
                      </td>
                      <td>
                        <span className={`admin-badge ${pg.cls}`}>{pg.label}</span>
                        {o.formaPagamento && (
                          <span className="admin-subtext mono">{o.formaPagamento}</span>
                        )}
                      </td>
                      <td className="mono">
                        <span className="admin-subtext">
                          P: {formatCurrency(Number(o.subtotalPecas || 0))} · MO: {formatCurrency(Number(o.subtotalServicos || 0))}
                        </span>
                        <strong style={{ color: '#4ade80', fontSize: '0.96rem' }}>
                          {formatCurrency(Number(o.total || 0))}
                        </strong>
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => openExistingOs(o.id)}
                        >
                          Gerenciar OS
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

      {/* ==================== MODAL COMPLETO DA ORDEM DE SERVIÇO ==================== */}
      {modalOpen && (
        <div className="admin-modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="admin-modal ofc-os-modal panel" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <FaWrench style={{ color: '#f59e0b' }} />
                  {editingOs ? `${editingOs.numeroOs}` : 'Nova Ordem de Serviço / Orçamento'}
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
              </div>
              <button type="button" className="admin-modal-close" onClick={() => setModalOpen(false)}>
                <FaTimes />
              </button>
            </div>

            {/* Abas do Modal */}
            <div className="ofc-tabs">
              <button
                type="button"
                className={`ofc-tab-btn ${activeTab === 'GERAL' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('GERAL')}
              >
                <FaCar /> 1. Veículo &amp; Diagnóstico
              </button>
              <button
                type="button"
                className={`ofc-tab-btn ${activeTab === 'ITENS' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('ITENS')}
              >
                <FaCubes /> 2. Peças &amp; Mão de Obra ({form.itens.length})
              </button>
              <button
                type="button"
                className={`ofc-tab-btn ${activeTab === 'FOTOS' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('FOTOS')}
              >
                <FaCamera /> 3. Fotos ({editingOs?.fotos?.length || 0}) &amp; Histórico
              </button>
            </div>

            {/* ========== ABA 1: VEÍCULO, CLIENTE & DIAGNÓSTICO ========== */}
            {activeTab === 'GERAL' && (
              <div className="ofc-os-grid-geral">
                {/* Coluna Esquerda: Preview Visual do Veículo */}
                <div className="panel" style={{ padding: 14, background: 'var(--surface-2)' }}>
                  <CarThumbnail
                    montadora={selectedVehicle?.montadora || ''}
                    modelo={selectedVehicle?.modelo || ''}
                    carroceria={selectedVehicle?.carroceria}
                    cor={selectedVehicle?.cor || 'PRATA'}
                    placa={selectedVehicle?.placa || ''}
                    fotoUrl={selectedVehicle?.fotoUrl}
                    size="lg"
                  />
                  {selectedVehicle ? (
                    <div style={{ marginTop: 12, fontSize: '0.82rem', display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <strong style={{ color: '#fff', fontSize: '0.96rem' }}>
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
                          Fone: {selectedVehicle.clienteTelefone}
                        </span>
                      )}
                    </div>
                  ) : (
                    <p className="admin-subtext" style={{ marginTop: 10, textAlign: 'center' }}>
                      Selecione um veículo ao lado ou cadastre na hora para ver a miniatura colorida.
                    </p>
                  )}

                  {!isLocked && (
                    <button
                      type="button"
                      className="btn btn-outline ofc-preview-btn"
                      onClick={() => setQuickCarOpen((v) => !v)}
                    >
                      <FaPlus /> {quickCarOpen ? 'Fechar Cadastro Rápido' : 'Cadastrar Veículo na Hora'}
                    </button>
                  )}
                </div>

                {/* Coluna Direita: Campos da OS (ou Cadastro Rápido de Carro) */}
                <div>
                  {quickCarOpen ? (
                    <form
                      onSubmit={handleSaveQuickCar}
                      className="panel"
                      style={{ padding: 16, borderColor: 'rgba(245,158,11,0.45)', marginBottom: 14 }}
                    >
                      <h3 style={{ margin: '0 0 12px', color: '#fde68a' }}>Cadastro Rápido de Veículo</h3>
                      <div className="admin-form-grid">
                        <div className="form-field admin-form-full">
                          <label>Cliente Proprietário *</label>
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.2fr', gap: 8 }}>
                            <input
                              placeholder="Filtrar cliente por nome ou CPF..."
                              value={clienteBusca}
                              onChange={(e) => setClienteBusca(e.target.value)}
                            />
                            <select
                              value={quickCar.clienteId}
                              onChange={(e) => setQuickCar((p) => ({ ...p, clienteId: e.target.value }))}
                              required
                            >
                              <option value="">Selecione o cliente...</option>
                              {clientesOpt.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.nome} {c.telefone ? `· ${c.telefone}` : ''}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                        <div className="form-field">
                          <label>Placa *</label>
                          <input
                            className="mono"
                            placeholder="ABC1D23"
                            maxLength={8}
                            value={quickCar.placa}
                            onChange={(e) => setQuickCar((p) => ({ ...p, placa: e.target.value.toUpperCase() }))}
                            required
                          />
                        </div>
                        <div className="form-field">
                          <label>Montadora *</label>
                          <input
                            list="quick-montadoras"
                            value={quickCar.montadora}
                            onChange={(e) => setQuickCar((p) => ({ ...p, montadora: e.target.value }))}
                            placeholder="Ex: Chevrolet"
                            required
                          />
                          <datalist id="quick-montadoras">
                            {montadoras.map((m) => <option key={m.id} value={m.name} />)}
                          </datalist>
                        </div>
                        <div className="form-field">
                          <label>Modelo *</label>
                          <input
                            list="quick-modelos"
                            value={quickCar.modelo}
                            onChange={(e) => {
                              const val = e.target.value
                              setQuickCar((p) => ({ ...p, modelo: val, carroceria: inferirCarroceria(val) }))
                            }}
                            placeholder="Ex: Onix"
                            required
                          />
                          <datalist id="quick-modelos">
                            {(quickMontadoraObj?.modelos || []).map((m) => <option key={m.id} value={m.nome} />)}
                          </datalist>
                        </div>
                        <div className="form-field">
                          <label>Carroceria</label>
                          <select
                            value={quickCar.carroceria}
                            onChange={(e) => setQuickCar((p) => ({ ...p, carroceria: e.target.value }))}
                          >
                            {CARROCERIAS.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                          </select>
                        </div>
                        <div className="form-field admin-form-full">
                          <label>Cor do Carro</label>
                          <div className="ofc-color-grid">
                            {CAR_COLORS.map((c) => (
                              <button
                                key={c.key}
                                type="button"
                                className={`ofc-color-chip ${quickCar.cor === c.key ? 'is-selected' : ''}`}
                                onClick={() => setQuickCar((p) => ({ ...p, cor: c.key }))}
                              >
                                <span className="ofc-color-dot" style={{ background: c.hex }} />
                                {c.label}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="form-field">
                          <label>Ano</label>
                          <input
                            type="number"
                            className="mono"
                            value={quickCar.anoModelo}
                            onChange={(e) => setQuickCar((p) => ({ ...p, anoModelo: e.target.value }))}
                          />
                        </div>
                        <div className="form-field">
                          <label>KM Atual</label>
                          <input
                            type="number"
                            className="mono"
                            value={quickCar.kmAtual}
                            onChange={(e) => setQuickCar((p) => ({ ...p, kmAtual: e.target.value }))}
                          />
                        </div>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => setQuickCarOpen(false)}>
                          Cancelar
                        </button>
                        <button type="submit" className="btn btn-primary btn-sm" disabled={savingQuickCar}>
                          {savingQuickCar ? 'Salvando...' : 'Salvar e Selecionar Veículo'}
                        </button>
                      </div>
                    </form>
                  ) : null}

                  <div className="admin-form-grid">
                    <div className="form-field admin-form-full">
                      <label>Veículo (Placa · Modelo · Cliente) *</label>
                      <select
                        value={form.veiculoId}
                        disabled={isLocked}
                        onChange={(e) => {
                          const v = veiculos.find((x) => String(x.id) === e.target.value)
                          setForm((p) => ({
                            ...p,
                            veiculoId: e.target.value,
                            clienteId: v ? String(v.clienteId) : '',
                            kmEntrada: v?.kmAtual ? String(v.kmAtual) : p.kmEntrada,
                          }))
                        }}
                      >
                        <option value="">Selecione o veículo na garagem...</option>
                        {veiculos.map((v) => (
                          <option key={v.id} value={v.id}>
                            {formatPlaca(v.placa)} — {v.montadora} {v.modelo} ({v.cor}) · {v.clienteNome}
                          </option>
                        ))}
                      </select>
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
                            {m.nome} {m.mecanico ? `· Mecânico (${Number(m.comissaoPct || 0)}%)` : `· ${m.cargo || m.role}`}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="form-field">
                      <label>Status Inicial / Atual</label>
                      <select
                        value={form.status}
                        disabled={isLocked}
                        onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                      >
                        <option value="ORCAMENTO">Orçamento (não baixa estoque)</option>
                        <option value="AGUARDANDO_APROVACAO">Aguardando Aprovação (não baixa estoque)</option>
                        <option value="APROVADA">Aprovada (reserva/baixa peças)</option>
                        <option value="EM_EXECUCAO">Em Execução (reserva/baixa peças)</option>
                        <option value="AGUARDANDO_PECA">Aguardando Peça</option>
                        <option value="PRONTO_RETIRADA">Pronto p/ Retirada</option>
                      </select>
                    </div>

                    <div className="form-field">
                      <label>KM de Entrada</label>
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
                      <label>Garantia (dias)</label>
                      <input
                        type="number"
                        min="0"
                        className="mono"
                        disabled={isLocked}
                        value={form.garantiaDias}
                        onChange={(e) => setForm((p) => ({ ...p, garantiaDias: e.target.value }))}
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

                    <div className="form-field">
                      <label>Nível de Combustível na Entrada</label>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {NIVEIS_COMBUSTIVEL.map((n) => (
                          <button
                            key={n}
                            type="button"
                            disabled={isLocked}
                            className={`ofc-color-chip ${form.nivelCombustivel === n ? 'is-selected' : ''}`}
                            onClick={() => setForm((p) => ({ ...p, nivelCombustivel: n }))}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="form-field admin-form-full">
                      <label>Queixa / Relato do Cliente</label>
                      <textarea
                        rows={2}
                        disabled={isLocked}
                        placeholder="Ex: Barulho ao frear na roda dianteira direita, revisão dos 60.000 km..."
                        value={form.queixaCliente}
                        onChange={(e) => setForm((p) => ({ ...p, queixaCliente: e.target.value }))}
                      />
                    </div>

                    <div className="form-field admin-form-full">
                      <label>Diagnóstico Técnico / Serviços Executados</label>
                      <textarea
                        rows={3}
                        disabled={isLocked}
                        placeholder="Parecer técnico do mecânico, medições, peças substituídas e recomendações..."
                        value={form.diagnosticoTecnico}
                        onChange={(e) => setForm((p) => ({ ...p, diagnosticoTecnico: e.target.value }))}
                      />
                    </div>

                    <div className="form-field admin-form-full">
                      <label>Observações Internas (não aparecem na impressão do cliente)</label>
                      <textarea
                        rows={2}
                        disabled={isLocked}
                        placeholder="Anotações internas da equipe..."
                        value={form.observacoesInternas}
                        onChange={(e) => setForm((p) => ({ ...p, observacoesInternas: e.target.value }))}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ========== ABA 2: PEÇAS & MÃO DE OBRA ========== */}
            {activeTab === 'ITENS' && (
              <div>
                {!isLocked && (
                  <div className="ofc-os-grid-itens">
                    {/* Bloco Peças */}
                    <div className="panel" style={{ padding: 14, background: 'var(--surface-2)' }}>
                      <h4 style={{ margin: '0 0 10px', display: 'flex', alignItems: 'center', gap: 6, color: '#fca5a5' }}>
                        <FaCubes /> Adicionar Peças (Estoque GuinaCar ou Avulsa)
                      </h4>
                      <div style={{ position: 'relative', marginBottom: 10 }}>
                        <FaSearch style={{ position: 'absolute', left: 11, top: 13, color: 'var(--gray)', fontSize: '0.8rem', pointerEvents: 'none' }} />
                        <input
                          style={{ width: '100%', paddingLeft: 32 }}
                          placeholder="Buscar peça no estoque por nome, SKU ou código de barras..."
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
                          Ou lançar peça avulsa / comprada fora:
                        </span>
                        <div className="ofc-inline-add-3">
                          <input
                            placeholder="Nome da peça avulsa"
                            value={avulsaNome}
                            onChange={(e) => setAvulsaNome(e.target.value)}
                          />
                          <input
                            type="number"
                            step="0.5"
                            min="0.1"
                            placeholder="Qtd"
                            className="mono"
                            value={avulsaQtd}
                            onChange={(e) => setAvulsaQtd(e.target.value)}
                          />
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="R$ Unit"
                            className="mono"
                            value={avulsaValor}
                            onChange={(e) => setAvulsaValor(e.target.value)}
                          />
                          <button type="button" className="btn btn-outline btn-sm" style={{ height: 38 }} onClick={addPecaAvulsa} title="Adicionar peça avulsa">
                            <FaPlus />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Bloco Serviços / Mão de Obra */}
                    <div className="panel" style={{ padding: 14, background: 'var(--surface-2)' }}>
                      <h4 style={{ margin: '0 0 10px', display: 'flex', alignItems: 'center', gap: 6, color: '#fcd34d' }}>
                        <FaTools /> Adicionar Serviço / Mão de Obra
                      </h4>
                      <div style={{ display: 'flex', gap: 8, marginBottom: 10, alignItems: 'center' }}>
                        <select
                          style={{ flex: 1, minWidth: 0 }}
                          value={servSelectId}
                          onChange={(e) => setServSelectId(e.target.value)}
                        >
                          <option value="">Selecionar do catálogo da oficina...</option>
                          {servicosCatalogo.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.nome} — {formatCurrency(Number(s.precoPadrao || 0))}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          style={{ height: 38, whiteSpace: 'nowrap' }}
                          disabled={!servSelectId}
                          onClick={addServicoCatalogo}
                        >
                          <FaPlus /> Incluir
                        </button>
                      </div>

                      <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 10 }}>
                        <span className="admin-subtext" style={{ display: 'block', marginBottom: 6 }}>
                          Ou digitar serviço / mão de obra avulsa:
                        </span>
                        <div className="ofc-inline-add-2">
                          <input
                            placeholder="Descrição do serviço realizado"
                            value={servAvulsoNome}
                            onChange={(e) => setServAvulsoNome(e.target.value)}
                          />
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="R$ Valor"
                            className="mono"
                            value={servAvulsoValor}
                            onChange={(e) => setServAvulsoValor(e.target.value)}
                          />
                          <button type="button" className="btn btn-outline btn-sm" style={{ height: 38 }} onClick={addServicoAvulso} title="Adicionar serviço avulso">
                            <FaPlus />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Tabela de Itens Lançados */}
                {form.itens.length === 0 ? (
                  <p className="admin-subtext" style={{ textAlign: 'center', padding: 20 }}>
                    Nenhum item lançado ainda. Busque peças no estoque ou adicione serviços acima.
                  </p>
                ) : (
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Tipo</th>
                          <th>Descrição</th>
                          <th style={{ width: 84 }}>Qtd</th>
                          <th style={{ width: 115 }}>Unitário (R$)</th>
                          <th style={{ width: 100 }}>Desc. (R$)</th>
                          <th style={{ width: 115 }}>Total</th>
                          {!isLocked && <th style={{ width: 46 }}></th>}
                        </tr>
                      </thead>
                      <tbody>
                        {form.itens.map((it) => {
                          const liq = Math.max(
                            0,
                            Number(it.quantidade || 0) * Number(it.valorUnitario || 0) - Number(it.desconto || 0)
                          )
                          return (
                            <tr key={it._key}>
                              <td>
                                <span
                                  className={`admin-badge ${
                                    it.tipo === 'SERVICO'
                                      ? 'admin-badge-amber'
                                      : it.tipo === 'PECA_ESTOQUE'
                                      ? 'admin-badge-blue'
                                      : 'admin-badge-gray'
                                  }`}
                                >
                                  {it.tipo === 'SERVICO'
                                    ? 'Mão de Obra'
                                    : it.tipo === 'PECA_ESTOQUE'
                                    ? 'Peça Estoque'
                                    : 'Peça Avulsa'}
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
                                  onChange={(e) => updateItemField(it._key, 'quantidade', Number(e.target.value))}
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
                                  onChange={(e) => updateItemField(it._key, 'valorUnitario', Number(e.target.value))}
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
                                  onChange={(e) => updateItemField(it._key, 'desconto', Number(e.target.value))}
                                  style={{ width: 88 }}
                                />
                              </td>
                              <td className="mono" style={{ color: '#4ade80', fontWeight: 700 }}>
                                {formatCurrency(liq)}
                              </td>
                              {!isLocked && (
                                <td>
                                  <button
                                    type="button"
                                    className="admin-icon-btn"
                                    onClick={() => removeItem(it._key)}
                                    title="Remover item"
                                  >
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

                {/* Resumo Financeiro da OS */}
                <div className="ofc-summary-bar">
                  <div className="ofc-summary-cell">
                    <span>Subtotal Peças</span>
                    <strong className="mono" style={{ color: '#fca5a5' }}>{formatCurrency(totals.pecas)}</strong>
                  </div>
                  <div className="ofc-summary-cell">
                    <span>Subtotal Mão de Obra</span>
                    <strong className="mono" style={{ color: '#fcd34d' }}>{formatCurrency(totals.servicos)}</strong>
                  </div>
                  <div className="ofc-summary-cell">
                    <span>Desconto Geral (R$)</span>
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
                    <span>Total Geral da OS</span>
                    <strong className="mono" style={{ color: '#4ade80', fontSize: '1.35rem' }}>
                      {formatCurrency(totals.total)}
                    </strong>
                  </div>
                </div>
              </div>
            )}

            {/* ========== ABA 3: FOTOS & HISTÓRICO ========== */}
            {activeTab === 'FOTOS' && (
              <div>
                {!editingOs ? (
                  <p className="admin-subtext" style={{ textAlign: 'center', padding: 24 }}>
                    Salve a Ordem de Serviço primeiro (botão <strong>Salvar OS</strong> abaixo) para anexar fotos do veículo e dos serviços.
                  </p>
                ) : (
                  <>
                    <div className="panel" style={{ padding: 14, background: 'var(--surface-2)', marginBottom: 16 }}>
                      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                        <select
                          className="admin-select"
                          value={fotoEtapa}
                          onChange={(e) => setFotoEtapa(e.target.value)}
                        >
                          {ETAPAS_FOTO.map((e) => (
                            <option key={e.key} value={e.key}>{e.label}</option>
                          ))}
                        </select>
                        <input
                          style={{ flex: '1 1 240px' }}
                          placeholder="Legenda da foto (ex: Pastilha desgastada, Vazamento junta tampa)..."
                          value={fotoLegenda}
                          onChange={(e) => setFotoLegenda(e.target.value)}
                        />
                        <label className="btn btn-primary btn-sm" style={{ cursor: 'pointer', margin: 0 }}>
                          <FaUpload /> {uploadingFoto ? 'Enviando...' : 'Adicionar Foto(s)'}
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
                    </div>

                    {(editingOs.fotos || []).length === 0 ? (
                      <p className="admin-subtext" style={{ marginBottom: 20 }}>
                        Nenhuma foto anexada ainda. Registre fotos da entrada do carro, peças trocadas ou resultado final para transparência com o cliente.
                      </p>
                    ) : (
                      <div className="ofc-photo-grid" style={{ marginBottom: 22 }}>
                        {editingOs.fotos.map((f) => (
                          <div key={f.id} className="ofc-photo-card">
                            <img src={f.url} alt={f.legenda || 'Foto OS'} onClick={() => setLightboxUrl(f.url)} />
                            <div className="ofc-photo-meta">
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span className="admin-badge admin-badge-amber">{f.etapa}</span>
                                <button
                                  type="button"
                                  className="admin-icon-btn"
                                  onClick={() => handleRemoverFoto(f.id)}
                                  title="Excluir foto"
                                >
                                  <FaTrash size={11} />
                                </button>
                              </div>
                              {f.legenda && <div style={{ color: '#fff', marginTop: 4 }}>{f.legenda}</div>}
                              <div className="mono" style={{ fontSize: '0.68rem', marginTop: 2 }}>
                                {fmtDateTime(f.criadoEm)}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <h4 style={{ margin: '0 0 10px', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <FaHistory style={{ color: '#f59e0b' }} /> Linha do Tempo da OS ({editingOs.eventos?.length || 0})
                    </h4>
                    <div className="panel" style={{ padding: 12, background: 'var(--surface-2)', maxHeight: 220, overflowY: 'auto' }}>
                      {(editingOs.eventos || []).map((ev) => (
                        <div
                          key={ev.id}
                          style={{
                            padding: '6px 0',
                            borderBottom: '1px solid rgba(255,255,255,0.06)',
                            fontSize: '0.8rem',
                          }}
                        >
                          <span className="mono" style={{ color: '#fbbf24', marginRight: 8 }}>
                            {fmtDateTime(ev.criadoEm)}
                          </span>
                          <strong style={{ color: '#fff' }}>{ev.descricao}</strong>
                          {ev.autorNome && <span style={{ color: 'var(--gray)' }}> · por {ev.autorNome}</span>}
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* ==================== BARRA DE AÇÕES DO RODAPÉ DA OS ==================== */}
            <div className="ofc-os-footer">
              {/* Ações de Comunicação / Impressão / Cancelamento */}
              <div className="ofc-os-footer-group">
                {editingOs && (
                  <>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => printOrdemServicoA4(editingOs)}
                    >
                      <FaPrint /> Imprimir OS (A4)
                    </button>
                    <a
                      href={buildOsWhatsAppUrl(editingOs)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-outline btn-sm"
                      style={{ color: '#4ade80', borderColor: 'rgba(34,197,94,0.45)' }}
                    >
                      <FaWhatsapp /> WhatsApp
                    </a>
                    {!isLocked && (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        style={{ color: '#fca5a5', borderColor: 'rgba(239,68,68,0.4)' }}
                        disabled={saving}
                        onClick={() => handleAlterarStatus('CANCELADA')}
                      >
                        <FaBan /> Cancelar OS
                      </button>
                    )}
                  </>
                )}
              </div>

              {/* Ações Principais: Salvar / Enviar PDV / Finalizar e Receber */}
              <div className="ofc-os-footer-group">
                {!isLocked && (
                  <button type="button" className="btn btn-primary" disabled={saving} onClick={handleSaveOs}>
                    <FaSave /> {saving ? 'Salvando...' : editingOs ? 'Salvar Alterações' : 'Criar Ordem de Serviço'}
                  </button>
                )}

                {editingOs && !isLocked && (
                  <>
                    <button
                      type="button"
                      className="btn btn-outline"
                      style={{ borderColor: 'rgba(59,130,246,0.55)', color: '#93c5fd' }}
                      disabled={saving}
                      onClick={handleEnviarPdv}
                    >
                      <FaCashRegister /> Enviar ao PDV
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ background: '#16a34a', borderColor: '#16a34a' }}
                      disabled={saving}
                      onClick={() => {
                        setPayForm({ formaPagamento: 'PIX', parcelas: 1, detalhesPagamento: '' })
                        setPayModalOpen(true)
                      }}
                    >
                      <FaCheckCircle /> Finalizar &amp; Receber
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Recebimento Direto na OS */}
      {payModalOpen && editingOs && (
        <div className="admin-modal-backdrop" onClick={() => !processingPay && setPayModalOpen(false)}>
          <div className="admin-modal panel" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h2>Finalizar e Receber · {editingOs.numeroOs}</h2>
              <button type="button" className="admin-modal-close" onClick={() => setPayModalOpen(false)}>
                <FaTimes />
              </button>
            </div>
            <form onSubmit={handleConfirmPayInOs}>
              <div
                className="panel"
                style={{ padding: 14, background: 'rgba(34,197,94,0.08)', borderColor: 'rgba(34,197,94,0.35)', marginBottom: 14, textAlign: 'center' }}
              >
                <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--gray)' }}>VALOR TOTAL A RECEBER</span>
                <strong className="mono" style={{ display: 'block', fontSize: '1.65rem', color: '#4ade80' }}>
                  {formatCurrency(Number(editingOs.total || 0))}
                </strong>
              </div>
              <div className="admin-form-grid">
                <div className="form-field admin-form-full">
                  <label>Forma de Pagamento *</label>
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
                  <div className="form-field admin-form-full">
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
                <div className="form-field admin-form-full">
                  <label>Observação / Detalhe do Pagamento (opcional)</label>
                  <input
                    placeholder="Ex: PIX confirmado na conta da loja · Entrada + Cartão"
                    value={payForm.detalhesPagamento}
                    onChange={(e) => setPayForm((p) => ({ ...p, detalhesPagamento: e.target.value }))}
                  />
                </div>
              </div>
              <div className="admin-modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setPayModalOpen(false)}>
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ background: '#16a34a', borderColor: '#16a34a' }}
                  disabled={processingPay}
                >
                  <FaCheckCircle /> {processingPay ? 'Finalizando...' : 'Confirmar Pagamento e Concluir OS'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Lightbox para Ampliar Foto */}
      {lightboxUrl && (
        <div className="admin-modal-backdrop" onClick={() => setLightboxUrl(null)}>
          <div style={{ maxWidth: '90vw', maxHeight: '90vh', position: 'relative' }} onClick={(e) => e.stopPropagation()}>
            <img
              src={lightboxUrl}
              alt="Foto ampliada"
              style={{ maxWidth: '88vw', maxHeight: '86vh', borderRadius: 10, border: '1px solid var(--line)' }}
            />
            <button
              type="button"
              className="btn btn-primary btn-sm"
              style={{ position: 'absolute', top: 10, right: 10 }}
              onClick={() => setLightboxUrl(null)}
            >
              <FaTimes /> Fechar
            </button>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
