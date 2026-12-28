import { useState, useEffect, useCallback } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { FaComments, FaBoxOpen, FaWrench, FaSearch } from 'react-icons/fa'
import AccountLayout from '../components/AccountLayout'
import ChatPanel from '../components/chat/ChatPanel'
import UserAvatar from '../components/UserAvatar'
import { API_BASE_URL } from '../services/api'
import '../components/chat/ChatWidget.css'

function formatShortTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const today = new Date()
  const sameDay =
    d.getDate() === today.getDate() &&
    d.getMonth() === today.getMonth() &&
    d.getFullYear() === today.getFullYear()
  return sameDay
    ? d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
}

export default function MyMessages() {
  const [searchParams, setSearchParams] = useSearchParams()
  const conversaParam = searchParams.get('conversa')

  const [conversas, setConversas] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedId, setSelectedId] = useState(conversaParam ? Number(conversaParam) : null)
  const [filterTipo, setFilterTipo] = useState('TODOS')
  const [busca, setBusca] = useState('')

  const loadConversas = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const token = localStorage.getItem('token')
      const res = await fetch(`${API_BASE_URL}/api/chat/minhas-conversas`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        const list = await res.json()
        setConversas(Array.isArray(list) ? list : [])
        if (list.length > 0) {
          setSelectedId((prev) => prev || list[0].id)
        }
      }
    } catch {
      // silent
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadConversas(false)
    const timer = setInterval(() => loadConversas(true), 12000)
    return () => clearInterval(timer)
  }, [loadConversas])

  const filtered = conversas.filter((c) => {
    if (filterTipo === 'PEDIDO' && c.contextoTipo !== 'PEDIDO' && c.contextoTipo !== 'ATENDIMENTO_LOJA') return false
    if (filterTipo === 'ORDEM_SERVICO' && c.contextoTipo !== 'ORDEM_SERVICO' && c.contextoTipo !== 'ATENDIMENTO_OFICINA') return false
    if (!busca.trim()) return true
    const q = busca.toLowerCase()
    return (
      String(c.referenciaCodigo || '').toLowerCase().includes(q) ||
      String(c.referenciaResumo || '').toLowerCase().includes(q) ||
      String(c.ultimaMensagemResumo || '').toLowerCase().includes(q)
    )
  })

  const handleSelect = (id) => {
    setSelectedId(id)
    setSearchParams({ conversa: String(id) }, { replace: true })
  }

  const handleConversationUpdated = useCallback((updated) => {
    if (!updated) return
    setConversas((prev) => prev.map((item) => (item.id === updated.id ? updated : item)))
  }, [])

  return (
    <AccountLayout
      eyebrow="Atendimento GuinaCar"
      title="Minhas Mensagens"
      subtitle="Converse diretamente com a Loja de Autopeças sobre seus pedidos ou com a Oficina sobre seus veículos."
      breadcrumbLabel="Mensagens"
    >
      {loading ? (
        <div className="skeleton" style={{ height: 420, borderRadius: 12 }} />
      ) : conversas.length === 0 ? (
        <div className="account-card panel" style={{ textAlign: 'center', padding: '44px 24px' }}>
          <FaComments size={38} style={{ color: '#71717a', marginBottom: 12 }} />
          <h3 style={{ margin: '0 0 8px', color: '#fff' }}>Você ainda não iniciou nenhuma conversa</h3>
          <p style={{ color: '#a1a1aa', maxWidth: 460, margin: '0 auto 20px', fontSize: '0.92rem' }}>
            Sempre que tiver dúvidas sobre um pedido ou sobre o serviço do seu carro, clique em{' '}
            <strong>Falar com a Loja</strong> em Meus Pedidos ou <strong>Falar com a Oficina</strong> em Minha Garagem.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
            <Link to="/meus-pedidos" className="btn btn-primary">
              <FaBoxOpen /> Ir para Meus Pedidos
            </Link>
            <Link to="/minha-oficina" className="btn btn-outline">
              <FaWrench /> Ir para Minha Garagem
            </Link>
          </div>
        </div>
      ) : (
        <div className="gc-inbox-shell">
          <div className="gc-inbox-list-panel">
            <div className="gc-inbox-filters">
              <div className="gc-inbox-search">
                <FaSearch size={13} />
                <input
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Buscar pedido, OS ou mensagem..."
                />
              </div>
              <div className="gc-inbox-pills">
                {[
                  { id: 'TODOS', label: 'Todas' },
                  { id: 'PEDIDO', label: 'Loja / Pedidos' },
                  { id: 'ORDEM_SERVICO', label: 'Oficina' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    className={`gc-inbox-pill ${filterTipo === tab.id ? 'is-active' : ''}`}
                    onClick={() => setFilterTipo(tab.id)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="gc-inbox-items">
              {filtered.map((c) => {
                const isOs = c.contextoTipo === 'ORDEM_SERVICO' || c.contextoTipo === 'ATENDIMENTO_OFICINA'
                return (
                  <button
                    key={c.id}
                    type="button"
                    className={`gc-inbox-item ${selectedId === c.id ? 'is-selected' : ''} ${
                      c.naoLidasCliente > 0 ? 'is-unread' : ''
                    }`}
                    onClick={() => handleSelect(c.id)}
                  >
                    <UserAvatar
                      name={isOs ? 'OF' : 'GC'}
                      size="sm"
                      accent={isOs ? 'amber' : 'red'}
                    />
                    <div className="gc-inbox-item-main">
                      <div className="gc-inbox-item-top">
                        <strong>{c.referenciaCodigo}</strong>
                        <span className="gc-inbox-item-time mono">{formatShortTime(c.ultimaMensagemEm)}</span>
                      </div>
                      <div className="gc-inbox-item-ref">
                        <span className={`gc-chat-status-pill mono ${isOs ? 'is-oficina' : 'is-pedido'}`}>
                          {isOs ? 'Oficina' : 'Loja'}
                        </span>
                        {c.naoLidasCliente > 0 && (
                          <span className="admin-nav-unread mono">{c.naoLidasCliente}</span>
                        )}
                      </div>
                      <span className="gc-inbox-item-preview">
                        {c.ultimaMensagemResumo || c.referenciaResumo}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="gc-inbox-chat-pane">
            {selectedId ? (
              <ChatPanel
                conversaId={selectedId}
                perspective="CLIENTE"
                onConversationUpdated={handleConversationUpdated}
              />
            ) : (
              <div className="gc-inbox-empty">
                <FaComments size={32} />
                <strong>Selecione uma conversa ao lado</strong>
              </div>
            )}
          </div>
        </div>
      )}
    </AccountLayout>
  )
}
