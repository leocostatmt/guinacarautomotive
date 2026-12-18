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
  FaChartPie,
  FaSearch,
  FaMapMarkerAlt,
  FaExternalLinkAlt,
} from 'react-icons/fa'
import AdminLayout from '../../components/AdminLayout'
import CarThumbnail from '../../components/CarThumbnail'
import { AnimatedSwitchPanel, StaggerContainer, StaggerItem } from '../../components/MotionPrimitives'
import { adminFetch } from '../../services/adminApi'
import { formatCurrency } from '../../utils/formatCurrency'
import {
  OS_STATUS_META,
  fmtDateTime,
  fmtDateOnly,
  countSemaforo,
  buildOsWhatsAppUrl,
  buildRecallWhatsAppUrl,
  formatPlaca,
} from '../../utils/oficinaUtils'
import { useAuth } from '../../context/AuthContext'

const KANBAN_COLS = [
  {
    key: 'ORCAMENTO',
    title: 'Orçamentos',
    cls: 'is-orcamento',
    match: (os) => os.status === 'ORCAMENTO' || os.status === 'AGUARDANDO_APROVACAO',
    nextStatus: 'EM_EXECUCAO',
    nextLabel: 'Iniciar no Box',
  },
  {
    key: 'EXECUCAO',
    title: 'No Box / Executando',
    cls: 'is-execucao',
    match: (os) => os.status === 'APROVADA' || os.status === 'EM_EXECUCAO' || os.status === 'AGUARDANDO_PECA',
    nextStatus: 'PRONTO_RETIRADA',
    nextLabel: 'Marcar Pronto',
  },
  {
    key: 'PRONTO',
    title: 'Prontos p/ Entrega',
    cls: 'is-pronto',
    match: (os) => os.status === 'PRONTO_RETIRADA' && os.statusPagamento !== 'ENVIADO_PDV',
    nextStatus: null,
    nextLabel: null,
  },
  {
    key: 'PDV',
    title: 'No Caixa PDV',
    cls: 'is-pdv',
    match: (os) => os.statusPagamento === 'ENVIADO_PDV',
    nextStatus: null,
    nextLabel: null,
  },
]

export default function OficinaDashboard() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'

  const abaParam = (searchParams.get('aba') || 'PATIO').toUpperCase()
  const activeTab = abaParam === 'REVISOES' || (abaParam === 'FINANCEIRO' && isAdmin) ? abaParam : 'PATIO'

  const [data, setData] = useState(null)
  const [revisoes, setRevisoes] = useState([])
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

  useEffect(() => {
    loadDashboard()
  }, [loadDashboard])

  useEffect(() => {
    if (activeTab === 'REVISOES') {
      loadRevisoes()
    }
  }, [activeTab, loadRevisoes])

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
      title="Pátio & Boxes da Oficina"
      subtitle="Acompanhe cada carro por etapa do serviço, controle revisões preventivas e finalize direto no caixa."
      actions={
        <>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => {
              loadDashboard()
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
            <FaPlus /> Receber Carro / Nova OS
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
          <FaWrench /> Pátio &amp; Boxes ({data?.veiculosNoPatio ?? 0})
        </button>
        <button
          type="button"
          className={`ofc-tab-btn ${activeTab === 'REVISOES' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('REVISOES')}
        >
          <FaCalendarCheck /> Revisões &amp; Pós-Venda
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
            <FaChartPie /> Financeiro &amp; Mecânicos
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
                    <span>Carros no Pátio</span>
                    <FaCar style={{ color: '#f59e0b', fontSize: '1.1rem' }} />
                  </div>
                  <strong className="admin-kpi-val">{data?.veiculosNoPatio ?? 0}</strong>
                  <span className="admin-subtext">{data?.totalVeiculosCadastrados ?? 0} veículo(s) na garagem</span>
                </StaggerItem>

                <StaggerItem className="admin-kpi-card panel">
                  <div className="admin-kpi-head">
                    <span>Orçamentos Abertos</span>
                    <FaClipboardCheck style={{ color: '#60a5fa', fontSize: '1.1rem' }} />
                  </div>
                  <strong className="admin-kpi-val">{data?.orcamentosAbertos ?? 0}</strong>
                  <span className="admin-subtext">Aguardando aprovação do cliente</span>
                </StaggerItem>

                <StaggerItem className="admin-kpi-card panel">
                  <div className="admin-kpi-head">
                    <span>Em Execução no Box</span>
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
                    <span>Prontos / Caixa PDV</span>
                    <FaCheckCircle style={{ color: '#4ade80', fontSize: '1.1rem' }} />
                  </div>
                  <strong className="admin-kpi-val" style={{ color: '#4ade80' }}>
                    {data?.prontosRetirada ?? 0}
                  </strong>
                  <span className="admin-subtext">
                    {data?.pendentesPdv ?? 0} aguardando recebimento no PDV →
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
                    placeholder="Filtrar por placa, modelo, cliente, mecânico ou box..."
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
                    <FaColumns /> Quadro de Boxes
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
                    <FaThLarge /> Grade Ampla
                  </button>
                </div>
              </div>

              <AnimatedSwitchPanel activeKey={viewMode}>
              {patioFiltrado.length === 0 ? (
                <div className="admin-card panel" style={{ textAlign: 'center', padding: '56px 24px', alignItems: 'center' }}>
                  <FaCar style={{ fontSize: '2.4rem', color: 'rgba(245, 158, 11, 0.5)' }} />
                  <h3 style={{ margin: 0 }}>Nenhum veículo no pátio agora</h3>
                  <p className="admin-subtext" style={{ maxWidth: 420 }}>
                    Quando um carro chegar na oficina, clique no botão abaixo para abrir a Ordem de Serviço em 4 passos simples.
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ background: '#d97706', borderColor: '#f59e0b', marginTop: 8 }}
                    onClick={() => navigate('/admin/oficina/ordens?acao=NOVA')}
                  >
                    <FaPlus /> Receber Primeiro Carro / Nova OS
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
                            Nenhum veículo nesta etapa
                          </div>
                        ) : (
                          colItems.map((os) => {
                            const sem = countSemaforo(os.checklistJson)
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
                                  {sem.total > 0 && (
                                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                                      {sem.critico > 0 && (
                                        <span className="ofc-semaforo-pill is-critico">🔴 {sem.critico}</span>
                                      )}
                                      {sem.atencao > 0 && (
                                        <span className="ofc-semaforo-pill is-atencao">🟡 {sem.atencao}</span>
                                      )}
                                      {sem.ok > 0 && (
                                        <span className="ofc-semaforo-pill is-ok">🟢 {sem.ok}</span>
                                      )}
                                    </div>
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

                                <div style={{ display: 'grid', gridTemplateColumns: col.nextStatus ? '1fr 1fr' : '1fr', gap: 8 }}>
                                  {col.nextStatus && (
                                    <button
                                      type="button"
                                      className="admin-icon-btn"
                                      disabled={busyOsId === os.id}
                                      onClick={() => handleQuickStatus(os.id, col.nextStatus)}
                                      style={{ borderColor: 'rgba(245,158,11,0.5)', color: '#fde68a' }}
                                    >
                                      {col.nextLabel}
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    className="btn btn-primary btn-sm"
                                    onClick={() =>
                                      col.key === 'PDV'
                                        ? navigate('/pdv')
                                        : navigate(`/admin/oficina/ordens?osId=${os.id}`)
                                    }
                                  >
                                    {col.key === 'PDV' ? 'Abrir Caixa' : 'Abrir OS'}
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
                    const sem = countSemaforo(os.checklistJson)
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
                          {sem.total > 0 && (
                            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                              {sem.critico > 0 && <span className="ofc-semaforo-pill is-critico">🔴 {sem.critico} Crítico</span>}
                              {sem.atencao > 0 && <span className="ofc-semaforo-pill is-atencao">🟡 {sem.atencao} Atenção</span>}
                              {sem.ok > 0 && <span className="ofc-semaforo-pill is-ok">🟢 {sem.ok} OK</span>}
                            </div>
                          )}
                        </div>

                        <div className="ofc-patio-footer">
                          <strong className="mono" style={{ color: '#4ade80', fontSize: '1.15rem' }}>
                            {formatCurrency(Number(os.total || 0))}
                          </strong>
                          <div className="ofc-patio-actions">
                            <button
                              type="button"
                              className="admin-icon-btn"
                              style={{ color: '#4ade80' }}
                              onClick={() => handleWhatsApp(os.id)}
                              title="Enviar link da OS no WhatsApp"
                            >
                              <FaWhatsapp /> WhatsApp
                            </button>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => navigate(`/admin/oficina/ordens?osId=${os.id}`)}
                            >
                              Abrir OS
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

      {/* ==================== ABA 2: REVISÕES PREVENTIVAS & PÓS-VENDA (CRM) ==================== */}
      {activeTab === 'REVISOES' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
          <div className="admin-toolbar panel" style={{ justifyContent: 'space-between' }}>
            <div>
              <strong style={{ display: 'block', fontSize: '1rem' }}>
                Agenda de Revisões Preventivas &amp; Retorno de Clientes
              </strong>
              <span className="admin-subtext">
                Acompanhe quais clientes estão na época de revisão e chame no WhatsApp com 1 clique.
              </span>
            </div>

            <div className="admin-filter-group">
              {[
                { key: 'TODAS', label: `Todas (${revisoes.length})` },
                { key: 'ATRASADA', label: `Atrasadas (${revisoes.filter((r) => r.urgencia === 'ATRASADA').length})` },
                { key: 'PROXIMA', label: `Próx. 30 dias (${revisoes.filter((r) => r.urgencia === 'PROXIMA').length})` },
                { key: 'AGENDADA', label: 'No Prazo' },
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
              <h3 style={{ margin: 0 }}>Nenhuma revisão pendente neste filtro</h3>
              <p className="admin-subtext" style={{ maxWidth: 460 }}>
                Sempre que uma Ordem de Serviço for concluída, a GuinaCar calcula automaticamente a data da próxima revisão (+6 meses ou a data que você escolher no Passo 4).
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
    </AdminLayout>
  )
}
