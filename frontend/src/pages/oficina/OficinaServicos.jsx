import { useState, useEffect, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { FaPlus, FaEdit, FaTrash, FaTimes, FaTools } from 'react-icons/fa'
import AdminLayout from '../../components/AdminLayout'
import { useAuth } from '../../context/AuthContext'
import { adminFetch } from '../../services/adminApi'
import { formatCurrency } from '../../utils/formatCurrency'
import { SERVICO_CATEGORIAS } from '../../utils/oficinaUtils'

const EMPTY_FORM = {
  nome: '',
  categoria: 'REVISAO',
  descricao: '',
  precoPadrao: '',
  tempoEstimadoMin: '60',
  garantiaDias: '90',
  ativo: true,
}

export default function OficinaServicos() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  const [searchParams, setSearchParams] = useSearchParams()
  const acaoParam = (searchParams.get('acao') || '').toUpperCase()

  const [servicos, setServicos] = useState([])
  const [busca, setBusca] = useState('')
  const [categoria, setCategoria] = useState('TODOS')
  const [loading, setLoading] = useState(true)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)

  const loadServicos = useCallback(async () => {
    setLoading(true)
    try {
      const list = await adminFetch('/api/admin/oficina/servicos', {
        params: { busca, categoria: categoria === 'TODOS' ? '' : categoria },
      })
      setServicos(Array.isArray(list) ? list : [])
    } catch (err) {
      toast.error(err.message || 'Erro ao carregar serviços')
    } finally {
      setLoading(false)
    }
  }, [busca, categoria])

  useEffect(() => {
    const t = setTimeout(loadServicos, 200)
    return () => clearTimeout(t)
  }, [loadServicos])

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setModalOpen(true)
  }

  useEffect(() => {
    if (acaoParam === 'NOVO' && isAdmin) {
      openCreate()
      const next = new URLSearchParams(searchParams)
      next.delete('acao')
      setSearchParams(next, { replace: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [acaoParam, isAdmin])

  const openEdit = (s) => {
    setEditing(s)
    setForm({
      nome: s.nome || '',
      categoria: s.categoria || 'REVISAO',
      descricao: s.descricao || '',
      precoPadrao: s.precoPadrao != null ? String(s.precoPadrao) : '',
      tempoEstimadoMin: String(s.tempoEstimadoMin ?? 60),
      garantiaDias: String(s.garantiaDias ?? 90),
      ativo: Boolean(s.ativo),
    })
    setModalOpen(true)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const payload = {
        nome: form.nome,
        categoria: form.categoria,
        descricao: form.descricao,
        precoPadrao: Number(String(form.precoPadrao).replace(',', '.')) || 0,
        tempoEstimadoMin: Number(form.tempoEstimadoMin) || 60,
        garantiaDias: Number(form.garantiaDias) || 90,
        ativo: form.ativo,
      }
      if (editing) {
        await adminFetch(`/api/admin/oficina/servicos/${editing.id}`, {
          method: 'PUT',
          body: payload,
        })
        toast.success('Serviço atualizado!')
      } else {
        await adminFetch('/api/admin/oficina/servicos', {
          method: 'POST',
          body: payload,
        })
        toast.success('Serviço adicionado ao catálogo!')
      }
      setModalOpen(false)
      loadServicos()
    } catch (err) {
      toast.error(err.message || 'Erro ao salvar serviço')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (s) => {
    if (!window.confirm(`Deseja remover o serviço "${s.nome}" do catálogo?`)) return
    try {
      await adminFetch(`/api/admin/oficina/servicos/${s.id}`, { method: 'DELETE' })
      toast.success('Serviço removido.')
      loadServicos()
    } catch (err) {
      toast.error(err.message || 'Erro ao excluir serviço')
    }
  }

  return (
    <AdminLayout
      eyebrow="Centro Automotivo · Tabela de Mão de Obra"
      title="Tabela de Serviços"
      subtitle="Cadastre os serviços e os preços para usar nas Ordens de Serviço."
      actions={
        isAdmin ? (
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            <FaPlus /> Novo Serviço
          </button>
        ) : null
      }
    >
      <div className="admin-toolbar panel">
        <input
          className="admin-search-input"
          placeholder="Buscar serviço..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        <select
          className="admin-select"
          value={categoria}
          onChange={(e) => setCategoria(e.target.value)}
        >
          <option value="TODOS">Todas as categorias</option>
          {SERVICO_CATEGORIAS.map((c) => (
            <option key={c.key} value={c.key}>
              {c.label}
            </option>
          ))}
        </select>
      </div>

      <div className="admin-card panel">
        {loading ? (
          <div className="skeleton" style={{ height: 260 }} />
        ) : servicos.length === 0 ? (
          <p className="admin-subtext">Nenhum serviço encontrado.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Serviço</th>
                  <th>Categoria</th>
                  <th>Preço</th>
                  <th>Tempo</th>
                  <th>Garantia</th>
                  <th>Status</th>
                  {isAdmin && <th>Ações</th>}
                </tr>
              </thead>
              <tbody>
                {servicos.map((s) => {
                  const catLabel = SERVICO_CATEGORIAS.find((c) => c.key === s.categoria)?.label || s.categoria
                  return (
                    <tr key={s.id}>
                      <td>
                        <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <FaTools size={11} style={{ color: '#f59e0b' }} /> {s.nome}
                        </strong>
                        {s.descricao && <span className="admin-subtext">{s.descricao}</span>}
                      </td>
                      <td>
                        <span className="admin-badge admin-badge-blue">{catLabel}</span>
                      </td>
                      <td className="mono" style={{ color: '#4ade80', fontWeight: 700 }}>
                        {formatCurrency(Number(s.precoPadrao || 0))}
                      </td>
                      <td className="mono">{s.tempoEstimadoMin} min</td>
                      <td className="mono">{s.garantiaDias} dias</td>
                      <td>
                        <span className={`admin-badge ${s.ativo ? 'admin-badge-green' : 'admin-badge-red'}`}>
                          {s.ativo ? 'Ativo' : 'Inativo'}
                        </span>
                      </td>
                      {isAdmin && (
                        <td>
                          <div className="admin-row-actions">
                            <button type="button" className="admin-icon-btn" onClick={() => openEdit(s)}>
                              <FaEdit /> Editar
                            </button>
                            <button type="button" className="admin-icon-btn" onClick={() => handleDelete(s)} title="Excluir">
                              <FaTrash />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="admin-modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="admin-modal panel" style={{ maxWidth: 620 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h2>{editing ? 'Editar Serviço' : 'Novo Serviço'}</h2>
              <button type="button" className="admin-modal-close" onClick={() => setModalOpen(false)}>
                <FaTimes />
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="admin-form-grid">
                <div className="form-field admin-form-full">
                  <label>Nome do Serviço *</label>
                  <input
                    value={form.nome}
                    onChange={(e) => setForm((p) => ({ ...p, nome: e.target.value }))}
                    placeholder="Ex: Troca de Pastilhas de Freio Dianteiras"
                    required
                  />
                </div>
                <div className="form-field">
                  <label>Categoria</label>
                  <select
                    value={form.categoria}
                    onChange={(e) => setForm((p) => ({ ...p, categoria: e.target.value }))}
                  >
                    {SERVICO_CATEGORIAS.map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label>Preço (R$) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    className="mono"
                    value={form.precoPadrao}
                    onChange={(e) => setForm((p) => ({ ...p, precoPadrao: e.target.value }))}
                    required
                  />
                </div>
                <details className="ofc-more admin-form-full" open={Boolean(editing)}>
                  <summary>Mais detalhes (opcional): tempo, garantia e descrição</summary>
                  <div className="admin-form-grid" style={{ marginTop: 14 }}>
                <div className="form-field">
                  <label>Tempo Estimado (minutos)</label>
                  <input
                    type="number"
                    min="5"
                    className="mono"
                    value={form.tempoEstimadoMin}
                    onChange={(e) => setForm((p) => ({ ...p, tempoEstimadoMin: e.target.value }))}
                  />
                </div>
                <div className="form-field">
                  <label>Garantia Padrão (dias)</label>
                  <input
                    type="number"
                    min="0"
                    className="mono"
                    value={form.garantiaDias}
                    onChange={(e) => setForm((p) => ({ ...p, garantiaDias: e.target.value }))}
                  />
                </div>
                <div className="form-field admin-form-full">
                  <label>Descrição (opcional)</label>
                  <textarea
                    rows={3}
                    value={form.descricao}
                    onChange={(e) => setForm((p) => ({ ...p, descricao: e.target.value }))}
                  />
                </div>
                  </div>
                </details>
                <div className="form-field admin-form-full">
                  <label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 8, cursor: 'pointer', color: 'var(--white)', textTransform: 'none' }}>
                    <input
                      type="checkbox"
                      checked={form.ativo}
                      onChange={(e) => setForm((p) => ({ ...p, ativo: e.target.checked }))}
                      style={{ accentColor: '#f59e0b', width: 16, height: 16 }}
                    />
                    Mostrar este serviço na hora de fazer a OS
                  </label>
                </div>
              </div>
              <div className="admin-modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setModalOpen(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Salvando...' : 'Salvar Serviço'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
