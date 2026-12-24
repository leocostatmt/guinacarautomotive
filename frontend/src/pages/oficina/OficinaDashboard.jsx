import { useState, useEffect, useCallback, useMemo } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  FaWrench,
  FaPlus,
  FaCar,
  FaClipboardCheck,
  FaCheckCircle,
  FaCashRegister,
  FaSyncAlt,
  FaWhatsapp,
  FaArrowRight,
  FaUserCog,
  FaColumns,
  FaThLarge,
  FaCalendarCheck,
  FaCalendarAlt,
  FaChartPie,
  FaSearch,
  FaMapMarkerAlt,
  FaExternalLinkAlt,
  FaBan,
} from 'react-icons/fa'
import AdminLayout from '../../components/AdminLayout'
import CarThumbnail from '../../components/CarThumbnail'
import ServiceStageTimeline from '../../components/oficina/ServiceStageTimeline'
import { AnimatedSwitchPanel, StaggerContainer, StaggerItem } from '../../components/MotionPrimitives'
import { adminFetch } from '../../services/adminApi'
import { formatCurrency } from '../../utils/formatCurrency'
import {
  OS_STATUS_META,
  fmtDateTime,
  fmtDateOnly,
  buildOsWhatsAppUrl,
  buildRecallWhatsAppUrl,
  formatPlaca,
  getServiceStageInfo,
} from '../../utils/oficinaUtils'
import { useAuth } from '../../context/AuthContext'

const KANBAN_COLS = [
  {
    key: 'ORCAMENTO',
    title: '1. Orçamentos',
    cls: 'is-orcamento',
    match: (os) => os.status === 'ORCAMENTO' || os.status === 'AGUARDANDO_APROVACAO',
  },
  {
    key: 'EXECUCAO',
    title: '2. Aprovados & Em Serviço',
    cls: 'is-execucao',
    match: (os) => os.status === 'APROVADA' || os.status === 'EM_EXECUCAO' || os.status === 'AGUARDANDO_PECA',
  },
  {
    key: 'PRONTO',
    title: '3. Prontos p/ Retirar (Pagar)',
    cls: 'is-pronto',
    match: (os) => os.status === 'PRONTO_RETIRADA' && os.statusPagamento !== 'ENVIADO_PDV',
  },
  {
    key: 'PDV',
    title: '4. No Caixa PDV',
    cls: 'is-pdv',
    match: (os) => os.statusPagamento === 'ENVIADO_PDV',
  },
]

export default function OficinaDashboard() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'

  const abaParam = (searchParams.get('aba') || 'PATIO').toUpperCase()
  const activeTab =
    abaParam === 'AGENDAMENTOS' ||
    abaParam === 'REVISOES' ||
    (abaParam === 'FINANCEIRO' && isAdmin)
      ? abaParam
      : 'PATIO'

  const [data, setData] = useState(null)
  const [revisoes, setRevisoes] = useState([])
  const [agendData, setAgendData] = useState({ pendentes: 0, confirmadosHoje: 0, totalAtivos: 0, agendamentos: [] })
  const [agendFilter, setAgendFilter] = useState('ATIVOS')
  const [loadingAgend, setLoadingAgend] = useState(false)
  const [busyAgendId, setBusyAgendId] = useState(null)
  const [busyAgendAction, setBusyAgendAction] = useState(null) // 'CONFIRMAR' | 'CONVERTER' | 'CANCELAR' | null
  const [agendModal, setAgendModal] = useState(null) // { mode: 'CONFIRMAR' | 'CANCELAR', ag, texto }
  const [loading, setLoading] = useState(true)
  const [loadingRev, setLoadingRev] = useState(false)

  const [viewMode, setViewMode] = useState('KANBAN') // 'KANBAN' | 'GRADE'
  const [patioSearch, setPatioSearch] = useState('')
  const [revFilter, setRevFilter] = useState('TODAS') // 'TODAS' | 'ATRASADA' | 'PROXIMA' | 'AGENDADA'
  const [busyOsId, setBusyOsId] = useState(null)

  const setActiveTab = (tab) => {
    const next = new URLSearchParams(searchParams)
    if (tab === 'PATIO') next.delete('aba')
    else next.set('aba', tab)
    setSearchParams(next, { replace: true })
  }

  const loadDashboard = useCallback(async () => {
    setLoading(true)
    try {
      const res = await adminFetch('/api/admin/oficina/dashboard')
      setData(res)
    } catch (err) {
      toast.error(err.message || 'Erro ao carregar painel da oficina')
    } finally {
      setLoading(false)
    }
  }, [])

  const loadRevisoes = useCallback(async () => {
    setLoadingRev(true)
    try {
      const list = await adminFetch('/api/admin/oficina/revisoes')
      setRevisoes(Array.isArray(list) ? list : [])
    } catch (err) {
      toast.error(err.message || 'Erro ao carregar agenda de revisões')
    } finally {
      setLoadingRev(false)
    }
  }, [])

  const loadAgendamentos = useCallback(async (statusFiltro = agendFilter) => {
    setLoadingAgend(true)
    try {
      const res = await adminFetch('/api/admin/oficina/agendamentos', {
        params: { status: statusFiltro },
      })
      setAgendData(res || { pendentes: 0, confirmadosHoje: 0, totalAtivos: 0, agendamentos: [] })
    } catch (err) {
      toast.error(err.message || 'Erro ao carregar agendamentos online')
    } finally {
      setLoadingAgend(false)
    }
  }, [agendFilter])

  useEffect(() => {
    loadDashboard()
    loadAgendamentos(agendFilter)
  }, [loadDashboard, loadAgendamentos, agendFilter])

  useEffect(() => {
    if (activeTab === 'REVISOES') {
      loadRevisoes()
    }
  }, [activeTab, loadRevisoes])

  const handleConfirmarAgendamento = (ag) => {
    setAgendModal({
      mode: 'CONFIRMAR',
      ag,
      texto: ag.observacaoOficina || 'Horário reservado no box! Traga o documento do veículo.',
    })
  }

  const handleCancelarAgendamentoAdmin = (ag) => {
    setAgendModal({
      mode: 'CANCELAR',
      ag,
      texto: '',
    })
  }

  const handleSubmitAgendModal = async (e) => {
    e.preventDefault()
    if (!agendModal?.ag) return
    const { mode, ag, texto } = agendModal
    setBusyAgendId(ag.id)
    setBusyAgendAction(mode)
    try {
      if (mode === 'CONFIRMAR') {
        await adminFetch(`/api/admin/oficina/agendamentos/${ag.id}`, {
          method: 'PUT',
          body: { status: 'CONFIRMADO', observacaoOficina: texto.trim() },
          retryOnNetworkError: true,
        })
        toast.success(`Agendamento ${ag.protocolo} confirmado e cliente notificado!`)
      } else {
        await adminFetch(`/api/admin/oficina/agendamentos/${ag.id}`, {
          method: 'PUT',
          body: {
            status: 'CANCELADO',
            motivoCancelamento: texto.trim() || 'Cancelado pela oficina',
          },
          retryOnNetworkError: true,
        })
        toast.success('Agendamento cancelado e cliente notificado.')
      }
      setAgendModal(null)
      loadAgendamentos(agendFilter)
    } catch (err) {
      toast.error(
        err.message ||
          (mode === 'CONFIRMAR'
            ? 'Não foi possível confirmar o agendamento'
            : 'Erro ao cancelar agendamento')
      )
    } finally {
      setBusyAgendId(null)
      setBusyAgendAction(null)
    }
  }

  const handleConverterAgendamentoEmOs = async (ag) => {
    setBusyAgendId(ag.id)
    setBusyAgendAction('CONVERTER')
    try {
      const osCriada = await adminFetch(`/api/admin/oficina/agendamentos/${ag.id}/converter-os`, {
        method: 'POST',
        body: {},
        retryOnNetworkError: true,
      })
      toast.success(`OS ${osCriada.numeroOs} aberta a partir do agendamento!`)
      navigate(`/admin/oficina/ordens?osId=${osCriada.id}`)
    } catch (err) {
      toast.error(err.message || 'Erro ao converter agendamento em Ordem de Serviço')
    } finally {
      setBusyAgendId(null)
      setBusyAgendAction(null)
    }
  }

  const handleQuickStatus = async (osId, nextStatus) => {
    setBusyOsId(osId)
    try {
      await adminFetch(`/api/admin/oficina/ordens/${osId}/status`, {
        method: 'PATCH',
        body: { status: nextStatus },
      })
      toast.success(`Etapa atualizada: ${OS_STATUS_META[nextStatus]?.label || nextStatus}`)
      loadDashboard()
    } catch (err) {
      toast.error(err.message || 'Não foi possível avançar a etapa')
    } finally {
      setBusyOsId(null)
    }
  }

  const handleWhatsApp = async (osId) => {
    try {
      const full = await adminFetch(`/api/admin/oficina/ordens/${osId}`)
      window.open(buildOsWhatsAppUrl(full), '_blank', 'noopener,noreferrer')
    } catch (err) {
      toast.error(err.message || 'Erro ao preparar link do WhatsApp')
    }
  }

  const patioFiltrado = useMemo(() => {
    const list = data?.patioAtivo || []
    const q = patioSearch.trim().toLowerCase()
    if (!q) return list
    return list.filter((os) => {
      const texto = `${os.numeroOs} ${os.placa} ${os.montadora} ${os.modelo} ${os.clienteNome} ${os.mecanicoNome || ''} ${os.boxElevador || ''}`.toLowerCase()
      return texto.includes(q)
    })
  }, [data?.patioAtivo, patioSearch])

  const revisoesFiltradas = useMemo(() => {
    if (revFilter === 'TODAS') return revisoes
    return revisoes.filter((r) => r.urgencia === revFilter)
  }, [revisoes, revFilter])

  const fatTotal = Number(data?.faturamentoMesTotal || 0)
  const fatPecas = Number(data?.faturamentoMesPecas || 0)
  const fatServ = Number(data?.faturamentoMesServicos || 0)
  const somaSplit = fatPecas + fatServ
  const pctPecas = somaSplit > 0 ? Math.round((fatPecas / somaSplit) * 100) : 50
  const pctServ = somaSplit > 0 ? 100 - pctPecas : 50

  return (
    <AdminLayout
      eyebrow="Centro Automotivo · Gestão de Pátio"
      title="Carros na Oficina"
      subtitle="Veja cada carro por etapa: orçamento, no serviço, pronto e no caixa."
      actions={
        <>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => {
              loadDashboard()
              loadAgendamentos(agendFilter)
              if (activeTab === 'REVISOES') loadRevisoes()
            }}
            disabled={loading}
          >
            <FaSyncAlt /> Atualizar
          </button>
          <button
            type="button"
            className="btn btn-primary"
            style={{ background: '#d97706', borderColor: '#f59e0b' }}
            onClick={() => navigate('/admin/oficina/ordens?acao=NOVA')}
          >
            <FaPlus /> Receber carro
          </button>
        </>
      }
    >
      {/* Abas Limpas de Navegação Interna (elimina empilhamento excessivo) */}
      <div className="ofc-tabs">
        <button
          type="button"
          className={`ofc-tab-btn ${activeTab === 'PATIO' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('PATIO')}
        >
          <FaWrench /> Carros na oficina ({data?.veiculosNoPatio ?? 0})
        </button>
        <button
          type="button"
          className={`ofc-tab-btn ${activeTab === 'AGENDAMENTOS' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('AGENDAMENTOS')}
        >
          <FaCalendarAlt /> Agendamentos Online
          {(agendData?.pendentes ?? 0) > 0 ? (
            <span className="admin-badge admin-badge-red" style={{ marginLeft: 4 }}>
              {agendData.pendentes} novo(s)
            </span>
          ) : (agendData?.totalAtivos ?? 0) > 0 ? (
            <span className="admin-badge admin-badge-amber" style={{ marginLeft: 4 }}>
              {agendData.totalAtivos}
            </span>
          ) : null}
        </button>
        <button
          type="button"
          className={`ofc-tab-btn ${activeTab === 'REVISOES' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('REVISOES')}
        >
          <FaCalendarCheck /> Chamar clientes de volta
          {(data?.revisoesPendentesCount ?? 0) > 0 && (
            <span className="admin-badge admin-badge-amber" style={{ marginLeft: 4 }}>
              {data.revisoesPendentesCount}
            </span>
          )}
        </button>
        {isAdmin && (
          <button
            type="button"
            className={`ofc-tab-btn ${activeTab === 'FINANCEIRO' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('FINANCEIRO')}
          >
            <FaChartPie /> Faturamento
          </button>
        )}
      </div>

      {/* ==================== CONTEÚDO ANIMADO DAS ABAS DA OFICINA ==================== */}
      <AnimatedSwitchPanel activeKey={activeTab}>
      {/* ==================== ABA 1: PÁTIO & BOXES (KANBAN / GRADE) ==================== */}
      {activeTab === 'PATIO' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
          {loading && !data ? (
            <div className="skeleton" style={{ height: 340 }} />
          ) : (
            <>
              {/* 4 Indicadores Limpos e Diretos (sem duplicar caixas) */}
              <StaggerContainer className="admin-kpi-grid">
                <StaggerItem className="admin-kpi-card panel">
                  <div className="admin-kpi-head">
                    <span>Carros na oficina</span>
                    <FaCar style={{ color: '#f59e0b', fontSize: '1.1rem' }} />
                  </div>
                  <strong className="admin-kpi-val">{data?.veiculosNoPatio ?? 0}</strong>
                  <span className="admin-subtext">{data?.totalVeiculosCadastrados ?? 0} veículo(s) na garagem</span>
                </StaggerItem>

                <StaggerItem className="admin-kpi-card panel">
                  <div className="admin-kpi-head">
                    <span>Orçamentos</span>
                    <FaClipboardCheck style={{ color: '#60a5fa', fontSize: '1.1rem' }} />
                  </div>
                  <strong className="admin-kpi-val">{data?.orcamentosAbertos ?? 0}</strong>
                  <span className="admin-subtext">Esperando o cliente aprovar</span>
                </StaggerItem>

                <StaggerItem className="admin-kpi-card panel">
                  <div className="admin-kpi-head">
                    <span>No serviço</span>
                    <FaWrench style={{ color: '#fbbf24', fontSize: '1.1rem' }} />
                  </div>
                  <strong className="admin-kpi-val">{data?.emExecucao ?? 0}</strong>
                  <span className="admin-subtext">{data?.aguardandoPeca ?? 0} aguardando peça</span>
                </StaggerItem>

                <StaggerItem
                  className="admin-kpi-card panel"
                  style={{ textAlign: 'left', cursor: 'pointer' }}
                  onClick={() => navigate('/pdv')}
                >
                  <div className="admin-kpi-head">
                    <span>Prontos para entregar</span>
                    <FaCheckCircle style={{ color: '#4ade80', fontSize: '1.1rem' }} />
                  </div>
                  <strong className="admin-kpi-val" style={{ color: '#4ade80' }}>
                    {data?.prontosRetirada ?? 0}
                  </strong>
                  <span className="admin-subtext">
                    {data?.pendentesPdv ?? 0} esperando pagamento no caixa →
                  </span>
                </StaggerItem>
              </StaggerContainer>

              {/* Barra de Busca + Alternador Kanban / Grade */}
              <div className="admin-toolbar panel" style={{ justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, minWidth: 260 }}>
                  <FaSearch style={{ color: 'var(--gray)' }} />
                  <input
                    className="admin-search-input"
                    style={{ border: 'none', background: 'transparent', padding: '4px 0', minHeight: 34 }}
                    placeholder="Buscar por placa, cliente ou modelo..."
                    value={patioSearch}
                    onChange={(e) => setPatioSearch(e.target.value)}
                  />
                </div>

                <div className="admin-filter-group">
                  <button
                    type="button"
                    className={`admin-icon-btn ${viewMode === 'KANBAN' ? 'is-primary' : ''}`}
                    style={
                      viewMode === 'KANBAN'
                        ? { background: '#d97706', borderColor: '#f59e0b', color: '#fff' }
                        : undefined
                    }
                    onClick={() => setViewMode('KANBAN')}
                  >
                    <FaColumns /> Por etapa
                  </button>
                  <button
                    type="button"
                    className={`admin-icon-btn ${viewMode === 'GRADE' ? 'is-primary' : ''}`}
                    style={
                      viewMode === 'GRADE'
                        ? { background: '#d97706', borderColor: '#f59e0b', color: '#fff' }
                        : undefined
                    }
                    onClick={() => setViewMode('GRADE')}
                  >
                    <FaThLarge /> Cartões grandes
                  </button>
                </div>
              </div>

              <AnimatedSwitchPanel activeKey={viewMode}>
              {patioFiltrado.length === 0 ? (
                <div className="admin-card panel" style={{ textAlign: 'center', padding: '56px 24px', alignItems: 'center' }}>
                  <FaCar style={{ fontSize: '2.4rem', color: 'rgba(245, 158, 11, 0.5)' }} />
                  <h3 style={{ margin: 0 }}>Nenhum carro na oficina agora</h3>
                  <p className="admin-subtext" style={{ maxWidth: 420 }}>
                    Quando um carro chegar na oficina, toque no botão abaixo para abrir a Ordem de Serviço.
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ background: '#d97706', borderColor: '#f59e0b', marginTop: 8 }}
                    onClick={() => navigate('/admin/oficina/ordens?acao=NOVA')}
                  >
                    <FaPlus /> Receber primeiro carro
                  </button>
                </div>
              ) : viewMode === 'KANBAN' ? (
                /* ---- VISÃO KANBAN DE BOXES (4 COLUNAS LIMPAS) ---- */
                <div className="ofc-kanban-board">
                  {KANBAN_COLS.map((col) => {
                    const colItems = patioFiltrado.filter(col.match)
                    return (
                      <div key={col.key} className={`ofc-kanban-col ${col.cls}`}>
                        <div className="ofc-kanban-col-head">
                          <strong>{col.title}</strong>
                          <span className="ofc-kanban-count">{colItems.length}</span>
                        </div>

                        {colItems.length === 0 ? (
                          <div style={{ padding: '24px 10px', textAlign: 'center', color: 'var(--gray)', fontSize: '0.84rem' }}>
                            Nenhum carro nesta etapa
                          </div>
                        ) : (
                          colItems.map((os) => {
                            const stageInfo = getServiceStageInfo(os.status, os.statusPagamento)
                            return (
                              <div key={os.id} className="ofc-kanban-card">
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                                  <span className="ofc-patio-os-num">{os.numeroOs}</span>
                                  {os.boxElevador ? (
                                    <span className="admin-badge admin-badge-amber">
                                      <FaMapMarkerAlt size={10} /> {os.boxElevador}
                                    </span>
                                  ) : (
                                    <span className="admin-badge admin-badge-gray">
                                      {formatPlaca(os.placa)}
                                    </span>
                                  )}
                                </div>

                                <div
                                  style={{ cursor: 'pointer' }}
                                  onClick={() => navigate(`/admin/oficina/ordens?osId=${os.id}`)}
                                >
                                  <CarThumbnail
                                    montadora={os.montadora}
                                    modelo={os.modelo}
                                    carroceria={os.carroceria}
                                    cor={os.cor}
                                    placa={os.placa}
                                    fotoUrl={os.veiculoFotoUrl}
                                    size="md"
                                  />
                                </div>

                                <ServiceStageTimeline
                                  mode="compact"
                                  status={os.status}
                                  statusPagamento={os.statusPagamento}
                                />

                                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                  <strong style={{ fontSize: '0.96rem', color: '#fff' }}>
                                    {os.montadora} {os.modelo} {os.anoModelo ? `· ${os.anoModelo}` : ''}
                                  </strong>
                                  <span style={{ fontSize: '0.84rem', color: 'var(--gray)' }}>
                                    {os.clienteNome}
                                  </span>
                                  {os.mecanicoNome && (
                                    <span style={{ fontSize: '0.78rem', color: '#fde68a' }}>
                                      Mecânico: {os.mecanicoNome}
                                    </span>
                                  )}
                                  {os.aprovadoOnlinePor && (
                                    <span className="admin-badge admin-badge-green" style={{ alignSelf: 'flex-start', marginTop: 2 }}>
                                      ✓ Aprovado online
                                    </span>
                                  )}
                                </div>

                                <div
                                  style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    paddingTop: 10,
                                    borderTop: '1px solid rgba(255,255,255,0.07)',
                                  }}
                                >
                                  <strong className="mono" style={{ color: '#4ade80', fontSize: '1.05rem' }}>
                                    {formatCurrency(Number(os.total || 0))}
                                  </strong>
                                  <button
                                    type="button"
                                    className="admin-icon-btn"
                                    style={{ color: '#4ade80' }}
                                    onClick={() => handleWhatsApp(os.id)}
                                    title="Enviar link de acompanhamento no WhatsApp"
                                  >
                                    <FaWhatsapp /> Enviar
                                  </button>
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: stageInfo.nextAction ? '1fr 1fr' : '1fr', gap: 8 }}>
                                  {stageInfo.nextAction && (
                                    <button
                                      type="button"
                                      className="admin-icon-btn"
                                      disabled={busyOsId === os.id}
                                      onClick={() => handleQuickStatus(os.id, stageInfo.nextAction.nextStatus)}
                                      style={{
                                        borderColor:
                                          stageInfo.nextAction.nextStatus === 'PRONTO_RETIRADA'
                                            ? 'rgba(34,197,94,0.6)'
                                            : 'rgba(245,158,11,0.5)',
                                        color:
                                          stageInfo.nextAction.nextStatus === 'PRONTO_RETIRADA'
                                            ? '#86efac'
                                            : '#fde68a',
                                        justifyContent: 'center',
                                      }}
                                    >
                                      {stageInfo.nextAction.shortLabel} →
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    className="btn btn-primary btn-sm"
                                    style={
                                      col.key === 'PRONTO'
                                        ? { background: '#16a34a', borderColor: '#22c55e' }
                                        : undefined
                                    }
                                    onClick={() =>
                                      col.key === 'PDV'
                                        ? navigate('/pdv')
                                        : navigate(`/admin/oficina/ordens?osId=${os.id}`)
                                    }
                                  >
                                    {col.key === 'PDV'
                                      ? 'Ir ao Caixa'
                                      : col.key === 'PRONTO'
                                        ? 'Receber / Entregar'
                                        : 'Abrir OS'}
                                  </button>
                                </div>
                              </div>
                            )
                          })
                        )}
                      </div>
                    )
                  })}
                </div>
              ) : (
                /* ---- VISÃO GRADE AMPLA (LIMPA & ESPAÇOSA) ---- */
                <div className="ofc-patio-grid">
                  {patioFiltrado.map((os) => {
                    const stMeta = OS_STATUS_META[os.status] || OS_STATUS_META.ORCAMENTO
                    const stageInfo = getServiceStageInfo(os.status, os.statusPagamento)
                    return (
                      <div key={os.id} className="ofc-patio-card panel">
                        <div className="ofc-patio-head">
                          <span className="ofc-patio-os-num">{os.numeroOs}</span>
                          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            {os.boxElevador && (
                              <span className="admin-badge admin-badge-gray">
                                <FaMapMarkerAlt size={10} /> {os.boxElevador}
                              </span>
                            )}
                            <span className={`admin-badge ${stMeta.cls}`}>{stMeta.label}</span>
                          </div>
                        </div>

                        <div
                          style={{ cursor: 'pointer' }}
                          onClick={() => navigate(`/admin/oficina/ordens?osId=${os.id}`)}
                        >
                          <CarThumbnail
                            montadora={os.montadora}
                            modelo={os.modelo}
                            carroceria={os.carroceria}
                            cor={os.cor}
                            placa={os.placa}
                            fotoUrl={os.veiculoFotoUrl}
                            size="md"
                          />
                        </div>

                        <ServiceStageTimeline
                          mode="compact"
                          status={os.status}
                          statusPagamento={os.statusPagamento}
                        />

                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          <h3 className="ofc-patio-title">
                            <span>
                              {os.montadora} {os.modelo} {os.anoModelo ? `· ${os.anoModelo}` : ''}
                            </span>
                          </h3>
                          <div className="ofc-patio-meta">
                            <span>
                              Cliente: <strong style={{ color: 'var(--white)' }}>{os.clienteNome}</strong>
                            </span>
                            <span>
                              Mecânico:{' '}
                              <strong style={{ color: os.mecanicoNome ? '#fde68a' : 'var(--gray)' }}>
                                {os.mecanicoNome || 'Não atribuído'}
                              </strong>
                            </span>
                            <span className="mono" style={{ fontSize: '0.76rem' }}>
                              Aberta em {fmtDateTime(os.criadoEm)} · {os.quantidadeItens} item(ns) · {os.quantidadeFotos} foto(s)
                            </span>
                          </div>
                        </div>

                        <div className="ofc-patio-footer">
                          <strong className="mono" style={{ color: '#4ade80', fontSize: '1.15rem' }}>
                            {formatCurrency(Number(os.total || 0))}
                          </strong>
                          <div className="ofc-patio-actions">
                            {stageInfo.nextAction && (
                              <button
                                type="button"
                                className="admin-icon-btn"
                                disabled={busyOsId === os.id}
                                style={{
                                  borderColor:
                                    stageInfo.nextAction.nextStatus === 'PRONTO_RETIRADA'
                                      ? 'rgba(34,197,94,0.6)'
                                      : 'rgba(245,158,11,0.55)',
                                  color:
                                    stageInfo.nextAction.nextStatus === 'PRONTO_RETIRADA'
                                      ? '#86efac'
                                      : '#fde68a',
                                }}
                                onClick={() => handleQuickStatus(os.id, stageInfo.nextAction.nextStatus)}
                              >
                                {stageInfo.nextAction.shortLabel} →
                              </button>
                            )}
                            <button
                              type="button"
                              className="admin-icon-btn"
                              style={{ color: '#4ade80' }}
                              onClick={() => handleWhatsApp(os.id)}
                              title="Enviar link da OS no WhatsApp"
                            >
                              <FaWhatsapp />
                            </button>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              style={
                                stageInfo.canPay
                                  ? { background: '#16a34a', borderColor: '#22c55e' }
                                  : undefined
                              }
                              onClick={() => navigate(`/admin/oficina/ordens?osId=${os.id}`)}
                            >
                              {stageInfo.canPay ? 'Receber / Entregar' : 'Abrir OS'}
                            </button>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
              </AnimatedSwitchPanel>
            </>
          )}
        </div>
      )}

      {/* ==================== ABA 1.5: AGENDAMENTOS ONLINE DO SITE ==================== */}
      {activeTab === 'AGENDAMENTOS' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div className="admin-toolbar panel" style={{ justifyContent: 'space-between' }}>
            <div>
              <strong style={{ display: 'block', fontSize: '1rem' }}>
                Agendamentos realizados pelos clientes no site
              </strong>
              <span className="admin-subtext">
                Confirme o horário ou clique em <strong>Carro Chegou · Abrir OS</strong> para gerar a Ordem de Serviço já preenchida.
              </span>
            </div>

            <div className="admin-filter-group">
              {[
                { key: 'ATIVOS', label: `Pendentes & Confirmados (${agendData.totalAtivos || 0})` },
                { key: 'PENDENTE', label: `Aguardando (${agendData.pendentes || 0})` },
                { key: 'CONFIRMADO', label: 'Confirmados' },
                { key: 'EM_ATENDIMENTO', label: 'Já viraram OS' },
                { key: 'TODOS', label: 'Todos' },
              ].map((f) => (
                <button
                  key={f.key}
                  type="button"
                  className={`admin-icon-btn ${agendFilter === f.key ? 'is-primary' : ''}`}
                  style={
                    agendFilter === f.key
                      ? { background: '#d97706', borderColor: '#f59e0b', color: '#fff' }
                      : undefined
                  }
                  onClick={() => setAgendFilter(f.key)}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {loadingAgend ? (
            <div className="skeleton" style={{ height: 240 }} />
          ) : (agendData.agendamentos || []).length === 0 ? (
            <div className="admin-card panel" style={{ textAlign: 'center', padding: '48px 24px', alignItems: 'center' }}>
              <FaCalendarAlt style={{ fontSize: '2.2rem', color: '#f59e0b' }} />
              <h3 style={{ margin: 0 }}>Nenhum agendamento neste filtro</h3>
              <p className="admin-subtext" style={{ maxWidth: 460 }}>
                Quando os clientes agendarem serviços pelo site em <code>/centro-automotivo</code>, os pedidos aparecerão aqui em tempo real.
              </p>
            </div>
          ) : (
            <div className="ofc-patio-grid">
              {agendData.agendamentos.map((ag) => {
                const foneDigits = String(ag.clienteTelefone || '').replace(/\D/g, '')
                const waPhone = foneDigits.length >= 10 ? (foneDigits.startsWith('55') ? foneDigits : `55${foneDigits}`) : ''
                const waMsg = encodeURIComponent(
                  `Olá, *${ag.clienteNome}*! Aqui é da *GuinaCar Centro Automotivo* 🔧\n\n` +
                    `Recebemos seu agendamento *${ag.protocolo}* do *${ag.montadora} ${ag.modelo}* (${formatPlaca(ag.placa)}) para *${fmtDateOnly(ag.dataAgendada)} às ${ag.horarioPreferencial}*.`
                )
                const waUrl = waPhone ? `https://wa.me/${waPhone}?text=${waMsg}` : `https://wa.me/?text=${waMsg}`

                return (
                  <div key={ag.id} className="ofc-patio-card panel">
                    <div className="ofc-patio-head">
                      <span className="ofc-patio-os-num">{ag.protocolo}</span>
                      <span
                        className={`admin-badge ${
                          ag.status === 'CONFIRMADO' || ag.status === 'CONCLUIDO'
                            ? 'admin-badge-green'
                            : ag.status === 'PENDENTE'
                              ? 'admin-badge-amber'
                              : ag.status === 'EM_ATENDIMENTO'
                                ? 'admin-badge-blue'
                                : 'admin-badge-red'
                        }`}
                      >
                        {ag.status === 'PENDENTE'
                          ? 'Aguardando Confirmação'
                          : ag.status === 'CONFIRMADO'
                            ? 'Confirmado'
                            : ag.status === 'EM_ATENDIMENTO'
                              ? `OS ${ag.numeroOsGerada || ''}`
                              : ag.status}
                      </span>
                    </div>

                    <CarThumbnail
                      montadora={ag.montadora}
                      modelo={ag.modelo}
                      carroceria={ag.carroceria}
                      cor={ag.cor}
                      placa={ag.placa}
                      size="md"
                    />

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.86rem' }}>
                      <strong style={{ color: '#fbbf24', fontSize: '0.98rem' }} className="mono">
                        📅 {fmtDateOnly(ag.dataAgendada)} às {ag.horarioPreferencial} ({ag.periodo === 'MANHA' ? 'Manhã' : 'Tarde'})
                      </strong>
                      <strong style={{ color: '#fff', fontSize: '0.96rem' }}>
                        {ag.montadora} {ag.modelo} {ag.anoModelo || ''} · Placa {formatPlaca(ag.placa)}
                      </strong>
                      <span style={{ color: 'var(--gray)' }}>
                        Cliente: <strong style={{ color: '#fff' }}>{ag.clienteNome}</strong>
                        {ag.clienteTelefone ? ` · ${ag.clienteTelefone}` : ''}
                      </span>
                      <span style={{ color: '#cbd5e1' }}>
                        <strong>Serviços:</strong> {ag.servicosResumo || 'Avaliação técnica'}
                        {Number(ag.valorEstimado || 0) > 0 && (
                          <strong className="mono" style={{ color: '#4ade80', marginLeft: 6 }}>
                            ({formatCurrency(Number(ag.valorEstimado))})
                          </strong>
                        )}
                      </span>
                      {ag.descricaoProblema && (
                        <span style={{ color: 'var(--gray)' }}>
                          <strong>Relato:</strong> {ag.descricaoProblema}
                        </span>
                      )}
                    </div>

                    <div className="ofc-patio-footer" style={{ flexWrap: 'wrap', gap: 8 }}>
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="admin-icon-btn"
                        style={{ color: '#4ade80' }}
                      >
                        <FaWhatsapp /> WhatsApp
                      </a>

                      <div className="ofc-patio-actions" style={{ marginLeft: 'auto' }}>
                        {ag.status === 'PENDENTE' && (
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            style={{ borderColor: 'rgba(34,197,94,0.6)', color: '#86efac' }}
                            disabled={busyAgendId === ag.id}
                            onClick={() => handleConfirmarAgendamento(ag)}
                          >
                            <FaCheckCircle />{' '}
                            {busyAgendId === ag.id && busyAgendAction === 'CONFIRMAR'
                              ? 'Confirmando...'
                              : 'Confirmar'}
                          </button>
                        )}
                        {(ag.status === 'PENDENTE' || ag.status === 'CONFIRMADO') && (
                          <>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              style={{ background: '#d97706', borderColor: '#f59e0b' }}
                              disabled={busyAgendId === ag.id}
                              onClick={() => handleConverterAgendamentoEmOs(ag)}
                            >
                              <FaWrench />{' '}
                              {busyAgendId === ag.id && busyAgendAction === 'CONVERTER'
                                ? 'Abrindo OS...'
                                : 'Carro Chegou · Abrir OS'}
                            </button>
                            <button
                              type="button"
                              className="admin-icon-btn"
                              style={{ color: '#fca5a5' }}
                              disabled={busyAgendId === ag.id}
                              onClick={() => handleCancelarAgendamentoAdmin(ag)}
                              title="Cancelar agendamento"
                            >
                              <FaBan />
                            </button>
                          </>
                        )}
                        {ag.ordemServicoId && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => navigate(`/admin/oficina/ordens?osId=${ag.ordemServicoId}`)}
                          >
                            Abrir {ag.numeroOsGerada || 'OS'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== ABA 2: REVISÕES PREVENTIVAS & PÓS-VENDA (CRM) ==================== */}
      {activeTab === 'REVISOES' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
          <div className="admin-toolbar panel" style={{ justifyContent: 'space-between' }}>
            <div>
              <strong style={{ display: 'block', fontSize: '1rem' }}>
                Clientes para chamar de volta
              </strong>
              <span className="admin-subtext">
                Veja quem está na hora da revisão e chame pelo WhatsApp.
              </span>
            </div>

            <div className="admin-filter-group">
              {[
                { key: 'TODAS', label: `Todas (${revisoes.length})` },
                { key: 'ATRASADA', label: `Atrasadas (${revisoes.filter((r) => r.urgencia === 'ATRASADA').length})` },
                { key: 'PROXIMA', label: `Vencem em 30 dias (${revisoes.filter((r) => r.urgencia === 'PROXIMA').length})` },
                { key: 'AGENDADA', label: 'Ainda no prazo' },
              ].map((f) => (
                <button
                  key={f.key}
                  type="button"
                  className={`admin-icon-btn ${revFilter === f.key ? 'is-primary' : ''}`}
                  style={
                    revFilter === f.key
                      ? { background: '#d97706', borderColor: '#f59e0b', color: '#fff' }
                      : undefined
                  }
                  onClick={() => setRevFilter(f.key)}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {loadingRev ? (
            <div className="skeleton" style={{ height: 260 }} />
          ) : revisoesFiltradas.length === 0 ? (
            <div className="admin-card panel" style={{ textAlign: 'center', padding: '48px 24px', alignItems: 'center' }}>
              <FaCalendarCheck style={{ fontSize: '2.2rem', color: '#4ade80' }} />
              <h3 style={{ margin: 0 }}>Nenhum cliente para chamar agora</h3>
              <p className="admin-subtext" style={{ maxWidth: 460 }}>
                Quando uma OS é concluída, o sistema marca a próxima revisão (daqui a 6 meses, ou a data que você escolher).
              </p>
            </div>
          ) : (
            <div className="ofc-revisao-grid">
              {revisoesFiltradas.map((rev) => {
                const isAtrasada = rev.urgencia === 'ATRASADA'
                const isProxima = rev.urgencia === 'PROXIMA'
                return (
                  <div
                    key={`${rev.veiculoId}-${rev.osId}`}
                    className={`ofc-revisao-card ${isAtrasada ? 'is-atrasada' : isProxima ? 'is-proxima' : ''}`}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                      <strong style={{ fontSize: '1.02rem' }}>
                        {rev.montadora} {rev.modelo} · {formatPlaca(rev.placa)}
                      </strong>
                      <span
                        className={`admin-badge ${
                          isAtrasada ? 'admin-badge-red' : isProxima ? 'admin-badge-amber' : 'admin-badge-green'
                        }`}
                      >
                        {isAtrasada
                          ? `Atrasada há ${Math.abs(rev.diasParaRevisao)} dia(s)`
                          : isProxima
                            ? `Vence em ${rev.diasParaRevisao} dia(s)`
                            : `Em ${rev.diasParaRevisao} dia(s)`}
                      </span>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.88rem', color: 'var(--gray)' }}>
                      <span>
                        Cliente: <strong style={{ color: '#fff' }}>{rev.clienteNome}</strong>
                        {rev.clienteTelefone ? ` · ${rev.clienteTelefone}` : ''}
                      </span>
                      <span>
                        Última visita ({rev.numeroOs}): <strong style={{ color: '#fff' }}>{fmtDateOnly(rev.dataUltimaOs)}</strong>
                        {rev.ultimoKm ? ` · ${Number(rev.ultimoKm).toLocaleString('pt-BR')} km` : ''}
                      </span>
                      <span>
                        Revisão prevista:{' '}
                        <strong style={{ color: isAtrasada ? '#f87171' : '#fde68a' }}>
                          {fmtDateOnly(rev.proximaRevisaoData)}
                          {rev.proximaRevisaoKm ? ` ou ${Number(rev.proximaRevisaoKm).toLocaleString('pt-BR')} km` : ''}
                        </strong>
                      </span>
                    </div>

                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', paddingTop: 10, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                      <a
                        href={buildRecallWhatsAppUrl(rev)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-primary btn-sm"
                        style={{ background: '#16a34a', borderColor: '#22c55e', flex: 1, justifyContent: 'center' }}
                      >
                        <FaWhatsapp /> Chamar no WhatsApp
                      </a>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => navigate(`/admin/oficina/ordens?acao=NOVA&veiculoId=${rev.veiculoId}`)}
                      >
                        <FaPlus /> Nova OS
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== ABA 3: FINANCEIRO & MECÂNICOS (ADMIN) ==================== */}
      {activeTab === 'FINANCEIRO' && isAdmin && data && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
          <div className="admin-kpi-grid">
            <div className="admin-kpi-card panel">
              <div className="admin-kpi-head">
                <span>Faturamento do Mês</span>
                <FaWrench style={{ color: '#4ade80' }} />
              </div>
              <strong className="admin-kpi-val" style={{ color: '#4ade80' }}>
                {formatCurrency(fatTotal)}
              </strong>
              <span className="admin-subtext">
                {data.concluidasMes ?? 0} OS concluída(s)
              </span>
            </div>

            <div className="admin-kpi-card panel">
              <div className="admin-kpi-head">
                <span>Peças Aplicadas</span>
              </div>
              <strong className="admin-kpi-val" style={{ color: '#fca5a5' }}>
                {formatCurrency(fatPecas)}
              </strong>
              <span className="admin-subtext">{pctPecas}% do faturamento</span>
            </div>

            <div className="admin-kpi-card panel">
              <div className="admin-kpi-head">
                <span>Mão de Obra</span>
              </div>
              <strong className="admin-kpi-val" style={{ color: '#fcd34d' }}>
                {formatCurrency(fatServ)}
              </strong>
              <span className="admin-subtext">{pctServ}% do faturamento</span>
            </div>

            <div className="admin-kpi-card panel">
              <div className="admin-kpi-head">
                <span>Ticket Médio</span>
              </div>
              <strong className="admin-kpi-val">
                {formatCurrency(Number(data.ticketMedioMes || 0))}
              </strong>
              <span className="admin-subtext">Valor médio por OS paga</span>
            </div>
          </div>

          <div className="admin-card panel">
            <div className="admin-card-head">
              <h2>
                <FaChartPie style={{ color: '#f59e0b' }} /> Proporção Peças vs Mão de Obra
              </h2>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => navigate('/admin/oficina/relatorios')}
              >
                Relatório Completo &amp; Excel <FaExternalLinkAlt />
              </button>
            </div>
            <div className="ofc-split-bar">
              <div className="ofc-split-pecas" style={{ width: `${pctPecas}%` }} title={`Peças: ${pctPecas}%`} />
              <div className="ofc-split-servicos" style={{ width: `${pctServ}%` }} title={`Mão de Obra: ${pctServ}%`} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, fontSize: '0.88rem' }}>
              <span>Peças: <strong style={{ color: '#fca5a5' }}>{formatCurrency(fatPecas)} ({pctPecas}%)</strong></span>
              <span>Mão de Obra: <strong style={{ color: '#fcd34d' }}>{formatCurrency(fatServ)} ({pctServ}%)</strong></span>
            </div>
          </div>

          <div className="admin-card panel">
            <div className="admin-card-head">
              <h2>
                <FaUserCog style={{ color: '#f59e0b' }} /> Produtividade &amp; Comissões dos Mecânicos no Mês
              </h2>
              <button
                type="button"
                className="admin-icon-btn"
                onClick={() => navigate('/admin/oficina/relatorios?tab=MECANICOS')}
              >
                Ver Detalhes <FaArrowRight />
              </button>
            </div>

            {(data.rankingMecanicosMes || []).length === 0 ? (
              <p className="admin-subtext">Nenhuma OS atribuída a mecânicos neste mês ainda.</p>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Mecânico</th>
                      <th>OS Atendidas</th>
                      <th>OS Concluídas</th>
                      <th>Peças</th>
                      <th>Mão de Obra</th>
                      <th>Comissão Est.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.rankingMecanicosMes.map((m) => (
                      <tr key={m.mecanicoId}>
                        <td>
                          <strong>{m.mecanicoNome}</strong>
                          <span className="admin-subtext">{m.cargo || 'Mecânico'}</span>
                        </td>
                        <td className="mono">{m.ordensAtendidas}</td>
                        <td className="mono">{m.ordensConcluidas}</td>
                        <td className="mono">{formatCurrency(Number(m.totalPecas || 0))}</td>
                        <td className="mono" style={{ color: '#fcd34d', fontWeight: 600 }}>
                          {formatCurrency(Number(m.totalServicos || 0))}
                        </td>
                        <td className="mono" style={{ color: '#4ade80', fontWeight: 600 }}>
                          {formatCurrency(Number(m.valorComissao || 0))} ({Number(m.comissaoPct || 0)}%)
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

      {agendModal && (
        <div
          className="admin-modal-backdrop"
          onClick={() => {
            if (!busyAgendId) setAgendModal(null)
          }}
        >
          <div
            className="admin-modal"
            style={{ maxWidth: 520 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="admin-modal-head">
              <h2>
                {agendModal.mode === 'CONFIRMAR' ? (
                  <>
                    <FaCheckCircle style={{ color: '#4ade80' }} /> Confirmar Agendamento
                  </>
                ) : (
                  <>
                    <FaBan style={{ color: '#f87171' }} /> Cancelar Agendamento
                  </>
                )}
              </h2>
              <button
                type="button"
                className="admin-modal-close"
                disabled={Boolean(busyAgendId)}
                onClick={() => setAgendModal(null)}
                aria-label="Fechar"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmitAgendModal} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: 10,
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  fontSize: '0.88rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                }}
              >
                <strong className="mono" style={{ color: '#fbbf24' }}>
                  {agendModal.ag.protocolo} · {fmtDateOnly(agendModal.ag.dataAgendada)} às {agendModal.ag.horarioPreferencial}
                </strong>
                <span style={{ color: '#fff' }}>
                  {agendModal.ag.montadora} {agendModal.ag.modelo} {agendModal.ag.anoModelo || ''} · Placa{' '}
                  <strong>{formatPlaca(agendModal.ag.placa)}</strong>
                </span>
                <span style={{ color: 'var(--gray)' }}>
                  Cliente: <strong style={{ color: '#e2e8f0' }}>{agendModal.ag.clienteNome}</strong>
                </span>
              </div>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.88rem' }}>
                <span style={{ color: '#e2e8f0', fontWeight: 600 }}>
                  {agendModal.mode === 'CONFIRMAR'
                    ? 'Mensagem para o cliente (opcional):'
                    : 'Motivo do cancelamento:'}
                </span>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={agendModal.texto}
                  onChange={(e) => setAgendModal((prev) => ({ ...prev, texto: e.target.value }))}
                  placeholder={
                    agendModal.mode === 'CONFIRMAR'
                      ? 'Ex.: Horário reservado no box! Traga o documento do veículo.'
                      : 'Ex.: Cliente solicitou reagendamento para outra data.'
                  }
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 8,
                    background: '#111216',
                    border: '1px solid rgba(255,255,255,0.14)',
                    color: '#fff',
                    fontFamily: 'inherit',
                    fontSize: '0.92rem',
                    resize: 'vertical',
                  }}
                />
              </label>

              <div className="admin-modal-footer">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={Boolean(busyAgendId)}
                  onClick={() => setAgendModal(null)}
                >
                  Voltar
                </button>
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={Boolean(busyAgendId)}
                  style={
                    agendModal.mode === 'CONFIRMAR'
                      ? { background: '#16a34a', borderColor: '#22c55e' }
                      : { background: '#dc2626', borderColor: '#ef4444' }
                  }
                >
                  {busyAgendId
                    ? agendModal.mode === 'CONFIRMAR'
                      ? 'Confirmando...'
                      : 'Cancelando...'
                    : agendModal.mode === 'CONFIRMAR'
                      ? 'Confirmar e Notificar Cliente'
                      : 'Confirmar Cancelamento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
