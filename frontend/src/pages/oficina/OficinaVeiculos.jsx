import { useState, useEffect, useCallback } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  FaCar,
  FaPlus,
  FaEdit,
  FaHistory,
  FaTimes,
  FaUpload,
  FaClipboardCheck,
} from 'react-icons/fa'
import AdminLayout from '../../components/AdminLayout'
import CarThumbnail from '../../components/CarThumbnail'
import { adminFetch, adminUpload } from '../../services/adminApi'
import { formatCurrency } from '../../utils/formatCurrency'
import {
  CAR_COLORS,
  CARROCERIAS,
  OS_STATUS_META,
  formatPlaca,
  inferirCarroceria,
  fmtDateTime,
  formatDocCliente,
  maskDocInput,
} from '../../utils/oficinaUtils'

const EMPTY_FORM = {
  clienteId: '',
  placa: '',
  montadora: '',
  modelo: '',
  modeloVeiculoId: null,
  carroceria: 'HATCH',
  cor: 'PRATA',
  anoFabricacao: new Date().getFullYear(),
  anoModelo: new Date().getFullYear(),
  motorizacao: '',
  combustivel: 'FLEX',
  kmAtual: '',
  chassi: '',
  fotoUrl: '',
  observacoes: '',
  ativo: true,
}

export default function OficinaVeiculos() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const acaoParam = (searchParams.get('acao') || '').toUpperCase()

  const [veiculos, setVeiculos] = useState([])
  const [busca, setBusca] = useState('')
  const [loading, setLoading] = useState(true)

  const [montadoras, setMontadoras] = useState([])
  const [clientes, setClientes] = useState([])
  const [clienteBusca, setClienteBusca] = useState('')
  const [quickClientOpen, setQuickClientOpen] = useState(false)
  const [quickClient, setQuickClient] = useState({
    tipoPessoa: 'PF',
    nome: '',
    razaoSocial: '',
    telefone: '',
    cpf: '',
    cnpj: '',
  })
  const [savingQuickClient, setSavingQuickClient] = useState(false)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [uploadingPhoto, setUploadingPhoto] = useState(false)

  const [histVehicle, setHistVehicle] = useState(null)
  const [histOrders, setHistOrders] = useState([])
  const [loadingHist, setLoadingHist] = useState(false)

  const loadVeiculos = useCallback(async () => {
    setLoading(true)
    try {
      const list = await adminFetch('/api/admin/oficina/veiculos', {
        params: { busca },
      })
      setVeiculos(Array.isArray(list) ? list : [])
    } catch (err) {
      toast.error(err.message || 'Erro ao carregar veículos')
    } finally {
      setLoading(false)
    }
  }, [busca])

  useEffect(() => {
    const t = setTimeout(loadVeiculos, 220)
    return () => clearTimeout(t)
  }, [loadVeiculos])

  useEffect(() => {
    adminFetch('/api/veiculos/montadoras')
      .then((res) => setMontadoras(Array.isArray(res) ? res : []))
      .catch(() => {})
  }, [])

  const loadClientes = useCallback(async (q = '') => {
    try {
      const list = await adminFetch('/api/pdv/clientes/buscar', { params: { q } })
      setClientes(Array.isArray(list) ? list : [])
    } catch {
      setClientes([])
    }
  }, [])

  useEffect(() => {
    if (!modalOpen) return
    const t = setTimeout(() => loadClientes(clienteBusca), 200)
    return () => clearTimeout(t)
  }, [modalOpen, clienteBusca, loadClientes])

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setClienteBusca('')
    setModalOpen(true)
  }

  useEffect(() => {
    if (acaoParam === 'NOVO') {
      openCreate()
      const next = new URLSearchParams(searchParams)
      next.delete('acao')
      setSearchParams(next, { replace: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [acaoParam])

  const openEdit = (v) => {
    setEditing(v)
    setForm({
      clienteId: String(v.clienteId || ''),
      placa: formatPlaca(v.placa),
      montadora: v.montadora || '',
      modelo: v.modelo || '',
      modeloVeiculoId: v.modeloVeiculoId || null,
      carroceria: v.carroceria || inferirCarroceria(v.modelo),
      cor: v.cor || 'PRATA',
      anoFabricacao: v.anoFabricacao || '',
      anoModelo: v.anoModelo || '',
      motorizacao: v.motorizacao || '',
      combustivel: v.combustivel || 'FLEX',
      kmAtual: v.kmAtual ?? '',
      chassi: v.chassi || '',
      fotoUrl: v.fotoUrl || '',
      observacoes: v.observacoes || '',
      ativo: Boolean(v.ativo),
    })
    setClienteBusca(v.clienteNome || '')
    setModalOpen(true)
  }

  const openHistorico = async (v) => {
    setHistVehicle(v)
    setLoadingHist(true)
    try {
      const list = await adminFetch(`/api/admin/oficina/veiculos/${v.id}/ordens`)
      setHistOrders(Array.isArray(list) ? list : [])
    } catch (err) {
      toast.error(err.message || 'Erro ao carregar histórico do veículo')
      setHistOrders([])
    } finally {
      setLoadingHist(false)
    }
  }

  const handleUploadFoto = async (e) => {
    const files = e.target.files
    if (!files || files.length === 0) return
    setUploadingPhoto(true)
    try {
      const res = await adminUpload('/api/admin/uploads/oficina', files)
      if (res?.url) {
        setForm((p) => ({ ...p, fotoUrl: res.url }))
        toast.success('Foto do veículo enviada!')
      }
    } catch (err) {
      toast.error(err.message || 'Falha ao enviar foto')
    } finally {
      setUploadingPhoto(false)
      e.target.value = ''
    }
  }

  const handleSaveQuickClient = async () => {
    if (!quickClient.nome.trim()) {
      toast.error('Informe o nome do cliente.')
      return
    }
    const isPj = quickClient.tipoPessoa === 'PJ'
    if (isPj && !quickClient.cnpj.trim()) {
      toast.error('Informe o CNPJ da empresa.')
      return
    }
    setSavingQuickClient(true)
    try {
      const created = await adminFetch('/api/admin/oficina/clientes/rapido', {
        method: 'POST',
        body: {
          nome: quickClient.nome.trim(),
          telefone: quickClient.telefone.trim() || null,
          tipoPessoa: quickClient.tipoPessoa,
          cpf: isPj ? null : quickClient.cpf.trim() || null,
          cnpj: isPj ? quickClient.cnpj.trim() : null,
          razaoSocial: isPj ? quickClient.razaoSocial.trim() || null : null,
        },
      })
      toast.success(created.jaExistia ? `Cliente "${created.nome}" localizado e selecionado!` : `Cliente "${created.nome}" cadastrado na hora!`)
      await loadClientes(created.nome)
      setForm((p) => ({ ...p, clienteId: String(created.id) }))
      setClienteBusca(created.nome)
      setQuickClient({ tipoPessoa: 'PF', nome: '', razaoSocial: '', telefone: '', cpf: '', cnpj: '' })
      setQuickClientOpen(false)
    } catch (err) {
      toast.error(err.message || 'Erro ao cadastrar cliente')
    } finally {
      setSavingQuickClient(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.clienteId) {
      toast.error('Selecione o cliente proprietário do veículo.')
      return
    }
    setSaving(true)
    try {
      const payload = {
        clienteId: Number(form.clienteId),
        placa: form.placa,
        montadora: form.montadora,
        modelo: form.modelo,
        modeloVeiculoId: form.modeloVeiculoId,
        carroceria: form.carroceria,
        cor: form.cor,
        anoFabricacao: form.anoFabricacao ? Number(form.anoFabricacao) : null,
        anoModelo: form.anoModelo ? Number(form.anoModelo) : null,
        motorizacao: form.motorizacao,
        combustivel: form.combustivel,
        kmAtual: form.kmAtual !== '' ? Number(form.kmAtual) : 0,
        chassi: form.chassi,
        fotoUrl: form.fotoUrl || null,
        observacoes: form.observacoes,
        ativo: form.ativo,
      }
      if (editing) {
        await adminFetch(`/api/admin/oficina/veiculos/${editing.id}`, {
          method: 'PUT',
          body: payload,
        })
        toast.success('Veículo atualizado!')
      } else {
        await adminFetch('/api/admin/oficina/veiculos', {
          method: 'POST',
          body: payload,
        })
        toast.success('Veículo cadastrado na garagem!')
      }
      setModalOpen(false)
      loadVeiculos()
    } catch (err) {
      toast.error(err.message || 'Erro ao salvar veículo')
    } finally {
      setSaving(false)
    }
  }

  const selectedMontadoraObj = montadoras.find(
    (m) => m.name.toLowerCase() === String(form.montadora || '').toLowerCase()
  )
  const modelosDisponiveis = selectedMontadoraObj?.modelos || []

  return (
    <AdminLayout
      eyebrow="Centro Automotivo · Garagem"
      title="Veículos dos Clientes"
      subtitle="Cadastre os carros dos clientes e veja o histórico de serviços de cada um."
      actions={
        <button type="button" className="btn btn-primary" onClick={openCreate}>
          <FaPlus /> Cadastrar Veículo
        </button>
      }
    >
      <div className="admin-toolbar panel">
        <input
          className="admin-search-input"
          placeholder="Buscar por placa, modelo, montadora, cor ou nome/CPF do cliente..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--gray)', padding: '0 8px' }}>
          {veiculos.length} veículo(s)
        </span>
      </div>

      {loading ? (
        <div className="skeleton" style={{ height: 280 }} />
      ) : veiculos.length === 0 ? (
        <div className="admin-card panel" style={{ textAlign: 'center', padding: 40 }}>
          <FaCar size={32} style={{ color: 'var(--gray)', marginBottom: 10 }} />
          <p className="admin-subtext" style={{ marginBottom: 14 }}>
            Nenhum veículo cadastrado ainda na oficina.
          </p>
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            <FaPlus /> Cadastrar Primeiro Veículo
          </button>
        </div>
      ) : (
        <div className="ofc-patio-grid">
          {veiculos.map((v) => (
            <div key={v.id} className="ofc-patio-card panel">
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
                <h3 className="ofc-patio-title">
                  <span>
                    {v.montadora} {v.modelo}
                  </span>
                  <span className="mono" style={{ fontSize: '0.78rem', color: '#fbbf24' }}>
                    {v.anoModelo || v.anoFabricacao || ''}
                  </span>
                </h3>
                <div className="ofc-patio-meta">
                  <span>
                    Proprietário: <strong style={{ color: 'var(--white)' }}>{v.clienteNome}</strong>
                  </span>
                  <span className="mono" style={{ fontSize: '0.74rem' }}>
                    {Number(v.kmAtual || 0).toLocaleString('pt-BR')} km · {v.combustivel || 'FLEX'}
                    {v.motorizacao ? ` · ${v.motorizacao}` : ''}
                  </span>
                  <span className="mono" style={{ fontSize: '0.74rem', color: '#93c5fd' }}>
                    {v.totalOrdens} Ordem(ns) de Serviço registrada(s)
                  </span>
                </div>
              </div>
              <div className="ofc-patio-footer">
                <button
                  type="button"
                  className="admin-icon-btn"
                  onClick={() => openHistorico(v)}
                >
                  <FaHistory /> Histórico ({v.totalOrdens})
                </button>
                <div className="ofc-patio-actions">
                  <button
                    type="button"
                    className="admin-icon-btn"
                    onClick={() => openEdit(v)}
                  >
                    <FaEdit /> Editar
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => navigate(`/admin/oficina/ordens?acao=NOVA&veiculoId=${v.id}`)}
                  >
                    <FaClipboardCheck /> Abrir OS
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Criar / Editar Veículo */}
      {modalOpen && (
        <div className="admin-modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="admin-modal panel" style={{ maxWidth: 820 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h2>{editing ? `Editar Veículo (${formatPlaca(editing.placa)})` : 'Cadastrar Veículo na Garagem'}</h2>
              <button type="button" className="admin-modal-close" onClick={() => setModalOpen(false)}>
                <FaTimes />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              {/* Preview ao vivo da miniatura colorida + placa Mercosul */}
              <div style={{ marginBottom: 18 }}>
                <CarThumbnail
                  montadora={form.montadora || 'Montadora'}
                  modelo={form.modelo || 'Modelo'}
                  carroceria={form.carroceria}
                  cor={form.cor}
                  placa={form.placa || 'ABC1D23'}
                  fotoUrl={form.fotoUrl}
                  size="lg"
                />
              </div>

              <div className="admin-form-grid">
                <div className="form-field admin-form-full">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <label style={{ margin: 0 }}>Cliente Proprietário *</label>
                    <button
                      type="button"
                      className="admin-icon-btn"
                      style={{ color: '#fde68a', borderColor: 'rgba(245,158,11,0.5)' }}
                      onClick={() => setQuickClientOpen((v) => !v)}
                    >
                      <FaPlus /> {quickClientOpen ? 'Fechar Cadastro de Cliente' : 'Cliente novo'}
                    </button>
                  </div>

                  {quickClientOpen ? (
                    <div
                      className="panel"
                      style={{ padding: 12, borderColor: 'rgba(245,158,11,0.45)', background: 'rgba(245,158,11,0.06)', marginBottom: 8 }}
                    >
                      <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                        <button
                          type="button"
                          className="admin-icon-btn"
                          style={
                            quickClient.tipoPessoa !== 'PJ'
                              ? { borderColor: '#f59e0b', color: '#fff', background: 'rgba(245,158,11,0.18)', fontWeight: 700 }
                              : undefined
                          }
                          onClick={() => setQuickClient((p) => ({ ...p, tipoPessoa: 'PF' }))}
                        >
                          Pessoa Física (CPF opcional)
                        </button>
                        <button
                          type="button"
                          className="admin-icon-btn"
                          style={
                            quickClient.tipoPessoa === 'PJ'
                              ? { borderColor: '#f59e0b', color: '#fde68a', background: 'rgba(245,158,11,0.18)', fontWeight: 700 }
                              : undefined
                          }
                          onClick={() => setQuickClient((p) => ({ ...p, tipoPessoa: 'PJ' }))}
                        >
                          Empresa (CNPJ)
                        </button>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr 1fr auto', gap: 8, alignItems: 'center' }}>
                        <input
                          placeholder={quickClient.tipoPessoa === 'PJ' ? 'Nome Fantasia / Contato *' : 'Nome do cliente *'}
                          value={quickClient.nome}
                          onChange={(e) => setQuickClient((p) => ({ ...p, nome: e.target.value }))}
                        />
                        <input
                          placeholder="WhatsApp / Telefone"
                          value={quickClient.telefone}
                          onChange={(e) => setQuickClient((p) => ({ ...p, telefone: e.target.value }))}
                        />
                        {quickClient.tipoPessoa === 'PJ' ? (
                          <input
                            placeholder="CNPJ *"
                            className="mono"
                            value={quickClient.cnpj}
                            onChange={(e) => setQuickClient((p) => ({ ...p, cnpj: maskDocInput(e.target.value, 'PJ') }))}
                          />
                        ) : (
                          <input
                            placeholder="CPF (opcional)"
                            className="mono"
                            value={quickClient.cpf}
                            onChange={(e) => setQuickClient((p) => ({ ...p, cpf: maskDocInput(e.target.value, 'PF') }))}
                          />
                        )}
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={savingQuickClient}
                          onClick={handleSaveQuickClient}
                        >
                          {savingQuickClient ? '...' : 'Criar'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.3fr', gap: 8 }}>
                      <input
                        placeholder="Filtrar cliente por nome, CPF, CNPJ ou telefone..."
                        value={clienteBusca}
                        onChange={(e) => setClienteBusca(e.target.value)}
                      />
                      <select
                        value={form.clienteId}
                        onChange={(e) => setForm((p) => ({ ...p, clienteId: e.target.value }))}
                        required
                      >
                        <option value="">Selecione o cliente...</option>
                        {clientes.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.tipoPessoa === 'PJ' || c.cnpj ? '[CNPJ] ' : ''}
                            {c.nome}
                            {c.cnpj || c.cpf ? ` · ${formatDocCliente(c.cpf, c.cnpj)}` : ''}
                            {c.telefone ? ` · ${c.telefone}` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <div className="form-field">
                  <label>Placa (Mercosul ou Antiga) *</label>
                  <input
                    className="mono"
                    style={{ textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 700 }}
                    placeholder="ABC-1D23"
                    maxLength={8}
                    value={form.placa}
                    onChange={(e) => setForm((p) => ({ ...p, placa: e.target.value.toUpperCase() }))}
                    required
                  />
                </div>

                <div className="form-field">
                  <label>Montadora *</label>
                  <input
                    list="ofc-montadoras-list"
                    value={form.montadora}
                    onChange={(e) => setForm((p) => ({ ...p, montadora: e.target.value }))}
                    placeholder="Ex: Chevrolet, Volkswagen, Fiat..."
                    required
                  />
                  <datalist id="ofc-montadoras-list">
                    {montadoras.map((m) => (
                      <option key={m.id} value={m.name} />
                    ))}
                  </datalist>
                </div>

                <div className="form-field">
                  <label>Modelo *</label>
                  <input
                    list="ofc-modelos-list"
                    value={form.modelo}
                    onChange={(e) => {
                      const val = e.target.value
                      const found = modelosDisponiveis.find((m) => m.nome.toLowerCase() === val.toLowerCase())
                      setForm((p) => ({
                        ...p,
                        modelo: val,
                        modeloVeiculoId: found ? found.id : null,
                        carroceria: inferirCarroceria(val),
                      }))
                    }}
                    placeholder="Ex: Onix, Civic, Corolla, Hilux..."
                    required
                  />
                  <datalist id="ofc-modelos-list">
                    {modelosDisponiveis.map((m) => (
                      <option key={m.id} value={m.nome} />
                    ))}
                  </datalist>
                </div>

                <details className="ofc-more admin-form-full" open={Boolean(editing)}><summary>Mais dados do veículo (opcional): cor, ano, KM, motor, foto e observações</summary><div className="admin-form-grid" style={{ marginTop: 14 }}>
                <div className="form-field">
                  <label>Carroceria (Miniatura)</label>
                  <select
                    value={form.carroceria}
                    onChange={(e) => setForm((p) => ({ ...p, carroceria: e.target.value }))}
                  >
                    {CARROCERIAS.map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-field admin-form-full">
                  <label>Cor do Veículo (pinta a miniatura automaticamente)</label>
                  <div className="ofc-color-grid">
                    {CAR_COLORS.map((c) => (
                      <button
                        key={c.key}
                        type="button"
                        className={`ofc-color-chip ${form.cor === c.key ? 'is-selected' : ''}`}
                        onClick={() => setForm((p) => ({ ...p, cor: c.key }))}
                      >
                        <span className="ofc-color-dot" style={{ background: c.hex }} />
                        {c.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="form-field">
                  <label>Ano Modelo</label>
                  <input
                    type="number"
                    min="1950"
                    max="2035"
                    className="mono"
                    value={form.anoModelo}
                    onChange={(e) => setForm((p) => ({ ...p, anoModelo: e.target.value, anoFabricacao: e.target.value }))}
                  />
                </div>

                <div className="form-field">
                  <label>Quilometragem Atual (km)</label>
                  <input
                    type="number"
                    min="0"
                    className="mono"
                    placeholder="Ex: 68500"
                    value={form.kmAtual}
                    onChange={(e) => setForm((p) => ({ ...p, kmAtual: e.target.value }))}
                  />
                </div>

                <div className="form-field">
                  <label>Motorização</label>
                  <input
                    placeholder="Ex: 1.0 Turbo, 1.6 16V, 2.0 Flex"
                    value={form.motorizacao}
                    onChange={(e) => setForm((p) => ({ ...p, motorizacao: e.target.value }))}
                  />
                </div>

                <div className="form-field">
                  <label>Combustível</label>
                  <select
                    value={form.combustivel}
                    onChange={(e) => setForm((p) => ({ ...p, combustivel: e.target.value }))}
                  >
                    <option value="FLEX">Flex</option>
                    <option value="GASOLINA">Gasolina</option>
                    <option value="ETANOL">Etanol</option>
                    <option value="DIESEL">Diesel</option>
                    <option value="HIBRIDO">Híbrido</option>
                    <option value="ELETRICO">Elétrico</option>
                    <option value="GNV">GNV</option>
                  </select>
                </div>

                <div className="form-field admin-form-full">
                  <label>Foto Real do Veículo (Opcional — substitui a silhueta)</label>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer', margin: 0 }}>
                      <FaUpload /> {uploadingPhoto ? 'Enviando...' : 'Enviar Foto Real'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        hidden
                        disabled={uploadingPhoto}
                        onChange={handleUploadFoto}
                      />
                    </label>
                    {form.fotoUrl && (
                      <button
                        type="button"
                        className="admin-icon-btn"
                        onClick={() => setForm((p) => ({ ...p, fotoUrl: '' }))}
                      >
                        Usar Miniatura Ilustrada
                      </button>
                    )}
                  </div>
                </div>

                <div className="form-field admin-form-full">
                  <label>Observações do Veículo</label>
                  <textarea
                    rows={2}
                    placeholder="Detalhes recorrentes, tipo de óleo recomendado, avarias prévias..."
                    value={form.observacoes}
                    onChange={(e) => setForm((p) => ({ ...p, observacoes: e.target.value }))}
                  />
                </div>
                </div></details>
              </div>

              <div className="admin-modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setModalOpen(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Salvando...' : editing ? 'Salvar Veículo' : 'Cadastrar Veículo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Histórico de OS do Veículo */}
      {histVehicle && (
        <div className="admin-modal-backdrop" onClick={() => setHistVehicle(null)}>
          <div className="admin-modal panel" style={{ maxWidth: 760 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h2>
                Histórico — {histVehicle.montadora} {histVehicle.modelo} ({formatPlaca(histVehicle.placa)})
              </h2>
              <button type="button" className="admin-modal-close" onClick={() => setHistVehicle(null)}>
                <FaTimes />
              </button>
            </div>
            {loadingHist ? (
              <div className="skeleton" style={{ height: 180 }} />
            ) : histOrders.length === 0 ? (
              <p className="admin-subtext">Nenhuma Ordem de Serviço registrada para este veículo ainda.</p>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Nº OS</th>
                      <th>Data</th>
                      <th>KM</th>
                      <th>Mecânico</th>
                      <th>Status</th>
                      <th>Total</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {histOrders.map((o) => {
                      const st = OS_STATUS_META[o.status] || OS_STATUS_META.ORCAMENTO
                      return (
                        <tr key={o.id}>
                          <td className="mono" style={{ color: '#fbbf24', fontWeight: 700 }}>{o.numeroOs}</td>
                          <td className="mono">{fmtDateTime(o.criadoEm)}</td>
                          <td className="mono">{Number(o.kmEntrada || 0).toLocaleString('pt-BR')} km</td>
                          <td>{o.mecanicoNome || '—'}</td>
                          <td><span className={`admin-badge ${st.cls}`}>{st.label}</span></td>
                          <td className="mono" style={{ color: '#4ade80' }}>{formatCurrency(Number(o.total || 0))}</td>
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
        </div>
      )}
    </AdminLayout>
  )
}
