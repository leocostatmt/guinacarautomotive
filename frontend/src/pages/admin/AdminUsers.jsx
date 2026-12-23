import { useState, useEffect, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  FaPlus,
  FaEdit,
  FaTimes,
  FaToggleOn,
  FaToggleOff,
  FaTrash,
  FaExclamationTriangle,
  FaWrench,
  FaBuilding,
  FaUser,
} from 'react-icons/fa'
import AdminLayout from '../../components/AdminLayout'
import AdminExportButtons from '../../components/AdminExportButtons'
import UserAvatar from '../../components/UserAvatar'
import { useAuth } from '../../context/AuthContext'
import { adminFetch } from '../../services/adminApi'

function formatCpf(cpf = '') {
  const d = String(cpf || '').replace(/\D/g, '').slice(0, 11)
  if (d.length !== 11) return cpf || ''
  return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')
}

function formatCnpj(cnpj = '') {
  const d = String(cnpj || '').replace(/\D/g, '').slice(0, 14)
  if (d.length !== 14) return cnpj || ''
  return d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5')
}

function maskCpfInput(val = '') {
  const d = String(val || '').replace(/\D/g, '').slice(0, 11)
  if (d.length <= 3) return d
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`
}

function maskCnpjInput(val = '') {
  const d = String(val || '').replace(/\D/g, '').slice(0, 14)
  if (d.length <= 2) return d
  if (d.length <= 5) return `${d.slice(0, 2)}.${d.slice(2)}`
  if (d.length <= 8) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5)}`
  if (d.length <= 12) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8)}`
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`
}

function formatPhone(phone = '') {
  const d = String(phone || '').replace(/\D/g, '')
  if (d.length === 11) return d.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3')
  if (d.length === 10) return d.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3')
  return phone || ''
}

function maskPhoneInput(val = '') {
  const d = String(val || '').replace(/\D/g, '').slice(0, 11)
  if (d.length === 0) return ''
  if (d.length <= 2) return `(${d}`
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
}

const ROLE_META = {
  ADMIN: { label: 'ADMIN · Dono', cls: 'admin-badge-red' },
  FUNCIONARIO: { label: 'Funcionário', cls: 'admin-badge-blue' },
  USER: { label: 'Cliente', cls: 'admin-badge-gray' },
}

function statusParamToAtivo(statusParam) {
  if (statusParam === 'ATIVOS') return 'true'
  if (statusParam === 'INATIVOS') return 'false'
  return ''
}

export default function AdminUsers({ mode = 'CLIENTES' }) {
  const { user: currentUser } = useAuth()
  const isCurrentAdmin = currentUser?.role === 'ADMIN'
  const isStaff = mode === 'FUNCIONARIOS'
  const [searchParams, setSearchParams] = useSearchParams()
  const statusParam = (searchParams.get('status') || '').toUpperCase()
  const acaoParam = (searchParams.get('acao') || '').toUpperCase()

  const [busca, setBusca] = useState('')
  const [ativoFilter, setAtivoFilter] = useState(() => statusParamToAtivo(statusParam))
  const [page, setPage] = useState(0)
  const [pageData, setPageData] = useState({ content: [], totalElements: 0, totalPages: 0 })
  const [loading, setLoading] = useState(true)

  const [modalOpen, setModalOpen] = useState(false)
  const [editingUser, setEditingUser] = useState(null)
  const [saving, setSaving] = useState(false)
  const [deletingUser, setDeletingUser] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const [form, setForm] = useState({
    tipoPessoa: 'PF',
    nome: '',
    razaoSocial: '',
    inscricaoEstadual: '',
    email: '',
    cpf: '',
    cnpj: '',
    telefone: '',
    senha: '',
    role: isStaff ? 'FUNCIONARIO' : 'USER',
    cargo: '',
    departamento: '',
    ativo: true,
    mecanico: false,
    comissaoMecanicoPct: '0',
  })

  const loadUsers = useCallback(async () => {
    setLoading(true)
    try {
      const res = await adminFetch('/api/admin/usuarios', {
        params: {
          tipo: mode,
          busca,
          ativo: ativoFilter,
          page,
          size: 15,
        },
      })
      setPageData(res || { content: [], totalElements: 0, totalPages: 0 })
    } catch (err) {
      toast.error(err.message || 'Erro ao carregar usuários')
    } finally {
      setLoading(false)
    }
  }, [mode, busca, ativoFilter, page])

  useEffect(() => {
    setPage(0)
  }, [mode])

  useEffect(() => {
    const t = setTimeout(loadUsers, 220)
    return () => clearTimeout(t)
  }, [loadUsers])

  const openCreateModal = (initialTipoPessoa = 'PF') => {
    setEditingUser(null)
    setForm({
      tipoPessoa: isStaff ? 'PF' : initialTipoPessoa,
      nome: '',
      razaoSocial: '',
      inscricaoEstadual: '',
      email: '',
      cpf: '',
      cnpj: '',
      telefone: '',
      senha: '',
      role: isStaff ? 'FUNCIONARIO' : 'USER',
      cargo: isStaff ? 'Vendedor' : '',
      departamento: isStaff ? 'Vendas' : '',
      ativo: true,
      mecanico: false,
      comissaoMecanicoPct: '0',
    })
    setModalOpen(true)
  }

  useEffect(() => {
    if (statusParam === 'ATIVOS' || statusParam === 'INATIVOS' || statusParam === 'TODOS') {
      setAtivoFilter(statusParamToAtivo(statusParam))
      setPage(0)
    } else if (!statusParam) {
      setAtivoFilter('')
    }
  }, [statusParam, mode])

  useEffect(() => {
    if (acaoParam === 'NOVO' || acaoParam === 'NOVO_PJ') {
      openCreateModal(acaoParam === 'NOVO_PJ' ? 'PJ' : 'PF')
      const next = new URLSearchParams(searchParams)
      next.delete('acao')
      setSearchParams(next, { replace: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [acaoParam, mode])

  const openEditModal = (u) => {
    const isPj = u.tipoPessoa === 'PJ' || Boolean(u.cnpj)
    setEditingUser(u)
    setForm({
      tipoPessoa: isPj ? 'PJ' : 'PF',
      nome: u.nome || '',
      razaoSocial: u.razaoSocial || '',
      inscricaoEstadual: u.inscricaoEstadual || '',
      email: u.email || '',
      cpf: u.cpf ? formatCpf(u.cpf) : '',
      cnpj: u.cnpj ? formatCnpj(u.cnpj) : '',
      telefone: u.telefone ? formatPhone(u.telefone) : '',
      senha: '',
      role: u.role || 'USER',
      cargo: u.cargo || '',
      departamento: u.departamento || '',
      ativo: Boolean(u.ativo),
      mecanico: Boolean(u.mecanico),
      comissaoMecanicoPct: u.comissaoMecanicoPct != null ? String(u.comissaoMecanicoPct) : '0',
    })
    setModalOpen(true)
  }

  const isFormEquipe = isStaff || form.role !== 'USER'
  const isFormPj = !isFormEquipe && form.tipoPessoa === 'PJ'

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const payloadComum = {
        nome: form.nome.trim(),
        email: form.email.trim() || null,
        telefone: form.telefone.trim() || null,
        role: form.role,
        tipoPessoa: isFormEquipe ? 'PF' : form.tipoPessoa,
        cpf: isFormPj ? null : form.cpf.trim() || '',
        cnpj: isFormPj ? form.cnpj.trim() : null,
        razaoSocial: isFormPj ? form.razaoSocial.trim() || null : null,
        inscricaoEstadual: isFormPj ? form.inscricaoEstadual.trim() || null : null,
        cargo: form.cargo,
        departamento: form.departamento,
        ativo: form.ativo,
        mecanico: isFormEquipe ? Boolean(form.mecanico) : false,
        comissaoMecanicoPct: isFormEquipe && form.mecanico ? Number(form.comissaoMecanicoPct || 0) : 0,
      }

      if (editingUser) {
        await adminFetch(`/api/admin/usuarios/${editingUser.id}`, {
          method: 'PUT',
          body: {
            ...payloadComum,
            novaSenha: form.senha.trim() || null,
          },
        })
        toast.success(`${isStaff ? 'Funcionário' : 'Cliente'} atualizado com sucesso!`)
      } else {
        await adminFetch('/api/admin/usuarios', {
          method: 'POST',
          body: {
            ...payloadComum,
            senha: form.senha.trim() || null,
          },
        })
        toast.success(`${isStaff ? 'Funcionário' : 'Cliente'} cadastrado com sucesso!`)
      }
      setModalOpen(false)
      loadUsers()
    } catch (err) {
      toast.error(err.message || 'Erro ao salvar cadastro')
    } finally {
      setSaving(false)
    }
  }

  const handleToggleStatus = async (u) => {
    try {
      await adminFetch(`/api/admin/usuarios/${u.id}/status`, {
        method: 'PATCH',
        body: { ativo: !u.ativo },
      })
      toast.success(u.ativo ? 'Acesso bloqueado.' : 'Acesso reativado.')
      loadUsers()
    } catch (err) {
      toast.error(err.message || 'Não foi possível alterar o status')
    }
  }

  const handleConfirmDelete = async () => {
    if (!deletingUser) return
    setDeleting(true)
    try {
      await adminFetch(`/api/admin/usuarios/${deletingUser.id}`, {
        method: 'DELETE',
      })
      toast.success(`Cadastro "${deletingUser.nome}" excluído com sucesso.`)
      setDeletingUser(null)
      loadUsers()
    } catch (err) {
      toast.error(err.message || 'Não foi possível excluir o cadastro')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <AdminLayout
      eyebrow={isStaff ? 'Equipe & Permissões' : 'Base de Clientes PF & PJ'}
      title={isStaff ? 'Gestão de Funcionários' : 'Gestão de Clientes'}
      subtitle={
        isStaff
          ? 'Cadastre colaboradores, defina cargos, departamentos e controle níveis de acesso (Funcionário / Admin).'
          : 'Cadastre clientes Pessoa Física (CPF) e Empresas / Frotas (CNPJ). E-mail e CPF são opcionais para atendimento presencial.'
      }
      actions={
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          {isCurrentAdmin && <AdminExportButtons modulo={isStaff ? 'funcionarios' : 'clientes'} />}
          {!isStaff && (
            <button
              type="button"
              className="btn btn-outline"
              style={{ borderColor: 'rgba(245, 158, 11, 0.5)', color: '#fde68a' }}
              onClick={() => openCreateModal('PJ')}
            >
              <FaBuilding /> + Cliente CNPJ (Empresa)
            </button>
          )}
          <button type="button" className="btn btn-primary" onClick={() => openCreateModal('PF')}>
            <FaPlus /> {isStaff ? 'Novo Funcionário' : 'Novo Cliente (PF)'}
          </button>
        </div>
      }
    >
      <div className="admin-toolbar panel">
        <input
          className="admin-search-input"
          placeholder={
            isStaff
              ? 'Buscar por nome, e-mail, CPF ou cargo...'
              : 'Buscar cliente por nome, razão social, CPF, CNPJ, telefone ou e-mail...'
          }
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
          <option value="">Todos status</option>
          <option value="true">Ativos</option>
          <option value="false">Inativos / Bloqueados</option>
        </select>
      </div>

      <div className="admin-card panel">
        {loading ? (
          <div className="skeleton" style={{ height: 240 }} />
        ) : pageData.content.length === 0 ? (
          <p className="admin-subtext">
            Nenhum {isStaff ? 'funcionário' : 'cliente'} encontrado.
          </p>
        ) : (
          <>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>{isStaff ? 'Nome / E-mail' : 'Cliente / Empresa'}</th>
                    <th>{isStaff ? 'CPF / Telefone' : 'CPF ou CNPJ / Telefone'}</th>
                    {isStaff && <th>Cargo / Depto</th>}
                    <th>Perfil</th>
                    <th>Status</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {pageData.content.map((u) => {
                    const roleMeta = ROLE_META[u.role] || ROLE_META.USER
                    const isPj = u.tipoPessoa === 'PJ' || Boolean(u.cnpj)
                    return (
                      <tr key={u.id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <UserAvatar
                              name={u.nome}
                              photoUrl={u.fotoPerfilUrl}
                              size="sm"
                              accent={u.mecanico ? 'amber' : u.role === 'ADMIN' ? 'red' : 'blue'}
                            />
                            <div style={{ minWidth: 0 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                <strong>{u.nome}</strong>
                                {isPj && (
                                  <span
                                    className="admin-badge admin-badge-amber"
                                    style={{ fontSize: '0.66rem', padding: '2px 7px' }}
                                  >
                                    CNPJ
                                  </span>
                                )}
                              </div>
                              {isPj && u.razaoSocial && (
                                <span className="admin-subtext" style={{ color: '#cbd5e1' }}>
                                  Razão Social: {u.razaoSocial}
                                </span>
                              )}
                              <span className="admin-subtext" style={!u.email ? { opacity: 0.55 } : undefined}>
                                {u.email || 'Sem e-mail informado'}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="mono" style={!u.cnpj && !u.cpf ? { opacity: 0.55 } : undefined}>
                            {isPj && u.cnpj
                              ? formatCnpj(u.cnpj)
                              : u.cpf
                                ? formatCpf(u.cpf)
                                : 'Sem CPF/CNPJ'}
                          </span>
                          {isPj && u.inscricaoEstadual && (
                            <span className="admin-subtext mono">IE: {u.inscricaoEstadual}</span>
                          )}
                          <span className="admin-subtext mono" style={!u.telefone ? { opacity: 0.55 } : undefined}>
                            {u.telefone ? formatPhone(u.telefone) : 'Sem telefone'}
                          </span>
                        </td>
                        {isStaff && (
                          <td>
                            <strong>{u.cargo || '—'}</strong>
                            <span className="admin-subtext">{u.departamento || '—'}</span>
                            {u.mecanico && (
                              <span
                                className="admin-badge admin-badge-amber"
                                style={{ marginTop: 4, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                              >
                                <FaWrench size={10} /> Mecânico
                                {Number(u.comissaoMecanicoPct || 0) > 0 ? ` · ${Number(u.comissaoMecanicoPct)}% MO` : ''}
                              </span>
                            )}
                          </td>
                        )}
                        <td>
                          <span className={`admin-badge ${roleMeta.cls}`}>
                            {u.role === 'USER' ? (isPj ? 'Cliente PJ' : 'Cliente PF') : roleMeta.label}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`admin-badge ${u.ativo ? 'admin-badge-green' : 'admin-badge-red'}`}
                          >
                            {u.ativo ? 'Ativo' : 'Bloqueado'}
                          </span>
                        </td>
                        <td>
                          <div className="admin-row-actions">
                            <button
                              type="button"
                              className="admin-icon-btn"
                              onClick={() => openEditModal(u)}
                            >
                              <FaEdit /> Editar
                            </button>
                            {isCurrentAdmin && u.role !== 'ADMIN' && currentUser?.id !== u.id && (
                              <>
                                <button
                                  type="button"
                                  className="admin-icon-btn"
                                  onClick={() => handleToggleStatus(u)}
                                  title={u.ativo ? 'Bloquear acesso' : 'Reativar acesso'}
                                >
                                  {u.ativo ? <FaToggleOn /> : <FaToggleOff />}
                                </button>
                                <button
                                  type="button"
                                  className="admin-icon-btn"
                                  onClick={() => setDeletingUser(u)}
                                  title="Excluir cadastro"
                                >
                                  <FaTrash />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <div className="admin-pagination">
              <span className="mono">
                Total: {pageData.totalElements} registro(s) · Página {page + 1} de{' '}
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

      {/* Modal Criar / Editar Cliente ou Funcionário */}
      {modalOpen && (
        <div className="admin-modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="admin-modal panel" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h2>
                {editingUser
                  ? `Editar ${isStaff ? 'Funcionário' : isFormPj ? 'Cliente Empresa (CNPJ)' : 'Cliente'}`
                  : `Cadastrar ${isStaff ? 'Funcionário' : isFormPj ? 'Cliente Empresa (CNPJ)' : 'Cliente'}`}
              </h2>
              <button type="button" className="admin-modal-close" onClick={() => setModalOpen(false)}>
                <FaTimes />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              {/* Seletor PF / PJ quando estiver cadastrando ou editando Cliente */}
              {!isFormEquipe && (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: 10,
                    marginBottom: 18,
                  }}
                >
                  <button
                    type="button"
                    className="admin-icon-btn"
                    style={{
                      justifyContent: 'center',
                      padding: '11px 14px',
                      fontWeight: 700,
                      borderColor: !isFormPj ? 'var(--red)' : 'var(--line)',
                      background: !isFormPj ? 'rgba(224, 18, 42, 0.16)' : 'var(--surface-2)',
                      color: !isFormPj ? '#fff' : 'var(--gray)',
                    }}
                    onClick={() => setForm((p) => ({ ...p, tipoPessoa: 'PF' }))}
                  >
                    <FaUser /> Pessoa Física (CPF)
                  </button>
                  <button
                    type="button"
                    className="admin-icon-btn"
                    style={{
                      justifyContent: 'center',
                      padding: '11px 14px',
                      fontWeight: 700,
                      borderColor: isFormPj ? '#f59e0b' : 'var(--line)',
                      background: isFormPj ? 'rgba(245, 158, 11, 0.16)' : 'var(--surface-2)',
                      color: isFormPj ? '#fde68a' : 'var(--gray)',
                    }}
                    onClick={() => setForm((p) => ({ ...p, tipoPessoa: 'PJ' }))}
                  >
                    <FaBuilding /> Pessoa Jurídica (CNPJ)
                  </button>
                </div>
              )}

              <div className="admin-form-grid">
                <div className={isFormPj ? 'form-field' : 'form-field admin-form-full'}>
                  <label htmlFor="u-nome">
                    {isFormPj ? 'Nome Fantasia / Responsável *' : 'Nome Completo *'}
                  </label>
                  <input
                    id="u-nome"
                    placeholder={isFormPj ? 'Ex: Transportadora Rápida / Sr. Marcos' : 'Ex: José da Silva'}
                    value={form.nome}
                    onChange={(e) => setForm((p) => ({ ...p, nome: e.target.value }))}
                    required
                  />
                </div>

                {isFormPj && (
                  <div className="form-field">
                    <label htmlFor="u-razao">Razão Social (opcional)</label>
                    <input
                      id="u-razao"
                      placeholder="Ex: Transportadora Rápida Barueri LTDA"
                      value={form.razaoSocial}
                      onChange={(e) => setForm((p) => ({ ...p, razaoSocial: e.target.value }))}
                    />
                  </div>
                )}

                {isFormPj ? (
                  <>
                    <div className="form-field">
                      <label htmlFor="u-cnpj">CNPJ *</label>
                      <input
                        id="u-cnpj"
                        className="mono"
                        value={form.cnpj}
                        onChange={(e) => setForm((p) => ({ ...p, cnpj: maskCnpjInput(e.target.value) }))}
                        placeholder="00.000.000/0000-00"
                        required
                      />
                    </div>
                    <div className="form-field">
                      <label htmlFor="u-ie">Inscrição Estadual (opcional)</label>
                      <input
                        id="u-ie"
                        className="mono"
                        value={form.inscricaoEstadual}
                        onChange={(e) => setForm((p) => ({ ...p, inscricaoEstadual: e.target.value }))}
                        placeholder="Ex: 123.456.789.110 ou ISENTO"
                      />
                    </div>
                  </>
                ) : (
                  <div className="form-field">
                    <label htmlFor="u-cpf">
                      {isFormEquipe ? 'CPF *' : 'CPF (opcional — só preencha se informado)'}
                    </label>
                    <input
                      id="u-cpf"
                      className="mono"
                      value={form.cpf}
                      onChange={(e) => setForm((p) => ({ ...p, cpf: maskCpfInput(e.target.value) }))}
                      placeholder={isFormEquipe ? '000.000.000-00' : '000.000.000-00 (opcional)'}
                      required={isFormEquipe && !editingUser}
                    />
                  </div>
                )}

                <div className="form-field">
                  <label htmlFor="u-telefone">
                    {isFormEquipe ? 'Telefone *' : 'WhatsApp / Telefone (opcional)'}
                  </label>
                  <input
                    id="u-telefone"
                    value={form.telefone}
                    onChange={(e) => setForm((p) => ({ ...p, telefone: maskPhoneInput(e.target.value) }))}
                    placeholder="(11) 90000-0000"
                    required={isFormEquipe}
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="u-email">
                    {isFormEquipe ? 'E-mail de Login *' : 'E-mail (opcional)'}
                  </label>
                  <input
                    id="u-email"
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                    placeholder={isFormEquipe ? 'nome@guinacar.com.br' : 'Deixe em branco se não informou'}
                    required={isFormEquipe}
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="u-role">Nível de Acesso *</label>
                  <select
                    id="u-role"
                    value={form.role}
                    onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}
                  >
                    <option value="USER">Cliente (USER)</option>
                    <option value="FUNCIONARIO">Funcionário (PDV, Oficina, Pedidos e Produtos)</option>
                    <option value="ADMIN">Administrador / Dono (Acesso Total)</option>
                  </select>
                </div>

                {isFormEquipe && (
                  <>
                    <div className="form-field">
                      <label htmlFor="u-cargo">Cargo</label>
                      <input
                        id="u-cargo"
                        value={form.cargo}
                        onChange={(e) => setForm((p) => ({ ...p, cargo: e.target.value }))}
                        placeholder="Ex: Vendedor, Logística, Gerente"
                      />
                    </div>
                    <div className="form-field">
                      <label htmlFor="u-depto">Departamento</label>
                      <input
                        id="u-depto"
                        value={form.departamento}
                        onChange={(e) => setForm((p) => ({ ...p, departamento: e.target.value }))}
                        placeholder="Ex: Vendas, Oficina, Estoque"
                      />
                    </div>
                    <div
                      className="form-field admin-form-full"
                      style={{
                        padding: '12px 14px',
                        borderRadius: 8,
                        background: 'rgba(245, 158, 11, 0.08)',
                        border: '1px solid rgba(245, 158, 11, 0.3)',
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                      }}
                    >
                      <label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 8, cursor: 'pointer', color: '#fef3c7', textTransform: 'none', margin: 0 }}>
                        <input
                          type="checkbox"
                          checked={Boolean(form.mecanico)}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              mecanico: e.target.checked,
                              cargo: e.target.checked && !p.cargo ? 'Mecânico' : p.cargo,
                              departamento: e.target.checked && !p.departamento ? 'Oficina Mecânica' : p.departamento,
                            }))
                          }
                          style={{ accentColor: '#f59e0b', width: 16, height: 16 }}
                        />
                        <FaWrench style={{ color: '#f59e0b' }} /> Atua como Mecânico no Centro Automotivo
                      </label>
                      {form.mecanico && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <label htmlFor="u-comissao" style={{ margin: 0, fontSize: '0.76rem', color: '#fde68a' }}>
                            Comissão s/ Mão de Obra (%):
                          </label>
                          <input
                            id="u-comissao"
                            type="number"
                            min="0"
                            max="100"
                            step="0.5"
                            className="mono"
                            style={{ width: 92 }}
                            value={form.comissaoMecanicoPct}
                            onChange={(e) => setForm((p) => ({ ...p, comissaoMecanicoPct: e.target.value }))}
                          />
                        </div>
                      )}
                    </div>
                  </>
                )}

                {isFormEquipe ? (
                  <div className="form-field admin-form-full">
                    <label htmlFor="u-senha">
                      {editingUser ? 'Nova Senha (deixe em branco para manter a atual)' : 'Senha Inicial *'}
                    </label>
                    <input
                      id="u-senha"
                      type="password"
                      value={form.senha}
                      onChange={(e) => setForm((p) => ({ ...p, senha: e.target.value }))}
                      placeholder="Mínimo 8 caracteres, maiúscula, minúscula e número"
                      required={!editingUser}
                    />
                  </div>
                ) : (
                  <div className="form-field admin-form-full">
                    <label htmlFor="u-senha">
                      Senha da Loja Online (opcional — clientes da loja física/oficina não precisam de senha)
                    </label>
                    <input
                      id="u-senha"
                      type="password"
                      value={form.senha}
                      onChange={(e) => setForm((p) => ({ ...p, senha: e.target.value }))}
                      placeholder="Deixe em branco para clientes presenciais"
                    />
                  </div>
                )}

                {editingUser?.role !== 'ADMIN' && (
                  <div className="form-field admin-form-full">
                    <label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 8, cursor: 'pointer', color: 'var(--white)', textTransform: 'none' }}>
                      <input
                        type="checkbox"
                        checked={form.ativo}
                        onChange={(e) => setForm((p) => ({ ...p, ativo: e.target.checked }))}
                        style={{ accentColor: 'var(--red)', width: 16, height: 16 }}
                      />
                      Cadastro ativo
                    </label>
                  </div>
                )}
              </div>

              <div className="admin-modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setModalOpen(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Salvando...' : editingUser ? 'Salvar Alterações' : 'Cadastrar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Confirmação de Exclusão */}
      {deletingUser && (
        <div className="admin-modal-backdrop" onClick={() => !deleting && setDeletingUser(null)}>
          <div className="admin-modal panel" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h2 style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <FaExclamationTriangle style={{ color: 'var(--red)' }} /> Excluir Cadastro
              </h2>
              <button
                type="button"
                className="admin-modal-close"
                disabled={deleting}
                onClick={() => setDeletingUser(null)}
              >
                <FaTimes />
              </button>
            </div>
            <p style={{ color: 'var(--gray)', margin: '0 0 12px', lineHeight: 1.5 }}>
              Tem certeza que deseja excluir permanentemente{' '}
              <strong style={{ color: 'var(--white)' }}>{deletingUser.nome}</strong>
              {deletingUser.email || deletingUser.cnpj || deletingUser.cpf ? (
                <>
                  {' '}
                  (
                  <span className="mono">
                    {deletingUser.email ||
                      (deletingUser.cnpj ? formatCnpj(deletingUser.cnpj) : formatCpf(deletingUser.cpf))}
                  </span>
                  )
                </>
              ) : null}
              ?
            </p>
            <p style={{ color: '#fca5a5', fontSize: '0.82rem', margin: 0, lineHeight: 1.5 }}>
              Esta ação não pode ser desfeita e removerá também endereços, favoritos, carrinho e
              pedidos vinculados a este cadastro.
            </p>
            <div className="admin-modal-footer">
              <button
                type="button"
                className="btn btn-outline"
                disabled={deleting}
                onClick={() => setDeletingUser(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={deleting}
                onClick={handleConfirmDelete}
              >
                <FaTrash /> {deleting ? 'Excluindo...' : 'Sim, excluir cadastro'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
