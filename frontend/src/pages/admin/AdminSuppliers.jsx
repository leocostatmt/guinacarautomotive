import { useState, useEffect, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  FaPlus,
  FaEdit,
  FaTrash,
  FaTimes,
  FaToggleOn,
  FaToggleOff,
  FaWhatsapp,
  FaPhone,
  FaEnvelope,
  FaGlobe,
} from 'react-icons/fa'
import AdminLayout from '../../components/AdminLayout'
import AdminExportButtons from '../../components/AdminExportButtons'
import { adminFetch } from '../../services/adminApi'

const EMPTY_SUPPLIER = {
  razaoSocial: '',
  nomeFantasia: '',
  cnpj: '',
  inscricaoEstadual: '',
  contatoNome: '',
  telefone: '',
  whatsapp: '',
  email: '',
  site: '',
  cidade: '',
  estado: '',
  endereco: '',
  prazoEntregaDias: '',
  condicaoPagamento: '',
  observacoes: '',
  ativo: true,
}

const UFS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG',
  'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
]

function formatDoc(raw = '') {
  const d = String(raw).replace(/\D/g, '')
  if (d.length === 14) {
    return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`
  }
  if (d.length === 11) {
    return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`
  }
  return raw || '—'
}

function statusParamToAtivo(statusParam) {
  if (statusParam === 'ATIVOS') return 'true'
  if (statusParam === 'INATIVOS') return 'false'
  return ''
}

export default function AdminSuppliers() {
  const [searchParams, setSearchParams] = useSearchParams()
  const statusParam = (searchParams.get('status') || '').toUpperCase()
  const acaoParam = (searchParams.get('acao') || '').toUpperCase()

  const [busca, setBusca] = useState('')
  const [ativoFilter, setAtivoFilter] = useState(() => statusParamToAtivo(statusParam))
  const [page, setPage] = useState(0)
  const [pageData, setPageData] = useState({ content: [], totalElements: 0, totalPages: 0 })
  const [loading, setLoading] = useState(true)

  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(EMPTY_SUPPLIER)
  const [saving, setSaving] = useState(false)

  const loadSuppliers = useCallback(async () => {
    setLoading(true)
    try {
      const res = await adminFetch('/api/admin/fornecedores', {
        params: {
          busca,
          ativo: ativoFilter,
          page,
          size: 15,
        },
      })
      setPageData(res || { content: [], totalElements: 0, totalPages: 0 })
    } catch (err) {
      toast.error(err.message || 'Erro ao carregar fornecedores')
    } finally {
      setLoading(false)
    }
  }, [busca, ativoFilter, page])

  useEffect(() => {
    const t = setTimeout(loadSuppliers, 200)
    return () => clearTimeout(t)
  }, [loadSuppliers])

  const openCreateModal = () => {
    setEditingId(null)
    setForm(EMPTY_SUPPLIER)
    setModalOpen(true)
  }

  useEffect(() => {
    if (statusParam === 'ATIVOS' || statusParam === 'INATIVOS' || statusParam === 'TODOS') {
      setAtivoFilter(statusParamToAtivo(statusParam))
      setPage(0)
    }
  }, [statusParam])

  useEffect(() => {
    if (acaoParam === 'NOVO') {
      openCreateModal()
      const next = new URLSearchParams(searchParams)
      next.delete('acao')
      setSearchParams(next, { replace: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [acaoParam])

  const openEditModal = (sup) => {
    setEditingId(sup.id)
    setForm({
      razaoSocial: sup.razaoSocial || '',
      nomeFantasia: sup.nomeFantasia || '',
      cnpj: sup.cnpj ? formatDoc(sup.cnpj) : '',
      inscricaoEstadual: sup.inscricaoEstadual || '',
      contatoNome: sup.contatoNome || '',
      telefone: sup.telefone || '',
      whatsapp: sup.whatsapp || '',
      email: sup.email || '',
      site: sup.site || '',
      cidade: sup.cidade || '',
      estado: sup.estado || '',
      endereco: sup.endereco || '',
      prazoEntregaDias: sup.prazoEntregaDias != null ? String(sup.prazoEntregaDias) : '',
      condicaoPagamento: sup.condicaoPagamento || '',
      observacoes: sup.observacoes || '',
      ativo: Boolean(sup.ativo),
    })
    setModalOpen(true)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.razaoSocial.trim()) {
      toast.error('Informe a razão social do fornecedor.')
      return
    }
    setSaving(true)
    try {
      const payload = {
        razaoSocial: form.razaoSocial.trim(),
        nomeFantasia: form.nomeFantasia.trim() || null,
        cnpj: form.cnpj.trim() || null,
        inscricaoEstadual: form.inscricaoEstadual.trim() || null,
        contatoNome: form.contatoNome.trim() || null,
        telefone: form.telefone.trim() || null,
        whatsapp: form.whatsapp.trim() || null,
        email: form.email.trim() || null,
        site: form.site.trim() || null,
        cidade: form.cidade.trim() || null,
        estado: form.estado.trim() || null,
        endereco: form.endereco.trim() || null,
        prazoEntregaDias: form.prazoEntregaDias !== '' ? Number(form.prazoEntregaDias) : null,
        condicaoPagamento: form.condicaoPagamento.trim() || null,
        observacoes: form.observacoes.trim() || null,
        ativo: Boolean(form.ativo),
      }

      if (editingId) {
        await adminFetch(`/api/admin/fornecedores/${editingId}`, { method: 'PUT', body: payload })
        toast.success('Fornecedor atualizado com sucesso!')
      } else {
        await adminFetch('/api/admin/fornecedores', { method: 'POST', body: payload })
        toast.success('Fornecedor cadastrado com sucesso!')
      }
      setModalOpen(false)
      loadSuppliers()
    } catch (err) {
      toast.error(err.message || 'Erro ao salvar fornecedor')
    } finally {
      setSaving(false)
    }
  }

  const handleToggleStatus = async (sup) => {
    try {
      await adminFetch(`/api/admin/fornecedores/${sup.id}/status`, {
        method: 'PATCH',
        body: { ativo: !sup.ativo },
      })
      toast.success(sup.ativo ? 'Fornecedor desativado.' : 'Fornecedor ativado.')
      loadSuppliers()
    } catch (err) {
      toast.error(err.message || 'Erro ao alterar status')
    }
  }

  const handleDelete = async (sup) => {
    if (!window.confirm(`Deseja excluir o fornecedor "${sup.nomeExibicao || sup.razaoSocial}"?`)) return
    try {
      await adminFetch(`/api/admin/fornecedores/${sup.id}`, { method: 'DELETE' })
      toast.success('Fornecedor excluído.')
      loadSuppliers()
    } catch (err) {
      toast.error(err.message || 'Não foi possível excluir o fornecedor')
    }
  }

  return (
    <AdminLayout
      eyebrow="Compras & Reposição"
      title="Gestão de Fornecedores"
      subtitle="Cadastre distribuidoras, fabricantes e representantes para vincular diretamente aos produtos da loja."
      actions={
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <AdminExportButtons modulo="fornecedores" />
          <button type="button" className="btn btn-primary" onClick={openCreateModal}>
            <FaPlus /> Novo Fornecedor
          </button>
        </div>
      }
    >
      <div className="admin-toolbar panel">
        <input
          className="admin-search-input"
          placeholder="Buscar por razão social, nome fantasia, CNPJ, representante, cidade ou e-mail..."
          value={busca}
          onChange={(e) => {
            setBusca(e.target.value)
            setPage(0)
          }}
        />
        <select
          className="admin-select"
          value={ativoFilter}
          onChange={(e) => {
            const val = e.target.value
            setAtivoFilter(val)
            setPage(0)
            const next = new URLSearchParams(searchParams)
            next.set('status', val === 'true' ? 'ATIVOS' : val === 'false' ? 'INATIVOS' : 'TODOS')
            setSearchParams(next, { replace: true })
          }}
        >
          <option value="">Todos os status</option>
          <option value="true">Ativos</option>
          <option value="false">Inativos</option>
        </select>
      </div>

      <div className="admin-card panel">
        {loading ? (
          <div className="skeleton" style={{ height: 240 }} />
        ) : pageData.content.length === 0 ? (
          <p className="admin-subtext">Nenhum fornecedor cadastrado ainda. Clique em "Novo Fornecedor" para começar.</p>
        ) : (
          <>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Fornecedor</th>
                    <th>CNPJ / CPF</th>
                    <th>Contato</th>
                    <th>Condições / Prazo</th>
                    <th>Produtos</th>
                    <th>Status</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {pageData.content.map((sup) => (
                    <tr key={sup.id}>
                      <td>
                        <strong>{sup.nomeExibicao}</strong>
                        {sup.nomeFantasia && sup.razaoSocial !== sup.nomeFantasia && (
                          <span className="admin-subtext">{sup.razaoSocial}</span>
                        )}
                        {(sup.cidade || sup.estado) && (
                          <span className="admin-subtext mono">
                            {[sup.cidade, sup.estado].filter(Boolean).join('/')}
                          </span>
                        )}
                      </td>
                      <td className="mono" style={{ fontSize: '0.78rem' }}>
                        {formatDoc(sup.cnpj)}
                        {sup.inscricaoEstadual && (
                          <span className="admin-subtext">IE: {sup.inscricaoEstadual}</span>
                        )}
                      </td>
                      <td style={{ fontSize: '0.8rem' }}>
                        {sup.contatoNome && <strong style={{ display: 'block' }}>{sup.contatoNome}</strong>}
                        <span className="admin-subtext mono">
                          {sup.whatsapp ? (
                            <><FaWhatsapp style={{ color: '#4ade80' }} /> {sup.whatsapp}</>
                          ) : sup.telefone ? (
                            <><FaPhone /> {sup.telefone}</>
                          ) : (
                            '—'
                          )}
                        </span>
                        {sup.email && (
                          <span className="admin-subtext mono">
                            <FaEnvelope /> {sup.email}
                          </span>
                        )}
                      </td>
                      <td className="mono" style={{ fontSize: '0.76rem' }}>
                        {sup.condicaoPagamento || '—'}
                        {sup.prazoEntregaDias != null && (
                          <span className="admin-subtext">Entrega: {sup.prazoEntregaDias} dia(s)</span>
                        )}
                      </td>
                      <td className="mono">
                        <span className="admin-badge admin-badge-blue">
                          {sup.quantidadeProdutos} peça(s)
                        </span>
                      </td>
                      <td>
                        <span className={`admin-badge ${sup.ativo ? 'admin-badge-green' : 'admin-badge-red'}`}>
                          {sup.ativo ? 'Ativo' : 'Inativo'}
                        </span>
                      </td>
                      <td>
                        <div className="admin-row-actions">
                          {sup.site && (
                            <a
                              href={sup.site.startsWith('http') ? sup.site : `https://${sup.site}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="admin-icon-btn"
                              title="Abrir site do fornecedor"
                            >
                              <FaGlobe />
                            </a>
                          )}
                          <button
                            type="button"
                            className="admin-icon-btn"
                            onClick={() => openEditModal(sup)}
                            title="Editar fornecedor"
                          >
                            <FaEdit /> Editar
                          </button>
                          <button
                            type="button"
                            className="admin-icon-btn"
                            onClick={() => handleToggleStatus(sup)}
                            title={sup.ativo ? 'Desativar' : 'Ativar'}
                          >
                            {sup.ativo ? <FaToggleOn style={{ color: '#4ade80' }} /> : <FaToggleOff />}
                          </button>
                          <button
                            type="button"
                            className="admin-icon-btn"
                            style={{ color: '#f87171' }}
                            onClick={() => handleDelete(sup)}
                            title="Excluir fornecedor"
                          >
                            <FaTrash />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="admin-pagination">
              <span className="mono">
                Total: {pageData.totalElements} fornecedor(es) · Página {page + 1} de{' '}
                {Math.max(1, pageData.totalPages)}
              </span>
              <div className="admin-pagination-btns">
                <button
                  type="button"
                  className="admin-icon-btn"
                  disabled={page === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                >
                  Anterior
                </button>
                <button
                  type="button"
                  className="admin-icon-btn"
                  disabled={page + 1 >= pageData.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Próxima
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Modal Criar / Editar Fornecedor */}
      {modalOpen && (
        <div className="admin-modal-backdrop" onClick={() => !saving && setModalOpen(false)}>
          <div className="admin-modal admin-modal-lg panel" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h2>{editingId ? 'Editar Fornecedor' : 'Cadastrar Novo Fornecedor'}</h2>
              <button type="button" className="admin-modal-close" onClick={() => setModalOpen(false)}>
                <FaTimes />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="admin-form-grid">
                <div className="form-field">
                  <label htmlFor="f-razao">Razão Social *</label>
                  <input
                    id="f-razao"
                    required
                    value={form.razaoSocial}
                    onChange={(e) => setForm((p) => ({ ...p, razaoSocial: e.target.value }))}
                    placeholder="Ex: Distribuidora Autopeças Brasil Ltda"
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="f-fantasia">Nome Fantasia</label>
                  <input
                    id="f-fantasia"
                    value={form.nomeFantasia}
                    onChange={(e) => setForm((p) => ({ ...p, nomeFantasia: e.target.value }))}
                    placeholder="Ex: AutoBrasil Peças"
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="f-cnpj">CNPJ / CPF</label>
                  <input
                    id="f-cnpj"
                    className="mono"
                    value={form.cnpj}
                    onChange={(e) => setForm((p) => ({ ...p, cnpj: e.target.value }))}
                    placeholder="00.000.000/0001-00"
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="f-ie">Inscrição Estadual</label>
                  <input
                    id="f-ie"
                    className="mono"
                    value={form.inscricaoEstadual}
                    onChange={(e) => setForm((p) => ({ ...p, inscricaoEstadual: e.target.value }))}
                    placeholder="Opcional ou ISENTO"
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="f-contato">Representante / Contato</label>
                  <input
                    id="f-contato"
                    value={form.contatoNome}
                    onChange={(e) => setForm((p) => ({ ...p, contatoNome: e.target.value }))}
                    placeholder="Ex: Carlos Mendes"
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="f-email">E-mail Comercial</label>
                  <input
                    id="f-email"
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                    placeholder="vendas@fornecedor.com.br"
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="f-tel">Telefone</label>
                  <input
                    id="f-tel"
                    className="mono"
                    value={form.telefone}
                    onChange={(e) => setForm((p) => ({ ...p, telefone: e.target.value }))}
                    placeholder="(11) 3333-4444"
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="f-whats">WhatsApp</label>
                  <input
                    id="f-whats"
                    className="mono"
                    value={form.whatsapp}
                    onChange={(e) => setForm((p) => ({ ...p, whatsapp: e.target.value }))}
                    placeholder="(11) 99999-8888"
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="f-cidade">Cidade</label>
                  <input
                    id="f-cidade"
                    value={form.cidade}
                    onChange={(e) => setForm((p) => ({ ...p, cidade: e.target.value }))}
                    placeholder="Ex: São Paulo"
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="f-uf">Estado (UF)</label>
                  <select
                    id="f-uf"
                    value={form.estado}
                    onChange={(e) => setForm((p) => ({ ...p, estado: e.target.value }))}
                  >
                    <option value="">Selecione...</option>
                    {UFS.map((uf) => (
                      <option key={uf} value={uf}>{uf}</option>
                    ))}
                  </select>
                </div>

                <div className="form-field admin-form-full">
                  <label htmlFor="f-end">Endereço Completo</label>
                  <input
                    id="f-end"
                    value={form.endereco}
                    onChange={(e) => setForm((p) => ({ ...p, endereco: e.target.value }))}
                    placeholder="Rua, número, bairro, CEP..."
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="f-cond">Condição de Pagamento</label>
                  <input
                    id="f-cond"
                    value={form.condicaoPagamento}
                    onChange={(e) => setForm((p) => ({ ...p, condicaoPagamento: e.target.value }))}
                    placeholder="Ex: Boleto 28/56 dias · PIX 5% OFF"
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="f-prazo">Prazo Médio de Entrega (dias)</label>
                  <input
                    id="f-prazo"
                    type="number"
                    min="0"
                    className="mono"
                    value={form.prazoEntregaDias}
                    onChange={(e) => setForm((p) => ({ ...p, prazoEntregaDias: e.target.value }))}
                    placeholder="Ex: 3"
                  />
                </div>

                <div className="form-field admin-form-full">
                  <label htmlFor="f-site">Site / Portal de Pedidos</label>
                  <input
                    id="f-site"
                    value={form.site}
                    onChange={(e) => setForm((p) => ({ ...p, site: e.target.value }))}
                    placeholder="https://portal.fornecedor.com.br"
                  />
                </div>

                <div className="form-field admin-form-full">
                  <label htmlFor="f-obs">Observações</label>
                  <textarea
                    id="f-obs"
                    rows={3}
                    value={form.observacoes}
                    onChange={(e) => setForm((p) => ({ ...p, observacoes: e.target.value }))}
                    placeholder="Pedido mínimo, dias de entrega, política de garantia/troca..."
                  />
                </div>
              </div>

              <div className="admin-modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setModalOpen(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Salvando...' : editingId ? 'Salvar Alterações' : 'Cadastrar Fornecedor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
