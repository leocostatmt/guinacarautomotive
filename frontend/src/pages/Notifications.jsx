import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  FaBell,
  FaBoxOpen,
  FaTag,
  FaBolt,
  FaStar,
  FaInfoCircle,
  FaCheckDouble,
  FaTrashAlt,
  FaCheck,
  FaSyncAlt,
  FaArrowRight,
} from 'react-icons/fa'
import AccountLayout from '../components/AccountLayout'
import { useNotifications } from '../context/NotificationsContext'

const TYPE_FILTERS = [
  { key: 'TODAS', label: 'Todas' },
  { key: 'PEDIDO', label: 'Pedidos' },
  { key: 'OFERTA_PERSONALIZADA', label: 'Para você' },
  { key: 'PROMOCAO', label: 'Promoções' },
  { key: 'NOVIDADE_PRODUTO', label: 'Novidades' },
]

function formatDateTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function getTypeMeta(tipo) {
  switch (tipo) {
    case 'PEDIDO':
      return { icon: <FaBoxOpen />, cls: 'is-order', label: 'Atualização de Pedido', cta: 'Ver pedido' }
    case 'PROMOCAO':
      return { icon: <FaTag />, cls: 'is-promo', label: 'Promoção', cta: 'Ver oferta' }
    case 'OFERTA_PERSONALIZADA':
      return { icon: <FaBolt />, cls: 'is-offer', label: 'Oferta para você', cta: 'Ver produto' }
    case 'NOVIDADE_PRODUTO':
      return { icon: <FaStar />, cls: 'is-new', label: 'Novidade compatível', cta: 'Conferir peça' }
    default:
      return { icon: <FaInfoCircle />, cls: 'is-system', label: 'Aviso', cta: 'Abrir' }
  }
}

export default function Notifications() {
  const navigate = useNavigate()
  const {
    notifications,
    unreadCount,
    loading,
    loadNotifications,
    markAsRead,
    markAllAsRead,
    removeOne,
    clearRead,
    generateFreshOffers,
  } = useNotifications()

  const [filter, setFilter] = useState('TODAS')
  const [refreshingOffers, setRefreshingOffers] = useState(false)

  useEffect(() => {
    loadNotifications(filter)
  }, [filter, loadNotifications])

  const handleOpen = async (notif) => {
    if (!notif.lida) {
      await markAsRead(notif.id)
    }
    if (notif.linkUrl) {
      navigate(notif.linkUrl)
    }
  }

  const handleMarkAll = async () => {
    await markAllAsRead()
    toast.success('Todas as notificações foram marcadas como lidas.')
  }

  const handleClearRead = async () => {
    await clearRead()
    toast.success('Notificações lidas removidas.')
  }

  const handleGenerateOffers = async () => {
    setRefreshingOffers(true)
    try {
      const geradas = await generateFreshOffers()
      if (geradas > 0) {
        toast.success(`${geradas} nova(s) oferta(s) personalizada(s) encontrada(s) para você!`)
      } else {
        toast('Nenhuma oferta nova no momento — navegue ou pesquise peças para receber novas sugestões!', {
          icon: '✨',
        })
      }
    } catch {
      toast.error('Não foi possível atualizar as ofertas agora.')
    } finally {
      setRefreshingOffers(false)
    }
  }

  const hasRead = notifications.some((n) => n.lida)

  return (
    <AccountLayout
      eyebrow="Central de Alertas"
      title="Notificações"
      subtitle="Receba alertas em tempo real sobre seus pedidos, promoções exclusivas e ofertas escolhidas com base nas suas pesquisas."
      breadcrumbLabel="Notificações"
    >
      <div className="notif-page-toolbar">
        <div className="orders-filters">
          {TYPE_FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              className={`orders-filter-pill ${filter === f.key ? 'is-active' : ''}`}
              onClick={() => setFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="notif-page-actions">
          <button
            type="button"
            className="btn btn-outline notif-action-btn"
            onClick={handleGenerateOffers}
            disabled={refreshingOffers}
          >
            <FaSyncAlt className={refreshingOffers ? 'is-spinning' : ''} />
            {refreshingOffers ? 'Buscando ofertas...' : 'Buscar ofertas para mim'}
          </button>
          {unreadCount > 0 && (
            <button type="button" className="btn btn-outline notif-action-btn" onClick={handleMarkAll}>
              <FaCheckDouble /> Marcar todas como lidas
            </button>
          )}
          {hasRead && (
            <button type="button" className="btn btn-outline notif-action-btn" onClick={handleClearRead}>
              <FaTrashAlt /> Limpar lidas
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="orders-list">
          <div className="skeleton" style={{ height: 100 }} />
          <div className="skeleton" style={{ height: 100 }} />
          <div className="skeleton" style={{ height: 100 }} />
        </div>
      ) : notifications.length === 0 ? (
        <div className="account-empty panel">
          <FaBell />
          <h3>Nenhuma notificação por aqui</h3>
          <p>
            Assim que você pesquisar peças, visitar produtos ou acompanhar pedidos, enviaremos
            alertas de status, promoções e ofertas similares selecionadas para o seu perfil.
          </p>
          <button type="button" className="btn btn-primary" onClick={() => navigate('/catalogo')}>
            Explorar Catálogo
          </button>
        </div>
      ) : (
        <div className="notif-list">
          {notifications.map((n) => {
            const meta = getTypeMeta(n.tipo)
            return (
              <article
                key={n.id}
                className={`notif-card panel ${n.lida ? 'is-read' : 'is-unread'}`}
              >
                <div
                  className={`notif-card-media ${meta.cls}`}
                  onClick={() => handleOpen(n)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && handleOpen(n)}
                >
                  {n.imagemUrl ? (
                    <img src={n.imagemUrl} alt={n.titulo} />
                  ) : (
                    <span className="notif-card-icon">{meta.icon}</span>
                  )}
                </div>

                <div className="notif-card-body" onClick={() => handleOpen(n)}>
                  <div className="notif-card-meta">
                    <span className={`notif-type-tag mono ${meta.cls}`}>
                      {meta.icon} {meta.label}
                    </span>
                    <span className="notif-card-date mono">{formatDateTime(n.criadaEm)}</span>
                    {!n.lida && <span className="notif-new-pill mono">NOVA</span>}
                  </div>
                  <h3>{n.titulo}</h3>
                  <p>{n.mensagem}</p>
                </div>

                <div className="notif-card-actions">
                  {n.linkUrl && (
                    <button
                      type="button"
                      className="btn btn-primary notif-open-btn"
                      onClick={() => handleOpen(n)}
                    >
                      {meta.cta} <FaArrowRight size={10} />
                    </button>
                  )}
                  <div className="notif-card-icon-btns">
                    {!n.lida && (
                      <button
                        type="button"
                        className="notif-icon-btn"
                        title="Marcar como lida"
                        onClick={() => markAsRead(n.id)}
                      >
                        <FaCheck />
                      </button>
                    )}
                    <button
                      type="button"
                      className="notif-icon-btn is-danger"
                      title="Excluir notificação"
                      onClick={() => removeOne(n.id)}
                    >
                      <FaTrashAlt />
                    </button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </AccountLayout>
  )
}
