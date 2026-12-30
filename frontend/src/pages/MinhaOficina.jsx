import { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  FaWrench,
  FaCar,
  FaCalendarAlt,
  FaCheckCircle,
  FaPlus,
  FaTrash,
  FaTimes,
  FaPrint,
  FaShoppingCart,
  FaLock,
  FaCreditCard,
  FaQrcode,
  FaCamera,
  FaHistory,
  FaCalendarCheck,
  FaBan,
  FaComments,
} from 'react-icons/fa'
import AccountLayout from '../components/AccountLayout'
import CarThumbnail from '../components/CarThumbnail'
import ServiceStageTimeline from '../components/oficina/ServiceStageTimeline'
import ChatModal from '../components/chat/ChatModal'
import { AnimatedLightbox, AnimatedSwitchPanel } from '../components/MotionPrimitives'
import { adminFetch } from '../services/adminApi'
import { formatCurrency } from '../utils/formatCurrency'
import {
  CAR_COLORS,
  SEMAFORO_ITENS,
  parseChecklistJson,
  countSemaforo,
  formatPlaca,
  inferirCarroceria,
  fmtDateTime,
  fmtDateOnly,
  printOrdemServicoA4,
  getServiceStageInfo,
} from '../utils/oficinaUtils'
import './oficina/OficinaPages.css'
import './CentroAutomotivo.css'

const AGEND_STATUS_META = {
  PENDENTE: { label: 'Aguardando Confirmação da Oficina', cls: 'admin-badge-amber' },
  CONFIRMADO: { label: 'Horário Confirmado pela GuinaCar', cls: 'admin-badge-green' },
  EM_ATENDIMENTO: { label: 'Veículo na Oficina (OS Aberta)', cls: 'admin-badge-blue' },
  CONCLUIDO: { label: 'Concluído', cls: 'admin-badge-green' },
  CANCELADO: { label: 'Cancelado', cls: 'admin-badge-red' },
}

function slugifyText(value = '') {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

export default function MinhaOficina() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = (searchParams.get('tab') || '').toUpperCase()
  const osChatParam = searchParams.get('chat') === '1' && searchParams.get('os') ? Number(searchParams.get('os')) : null

  const [data, setData] = useState({
    veiculos: [],
    ordensAtivas: [],
    historicoOrdens: [],
    agendamentos: [],
  })
  const [montadoras, setMontadoras] = useState([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)
  const [lightboxUrl, setLightboxUrl] = useState(null)
  const [chatOsId, setChatOsId] = useState(osChatParam)

  // Modal adicionar veículo na Minha Garagem
  const [carModalOpen, setCarModalOpen] = useState(false)
  const [savingCar, setSavingCar] = useState(false)
  const [carForm, setCarForm] = useState({
    placa: '',
    montadora: '',
    modelo: '',
    anoModelo: new Date().getFullYear(),
    cor: 'PRATA',
    kmAtual: '',
  })

  // Modal pagamento online da OS (liberado apenas quando PRONTO_RETIRADA)
  const [payTargetOs, setPayTargetOs] = useState(null)
  const [payForma, setPayForma] = useState('PIX')
  const [payParcelas, setPayParcelas] = useState(1)
  const [payCardLast4, setPayCardLast4] = useState('')
  const [payingOs, setPayingOs] = useState(false)

  const loadResumo = useCallback(async () => {
    setLoading(true)
    try {
      const [resumo, montList] = await Promise.all([
        adminFetch('/api/minha-oficina/resumo'),
        adminFetch('/api/veiculos/montadoras').catch(() => []),
      ])
      setData(
        resumo || {
          veiculos: [],
          ordensAtivas: [],
          historicoOrdens: [],
          agendamentos: [],
        }
      )
      setMontadoras(Array.isArray(montList) ? montList : [])
    } catch (err) {
      toast.error(err.message || 'Erro ao carregar seus dados da oficina')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadResumo()
  }, [loadResumo])

  // Define aba padrão inteligente quando nenhum ?tab= foi passado
  const defaultTab =
    data.ordensAtivas.length > 0
      ? 'SERVICOS'
      : data.agendamentos.some((a) => a.status === 'PENDENTE' || a.status === 'CONFIRMADO')
        ? 'AGENDAMENTOS'
        : 'GARAGEM'

  const activeTab =
    tabParam === 'SERVICOS' || tabParam === 'AGENDAMENTOS' || tabParam === 'GARAGEM'
      ? tabParam
      : defaultTab

  const setTab = (t) => {
    const next = new URLSearchParams(searchParams)
    next.set('tab', t)
    setSearchParams(next, { replace: true })
  }

  const handleAprovarOs = async (os) => {
    setBusyId(os.id)
    try {
      await adminFetch(`/api/minha-oficina/ordens/${os.id}/aprovar`, {
        method: 'POST',
        body: { observacao: 'Aprovado pelo cliente na área Minha Oficina' },
      })
      toast.success(`Orçamento da ${os.numeroOs} aprovado! Nossa equipe já foi avisada.`)
      loadResumo()
    } catch (err) {
      toast.error(err.message || 'Não foi possível aprovar o orçamento')
    } finally {
      setBusyId(null)
    }
  }

  const handleConfirmOnlinePay = async (e) => {
    e.preventDefault()
    if (!payTargetOs) return
    setPayingOs(true)
    try {
      await adminFetch(`/api/minha-oficina/ordens/${payTargetOs.id}/pagar`, {
        method: 'POST',
        body: {
          formaPagamento: payForma,
          parcelas: payForma === 'CARTAO_CREDITO' ? Number(payParcelas) : 1,
          ultimosDigitosCartao: payForma === 'CARTAO_CREDITO' ? payCardLast4 : null,
        },
      })
      toast.success(`Pagamento da ${payTargetOs.numeroOs} confirmado! Seu veículo já está liberado para retirada.`)
      setPayTargetOs(null)
      loadResumo()
    } catch (err) {
      toast.error(err.message || 'Erro ao processar pagamento da OS')
    } finally {
      setPayingOs(false)
    }
  }

  const handleCancelAgendamento = async (ag) => {
    const ok = window.confirm(`Deseja cancelar o agendamento ${ag.protocolo} (${fmtDateOnly(ag.dataAgendada)} às ${ag.horarioPreferencial})?`)
    if (!ok) return
    setBusyId(ag.id)
    try {
      await adminFetch(`/api/minha-oficina/agendamentos/${ag.id}/cancelar`, {
        method: 'PATCH',
        body: { motivo: 'Cancelado pelo cliente no painel Minha Oficina' },
      })
      toast.success('Agendamento cancelado com sucesso.')
      loadResumo()
    } catch (err) {
      toast.error(err.message || 'Não foi possível cancelar o agendamento')
    } finally {
      setBusyId(null)
    }
  }

  const handleAddCar = async (e) => {
    e.preventDefault()
    setSavingCar(true)
    try {
      await adminFetch('/api/minha-oficina/veiculos', {
        method: 'POST',
        body: {
          placa: carForm.placa.trim(),
          montadora: carForm.montadora.trim(),
          modelo: carForm.modelo.trim(),
          anoFabricacao: Number(carForm.anoModelo) || null,
          anoModelo: Number(carForm.anoModelo) || null,
          cor: carForm.cor,
          carroceria: inferirCarroceria(carForm.modelo),
          kmAtual: carForm.kmAtual !== '' ? Number(carForm.kmAtual) : 0,
        },
      })
      toast.success('Veículo adicionado à sua garagem!')
      setCarModalOpen(false)
      setCarForm({
        placa: '',
        montadora: '',
        modelo: '',
        anoModelo: new Date().getFullYear(),
        cor: 'PRATA',
        kmAtual: '',
      })
      loadResumo()
    } catch (err) {
      toast.error(err.message || 'Erro ao cadastrar veículo')
    } finally {
      setSavingCar(false)
    }
  }

  const handleRemoveCar = async (v) => {
    const ok = window.confirm(`Remover ${v.montadora} ${v.modelo} (${formatPlaca(v.placa)}) da sua garagem?`)
    if (!ok) return
    try {
      await adminFetch(`/api/minha-oficina/veiculos/${v.id}`, { method: 'DELETE' })
      toast.success('Veículo removido da sua garagem.')
      loadResumo()
    } catch (err) {
      toast.error(err.message || 'Não foi possível remover o veículo')
    }
  }

  const montadoraObj = montadoras.find(
    (m) => m.name.toLowerCase() === String(carForm.montadora || '').trim().toLowerCase()
  )

  return (
    <AccountLayout
      eyebrow="Centro Automotivo · Área do Cliente"
      title="Minha Garagem & Serviços"
      subtitle="Acompanhe seu carro na oficina em tempo real, gerencie seus agendamentos, consulte histórico de revisões e encontre peças compatíveis."
      breadcrumbLabel="Minha Garagem & Oficina"
    >
      {/* Topo com atalhos diretos */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
        <div className="mo-tabs" style={{ marginBottom: 0 }}>
          <button
            type="button"
            className={`mo-tab ${activeTab === 'SERVICOS' ? 'is-active' : ''}`}
            onClick={() => setTab('SERVICOS')}
          >
            <FaWrench /> Serviços ao Vivo ({data.ordensAtivas.length})
          </button>
          <button
            type="button"
            className={`mo-tab ${activeTab === 'AGENDAMENTOS' ? 'is-active' : ''}`}
            onClick={() => setTab('AGENDAMENTOS')}
          >
            <FaCalendarAlt /> Agendamentos ({data.agendamentos.length})
          </button>
          <button
            type="button"
            className={`mo-tab ${activeTab === 'GARAGEM' ? 'is-active' : ''}`}
            onClick={() => setTab('GARAGEM')}
          >
            <FaCar /> Minha Garagem &amp; Histórico ({data.veiculos.length})
          </button>
        </div>

        <Link to="/centro-automotivo?aba=AGENDAR" className="btn btn-primary btn-sm ca-btn-amber">
          <FaCalendarAlt /> + Agendar Serviço
        </Link>
      </div>

      {loading ? (
        <div className="skeleton" style={{ height: 280, borderRadius: 14 }} />
      ) : (
        <AnimatedSwitchPanel activeKey={activeTab}>
          {/* ==================== ABA 1: SERVIÇOS AO VIVO ==================== */}
          {activeTab === 'SERVICOS' && (
            <div>
              {data.ordensAtivas.length === 0 ? (
                <div className="panel" style={{ padding: 36, textAlign: 'center', borderRadius: 14 }}>
                  <FaWrench size={28} style={{ color: '#f59e0b', marginBottom: 10 }} />
                  <h3 style={{ margin: '0 0 8px' }}>Nenhum veículo em serviço neste momento</h3>
                  <p className="admin-subtext" style={{ maxWidth: 460, margin: '0 auto 18px' }}>
                    Precisa de revisão, troca de óleo, freios ou diagnóstico? Agende online ou consulte o histórico completo dos seus veículos na aba Minha Garagem.
                  </p>
                  <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
                    <Link to="/centro-automotivo?aba=AGENDAR" className="btn btn-primary ca-btn-amber">
                      <FaCalendarAlt /> Agendar Serviço Agora
                    </Link>
                    <Link to="/centro-automotivo" className="btn btn-outline">
                      Ver Tabela de Preços
                    </Link>
                  </div>
                </div>
              ) : (
                data.ordensAtivas.map((os) => {
                  const stageInfo = getServiceStageInfo(os.status, os.statusPagamento)
                  const ck = parseChecklistJson(os.checklistJson)
                  const semStats = countSemaforo(ck)
                  const podeAprovar =
                    os.status === 'ORCAMENTO' || os.status === 'AGUARDANDO_APROVACAO'

                  return (
                    <div key={os.id} className="mo-os-card panel">
                      <div className="mo-os-top">
                        <div>
                          <span className="mono" style={{ color: '#fbbf24', fontWeight: 700, fontSize: '0.95rem' }}>
                            {os.numeroOs}
                          </span>
                          <span className="admin-subtext" style={{ marginLeft: 10 }}>
                            Aberta em {fmtDateTime(os.criadoEm)}
                          </span>
                        </div>
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            style={{ borderColor: 'rgba(245, 158, 11, 0.55)', color: '#fde68a' }}
                            onClick={() => setChatOsId(os.id)}
                          >
                            <FaComments style={{ color: '#fbbf24' }} /> Chat com a Oficina
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => printOrdemServicoA4(os)}
                          >
                            <FaPrint /> Imprimir / Salvar PDF da OS
                          </button>
                        </div>
                      </div>

                      <div className="mo-os-car-row">
                        <CarThumbnail
                          montadora={os.veiculo?.montadora || ''}
                          modelo={os.veiculo?.modelo || ''}
                          carroceria={os.veiculo?.carroceria}
                          cor={os.veiculo?.cor || 'PRATA'}
                          placa={os.veiculo?.placa || ''}
                          fotoUrl={os.veiculo?.fotoUrl}
                          size="md"
                        />
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          <strong style={{ fontSize: '1.2rem', color: '#fff' }}>
                            {os.veiculo?.montadora} {os.veiculo?.modelo}{' '}
                            {os.veiculo?.anoModelo ? `(${os.veiculo.anoModelo})` : ''}
                          </strong>
                          <span className="mono" style={{ color: 'var(--gray)', fontSize: '0.84rem' }}>
                            Placa {formatPlaca(os.veiculo?.placa)} · KM Entrada:{' '}
                            {Number(os.kmEntrada || 0).toLocaleString('pt-BR')} km
                            {os.mecanicoNome ? ` · Mecânico: ${os.mecanicoNome}` : ''}
                            {os.boxElevador ? ` · ${os.boxElevador}` : ''}
                          </span>
                          {os.diagnosticoTecnico && (
                            <p style={{ margin: '4px 0 0', fontSize: '0.88rem', color: '#e4e4e7' }}>
                              <strong>Diagnóstico Técnico:</strong> {os.diagnosticoTecnico}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* LINHA DO TEMPO UNIFICADA DE 5 ETAPAS */}
                      <ServiceStageTimeline
                        mode="client"
                        status={os.status}
                        statusPagamento={os.statusPagamento}
                        timestamps={{
                          criadoEm: os.criadoEm,
                          aprovadoEm: os.aprovadoEm,
                          iniciadoEm: os.iniciadoEm,
                          atualizadoEm: os.atualizadoEm,
                          concluidoEm: os.concluidoEm,
                        }}
                      />

                      {/* APROVAÇÃO EM 1 CLIQUE (QUANDO EM ORÇAMENTO) */}
                      {podeAprovar && (os.itens?.length || 0) > 0 && (
                        <div className="mo-pay-box">
                          <div>
                            <strong style={{ color: '#4ade80', fontSize: '1rem', display: 'block', marginBottom: 4 }}>
                              Orçamento pronto para sua autorização ({formatCurrency(Number(os.total || 0))})
                            </strong>
                            <span style={{ fontSize: '0.86rem', color: '#dcfce7' }}>
                              Confira os itens abaixo e clique em Aprovar Orçamento para nossa equipe iniciar o serviço imediatamente.
                            </span>
                          </div>
                          <div>
                            <button
                              type="button"
                              className="btn btn-primary"
                              style={{ background: '#16a34a', borderColor: '#22c55e' }}
                              disabled={busyId === os.id}
                              onClick={() => handleAprovarOs(os)}
                            >
                              <FaCheckCircle />{' '}
                              {busyId === os.id
                                ? 'Autorizando...'
                                : `Aprovar Orçamento Agora (${formatCurrency(Number(os.total || 0))})`}
                            </button>
                          </div>
                        </div>
                      )}

                      {/* PAGAMENTO ONLINE: SÓ LIBERADO QUANDO PRONTO P/ RETIRAR! */}
                      {stageInfo.canPay ? (
                        <div className="mo-pay-box">
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                            <div>
                              <strong style={{ color: '#4ade80', fontSize: '1.05rem', display: 'block', marginBottom: 3 }}>
                                Veículo Pronto para Retirada! Pagamento Liberado
                              </strong>
                              <span style={{ fontSize: '0.86rem', color: '#dcfce7' }}>
                                Você pode adiantar o pagamento agora por PIX ou Cartão (ou pagar presencialmente no balcão ao buscar o carro).
                              </span>
                            </div>
                            <button
                              type="button"
                              className="btn btn-primary"
                              style={{ background: '#16a34a', borderColor: '#22c55e' }}
                              onClick={() => {
                                setPayTargetOs(os)
                                setPayForma('PIX')
                                setPayParcelas(1)
                              }}
                            >
                              <FaCheckCircle /> Pagar Agora ({formatCurrency(Number(os.total || 0))})
                            </button>
                          </div>
                        </div>
                      ) : !podeAprovar ? (
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 10,
                            padding: '11px 14px',
                            borderRadius: 10,
                            background: 'rgba(255,255,255,0.03)',
                            border: '1px dashed var(--line)',
                            fontSize: '0.84rem',
                            color: 'var(--gray)',
                          }}
                        >
                          <FaLock style={{ color: '#fbbf24' }} />
                          <span>
                            O pagamento ({formatCurrency(Number(os.total || 0))}) será liberado automaticamente assim que o serviço for concluído e entrar na etapa <strong style={{ color: '#fff' }}>4. Pronto p/ Retirar</strong>.
                          </span>
                        </div>
                      ) : null}

                      {/* ITENS E VALORES DA OS */}
                      {(os.itens || []).length > 0 && (
                        <div className="admin-table-wrap">
                          <table className="admin-table">
                            <thead>
                              <tr>
                                <th>Peça / Serviço</th>
                                <th>Tipo</th>
                                <th>Qtd</th>
                                <th>Subtotal</th>
                              </tr>
                            </thead>
                            <tbody>
                              {os.itens.map((it) => (
                                <tr key={it.id}>
                                  <td>
                                    <strong>{it.descricao}</strong>
                                  </td>
                                  <td>
                                    <span className="admin-badge admin-badge-gray">
                                      {it.tipo === 'SERVICO' ? 'Mão de Obra' : 'Peça'}
                                    </span>
                                  </td>
                                  <td className="mono">{Number(it.quantidade || 1)}</td>
                                  <td className="mono" style={{ color: '#4ade80', fontWeight: 700 }}>
                                    {formatCurrency(Number(it.valorTotal || 0))}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {/* RESUMO LAUDO SEMÁFORO + FOTOS */}
                      {semStats.total > 0 && (
                        <details className="ofc-more">
                          <summary>
                            Ver Laudo de Inspeção Semáforo (🟢 {semStats.ok} OK · 🟡 {semStats.atencao} Atenção · 🔴 {semStats.critico} Crítico)
                          </summary>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 8, marginTop: 12 }}>
                            {SEMAFORO_ITENS.map((item) => {
                              const val = ck.semaforo?.[item.key]
                              const st = typeof val === 'string' ? val : val?.status
                              const nota = typeof val === 'object' ? val?.nota : ''
                              if (!st) return null
                              const color = st === 'CRITICO' ? '#f87171' : st === 'ATENCAO' ? '#fbbf24' : '#4ade80'
                              return (
                                <div
                                  key={item.key}
                                  style={{
                                    padding: '8px 10px',
                                    borderRadius: 8,
                                    border: '1px solid var(--line)',
                                    background: 'var(--surface-2)',
                                    fontSize: '0.8rem',
                                  }}
                                >
                                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                                    <strong style={{ color: '#fff' }}>{item.label}</strong>
                                    <span className="mono" style={{ color, fontWeight: 700 }}>
                                      {st}
                                    </span>
                                  </div>
                                  {nota && <div style={{ color: 'var(--gray)', marginTop: 3 }}>{nota}</div>}
                                </div>
                              )
                            })}
                          </div>
                        </details>
                      )}

                      {(os.fotos || []).length > 0 && (
                        <div>
                          <strong style={{ fontSize: '0.86rem', color: '#fde68a', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10 }}>
                            <FaCamera /> Fotos registradas na Oficina ({os.fotos.length})
                          </strong>
                          <div className="ofc-photo-grid">
                            {os.fotos.map((f) => (
                              <div key={f.id} className="ofc-photo-card">
                                <img
                                  src={f.url}
                                  alt={f.legenda || 'Foto do serviço'}
                                  onClick={() => setLightboxUrl(f.url)}
                                />
                                <div className="ofc-photo-meta">
                                  <span className="admin-badge admin-badge-amber">{f.etapa}</span>
                                  {f.legenda && <div style={{ color: '#fff', marginTop: 4 }}>{f.legenda}</div>}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })
              )}
            </div>
          )}

          {/* ==================== ABA 2: MEUS AGENDAMENTOS ==================== */}
          {activeTab === 'AGENDAMENTOS' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {data.agendamentos.length === 0 ? (
                <div className="panel" style={{ padding: 36, textAlign: 'center', borderRadius: 14 }}>
                  <FaCalendarAlt size={28} style={{ color: '#f59e0b', marginBottom: 10 }} />
                  <h3 style={{ margin: '0 0 8px' }}>Você ainda não possui agendamentos</h3>
                  <p className="admin-subtext" style={{ margin: '0 auto 18px', maxWidth: 440 }}>
                    Escolha os serviços da tabela e reserve seu horário para ser atendido sem fila na GuinaCar.
                  </p>
                  <Link to="/centro-automotivo?aba=AGENDAR" className="btn btn-primary ca-btn-amber">
                    <FaCalendarAlt /> Agendar Primeiro Serviço
                  </Link>
                </div>
              ) : (
                data.agendamentos.map((ag) => {
                  const meta = AGEND_STATUS_META[ag.status] || AGEND_STATUS_META.PENDENTE
                  const podeCancelar = ag.status === 'PENDENTE' || ag.status === 'CONFIRMADO'
                  return (
                    <div key={ag.id} className="panel" style={{ padding: 20, borderRadius: 14 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                          <strong className="mono" style={{ color: '#fbbf24' }}>{ag.protocolo}</strong>
                          <span className={`admin-badge ${meta.cls}`}>{meta.label}</span>
                        </div>
                        <strong className="mono" style={{ color: '#fff', fontSize: '0.95rem' }}>
                          {fmtDateOnly(ag.dataAgendada)} às {ag.horarioPreferencial} ({ag.periodo === 'MANHA' ? 'Manhã' : 'Tarde'})
                        </strong>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '160px 1fr', gap: 14, alignItems: 'center' }} className="mo-os-car-row">
                        <CarThumbnail
                          montadora={ag.montadora}
                          modelo={ag.modelo}
                          carroceria={ag.carroceria}
                          cor={ag.cor}
                          placa={ag.placa}
                          size="sm"
                        />
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.88rem' }}>
                          <strong style={{ color: '#fff', fontSize: '1rem' }}>
                            {ag.montadora} {ag.modelo} {ag.anoModelo || ''} · Placa {formatPlaca(ag.placa)}
                          </strong>
                          <span style={{ color: '#cbd5e1' }}>
                            <strong>Serviços:</strong> {ag.servicosResumo || 'Avaliação técnica'}
                            {Number(ag.valorEstimado || 0) > 0 && (
                              <strong className="mono" style={{ color: '#4ade80', marginLeft: 8 }}>
                                ({formatCurrency(Number(ag.valorEstimado))})
                              </strong>
                            )}
                          </span>
                          {ag.descricaoProblema && (
                            <span style={{ color: 'var(--gray)' }}>
                              <strong>Seu relato:</strong> {ag.descricaoProblema}
                            </span>
                          )}
                          {ag.observacaoOficina && (
                            <div
                              style={{
                                marginTop: 4,
                                padding: '8px 12px',
                                borderRadius: 8,
                                background: 'rgba(34,197,94,0.1)',
                                border: '1px solid rgba(34,197,94,0.4)',
                                color: '#dcfce7',
                              }}
                            >
                              <strong>Mensagem da Oficina:</strong> {ag.observacaoOficina}
                            </div>
                          )}
                        </div>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 14 }}>
                        {ag.ordemServicoId && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm ca-btn-amber"
                            onClick={() => setTab('SERVICOS')}
                          >
                            <FaWrench /> Acompanhar {ag.numeroOsGerada || 'OS ao Vivo'}
                          </button>
                        )}
                        {podeCancelar && (
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            style={{ color: '#fca5a5', borderColor: 'rgba(239,68,68,0.45)' }}
                            disabled={busyId === ag.id}
                            onClick={() => handleCancelAgendamento(ag)}
                          >
                            <FaBan /> Cancelar Agendamento
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          )}

          {/* ==================== ABA 3: MINHA GARAGEM & HISTÓRICO DE MANUTENÇÕES ==================== */}
          {activeTab === 'GARAGEM' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.08rem' }}>Meus Veículos Cadastrados</h3>
                  <span className="admin-subtext">
                    Cadastre seus carros para agendar revisões em 1 clique e filtrar peças compatíveis na loja.
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  style={{ borderColor: 'rgba(245,158,11,0.55)', color: '#fde68a' }}
                  onClick={() => setCarModalOpen(true)}
                >
                  <FaPlus /> Adicionar Veículo
                </button>
              </div>

              {data.veiculos.length === 0 ? (
                <div className="panel" style={{ padding: 32, textAlign: 'center', borderRadius: 14 }}>
                  <FaCar size={28} style={{ color: '#f59e0b', marginBottom: 10 }} />
                  <p className="admin-subtext" style={{ margin: '0 0 14px' }}>
                    Cadastre seu veículo na garagem para encontrar peças compatíveis e acompanhar suas revisões.
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary ca-btn-amber"
                    onClick={() => setCarModalOpen(true)}
                  >
                    <FaPlus /> Cadastrar Meu Primeiro Veículo
                  </button>
                </div>
              ) : (
                <div className="mo-garage-grid">
                  {data.veiculos.map((v) => {
                    const catalogUrl = `/catalogo?marca=${encodeURIComponent(
                      slugifyText(v.montadora)
                    )}&modelo=${encodeURIComponent(v.modelo || '')}${
                      v.anoModelo ? `&ano=${v.anoModelo}` : ''
                    }`
                    return (
                      <div key={v.id} className="mo-car-card panel">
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
                          <strong style={{ fontSize: '1.05rem', color: '#fff', display: 'block' }}>
                            {v.montadora} {v.modelo} {v.anoModelo ? `(${v.anoModelo})` : ''}
                          </strong>
                          <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--gray)' }}>
                            Placa {formatPlaca(v.placa)} · {Number(v.kmAtual || 0).toLocaleString('pt-BR')} km ·{' '}
                            {v.totalOrdens || 0} manutenção(ões)
                          </span>
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 'auto' }}>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm ca-btn-amber"
                            onClick={() => navigate(`/centro-automotivo?aba=AGENDAR&veiculoId=${v.id}`)}
                          >
                            <FaCalendarAlt /> Agendar Revisão
                          </button>
                          <Link to={catalogUrl} className="btn btn-outline btn-sm">
                            <FaShoppingCart /> Peças Compatíveis
                          </Link>
                          <button
                            type="button"
                            className="admin-icon-btn"
                            style={{ marginLeft: 'auto', color: '#fca5a5' }}
                            title="Remover veículo"
                            onClick={() => handleRemoveCar(v)}
                          >
                            <FaTrash />
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              {/* HISTÓRICO COMPLETO DE SERVIÇOS E MANUTENÇÕES REALIZADAS */}
              <div>
                <h3 style={{ margin: '6px 0 12px', fontSize: '1.08rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <FaHistory style={{ color: '#f59e0b' }} /> Histórico de Serviços e Manutenções ({data.historicoOrdens.length})
                </h3>

                {data.historicoOrdens.length === 0 ? (
                  <div className="panel" style={{ padding: 22, borderRadius: 12 }}>
                    <span className="admin-subtext">
                      Assim que seus serviços forem concluídos na oficina, todo o histórico de peças trocadas, quilometragem e garantia ficará registrado aqui permanentemente.
                    </span>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {data.historicoOrdens.map((os) => (
                      <div key={os.id} className="panel" style={{ padding: 18, borderRadius: 12 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                          <div>
                            <strong className="mono" style={{ color: '#fbbf24' }}>{os.numeroOs}</strong>
                            <strong style={{ color: '#fff', marginLeft: 10 }}>
                              {os.veiculo?.montadora} {os.veiculo?.modelo} ({formatPlaca(os.veiculo?.placa)})
                            </strong>
                            <span className="admin-subtext" style={{ display: 'block', marginTop: 3 }}>
                              Concluída em {fmtDateTime(os.concluidoEm || os.criadoEm)} · KM:{' '}
                              {Number(os.kmEntrada || 0).toLocaleString('pt-BR')} km · Garantia: {os.garantiaDias || 90} dias
                            </span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            <strong className="mono" style={{ color: '#4ade80', fontSize: '1.1rem' }}>
                              {formatCurrency(Number(os.total || 0))}
                            </strong>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => printOrdemServicoA4(os)}
                            >
                              <FaPrint /> Recibo / OS
                            </button>
                          </div>
                        </div>

                        {(os.proximaRevisaoData || os.proximaRevisaoKm) && (
                          <div
                            style={{
                              marginTop: 12,
                              padding: '10px 14px',
                              borderRadius: 9,
                              background: 'rgba(245,158,11,0.1)',
                              border: '1px solid rgba(245,158,11,0.38)',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              flexWrap: 'wrap',
                              gap: 10,
                              fontSize: '0.84rem',
                            }}
                          >
                            <span style={{ color: '#fef3c7' }}>
                              <FaCalendarCheck style={{ color: '#fbbf24', marginRight: 6 }} />
                              <strong>Próxima revisão recomendada:</strong>{' '}
                              {os.proximaRevisaoData ? fmtDateOnly(os.proximaRevisaoData) : ''}
                              {os.proximaRevisaoData && os.proximaRevisaoKm ? ' ou ' : ''}
                              {os.proximaRevisaoKm ? `${Number(os.proximaRevisaoKm).toLocaleString('pt-BR')} km` : ''}
                            </span>
                            <Link
                              to={`/centro-automotivo?aba=AGENDAR${os.veiculo?.id ? `&veiculoId=${os.veiculo.id}` : ''}`}
                              className="btn btn-primary btn-sm ca-btn-amber"
                            >
                              Agendar Revisão
                            </Link>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </AnimatedSwitchPanel>
      )}

      {/* MODAL ADICIONAR VEÍCULO NA MINHA GARAGEM */}
      {carModalOpen && (
        <div className="admin-modal-backdrop" onClick={() => setCarModalOpen(false)}>
          <div className="admin-modal panel" style={{ maxWidth: 620 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h2>Adicionar Veículo à Minha Garagem</h2>
              <button type="button" className="admin-modal-close" onClick={() => setCarModalOpen(false)}>
                <FaTimes />
              </button>
            </div>
            <form onSubmit={handleAddCar}>
              <div style={{ marginBottom: 14 }}>
                <CarThumbnail
                  montadora={carForm.montadora || 'Montadora'}
                  modelo={carForm.modelo || 'Modelo'}
                  carroceria={inferirCarroceria(carForm.modelo)}
                  cor={carForm.cor}
                  placa={carForm.placa || 'ABC1D23'}
                  size="md"
                />
              </div>
              <div className="admin-form-grid">
                <div className="form-field">
                  <label>Placa *</label>
                  <input
                    className="mono"
                    style={{ textTransform: 'uppercase', fontWeight: 700 }}
                    placeholder="ABC-1D23"
                    maxLength={8}
                    value={carForm.placa}
                    onChange={(e) => setCarForm((p) => ({ ...p, placa: e.target.value.toUpperCase() }))}
                    required
                  />
                </div>
                <div className="form-field">
                  <label>Montadora *</label>
                  <input
                    list="mo-montadoras"
                    placeholder="Ex: Chevrolet, Fiat, Toyota..."
                    value={carForm.montadora}
                    onChange={(e) => setCarForm((p) => ({ ...p, montadora: e.target.value }))}
                    required
                  />
                  <datalist id="mo-montadoras">
                    {montadoras.map((m) => (
                      <option key={m.id} value={m.name} />
                    ))}
                  </datalist>
                </div>
                <div className="form-field">
                  <label>Modelo *</label>
                  <input
                    list="mo-modelos"
                    placeholder="Ex: Onix, Hilux, Corolla..."
                    value={carForm.modelo}
                    onChange={(e) => setCarForm((p) => ({ ...p, modelo: e.target.value }))}
                    required
                  />
                  <datalist id="mo-modelos">
                    {(montadoraObj?.modelos || []).map((m) => (
                      <option key={m.id} value={m.nome} />
                    ))}
                  </datalist>
                </div>
                <div className="form-field">
                  <label>Ano / KM Atual</label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <input
                      type="number"
                      className="mono"
                      placeholder="Ano"
                      value={carForm.anoModelo}
                      onChange={(e) => setCarForm((p) => ({ ...p, anoModelo: e.target.value }))}
                    />
                    <input
                      type="number"
                      className="mono"
                      placeholder="KM"
                      value={carForm.kmAtual}
                      onChange={(e) => setCarForm((p) => ({ ...p, kmAtual: e.target.value }))}
                    />
                  </div>
                </div>
                <div className="form-field admin-form-full">
                  <label>Cor</label>
                  <div className="ofc-color-grid">
                    {CAR_COLORS.map((c) => (
                      <button
                        key={c.key}
                        type="button"
                        className={`ofc-color-chip ${carForm.cor === c.key ? 'is-selected' : ''}`}
                        onClick={() => setCarForm((p) => ({ ...p, cor: c.key }))}
                      >
                        <span className="ofc-color-dot" style={{ background: c.hex }} />
                        {c.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="admin-modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setCarModalOpen(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary ca-btn-amber" disabled={savingCar}>
                  {savingCar ? 'Salvando...' : 'Salvar na Minha Garagem'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL PAGAMENTO ONLINE DA OS (QUANDO PRONTO_RETIRADA) */}
      {payTargetOs && (
        <div className="admin-modal-backdrop" onClick={() => !payingOs && setPayTargetOs(null)}>
          <div className="admin-modal panel" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h2>Pagar Ordem de Serviço {payTargetOs.numeroOs}</h2>
              <button type="button" className="admin-modal-close" onClick={() => setPayTargetOs(null)}>
                <FaTimes />
              </button>
            </div>
            <form onSubmit={handleConfirmOnlinePay} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="panel" style={{ padding: 14, background: 'var(--surface-2)', borderRadius: 10 }}>
                <span className="admin-subtext">Total do serviço finalizado:</span>
                <strong className="mono" style={{ display: 'block', fontSize: '1.5rem', color: '#4ade80' }}>
                  {formatCurrency(Number(payTargetOs.total || 0))}
                </strong>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <button
                  type="button"
                  className="admin-icon-btn"
                  style={{
                    justifyContent: 'center',
                    padding: '12px',
                    fontWeight: 700,
                    borderColor: payForma === 'PIX' ? '#22c55e' : 'var(--line)',
                    background: payForma === 'PIX' ? 'rgba(34,197,94,0.16)' : 'var(--surface-2)',
                    color: payForma === 'PIX' ? '#fff' : 'var(--gray)',
                  }}
                  onClick={() => setPayForma('PIX')}
                >
                  <FaQrcode /> PIX Instantâneo
                </button>
                <button
                  type="button"
                  className="admin-icon-btn"
                  style={{
                    justifyContent: 'center',
                    padding: '12px',
                    fontWeight: 700,
                    borderColor: payForma === 'CARTAO_CREDITO' ? '#f59e0b' : 'var(--line)',
                    background: payForma === 'CARTAO_CREDITO' ? 'rgba(245,158,11,0.16)' : 'var(--surface-2)',
                    color: payForma === 'CARTAO_CREDITO' ? '#fde68a' : 'var(--gray)',
                  }}
                  onClick={() => setPayForma('CARTAO_CREDITO')}
                >
                  <FaCreditCard /> Cartão de Crédito
                </button>
              </div>

              {payForma === 'PIX' ? (
                <div className="panel" style={{ padding: 14, background: 'rgba(34,197,94,0.08)', borderColor: 'rgba(34,197,94,0.35)', borderRadius: 10, fontSize: '0.86rem' }}>
                  <strong style={{ color: '#86efac', display: 'block', marginBottom: 4 }}>
                    Chave PIX CNPJ GuinaCar: 24.642.205/0001-39
                  </strong>
                  <span style={{ color: '#dcfce7' }}>
                    Confirme abaixo para registrar seu pagamento PIX e liberar imediatamente a saída do seu veículo na oficina.
                  </span>
                </div>
              ) : (
                <div className="admin-form-grid">
                  <div className="form-field">
                    <label>Parcelamento</label>
                    <select
                      value={payParcelas}
                      onChange={(e) => setPayParcelas(Number(e.target.value))}
                    >
                      {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((n) => (
                        <option key={n} value={n}>
                          {n}x de {formatCurrency(Number(payTargetOs.total || 0) / n)} sem juros
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-field">
                    <label>4 últimos dígitos do cartão</label>
                    <input
                      className="mono"
                      maxLength={4}
                      placeholder="Ex: 4829"
                      value={payCardLast4}
                      onChange={(e) => setPayCardLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      required
                    />
                  </div>
                </div>
              )}

              <div className="admin-modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setPayTargetOs(null)}>
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ background: '#16a34a', borderColor: '#22c55e' }}
                  disabled={payingOs}
                >
                  <FaCheckCircle /> {payingOs ? 'Confirmando...' : 'Confirmar Pagamento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <AnimatedLightbox url={lightboxUrl} onClose={() => setLightboxUrl(null)} alt="Foto ampliada da oficina" />

      <ChatModal
        open={Boolean(chatOsId)}
        onClose={() => setChatOsId(null)}
        contextoTipo="ORDEM_SERVICO"
        contextoId={chatOsId}
        perspective="CLIENTE"
      />
    </AccountLayout>
  )
}
