import { useState, useEffect } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { FaUser, FaBoxOpen, FaHeart, FaSignOutAlt, FaBell, FaHistory, FaWrench, FaComments, FaBars, FaChevronDown } from 'react-icons/fa'
import Breadcrumb from './Breadcrumb'
import UserAvatar from './UserAvatar'
import { EASE_AUTO } from './MotionPrimitives'
import { useAuth } from '../context/AuthContext'
import { useFavorites } from '../context/FavoritesContext'
import { useNotifications } from '../context/NotificationsContext'
import { API_BASE_URL } from '../services/api'
import '../pages/AccountPages.css'

export default function AccountLayout({ eyebrow, title, subtitle, breadcrumbLabel, children }) {
  const { user, logout } = useAuth()
  const { favoritesCount } = useFavorites()
  const { unreadCount } = useNotifications()
  const [chatUnread, setChatUnread] = useState(0)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    setMobileNavOpen(false)
  }, [location.pathname])

  useEffect(() => {
    let active = true
    const fetchChatUnread = async () => {
      const token = localStorage.getItem('token')
      if (!token) return
      try {
        const res = await fetch(`${API_BASE_URL}/api/chat/nao-lidas`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (res.ok && active) {
          const data = await res.json()
          setChatUnread(Number(data?.totalNaoLidas || 0))
        }
      } catch {
        // silent
      }
    }
    fetchChatUnread()
    const timer = setInterval(fetchChatUnread, 25000)
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [])

  const handleLogout = () => {
    logout()
    toast.success('Você saiu da conta com sucesso.')
    navigate('/')
  }

  const totalAlerts = chatUnread + unreadCount

  return (
    <div className="page">
      <div className="container page-section">
        <Breadcrumb items={[{ label: 'Conta', to: '/minha-conta' }, ...(breadcrumbLabel ? [{ label: breadcrumbLabel }] : [])]} />

        <div className="account-header">
          <span className="eyebrow">{eyebrow}</span>
          <h1 className="section-heading">{title}</h1>
          {subtitle && <p className="section-sub">{subtitle}</p>}
        </div>

        <div className="account-layout">
          <aside className={`account-sidebar panel ${mobileNavOpen ? 'is-mobile-open' : ''}`}>
            <div className="account-user-card">
              <UserAvatar
                name={user?.nome || 'Cliente GuinaCar'}
                photoUrl={user?.fotoPerfilUrl}
                size="md"
                accent={user?.mecanico ? 'amber' : 'red'}
              />
              <div className="account-user-meta">
                <strong>{user?.nome || 'Cliente GuinaCar'}</strong>
                <span>{user?.email || 'Carregando dados...'}</span>
              </div>
              <button
                type="button"
                className="account-mobile-nav-toggle"
                onClick={() => setMobileNavOpen((v) => !v)}
                aria-expanded={mobileNavOpen}
              >
                <FaBars />
                <span>Menu</span>
                {totalAlerts > 0 && <em className="account-nav-badge mono">{totalAlerts}</em>}
                <FaChevronDown className={`account-mobile-chevron ${mobileNavOpen ? 'is-open' : ''}`} />
              </button>
            </div>

            <nav className="account-nav" aria-label="Navegação da conta">
              <NavLink
                to="/minha-conta"
                className={({ isActive }) => `account-nav-link ${isActive ? 'is-active' : ''}`}
              >
                <FaUser />
                <span>Minha Conta</span>
              </NavLink>

              <NavLink
                to="/minha-oficina"
                className={({ isActive }) => `account-nav-link ${isActive ? 'is-active' : ''}`}
              >
                <FaWrench />
                <span>Minha Garagem &amp; Oficina</span>
              </NavLink>

              <NavLink
                to="/meus-pedidos"
                className={({ isActive }) => `account-nav-link ${isActive ? 'is-active' : ''}`}
              >
                <FaBoxOpen />
                <span>Meus Pedidos</span>
              </NavLink>

              <NavLink
                to="/minhas-mensagens"
                className={({ isActive }) => `account-nav-link ${isActive ? 'is-active' : ''}`}
              >
                <FaComments />
                <span>Mensagens / Chat</span>
                {chatUnread > 0 && (
                  <span className="account-nav-badge mono">{chatUnread > 99 ? '99+' : chatUnread}</span>
                )}
              </NavLink>

              <NavLink
                to="/notificacoes"
                className={({ isActive }) => `account-nav-link ${isActive ? 'is-active' : ''}`}
              >
                <FaBell />
                <span>Notificações</span>
                {unreadCount > 0 && (
                  <span className="account-nav-badge mono">{unreadCount > 99 ? '99+' : unreadCount}</span>
                )}
              </NavLink>

              <NavLink
                to="/meu-historico"
                className={({ isActive }) => `account-nav-link ${isActive ? 'is-active' : ''}`}
              >
                <FaHistory />
                <span>Meu Histórico</span>
              </NavLink>

              <NavLink
                to="/meus-favoritos"
                className={({ isActive }) => `account-nav-link ${isActive ? 'is-active' : ''}`}
              >
                <FaHeart />
                <span>Meus Favoritos</span>
                {favoritesCount > 0 && (
                  <span className="account-nav-badge mono">{favoritesCount}</span>
                )}
              </NavLink>

              <button type="button" onClick={handleLogout} className="account-nav-link account-nav-logout">
                <FaSignOutAlt />
                <span>Sair</span>
              </button>
            </nav>
          </aside>

          <motion.section
            key={location.pathname}
            className="account-content"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: EASE_AUTO }}
          >
            {children}
          </motion.section>
        </div>
      </div>
    </div>
  )
}
