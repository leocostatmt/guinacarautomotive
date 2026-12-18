import { useState, useEffect, useCallback, useMemo } from 'react'
import { useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  FaWrench,
  FaCheckCircle,
  FaWhatsapp,
  FaCamera,
  FaClipboardCheck,
  FaShieldAlt,
  FaCalendarCheck,
  FaTimes,
  FaCar,
  FaMapMarkerAlt,
} from 'react-icons/fa'
import CarThumbnail from '../../components/CarThumbnail'
import { API_BASE_URL } from '../../services/api'
import { formatCurrency } from '../../utils/formatCurrency'
import {
  OS_STATUS_META,
  SEMAFORO_ITENS,
  PERTENCES_ENTRADA,
  parseChecklistJson,
  countSemaforo,
  formatPlaca,
  fmtDateTime,
  fmtDateOnly,
} from '../../utils/oficinaUtils'
import './OficinaPages.css'

const TIMELINE_STEPS = [
  { key: 'ORCAMENTO', label: 'Orçamento' },
  { key: 'APROVADA', label: 'Aprovado' },
  { key: 'EM_EXECUCAO', label: 'No Box' },
  { key: 'PRONTO_RETIRADA', label: 'Pronto' },
  { key: 'CONCLUIDA', label: 'Entregue' },
]

function stepRank(status) {
  switch (status) {
    case 'ORCAMENTO':
    case 'AGUARDANDO_APROVACAO':
      return 0
    case 'APROVADA':
      return 1
    case 'EM_EXECUCAO':
    case 'AGUARDANDO_PECA':
      return 2
    case 'PRONTO_RETIRADA':
      return 3
    case 'CONCLUIDA':
      return 4
    default:
      return -1
  }
}

export default function OsPublica() {
  const { token } = useParams()
  const [os, setOs] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [nomeAprovador, setNomeAprovador] = useState('')
  const [obsAprovacao, setObsAprovacao] = useState('')
  const [approving, setApproving] = useState(false)
  const [lightboxUrl, setLightboxUrl] = useState(null)

  const loadOs = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const resp = await fetch(`${API_BASE_URL}/api/public/oficina/os/${encodeURIComponent(token || '')}`)
      const data = await resp.json().catch(() => null)
      if (!resp.ok) {
        throw new Error(data?.message || 'Link de acompanhamento não encontrado ou expirado.')
      }
      setOs(data)
      setNomeAprovador((prev) => prev || data.clientePrimeiroNome || '')
    } catch (err) {
      setError(err.message || 'Não foi possível carregar os dados da Ordem de Serviço.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    loadOs()
  }, [loadOs])

  const handleAprovarOnline = async (e) => {
    e.preventDefault()
    if (!os?.podeAprovarOnline) return
    setApproving(true)
    try {
      const resp = await fetch(`${API_BASE_URL}/api/public/oficina/os/${encodeURIComponent(token || '')}/aprovar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nomeAprovador: nomeAprovador.trim() || os.clientePrimeiroNome || 'Cliente',
          observacao: obsAprovacao.trim() || null,
        }),
      })
      const data = await resp.json().catch(() => null)
      if (!resp.ok) {
        throw new Error(data?.message || 'Não foi possível aprovar o orçamento agora.')
      }
      setOs(data)
      toast.success('Orçamento aprovado com sucesso! Nossa equipe já foi notificada.')
    } catch (err) {
      toast.error(err.message || 'Erro ao aprovar orçamento')
    } finally {
      setApproving(false)
    }
  }

  const checklist = useMemo(() => parseChecklistJson(os?.checklistJson), [os?.checklistJson])
  const semStats = useMemo(() => countSemaforo(checklist), [checklist])

  const semaforoOrdenado = useMemo(() => {
    const orderWeight = { CRITICO: 0, ATENCAO: 1, OK: 2 }
    return SEMAFORO_ITENS.map((item) => {
      const val = checklist.semaforo?.[item.key]
      const status = typeof val === 'string' ? val : val?.status
      const nota = typeof val === 'object' ? val?.nota : ''
      return status ? { ...item, status, nota } : null
    })
      .filter(Boolean)
      .sort((a, b) => (orderWeight[a.status] ?? 9) - (orderWeight[b.status] ?? 9))
  }, [checklist])

  const pecas = useMemo(() => (os?.itens || []).filter((i) => i.tipo !== 'SERVICO'), [os?.itens])
  const servicos = useMemo(() => (os?.itens || []).filter((i) => i.tipo === 'SERVICO'), [os?.itens])

  const whatsappOficinaUrl = useMemo(() => {
    const msg = encodeURIComponent(
      `Olá GuinaCar! Estou acompanhando a ${os?.numeroOs || 'minha OS'} (${formatPlaca(os?.placa || '')}) e gostaria de falar com a oficina.`
    )
    return `https://wa.me/5511998158461?text=${msg}`
  }, [os?.numeroOs, os?.placa])

  if (loading) {
    return (
      <div className="os-pub-page">
        <div className="os-pub-shell">
          <div className="skeleton" style={{ height: 220, borderRadius: 14 }} />
          <div className="skeleton" style={{ height: 300, borderRadius: 14 }} />
        </div>
      </div>
    )
  }

  if (error || !os) {
    return (
      <div className="os-pub-page">
        <div className="os-pub-shell">
          <div className="os-pub-card" style={{ textAlign: 'center', alignItems: 'center', padding: '48px 24px' }}>
            <FaWrench style={{ fontSize: '2.4rem', color: '#f59e0b' }} />
            <h2 style={{ margin: 0 }}>Acompanhamento de OS indisponível</h2>
            <p style={{ margin: 0, color: 'var(--gray)', maxWidth: 440 }}>{error}</p>
            <a
              href="https://wa.me/5511998158461"
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary"
              style={{ background: '#16a34a', borderColor: '#22c55e', marginTop: 10 }}
            >
              <FaWhatsapp /> Falar com a GuinaCar no WhatsApp
            </a>
          </div>
        </div>
      </div>
    )
  }

  const stMeta = OS_STATUS_META[os.status] || OS_STATUS_META.ORCAMENTO
  const currentRank = stepRank(os.status)
  const pertencesLabels = PERTENCES_ENTRADA.filter((p) => checklist.pertences.includes(p.key)).map((p) => p.label)

  return (
    <div className="os-pub-page">
      <div className="os-pub-shell">
        {/* Cabeçalho da Oficina */}
        <div
          className="os-pub-card"
          style={{
            borderTop: '4px solid #f59e0b',
            background: 'linear-gradient(180deg, rgba(245,158,11,0.08), var(--surface) 45%)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
            <div>
              <span className="mono" style={{ fontSize: '0.72rem', color: '#fbbf24', letterSpacing: '0.1em' }}>
                GUINACAR CENTRO AUTOMOTIVO · TRANSPARÊNCIA DIGITAL
              </span>
              <h1 style={{ margin: '4px 0 0', fontSize: '1.55rem' }}>
                Olá, {os.clientePrimeiroNome}! · {os.numeroOs}
              </h1>
            </div>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <span className={`admin-badge ${stMeta.cls}`} style={{ fontSize: '0.78rem', padding: '6px 12px' }}>
                {stMeta.label}
              </span>
              <a
                href={whatsappOficinaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline btn-sm"
                style={{ color: '#4ade80', borderColor: 'rgba(34,197,94,0.5)' }}
              >
                <FaWhatsapp /> Falar com a Oficina
              </a>
            </div>
          </div>

          {/* Miniatura do Carro + Dados principais */}
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(220px, 280px) 1fr', gap: 20, alignItems: 'center' }} className="ofc-os-grid-geral">
            <CarThumbnail
              montadora={os.montadora}
              modelo={os.modelo}
              carroceria={os.carroceria}
              cor={os.cor}
              placa={os.placa}
              fotoUrl={os.veiculoFotoUrl}
              size="lg"
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <strong style={{ fontSize: '1.25rem', color: '#fff' }}>
                {os.montadora} {os.modelo} {os.anoModelo ? `(${os.anoModelo})` : ''}
              </strong>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', fontSize: '0.88rem', color: 'var(--gray)' }}>
                <span>Placa: <strong className="mono" style={{ color: '#fff' }}>{formatPlaca(os.placa)}</strong></span>
                <span>·</span>
                <span>KM Entrada: <strong className="mono" style={{ color: '#fff' }}>{Number(os.kmEntrada || 0).toLocaleString('pt-BR')} km</strong></span>
                {os.nivelCombustivel && (
                  <>
                    <span>·</span>
                    <span>Combustível: <strong style={{ color: '#fff' }}>{os.nivelCombustivel}</strong></span>
                  </>
                )}
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 4 }}>
                {os.mecanicoNome && (
                  <span className="admin-badge admin-badge-gray">
                    <FaWrench size={10} /> Responsável: {os.mecanicoNome}
                  </span>
                )}
                {os.boxElevador && (
                  <span className="admin-badge admin-badge-amber">
                    <FaMapMarkerAlt size={10} /> {os.boxElevador}
                  </span>
                )}
                {os.previsaoEntrega && (
                  <span className="admin-badge admin-badge-blue">
                    Previsão: {fmtDateTime(os.previsaoEntrega)}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Linha do Tempo ao Vivo */}
          {os.status !== 'CANCELADA' && (
            <div className="os-pub-timeline">
              {TIMELINE_STEPS.map((st, idx) => {
                const done = currentRank > idx || (os.status === 'CONCLUIDA' && idx === 4)
                const current = currentRank === idx && os.status !== 'CONCLUIDA'
                return (
                  <div key={st.key} className={`os-pub-step ${done ? 'is-done' : current ? 'is-current' : ''}`}>
                    <span className="mono" style={{ fontWeight: 700 }}>
                      {done ? '✓' : idx + 1}
                    </span>
                    <span>{st.label}</span>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Bloco de Aprovação Online em 1 Clique (quando for Orçamento / Aguardando Aprovação) */}
        {os.podeAprovarOnline && (
          <form
            className="os-pub-card"
            onSubmit={handleAprovarOnline}
            style={{ borderColor: 'rgba(34,197,94,0.55)', background: 'rgba(34,197,94,0.07)' }}
          >
            <div>
              <h2 style={{ margin: '0 0 6px', color: '#4ade80', display: 'flex', alignItems: 'center', gap: 10 }}>
                <FaCheckCircle /> Aprovar Orçamento Online ({formatCurrency(Number(os.total || 0))})
              </h2>
              <p style={{ margin: 0, color: '#dcfce7', fontSize: '0.92rem' }}>
                Confira abaixo o laudo técnico, as fotos e os valores detalhados. Estando tudo de acordo, clique no botão verde para autorizar o início imediato dos serviços!
              </p>
            </div>
            <div className="admin-form-grid">
              <div className="form-field">
                <label>Seu Nome para Registro da Autorização</label>
                <input
                  value={nomeAprovador}
                  onChange={(e) => setNomeAprovador(e.target.value)}
                  placeholder="Seu nome completo"
                  required
                />
              </div>
              <div className="form-field">
                <label>Observação (opcional)</label>
                <input
                  value={obsAprovacao}
                  onChange={(e) => setObsAprovacao(e.target.value)}
                  placeholder="Ex: Pode fazer tudo, busco às 17h..."
                />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <button
                type="submit"
                className="btn btn-primary"
                style={{ background: '#16a34a', borderColor: '#22c55e', fontSize: '0.95rem', padding: '13px 24px' }}
                disabled={approving}
              >
                <FaCheckCircle /> {approving ? 'Registrando aprovação...' : 'APROVAR ORÇAMENTO AGORA'}
              </button>
              <a
                href={whatsappOficinaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline"
              >
                <FaWhatsapp /> Tirar Dúvida Antes no WhatsApp
              </a>
            </div>
          </form>
        )}

        {os.aprovadoOnlinePor && (
          <div className="os-pub-card" style={{ borderColor: 'rgba(34,197,94,0.45)', background: 'rgba(34,197,94,0.07)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#4ade80', fontWeight: 700 }}>
              <FaCheckCircle /> Orçamento aprovado digitalmente por {os.aprovadoOnlinePor}
              {os.aprovadoEm ? ` em ${fmtDateTime(os.aprovadoEm)}` : ''}
            </div>
          </div>
        )}

        {/* Laudo Visual Semáforo (High Torque / Kaizen) */}
        {semaforoOrdenado.length > 0 && (
          <div className="os-pub-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 10, fontSize: '1.15rem' }}>
                <FaClipboardCheck style={{ color: '#f59e0b' }} /> Laudo de Inspeção Multipontos (Semáforo)
              </h2>
              <div className="ofc-semaforo-pills">
                <span className="ofc-semaforo-pill is-critico">🔴 {semStats.critico} Crítico</span>
                <span className="ofc-semaforo-pill is-atencao">🟡 {semStats.atencao} Atenção</span>
                <span className="ofc-semaforo-pill is-ok">🟢 {semStats.ok} OK</span>
              </div>
            </div>

            <div className="ofc-semaforo-grid">
              {semaforoOrdenado.map((item) => (
                <div
                  key={item.key}
                  className={`ofc-semaforo-item ${
                    item.status === 'CRITICO' ? 'is-critico' : item.status === 'ATENCAO' ? 'is-atencao' : 'is-ok'
                  }`}
                >
                  <div className="ofc-semaforo-row">
                    <div>
                      <span className="mono" style={{ fontSize: '0.68rem', color: 'var(--gray)', display: 'block' }}>
                        {item.grupo}
                      </span>
                      <strong style={{ fontSize: '0.92rem' }}>{item.label}</strong>
                    </div>
                    <span
                      className={`ofc-semaforo-pill ${
                        item.status === 'CRITICO' ? 'is-critico' : item.status === 'ATENCAO' ? 'is-atencao' : 'is-ok'
                      }`}
                    >
                      {item.status === 'CRITICO' ? '🔴 Crítico' : item.status === 'ATENCAO' ? '🟡 Atenção' : '🟢 OK'}
                    </span>
                  </div>
                  {item.nota && (
                    <span style={{ fontSize: '0.84rem', color: '#e4e4e7' }}>
                      Obs.: {item.nota}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Relato, Diagnóstico & Checklist de Entrada */}
        {(os.queixaCliente || os.diagnosticoTecnico || pertencesLabels.length > 0 || checklist.avariasEntrada) && (
          <div className="os-pub-card">
            <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 10, fontSize: '1.15rem' }}>
              <FaCar style={{ color: '#f59e0b' }} /> Relato de Entrada &amp; Parecer Técnico
            </h2>
            {os.queixaCliente && (
              <div>
                <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--gray)' }}>QUEIXA / SOLICITAÇÃO</span>
                <p style={{ margin: '4px 0 0', fontSize: '0.94rem' }}>{os.queixaCliente}</p>
              </div>
            )}
            {os.diagnosticoTecnico && (
              <div>
                <span className="mono" style={{ fontSize: '0.72rem', color: '#fbbf24' }}>DIAGNÓSTICO / SERVIÇOS EXECUTADOS</span>
                <p style={{ margin: '4px 0 0', fontSize: '0.94rem' }}>{os.diagnosticoTecnico}</p>
              </div>
            )}
            {pertencesLabels.length > 0 && (
              <div>
                <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--gray)' }}>CONFERIDO NA ENTRADA</span>
                <p style={{ margin: '4px 0 0', fontSize: '0.88rem', color: '#dcfce7' }}>{pertencesLabels.join(' · ')}</p>
              </div>
            )}
            {checklist.avariasEntrada && (
              <div>
                <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--gray)' }}>AVARIAS OBSERVADAS NA RECEPÇÃO</span>
                <p style={{ margin: '4px 0 0', fontSize: '0.88rem', color: 'var(--gray)' }}>{checklist.avariasEntrada}</p>
              </div>
            )}
          </div>
        )}

        {/* Fotos da Inspeção e Execução */}
        {(os.fotos || []).length > 0 && (
          <div className="os-pub-card">
            <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 10, fontSize: '1.15rem' }}>
              <FaCamera style={{ color: '#f59e0b' }} /> Registro Fotográfico do Serviço ({os.fotos.length})
            </h2>
            <div className="ofc-photo-grid">
              {os.fotos.map((f, idx) => (
                <div key={`${f.url}-${idx}`} className="ofc-photo-card">
                  <img src={f.url} alt={f.legenda || 'Foto do serviço'} onClick={() => setLightboxUrl(f.url)} />
                  <div className="ofc-photo-meta">
                    <span className="admin-badge admin-badge-amber">{f.etapa}</span>
                    {f.legenda && <div style={{ color: '#fff', marginTop: 6 }}>{f.legenda}</div>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Peças, Serviços e Total */}
        <div className="os-pub-card">
          <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Detalhamento de Peças &amp; Serviços</h2>

          {pecas.length > 0 && (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Peça / Componente</th>
                    <th>Qtd</th>
                    <th>Unitário</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {pecas.map((it, idx) => (
                    <tr key={`p-${idx}`}>
                      <td><strong>{it.descricao}</strong></td>
                      <td className="mono">{Number(it.quantidade || 1)}</td>
                      <td className="mono">{formatCurrency(Number(it.valorUnitario || 0))}</td>
                      <td className="mono" style={{ color: '#4ade80', fontWeight: 700 }}>
                        {formatCurrency(Number(it.valorTotal || 0))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {servicos.length > 0 && (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Serviço / Mão de Obra</th>
                    <th>Qtd</th>
                    <th>Unitário</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {servicos.map((it, idx) => (
                    <tr key={`s-${idx}`}>
                      <td><strong>{it.descricao}</strong></td>
                      <td className="mono">{Number(it.quantidade || 1)}</td>
                      <td className="mono">{formatCurrency(Number(it.valorUnitario || 0))}</td>
                      <td className="mono" style={{ color: '#fcd34d', fontWeight: 700 }}>
                        {formatCurrency(Number(it.valorTotal || 0))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="ofc-summary-bar" style={{ marginTop: 4 }}>
            <div className="ofc-summary-cell">
              <span>Peças</span>
              <strong className="mono">{formatCurrency(Number(os.subtotalPecas || 0))}</strong>
            </div>
            <div className="ofc-summary-cell">
              <span>Mão de Obra</span>
              <strong className="mono">{formatCurrency(Number(os.subtotalServicos || 0))}</strong>
            </div>
            <div className="ofc-summary-cell">
              <span>Desconto</span>
              <strong className="mono">- {formatCurrency(Number(os.desconto || 0))}</strong>
            </div>
            <div className="ofc-summary-cell">
              <span>TOTAL GERAL</span>
              <strong className="mono" style={{ color: '#4ade80', fontSize: '1.35rem' }}>
                {formatCurrency(Number(os.total || 0))}
              </strong>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, paddingTop: 10, borderTop: '1px solid rgba(255,255,255,0.08)', fontSize: '0.86rem', color: 'var(--gray)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <FaShieldAlt style={{ color: '#4ade80' }} /> Garantia de <strong style={{ color: '#fff' }}>{os.garantiaDias || 90} dias</strong>
            </span>
            {(os.proximaRevisaoData || os.proximaRevisaoKm) && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#fde68a' }}>
                <FaCalendarCheck /> Próxima revisão:{' '}
                <strong>
                  {os.proximaRevisaoData ? fmtDateOnly(os.proximaRevisaoData) : ''}
                  {os.proximaRevisaoData && os.proximaRevisaoKm ? ' ou ' : ''}
                  {os.proximaRevisaoKm ? `${Number(os.proximaRevisaoKm).toLocaleString('pt-BR')} km` : ''}
                </strong>
              </span>
            )}
          </div>
        </div>

        <footer style={{ textAlign: 'center', color: 'var(--gray)', fontSize: '0.8rem' }}>
          GuinaCar Centro Automotivo · Rua Iguape, 7 - Jd. Maria Helena - Barueri/SP · WhatsApp (11) 99815-8461
        </footer>
      </div>

      {lightboxUrl && (
        <div className="admin-modal-backdrop" onClick={() => setLightboxUrl(null)}>
          <div style={{ maxWidth: '94vw', maxHeight: '90vh', position: 'relative' }} onClick={(e) => e.stopPropagation()}>
            <img
              src={lightboxUrl}
              alt="Foto ampliada"
              style={{ maxWidth: '92vw', maxHeight: '86vh', borderRadius: 10, border: '1px solid var(--line)' }}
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
    </div>
  )
}
