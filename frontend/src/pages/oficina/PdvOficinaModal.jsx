import { useState, useEffect, useCallback } from 'react'
import toast from 'react-hot-toast'
import { FaWrench, FaTimes, FaCheckCircle, FaPrint, FaSyncAlt } from 'react-icons/fa'
import CarThumbnail from '../../components/CarThumbnail'
import { adminFetch } from '../../services/adminApi'
import { formatCurrency } from '../../utils/formatCurrency'
import { formatPlaca, printOrdemServicoA4 } from '../../utils/oficinaUtils'
import '../oficina/OficinaPages.css'

export default function PdvOficinaModal({ open, onClose, sessaoAberta, onReceived }) {
  const [list, setList] = useState([])
  const [loading, setLoading] = useState(false)
  const [selectedOs, setSelectedOs] = useState(null)
  const [forma, setForma] = useState('PIX')
  const [parcelas, setParcelas] = useState(1)
  const [valorRecebido, setValorRecebido] = useState('')
  const [processing, setProcessing] = useState(false)

  const loadList = useCallback(async () => {
    setLoading(true)
    try {
      const res = await adminFetch('/api/admin/oficina/pdv-pendentes')
      setList(Array.isArray(res) ? res : [])
    } catch (err) {
      toast.error(err.message || 'Erro ao carregar OS pendentes da Oficina')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (open) {
      loadList()
      setSelectedOs(null)
    }
  }, [open, loadList])

  if (!open) return null

  const handleReceber = async (e) => {
    e.preventDefault()
    if (!selectedOs) return
    if (!sessaoAberta) {
      toast.error('Abra o caixa no PDV antes de receber o pagamento da OS.')
      return
    }
    setProcessing(true)
    try {
      const updated = await adminFetch(`/api/admin/oficina/ordens/${selectedOs.id}/receber-pdv`, {
        method: 'POST',
        body: {
          formaPagamento: forma,
          parcelas: forma === 'CARTAO_CREDITO' ? Number(parcelas) || 1 : 1,
          valorRecebido:
            forma === 'DINHEIRO' && valorRecebido !== ''
              ? Number(String(valorRecebido).replace(',', '.')) || 0
              : null,
        },
      })
      toast.success(`OS ${updated.numeroOs} recebida no Caixa PDV com sucesso!`)
      setSelectedOs(null)
      await loadList()
      if (onReceived) onReceived(updated)
    } catch (err) {
      toast.error(err.message || 'Não foi possível receber a OS no PDV')
    } finally {
      setProcessing(false)
    }
  }

  const totalSel = Number(selectedOs?.total || 0)
  const recebidoNum = Number(String(valorRecebido).replace(',', '.')) || 0
  const troco = forma === 'DINHEIRO' && recebidoNum > totalSel ? recebidoNum - totalSel : 0

  return (
    <div className="admin-modal-backdrop" onClick={() => !processing && onClose()}>
      <div className="admin-modal panel" style={{ maxWidth: 860, width: '94vw' }} onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-head">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <FaWrench style={{ color: '#f59e0b' }} /> Ordens de Serviço da Oficina para Receber ({list.length})
          </h2>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <button type="button" className="admin-icon-btn" onClick={loadList} disabled={loading}>
              <FaSyncAlt />
            </button>
            <button type="button" className="admin-modal-close" onClick={onClose}>
              <FaTimes />
            </button>
          </div>
        </div>

        {!sessaoAberta && (
          <div
            className="panel mono"
            style={{
              padding: '10px 14px',
              marginBottom: 14,
              borderColor: 'rgba(245, 158, 11, 0.5)',
              background: 'rgba(245, 158, 11, 0.08)',
              color: '#fde68a',
              fontSize: '0.8rem',
            }}
          >
            Abra o seu turno de caixa no PDV primeiro para poder receber os pagamentos das Ordens de Serviço abaixo.
          </div>
        )}

        {loading ? (
          <div className="skeleton" style={{ height: 180 }} />
        ) : list.length === 0 ? (
          <p className="admin-subtext" style={{ padding: '24px 0', textAlign: 'center' }}>
            Nenhuma Ordem de Serviço aguardando recebimento no PDV no momento.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxHeight: '55vh', overflowY: 'auto' }}>
            {list.map((os) => {
              const isSelected = selectedOs?.id === os.id
              return (
                <div
                  key={os.id}
                  className="panel"
                  style={{
                    padding: 12,
                    borderColor: isSelected ? '#f59e0b' : 'var(--line)',
                    background: isSelected ? 'rgba(245,158,11,0.08)' : 'var(--surface-2)',
                    display: 'grid',
                    gridTemplateColumns: '120px 1fr auto',
                    gap: 14,
                    alignItems: 'center',
                  }}
                >
                  <CarThumbnail
                    montadora={os.montadora}
                    modelo={os.modelo}
                    carroceria={os.carroceria}
                    cor={os.cor}
                    placa={os.placa}
                    fotoUrl={os.veiculoFotoUrl}
                    size="sm"
                  />
                  <div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                      <strong className="mono" style={{ color: '#fbbf24' }}>{os.numeroOs}</strong>
                      <strong style={{ color: '#fff' }}>
                        {os.montadora} {os.modelo} ({formatPlaca(os.placa)})
                      </strong>
                    </div>
                    <div className="admin-subtext">
                      Cliente: <strong style={{ color: '#fff' }}>{os.clienteNome}</strong>
                      {os.mecanicoNome ? ` · Mecânico: ${os.mecanicoNome}` : ''}
                    </div>
                    <div className="mono" style={{ fontSize: '0.74rem', color: 'var(--gray)', marginTop: 2 }}>
                      Peças: {formatCurrency(Number(os.subtotalPecas || 0))} · Mão de Obra: {formatCurrency(Number(os.subtotalServicos || 0))}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <strong className="mono" style={{ display: 'block', color: '#4ade80', fontSize: '1.1rem', marginBottom: 6 }}>
                      {formatCurrency(Number(os.total || 0))}
                    </strong>
                    <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className="admin-icon-btn"
                        title="Imprimir OS"
                        onClick={async () => {
                          try {
                            const full = await adminFetch(`/api/admin/oficina/ordens/${os.id}`)
                            printOrdemServicoA4(full)
                          } catch {
                            toast.error('Erro ao imprimir OS')
                          }
                        }}
                      >
                        <FaPrint />
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={!sessaoAberta}
                        onClick={() => {
                          setSelectedOs(os)
                          setForma('PIX')
                          setParcelas(1)
                          setValorRecebido(Number(os.total || 0).toFixed(2))
                        }}
                      >
                        Receber
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {selectedOs && sessaoAberta && (
          <form
            onSubmit={handleReceber}
            className="panel"
            style={{ marginTop: 16, padding: 14, borderColor: 'rgba(34,197,94,0.45)', background: 'rgba(34,197,94,0.06)' }}
          >
            <h4 style={{ margin: '0 0 10px', color: '#86efac' }}>
              Receber {selectedOs.numeroOs} — Total: {formatCurrency(totalSel)}
            </h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10 }}>
              <div className="form-field" style={{ marginBottom: 0 }}>
                <label>Forma de Pagamento</label>
                <select value={forma} onChange={(e) => setForma(e.target.value)}>
                  <option value="PIX">PIX</option>
                  <option value="DINHEIRO">Dinheiro</option>
                  <option value="CARTAO_DEBITO">Cartão Débito</option>
                  <option value="CARTAO_CREDITO">Cartão Crédito</option>
                </select>
              </div>
              {forma === 'CARTAO_CREDITO' && (
                <div className="form-field" style={{ marginBottom: 0 }}>
                  <label>Parcelas</label>
                  <select value={parcelas} onChange={(e) => setParcelas(Number(e.target.value))}>
                    {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((n) => (
                      <option key={n} value={n}>{n}x</option>
                    ))}
                  </select>
                </div>
              )}
              {forma === 'DINHEIRO' && (
                <div className="form-field" style={{ marginBottom: 0 }}>
                  <label>Valor Recebido (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    className="mono"
                    value={valorRecebido}
                    onChange={(e) => setValorRecebido(e.target.value)}
                  />
                  {troco > 0 && (
                    <span className="mono" style={{ fontSize: '0.76rem', color: '#4ade80' }}>
                      Troco: {formatCurrency(troco)}
                    </span>
                  )}
                </div>
              )}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setSelectedOs(null)}>
                Cancelar
              </button>
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                style={{ background: '#16a34a', borderColor: '#16a34a' }}
                disabled={processing}
              >
                <FaCheckCircle /> {processing ? 'Registrando...' : 'Confirmar Recebimento no Caixa'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
