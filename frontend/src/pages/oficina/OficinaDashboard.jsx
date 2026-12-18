import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  FaWrench,
  FaPlus,
  FaCar,
  FaClipboardCheck,
  FaCheckCircle,
  FaCashRegister,
  FaSyncAlt,
  FaPrint,
  FaWhatsapp,
  FaArrowRight,
  FaUserCog,
} from 'react-icons/fa'
import AdminLayout from '../../components/AdminLayout'
import CarThumbnail from '../../components/CarThumbnail'
import { adminFetch } from '../../services/adminApi'
import { formatCurrency } from '../../utils/formatCurrency'
import {
  OS_STATUS_META,
  PAGAMENTO_OS_META,
  fmtDateTime,
  printOrdemServicoA4,
  buildOsWhatsAppUrl,
} from '../../utils/oficinaUtils'
import { useAuth } from '../../context/AuthContext'

const PATIO_FILTERS = [
  { key: 'TODOS', label: 'Todo o Pátio' },
  { key: 'ORCAMENTOS', label: 'Orçamentos' },
  { key: 'EXECUCAO', label: 'Em Execução / Aprovadas' },
  { key: 'AGUARDANDO_PECA', label: 'Aguard. Peça' },
  { key: 'PRONTO_RETIRADA', label: 'Prontos p/ Retirada' },
]

export default function OficinaDashboard() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'

  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [patioFilter, setPatioFilter] = useState('TODOS')
  const [busyOsId, setBusyOsId] = useState(null)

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

  useEffect(() => {
    loadDashboard()
  }, [loadDashboard])

  const handleQuickStatus = async (osId, nextStatus) => {
    setBusyOsId(osId)
    try {
      await adminFetch(`/api/admin/oficina/ordens/${osId}/status`, {
        method: 'PATCH',
        body: { status: nextStatus },
      })
      toast.success(`Status atualizado para ${OS_STATUS_META[nextStatus]?.label || nextStatus}!`)
      loadDashboard()
    } catch (err) {
      toast.error(err.message || 'Não foi possível alterar o status')
    } finally {
      setBusyOsId(null)
    }
  }

  const handlePrint = async (osId) => {
    try {
      const full = await adminFetch(`/api/admin/oficina/ordens/${osId}`)
      printOrdemServicoA4(full)
    } catch (err) {
      toast.error(err.message || 'Erro ao carregar OS para impressão')
    }
  }

  const handleWhatsApp = async (osId) => {
    try {
      const full = await adminFetch(`/api/admin/oficina/ordens/${osId}`)
      window.open(buildOsWhatsAppUrl(full), '_blank', 'noopener,noreferrer')
    } catch (err) {
      toast.error(err.message || 'Erro ao preparar mensagem de WhatsApp')
    }
  }

  const filteredPatio = (data?.patioAtivo || []).filter((os) => {
    if (patioFilter === 'TODOS') return true
    if (patioFilter === 'ORCAMENTOS') {
      return os.status === 'ORCAMENTO' || os.status === 'AGUARDANDO_APROVACAO'
    }
    if (patioFilter === 'EXECUCAO') {
      return os.status === 'APROVADA' || os.status === 'EM_EXECUCAO'
    }
    return os.status === patioFilter
  })

  const fatTotal = Number(data?.faturamentoMesTotal || 0)
  const fatPecas = Number(data?.faturamentoMesPecas || 0)
  const fatServ = Number(data?.faturamentoMesServicos || 0)
  const somaSplit = fatPecas + fatServ
  const pctPecas = somaSplit > 0 ? Math.round((fatPecas / somaSplit) * 100) : 50
  const pctServ = somaSplit > 0 ? 100 - pctPecas : 50

  return (
    <AdminLayout
      eyebrow="Centro Automotivo · Rotina da Oficina"
      title="Pátio da Oficina (Hoje)"
      subtitle="Siga os 4 passos abaixo: receba o carro (mesmo de cliente novo), lance peças e serviços, imprima a OS detalhada e finalize na oficina ou no PDV."
      actions={
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-outline" onClick={loadDashboard} disabled={loading}>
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
        </div>
      }
    >
      {/* Guia Visual de 4 Passos da Rotina da Oficina */}
      <div className="ofc-flow-guide">
        <button
          type="button"
          className="ofc-flow-step-card is-primary"
          onClick={() => navigate('/admin/oficina/ordens?acao=NOVA')}
        >
          <span className="ofc-flow-step-num">1</span>
          <div className="ofc-flow-step-body">
            <strong>Receber Carro (Nova OS)</strong>
            <span>Cliente novo ou carro da garagem na hora</span>
          </div>
        </button>

        <button
          type="button"
          className="ofc-flow-step-card"
          onClick={() => setPatioFilter('EXECUCAO')}
        >
          <span className="ofc-flow-step-num">2</span>
          <div className="ofc-flow-step-body">
            <strong>Orçamento &amp; Execução</strong>
            <span>{data?.orcamentosAbertos ?? 0} orçamento(s) · {data?.emExecucao ?? 0} no box</span>
          </div>
        </button>

        <button
          type="button"
          className="ofc-flow-step-card"
          onClick={() => setPatioFilter('PRONTO_RETIRADA')}
        >
          <span className="ofc-flow-step-num">3</span>
          <div className="ofc-flow-step-body">
            <strong>Prontos p/ Entrega</strong>
            <span>{data?.prontosRetirada ?? 0} aguardando cliente buscar</span>
          </div>
        </button>

        <button
          type="button"
          className="ofc-flow-step-card"
          onClick={() => navigate('/pdv')}
        >
          <span className="ofc-flow-step-num">4</span>
          <div className="ofc-flow-step-body">
            <strong>Receber no Caixa PDV</strong>
            <span>{data?.pendentesPdv ?? 0} OS enviada(s) ao caixa</span>
          </div>
        </button>
      </div>

      {loading && !data ? (
        <div className="skeleton" style={{ height: 320 }} />
      ) : (
        <>
          {/* KPIs Principais */}
          <div className="admin-kpi-grid" style={{ marginBottom: 20 }}>
            <div className="admin-kpi-card panel">
              <div className="admin-kpi-head">
                <span className="mono">Carros no Pátio Agora</span>
                <FaCar style={{ color: '#f59e0b' }} />
              </div>
              <strong className="admin-kpi-val">{data?.veiculosNoPatio ?? 0}</strong>
              <span className="admin-subtext">
                {data?.emExecucao ?? 0} em execução · {data?.aguardandoPeca ?? 0} aguard. peça
              </span>
            </div>

            <div className="admin-kpi-card panel">
              <div className="admin-kpi-head">
                <span className="mono">Orçamentos Abertos</span>
                <FaClipboardCheck style={{ color: '#93c5fd' }} />
              </div>
              <strong className="admin-kpi-val">{data?.orcamentosAbertos ?? 0}</strong>
              <span className="admin-subtext">Aguardando aprovação do cliente</span>
            </div>

            <div className="admin-kpi-card panel">
              <div className="admin-kpi-head">
                <span className="mono">Prontos p/ Retirada</span>
                <FaCheckCircle style={{ color: '#4ade80' }} />
              </div>
              <strong className="admin-kpi-val" style={{ color: '#4ade80' }}>
                {data?.prontosRetirada ?? 0}
              </strong>
              <span className="admin-subtext">
                {data?.pendentesPdv ?? 0} enviado(s) ao Caixa PDV
              </span>
            </div>

            {isAdmin ? (
              <div className="admin-kpi-card panel">
                <div className="admin-kpi-head">
                  <span className="mono">Faturamento Oficina (Mês)</span>
                  <FaWrench style={{ color: 'var(--red)' }} />
                </div>
                <strong className="admin-kpi-val" style={{ color: '#4ade80' }}>
                  {formatCurrency(fatTotal)}
                </strong>
                <span className="admin-subtext">
                  {data?.concluidasMes ?? 0} OS concluída(s) · Ticket {formatCurrency(Number(data?.ticketMedioMes || 0))}
                </span>
              </div>
            ) : (
              <div className="admin-kpi-card panel">
                <div className="admin-kpi-head">
                  <span className="mono">Garagem Cadastrada</span>
                  <FaCar style={{ color: 'var(--red)' }} />
                </div>
                <strong className="admin-kpi-val">{data?.totalVeiculosCadastrados ?? 0}</strong>
                <span className="admin-subtext">Veículos na base de clientes</span>
              </div>
            )}
          </div>

          {/* Barra Peças vs Mão de Obra (Admin) */}
          {isAdmin && (
            <div className="admin-card panel" style={{ marginBottom: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '0.96rem' }}>Composição do Faturamento do Mês (Peças vs Mão de Obra)</h3>
                  <span className="admin-subtext">
                    Peças: <strong style={{ color: '#fca5a5' }}>{formatCurrency(fatPecas)} ({pctPecas}%)</strong> ·
                    Mão de Obra: <strong style={{ color: '#fcd34d' }}>{formatCurrency(fatServ)} ({pctServ}%)</strong>
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => navigate('/admin/oficina/relatorios')}
                >
                  Ver Relatório Completo &amp; Comissões <FaArrowRight />
                </button>
              </div>
              <div className="ofc-split-bar">
                <div className="ofc-split-pecas" style={{ width: `${pctPecas}%` }} title={`Peças: ${pctPecas}%`} />
                <div className="ofc-split-servicos" style={{ width: `${pctServ}%` }} title={`Mão de Obra: ${pctServ}%`} />
              </div>
            </div>
          )}

          {/* Quadro Visual do Pátio */}
          <div className="admin-card panel" style={{ marginBottom: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <FaWrench style={{ color: '#f59e0b' }} /> Veículos no Pátio ({filteredPatio.length})
                </h2>
                <span className="admin-subtext">Clique em qualquer cartão para abrir a OS completa, lançar peças/serviços ou finalizar pagamento.</span>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {PATIO_FILTERS.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    className={`admin-icon-btn ${patioFilter === f.key ? 'is-active' : ''}`}
                    style={
                      patioFilter === f.key
                        ? { borderColor: '#f59e0b', background: 'rgba(245,158,11,0.16)', color: '#fff' }
                        : undefined
                    }
                    onClick={() => setPatioFilter(f.key)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredPatio.length === 0 ? (
              <div style={{ padding: '36px 16px', textAlign: 'center', color: 'var(--gray)' }}>
                <p style={{ margin: '0 0 12px' }}>Nenhum veículo encontrado neste filtro do pátio.</p>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => navigate('/admin/oficina/ordens?acao=NOVA')}
                >
                  <FaPlus /> Abrir Nova OS / Orçamento
                </button>
              </div>
            ) : (
              <div className="ofc-patio-grid">
                {filteredPatio.map((os) => {
                  const stMeta = OS_STATUS_META[os.status] || OS_STATUS_META.ORCAMENTO
                  const pgMeta = PAGAMENTO_OS_META[os.statusPagamento]
                  return (
                    <div key={os.id} className="ofc-patio-card panel">
                      <div className="ofc-patio-head">
                        <span className="ofc-patio-os-num">{os.numeroOs}</span>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                          <span className={`admin-badge ${stMeta.cls}`}>{stMeta.label}</span>
                          {os.statusPagamento === 'ENVIADO_PDV' && (
                            <span className={`admin-badge ${pgMeta.cls}`}>
                              <FaCashRegister size={10} /> No PDV
                            </span>
                          )}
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

                      <div>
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
                          {os.queixaCliente && (
                            <span style={{ color: '#d4d4d8', fontStyle: 'italic' }}>
                              "{os.queixaCliente.length > 76 ? `${os.queixaCliente.slice(0, 76)}...` : os.queixaCliente}"
                            </span>
                          )}
                          <span className="mono" style={{ fontSize: '0.72rem' }}>
                            Aberta em {fmtDateTime(os.criadoEm)} · {os.quantidadeItens} item(ns) · {os.quantidadeFotos} foto(s)
                          </span>
                        </div>
                      </div>

                      <div className="ofc-patio-footer">
                        <div>
                          <span className="mono" style={{ fontSize: '0.68rem', color: 'var(--gray)', display: 'block' }}>
                            Total ({os.estoqueBaixado ? 'Peças reservadas' : 'Orçamento'})
                          </span>
                          <strong className="mono" style={{ color: '#4ade80', fontSize: '1.05rem' }}>
                            {formatCurrency(Number(os.total || 0))}
                          </strong>
                        </div>

                        <div className="ofc-patio-actions">
                          {os.status === 'ORCAMENTO' || os.status === 'AGUARDANDO_APROVACAO' ? (
                            <button
                              type="button"
                              className="admin-icon-btn"
                              disabled={busyOsId === os.id}
                              onClick={() => handleQuickStatus(os.id, 'EM_EXECUCAO')}
                              title="Aprovar orçamento, reservar peças e iniciar execução"
                              style={{ borderColor: 'rgba(245,158,11,0.5)', color: '#fde68a' }}
                            >
                              Iniciar
                            </button>
                          ) : os.status === 'EM_EXECUCAO' || os.status === 'APROVADA' || os.status === 'AGUARDANDO_PECA' ? (
                            <button
                              type="button"
                              className="admin-icon-btn"
                              disabled={busyOsId === os.id}
                              onClick={() => handleQuickStatus(os.id, 'PRONTO_RETIRADA')}
                              title="Marcar veículo pronto para entrega"
                              style={{ borderColor: 'rgba(34,197,94,0.5)', color: '#86efac' }}
                            >
                              Pronto
                            </button>
                          ) : null}

                          <button
                            type="button"
                            className="admin-icon-btn"
                            onClick={() => handlePrint(os.id)}
                            title="Imprimir OS / Orçamento"
                          >
                            <FaPrint />
                          </button>
                          <button
                            type="button"
                            className="admin-icon-btn"
                            onClick={() => handleWhatsApp(os.id)}
                            title="Enviar resumo no WhatsApp"
                            style={{ color: '#4ade80' }}
                          >
                            <FaWhatsapp />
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
          </div>

          {/* Ranking rápido de Mecânicos no Mês (Admin) */}
          {isAdmin && (data?.rankingMecanicosMes || []).length > 0 && (
            <div className="admin-card panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <FaUserCog style={{ color: '#f59e0b' }} /> Produtividade dos Mecânicos no Mês
                </h3>
                <button
                  type="button"
                  className="admin-icon-btn"
                  onClick={() => navigate('/admin/oficina/relatorios?tab=MECANICOS')}
                >
                  Detalhes e Comissões →
                </button>
              </div>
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
            </div>
          )}
        </>
      )}
    </AdminLayout>
  )
}
