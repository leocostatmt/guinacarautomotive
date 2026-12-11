import { useState, useRef, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  FaBell,
  FaBoxOpen,
  FaTag,
  FaBolt,
  FaStar,
  FaInfoCircle,
  FaCheckDouble,
  FaArrowRight,
} from 'react-icons/fa'
import { useNotifications } from '../context/NotificationsContext'

function formatRelativeTime(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000))
  if (diffSec < 60) return 'agora'
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `há ${diffMin} min`
  const diffHours = Math.floor(diffMin / 60)
  if (diffHours < 24) return `há ${diffHours}h`
  const diffDays = Math.floor(diffHours / 24)
  if (diffDays === 1) return 'ontem'
  if (diffDays < 7) return `há ${diffDays} dias`
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
}

function getTypeMeta(tipo) {
  switch (tipo) {
    case 'PEDIDO':
      return { icon: <FaBoxOpen />, cls: 'is-order', label: 'Pedido' }
    case 'PROMOCAO':
      return { icon: <FaTag />, cls: 'is-promo', label: 'Promoção' }
    case 'OFERTA_PERSONALIZADA':
      return { icon: <FaBolt />, cls: 'is-offer', label: 'Para você' }
    case 'NOVIDADE_PRODUTO':
      return { icon: <FaStar />, cls: 'is-new', label: 'Novidade' }
    default:
      return { icon: <FaInfoCircle />, cls: 'is-system', label: 'Aviso' }
  }
}

export default function NotificationBell() {
  const [open, setOpen] = useState(false)
  const bellRef = useRef(null)
  const navigate = useNavigate()
  const { notifications, unreadCount, loading, loadNotifications, markAsRead, markAllAsRead } =
    useNotifications()

  useEffect(() => {
    const handleOutside = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  const handleToggle = () => {
    const next = !open
    setOpen(next)
    if (next) {
      loadNotifications('TODAS')
    }
  }

  const handleClickItem = async (notif) => {
    if (!notif.lida) {
      await markAsRead(notif.id)
    }
    setOpen(false)
    if (notif.linkUrl) {
      navigate(notif.linkUrl)
    } else {
      navigate('/notificacoes')
    }
  }

  const recent = notifications.slice(0, 6)

  return (
    <div ref={bellRef} className={`notif-bell-wrap ${open ? 'is-open' : ''}`}>
      <button
        type="button"
        className="navbar-bell-btn"
        onClick={handleToggle}
        aria-label="Notificações"
        aria-expanded={open}
        title="Notificações"
      >
        <FaBell />
        {unreadCount > 0 && (
          <span className="navbar-cart-badge">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="notif-dropdown panel" role="dialog" aria-label="Central de notificações">
          <div className="notif-dropdown-head">
            <div>
              <strong>Notificações</strong>
              <span className="mono">
                {unreadCount > 0 ? `${unreadCount} não lida(s)` : 'Tudo em dia'}
              </span>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                className="notif-mark-all mono"
                onClick={markAllAsRead}
                title="Marcar todas como lidas"
              >
                <FaCheckDouble size={11} /> Ler todas
              </button>
            )}
          </div>

          <div className="notif-dropdown-body">
            {loading && recent.length === 0 ? (
              <div className="notif-dropdown-empty">Carregando alertas...</div>
            ) : recent.length === 0 ? (
              <div className="notif-dropdown-empty">
                <FaBell />
                <p>Você ainda não tem notificações.</p>
                <span>
                  Avisaremos aqui sobre status de pedidos, promoções e ofertas baseadas nas suas
                  buscas!
                </span>
              </div>
            ) : (
              recent.map((n) => {
                const meta = getTypeMeta(n.tipo)
                return (
                  <button
                    key={n.id}
                    type="button"
                    className={`notif-dropdown-item ${n.lida ? 'is-read' : 'is-unread'}`}
                    onClick={() => handleClickItem(n)}
                  >
                    <div className={`notif-item-media ${meta.cls}`}>
                      {n.imagemUrl ? (
                        <img src={n.imagemUrl} alt="" />
                      ) : (
                        <span className="notif-item-icon">{meta.icon}</span>
                      )}
                    </div>
                    <div className="notif-item-text">
                      <div className="notif-item-top">
                        <span className={`notif-type-tag mono ${meta.cls}`}>{meta.label}</span>
                        <span className="notif-time mono">{formatRelativeTime(n.criadaEm)}</span>
                      </div>
                      <strong>{n.titulo}</strong>
                      <p>{n.mensagem}</p>
                    </div>
                    {!n.lida && <span className="notif-unread-dot" aria-label="Não lida" />}
                  </button>
                )
              })
            )}
          </div>

          <div className="notif-dropdown-foot">
            <Link to="/notificacoes" onClick={() => setOpen(false)} className="notif-see-all mono">
              Ver todas as notificações <FaArrowRight size={10} />
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
