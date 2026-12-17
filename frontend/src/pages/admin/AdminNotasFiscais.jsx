import { useState, useEffect, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  FaFileInvoice,
  FaSyncAlt,
  FaTimesCircle,
  FaCopy,
  FaExternalLinkAlt,
  FaTimes,
  FaInfoCircle,
} from 'react-icons/fa'
import AdminLayout from '../../components/AdminLayout'
import AdminExportButtons from '../../components/AdminExportButtons'
import { useAuth } from '../../context/AuthContext'
import { adminFetch } from '../../services/adminApi'
import { formatCurrency } from '../../utils/formatCurrency'

function formatDate(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

const VALID_NF_MODELOS = new Set(['NFCE', 'NFE'])
const VALID_NF_STATUS = new Set(['AUTORIZADA', 'PROCESSANDO', 'CANCELADA', 'REJEITADA'])

export default function AdminNotasFiscais() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  const [searchParams, setSearchParams] = useSearchParams()
  const modeloParam = (searchParams.get('modelo') || '').toUpperCase()
  const statusParam = (searchParams.get('status') || '').toUpperCase()

  const [modelo, setModeloState] = useState(() => (VALID_NF_MODELOS.has(modeloParam) ? modeloParam : ''))
  const [status, setStatusState] = useState(() => (VALID_NF_STATUS.has(statusParam) ? statusParam : ''))
  const [busca, setBusca] = useState('')
  const [page, setPage] = useState(0)

  useEffect(() => {
    setModeloState(VALID_NF_MODELOS.has(modeloParam) ? modeloParam : '')
    setStatusState(VALID_NF_STATUS.has(statusParam) ? statusParam : '')
    setPage(0)
  }, [modeloParam, statusParam])

  const setModelo = (val) => {
    setModeloState(val)
    setPage(0)
    const next = new URLSearchParams(searchParams)
    if (val) next.set('modelo', val)
    else next.delete('modelo')
    setSearchParams(next, { replace: true })
  }

  const setStatus = (val) => {
    setStatusState(val)
    setPage(0)
    const next = new URLSearchParams(searchParams)
    if (val) next.set('status', val)
    else next.delete('status')
    setSearchParams(next, { replace: true })
  }
  const [pageData, setPageData] = useState({ content: [], totalElements: 0, totalPages: 0 })
  const [loading, setLoading] = useState(true)
  const [integracao, setIntegracao] = useState(null)

  const [cancelTarget, setCancelTarget] = useState(null)
  const [cancelMotivo, setCancelMotivo] = useState('')
  const [canceling, setCanceling] = useState(false)

  const loadNotas = useCallback(async () => {
    setLoading(true)
    try {
      const [res, info] = await Promise.all([
        adminFetch('/api/admin/notas-fiscais', {
          params: { modelo, status, busca, page, size: 20 },
        }),
        adminFetch('/api/admin/notas-fiscais/status-integracao').catch(() => null),
      ])
      setPageData(res || { content: [], totalElements: 0, totalPages: 0 })
      if (info) setIntegracao(info)
    } catch (err) {
      toast.error(err.message || 'Erro ao carregar notas fiscais')
    } finally {
      setLoading(false)
    }
  }, [modelo, status, busca, page])

  useEffect(() => {
    const t = setTimeout(loadNotas, 200)
    return () => clearTimeout(t)
  }, [loadNotas])

  const handleConsultar = async (nf) => {
    try {
      await adminFetch(`/api/admin/notas-fiscais/${nf.id}/consultar`, { method: 'POST' })
      toast.success('Status da nota atualizado!')
      loadNotas()
    } catch (err) {
      toast.error(err.message || 'Erro ao consultar nota')
    }
  }

  const handleCancelSubmit = async (e) => {
    e.preventDefault()
    if (!cancelTarget) return
    if (cancelMotivo.trim().length < 15) {
      toast.error('A justificativa SEFAZ precisa ter no mínimo 15 caracteres.')
      return
    }
    setCanceling(true)
    try {
      await adminFetch(`/api/admin/notas-fiscais/${cancelTarget.id}/cancelar`, {
        method: 'POST',
        body: { motivo: cancelMotivo.trim() },
      })
      toast.success('Nota fiscal cancelada!')
      setCancelTarget(null)
      setCancelMotivo('')
      loadNotas()
    } catch (err) {
      toast.error(err.message || 'Não foi possível cancelar a nota')
    } finally {
      setCanceling(false)
    }
  }

  return (
    <AdminLayout
      eyebrow="Fiscal & SEFAZ-SP"
      title="Notas Fiscais (NFC-e / NF-e)"
      subtitle="Acompanhe notas fiscais emitidas pelo PDV de Balcão (NFC-e) e pelo E-commerce (NF-e), chaves de acesso, DANFEs e cancelamentos."
      actions={isAdmin ? <AdminExportButtons modulo="notas" /> : null}
    >
      {integracao && (
        <div
          className="panel"
          style={{
            padding: '12px 16px',
            marginBottom: 14,
            borderRadius: 8,
            border: `1px solid ${integracao.focusConfigurado ? 'rgba(34, 197, 94, 0.4)' : 'rgba(245, 158, 11, 0.4)'}`,
            background: integracao.focusConfigurado ? 'rgba(34, 197, 94, 0.08)' : 'rgba(245, 158, 11, 0.08)',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
            fontSize: '0.82rem',
          }}
        >
          <FaInfoCircle style={{ color: integracao.focusConfigurado ? '#4ade80' : '#fbbf24', fontSize: '1.1rem', flexShrink: 0 }} />
          <div>
            <strong>
              Gateway Fiscal: {integracao.provider === 'FOCUS_NFE' ? `Focus NFe (${integracao.ambiente})` : 'MODO SIMULADO'}
            </strong>
            <span style={{ display: 'block', color: 'var(--gray)', fontSize: '0.76rem' }}>
              {integracao.focusConfigurado
                ? `CNPJ Emitente: ${integracao.emitenteCnpj} (${integracao.emitenteUf}) · Emissão direta integrada à SEFAZ.`
                : 'Emissão simulada ativa para testes no PDV e E-commerce. Para transmitir à SEFAZ-SP com validade jurídica, preencha FISCAL_PROVIDER=FOCUS_NFE e FOCUS_NFE_TOKEN no Render.'}
            </span>
          </div>
        </div>
      )}

      <div className="admin-toolbar panel">
        <input
          className="admin-search-input"
          placeholder="Buscar por número, chave de acesso, #pedido ou cliente..."
          value={busca}
          onChange={(e) => {
            setBusca(e.target.value)
            setPage(0)
          }}
        />
        <select
          className="admin-select"
          value={modelo}
          onChange={(e) => {
            setModelo(e.target.value)
            setPage(0)
          }}
        >
          <option value="">Todos os modelos</option>
          <option value="NFCE">NFC-e (Modelo 65 · Balcão)</option>
          <option value="NFE">NF-e (Modelo 55 · E-commerce/PJ)</option>
        </select>
        <select
          className="admin-select"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value)
            setPage(0)
          }}
        >
          <option value="">Todos os status</option>
          <option value="AUTORIZADA">Autorizadas</option>
          <option value="PROCESSANDO">Processando</option>
          <option value="CANCELADA">Canceladas</option>
          <option value="REJEITADA">Rejeitadas</option>
        </select>
      </div>

      <div className="admin-card panel">
        {loading ? (
          <div className="skeleton" style={{ height: 240 }} />
        ) : pageData.content.length === 0 ? (
          <p className="admin-subtext">
            Nenhuma nota fiscal emitida ainda. Você pode emitir NFC-e diretamente após finalizar vendas no PDV ou NF-e nos detalhes de cada pedido online.
          </p>
        ) : (
          <>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Nota</th>
                    <th>Pedido / Canal</th>
                    <th>Cliente</th>
                    <th>Chave de Acesso</th>
                    <th>Valor / Tributos</th>
                    <th>Status</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {pageData.content.map((nf) => (
                    <tr key={nf.id}>
                      <td className="mono">
                        <strong>{nf.modelo} Nº {nf.numero || '—'}</strong>
                        <span className="admin-subtext">Série {nf.serie || '1'} · {nf.ambiente}</span>
                        <span className="admin-subtext">{formatDate(nf.emitidaEm || nf.criadoEm)}</span>
                      </td>
                      <td className="mono">
                        <strong>#{String(nf.pedidoId).padStart(4, '0')}</strong>
                        <span className="admin-subtext">{nf.canalVenda}</span>
                        {nf.numeroCupomFiscal && <span className="admin-subtext">{nf.numeroCupomFiscal}</span>}
                      </td>
                      <td>
                        <strong>{nf.clienteNome}</strong>
                        <span className="admin-subtext mono">{nf.cpfNota || 'Consumidor não identificado'}</span>
                      </td>
                      <td className="mono" style={{ fontSize: '0.72rem', maxWidth: 210 }}>
                        {nf.chaveAcesso ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span style={{ wordBreak: 'break-all' }}>{nf.chaveAcesso}</span>
                            <button
                              type="button"
                              className="admin-icon-btn"
                              onClick={() => {
                                navigator.clipboard?.writeText(nf.chaveAcesso)
                                toast.success('Chave de acesso copiada!')
                              }}
                              title="Copiar chave"
                            >
                              <FaCopy />
                            </button>
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="mono">
                        <strong style={{ color: '#4ade80' }}>{formatCurrency(Number(nf.valorTotal || 0))}</strong>
                        <span className="admin-subtext">IBPT: {formatCurrency(Number(nf.valorTributosAprox || 0))}</span>
                      </td>
                      <td>
                        <span
                          className={`admin-badge ${
                            nf.status === 'AUTORIZADA'
                              ? 'admin-badge-green'
                              : nf.status === 'CANCELADA'
                                ? 'admin-badge-red'
                                : nf.status === 'REJEITADA'
                                  ? 'admin-badge-red'
                                  : 'admin-badge-amber'
                          }`}
                        >
                          {nf.status}
                        </span>
                      </td>
                      <td>
                        <div className="admin-row-actions">
                          {nf.danfeUrl && (
                            <a href={nf.danfeUrl} target="_blank" rel="noopener noreferrer" className="admin-icon-btn">
                              <FaExternalLinkAlt /> DANFE
                            </a>
                          )}
                          {nf.xmlUrl && (
                            <a href={nf.xmlUrl} target="_blank" rel="noopener noreferrer" className="admin-icon-btn">
                              <FaFileInvoice /> XML
                            </a>
                          )}
                          {nf.status === 'PROCESSANDO' && (
                            <button type="button" className="admin-icon-btn" onClick={() => handleConsultar(nf)}>
                              <FaSyncAlt /> Consultar
                            </button>
                          )}
                          {isAdmin && nf.status === 'AUTORIZADA' && (
                            <button
                              type="button"
                              className="admin-icon-btn"
                              style={{ color: '#f87171' }}
                              onClick={() => {
                                setCancelTarget(nf)
                                setCancelMotivo('')
                              }}
                            >
                              <FaTimesCircle /> Cancelar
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
                Total: {pageData.totalElements} nota(s) · Página {page + 1} de {Math.max(1, pageData.totalPages)}
              </span>
              <div className="admin-pagination-btns">
                <button type="button" className="admin-icon-btn" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
                  Anterior
                </button>
                <button type="button" className="admin-icon-btn" disabled={page + 1 >= pageData.totalPages} onClick={() => setPage((p) => p + 1)}>
                  Próxima
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Modal Cancelamento Fiscal */}
      {cancelTarget && (
        <div className="admin-modal-backdrop" onClick={() => !canceling && setCancelTarget(null)}>
          <div className="admin-modal panel" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h2>Cancelar {cancelTarget.modelo} Nº {cancelTarget.numero}</h2>
              <button type="button" className="admin-modal-close" onClick={() => setCancelTarget(null)}>
                <FaTimes />
              </button>
            </div>
            <form onSubmit={handleCancelSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <p className="admin-subtext" style={{ margin: 0 }}>
                Regra SEFAZ-SP: NFC-e pode ser cancelada em até 30 minutos e NF-e em até 24 horas. A justificativa exige no mínimo 15 caracteres.
              </p>
              <div className="form-field" style={{ marginBottom: 0 }}>
                <label>Justificativa do cancelamento *</label>
                <textarea
                  required
                  minLength={15}
                  rows={3}
                  value={cancelMotivo}
                  onChange={(e) => setCancelMotivo(e.target.value)}
                  placeholder="Ex: Erro de digitação nos itens ou desistência imediata do comprador no balcão."
                  autoFocus
                />
              </div>
              <div className="admin-modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setCancelTarget(null)}>
                  Voltar
                </button>
                <button type="submit" className="btn btn-primary" disabled={canceling}>
                  {canceling ? 'Cancelando...' : 'Confirmar Cancelamento Fiscal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
