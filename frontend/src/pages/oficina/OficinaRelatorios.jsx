import { useState, useEffect, useCallback } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  FaFileExcel,
  FaFileCsv,
  FaWrench,
  FaUserCog,
  FaClipboardCheck,
  FaSyncAlt,
} from 'react-icons/fa'
import AdminLayout from '../../components/AdminLayout'
import { adminFetch, adminDownload } from '../../services/adminApi'
import { formatCurrency } from '../../utils/formatCurrency'
import { OS_STATUS_META, formatPlaca, fmtDateTime } from '../../utils/oficinaUtils'

function toIsoDate(d) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export default function OficinaRelatorios() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = (searchParams.get('tab') || 'RESUMO').toUpperCase()

  const hoje = new Date()
  const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1)

  const [dataInicio, setDataInicio] = useState(toIsoDate(inicioMes))
  const [dataFim, setDataFim] = useState(toIsoDate(hoje))
  const [mecanicoId, setMecanicoId] = useState('')
  const [status, setStatus] = useState('TODOS')
  const [mecanicosOpt, setMecanicosOpt] = useState([])

  const [rel, setRel] = useState(null)
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)

  useEffect(() => {
    adminFetch('/api/admin/oficina/mecanicos')
      .then((res) => setMecanicosOpt(Array.isArray(res) ? res : []))
      .catch(() => {})
  }, [])

  const loadRelatorio = useCallback(async () => {
    setLoading(true)
    try {
      const res = await adminFetch('/api/admin/oficina/relatorios', {
        params: {
          dataInicio,
          dataFim,
          mecanicoId: mecanicoId || '',
          status: status === 'TODOS' ? '' : status,
        },
      })
      setRel(res)
    } catch (err) {
      toast.error(err.message || 'Erro ao carregar relatório da oficina')
    } finally {
      setLoading(false)
    }
  }, [dataInicio, dataFim, mecanicoId, status])

  useEffect(() => {
    loadRelatorio()
  }, [loadRelatorio])

  const handleExport = async (formato) => {
    setExporting(true)
    try {
      const fname = await adminDownload('/api/admin/oficina/exportar', {
        params: {
          formato,
          dataInicio,
          dataFim,
          mecanicoId: mecanicoId || '',
          status: status === 'TODOS' ? '' : status,
        },
        fallbackFilename: `guinacar-oficina.${formato}`,
      })
      toast.success(`Planilha gerada: ${fname}`)
    } catch (err) {
      toast.error(err.message || 'Falha ao exportar relatório')
    } finally {
      setExporting(false)
    }
  }

  const aplicarAtalhoData = (tipo) => {
    const now = new Date()
    if (tipo === 'HOJE') {
      const s = toIsoDate(now)
      setDataInicio(s)
      setDataFim(s)
    } else if (tipo === '7D') {
      const d = new Date(now)
      d.setDate(d.getDate() - 6)
      setDataInicio(toIsoDate(d))
      setDataFim(toIsoDate(now))
    } else if (tipo === 'MES') {
      setDataInicio(toIsoDate(new Date(now.getFullYear(), now.getMonth(), 1)))
      setDataFim(toIsoDate(now))
    }
  }

  const fatPecas = Number(rel?.totalPecas || 0)
  const fatServ = Number(rel?.totalServicos || 0)
  const soma = fatPecas + fatServ
  const pctPecas = soma > 0 ? Math.round((fatPecas / soma) * 100) : 50
  const pctServ = soma > 0 ? 100 - pctPecas : 50

  return (
    <AdminLayout
      eyebrow="Centro Automotivo · Gestão Financeira & Equipe"
      title="Relatórios & Comissões da Oficina"
      subtitle="Analise faturamento separado em Peças x Mão de Obra, taxa de conversão de orçamentos, produção dos mecânicos e comissões."
      actions={
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-outline"
            disabled={exporting}
            onClick={() => handleExport('xlsx')}
          >
            <FaFileExcel style={{ color: '#4ade80' }} /> Excel (.xlsx)
          </button>
          <button
            type="button"
            className="btn btn-outline"
            disabled={exporting}
            onClick={() => handleExport('csv')}
          >
            <FaFileCsv style={{ color: '#93c5fd' }} /> CSV
          </button>
        </div>
      }
    >
      {/* Abas */}
      <div className="ofc-tabs">
        {[
          { key: 'RESUMO', label: 'Faturamento & Peças x MO', icon: FaWrench },
          { key: 'MECANICOS', label: 'Produtividade & Comissões', icon: FaUserCog },
          { key: 'ORDENS', label: `Listagem de OS (${rel?.totalOrdens ?? 0})`, icon: FaClipboardCheck },
        ].map((t) => {
          const Icon = t.icon
          return (
            <button
              key={t.key}
              type="button"
              className={`ofc-tab-btn ${tabParam === t.key ? 'is-active' : ''}`}
              onClick={() => setSearchParams({ tab: t.key }, { replace: true })}
            >
              <Icon /> {t.label}
            </button>
          )
        })}
      </div>

      {/* Filtros */}
      <div className="admin-toolbar panel" style={{ flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" className="admin-icon-btn" onClick={() => aplicarAtalhoData('HOJE')}>Hoje</button>
          <button type="button" className="admin-icon-btn" onClick={() => aplicarAtalhoData('7D')}>7 dias</button>
          <button type="button" className="admin-icon-btn" onClick={() => aplicarAtalhoData('MES')}>Este mês</button>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--gray)' }}>De:</span>
          <input type="date" className="admin-select" value={dataInicio} onChange={(e) => setDataInicio(e.target.value)} />
          <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--gray)' }}>Até:</span>
          <input type="date" className="admin-select" value={dataFim} onChange={(e) => setDataFim(e.target.value)} />
        </div>
        <select className="admin-select" value={mecanicoId} onChange={(e) => setMecanicoId(e.target.value)}>
          <option value="">Todos os mecânicos</option>
          {mecanicosOpt.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nome} {m.mecanico ? `(Mecânico · ${Number(m.comissaoPct || 0)}%)` : ''}
            </option>
          ))}
        </select>
        <select className="admin-select" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="TODOS">Todos os status</option>
          {Object.entries(OS_STATUS_META).map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </select>
        <button type="button" className="admin-icon-btn" onClick={loadRelatorio} disabled={loading}>
          <FaSyncAlt /> Atualizar
        </button>
      </div>

      {loading && !rel ? (
        <div className="skeleton" style={{ height: 280 }} />
      ) : (
        <>
          {/* KPIs */}
          <div className="admin-kpi-grid" style={{ marginBottom: 20 }}>
            <div className="admin-kpi-card panel">
              <div className="admin-kpi-head"><span className="mono">Faturamento Oficina</span></div>
              <strong className="admin-kpi-val" style={{ color: '#4ade80' }}>
                {formatCurrency(Number(rel?.faturamentoTotal || 0))}
              </strong>
              <span className="admin-subtext">
                {rel?.concluidas ?? 0} OS concluída(s) · Ticket {formatCurrency(Number(rel?.ticketMedio || 0))}
              </span>
            </div>
            <div className="admin-kpi-card panel">
              <div className="admin-kpi-head"><span className="mono">Peças Aplicadas</span></div>
              <strong className="admin-kpi-val" style={{ color: '#fca5a5' }}>
                {formatCurrency(fatPecas)}
              </strong>
              <span className="admin-subtext">{pctPecas}% da composição bruta</span>
            </div>
            <div className="admin-kpi-card panel">
              <div className="admin-kpi-head"><span className="mono">Mão de Obra / Serviços</span></div>
              <strong className="admin-kpi-val" style={{ color: '#fcd34d' }}>
                {formatCurrency(fatServ)}
              </strong>
              <span className="admin-subtext">
                Comissões estimadas: <strong style={{ color: '#fff' }}>{formatCurrency(Number(rel?.totalComissoes || 0))}</strong>
              </span>
            </div>
            <div className="admin-kpi-card panel">
              <div className="admin-kpi-head"><span className="mono">Conversão de Orçamentos</span></div>
              <strong className="admin-kpi-val">{Number(rel?.taxaConversaoPct || 0)}%</strong>
              <span className="admin-subtext">
                {rel?.orcamentos ?? 0} orçamento(s) · {rel?.emAndamento ?? 0} em andamento · {rel?.canceladas ?? 0} canc.
              </span>
            </div>
          </div>

          {tabParam === 'RESUMO' && (
            <>
              <div className="admin-card panel" style={{ marginBottom: 20 }}>
                <h3 style={{ margin: '0 0 10px' }}>Proporção Peças vs Mão de Obra</h3>
                <div className="ofc-split-bar" style={{ marginBottom: 12 }}>
                  <div className="ofc-split-pecas" style={{ width: `${pctPecas}%` }} />
                  <div className="ofc-split-servicos" style={{ width: `${pctServ}%` }} />
                </div>
                <div className="ofc-summary-bar" style={{ marginTop: 0 }}>
                  <div className="ofc-summary-cell">
                    <span>PIX</span>
                    <strong className="mono">{formatCurrency(Number(rel?.totalPix || 0))}</strong>
                  </div>
                  <div className="ofc-summary-cell">
                    <span>Dinheiro</span>
                    <strong className="mono">{formatCurrency(Number(rel?.totalDinheiro || 0))}</strong>
                  </div>
                  <div className="ofc-summary-cell">
                    <span>Cartão Débito</span>
                    <strong className="mono">{formatCurrency(Number(rel?.totalDebito || 0))}</strong>
                  </div>
                  <div className="ofc-summary-cell">
                    <span>Cartão Crédito / Misto</span>
                    <strong className="mono">
                      {formatCurrency(Number(rel?.totalCredito || 0) + Number(rel?.totalMisto || 0))}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="admin-card panel">
                <h3 style={{ margin: '0 0 12px' }}>Serviços Mais Realizados no Período</h3>
                {(rel?.topServicos || []).length === 0 ? (
                  <p className="admin-subtext">Nenhum serviço concluído no período selecionado.</p>
                ) : (
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Serviço / Mão de Obra</th>
                          <th>Execuções</th>
                          <th>Faturamento</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rel.topServicos.map((s) => (
                          <tr key={s.descricao}>
                            <td><strong>{s.descricao}</strong></td>
                            <td className="mono">{s.quantidadeVezes}x</td>
                            <td className="mono" style={{ color: '#fcd34d', fontWeight: 700 }}>
                              {formatCurrency(Number(s.valorTotal || 0))}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}

          {tabParam === 'MECANICOS' && (
            <div className="admin-card panel">
              <h3 style={{ margin: '0 0 12px' }}>Produtividade &amp; Cálculo de Comissões por Mecânico</h3>
              <p className="admin-subtext" style={{ marginBottom: 14 }}>
                A comissão é calculada automaticamente sobre a <strong>Mão de Obra concluída</strong> multiplicada pelo percentual configurado no cadastro do funcionário em <strong>Funcionários</strong>.
              </p>
              {(rel?.mecanicos || []).length === 0 ? (
                <p className="admin-subtext">Nenhuma OS atribuída a mecânicos no período.</p>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Mecânico</th>
                        <th>OS Atendidas</th>
                        <th>Concluídas</th>
                        <th>Peças (OS)</th>
                        <th>Mão de Obra</th>
                        <th>% Comissão</th>
                        <th>Comissão a Pagar</th>
                        <th>Ticket Médio</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rel.mecanicos.map((m) => (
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
                          <td className="mono">{Number(m.comissaoPct || 0)}%</td>
                          <td className="mono" style={{ color: '#4ade80', fontWeight: 700 }}>
                            {formatCurrency(Number(m.valorComissao || 0))}
                          </td>
                          <td className="mono">{formatCurrency(Number(m.ticketMedio || 0))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {tabParam === 'ORDENS' && (
            <div className="admin-card panel">
              <h3 style={{ margin: '0 0 12px' }}>Ordens de Serviço no Período ({rel?.ordens?.length ?? 0})</h3>
              {(rel?.ordens || []).length === 0 ? (
                <p className="admin-subtext">Nenhuma OS encontrada para os filtros selecionados.</p>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Nº OS / Data</th>
                        <th>Veículo / Placa</th>
                        <th>Cliente</th>
                        <th>Mecânico</th>
                        <th>Status</th>
                        <th>Peças / MO</th>
                        <th>Total</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {rel.ordens.map((o) => {
                        const st = OS_STATUS_META[o.status] || OS_STATUS_META.ORCAMENTO
                        return (
                          <tr key={o.id}>
                            <td>
                              <strong className="mono" style={{ color: '#fbbf24' }}>{o.numeroOs}</strong>
                              <span className="admin-subtext mono">{fmtDateTime(o.criadoEm)}</span>
                            </td>
                            <td>
                              <strong>{o.montadora} {o.modelo}</strong>
                              <span className="admin-subtext mono">{formatPlaca(o.placa)} · {o.cor}</span>
                            </td>
                            <td>{o.clienteNome}</td>
                            <td>{o.mecanicoNome || '—'}</td>
                            <td><span className={`admin-badge ${st.cls}`}>{st.label}</span></td>
                            <td className="mono" style={{ fontSize: '0.76rem' }}>
                              P: {formatCurrency(Number(o.subtotalPecas || 0))}<br />
                              MO: {formatCurrency(Number(o.subtotalServicos || 0))}
                            </td>
                            <td className="mono" style={{ color: '#4ade80', fontWeight: 700 }}>
                              {formatCurrency(Number(o.total || 0))}
                            </td>
                            <td>
                              <button
                                type="button"
                                className="admin-icon-btn"
                                onClick={() => navigate(`/admin/oficina/ordens?osId=${o.id}`)}
                              >
                                Abrir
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
          )}
        </>
      )}
    </AdminLayout>
  )
}
