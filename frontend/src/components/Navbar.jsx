import { useState, useRef, useEffect } from 'react'
import { NavLink, Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { FaShoppingCart, FaBars, FaTimes, FaUser, FaUserPlus, FaSignOutAlt, FaRegUserCircle, FaBoxOpen, FaHeart, FaShieldAlt, FaBell, FaHistory, FaWrench, FaComments } from 'react-icons/fa'
import Logo from './Logo'
import SearchBar from './SearchBar'
import NotificationBell from './NotificationBell'
import UserAvatar from './UserAvatar'
import { useCart } from '../context/CartContext'
import { useAuth } from '../context/AuthContext'
import { useNotifications } from '../context/NotificationsContext'
import { getStaffHomePath, getStaffHomeLabel } from '../utils/staffHome'
import './Navbar.css'

const links = [
  { to: '/', label: 'Página Inicial' },
  { to: '/catalogo', label: 'Catálogo de Peças' },
  { to: '/centro-automotivo', label: 'Oficina & Agendamento' },
  { to: '/categorias', label: 'Categorias' },
  { to: '/marcas', label: 'Marcas' },
  { to: '/contato', label: 'Contato' },
]

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const dropdownRef = useRef(null)
  const { itemCount } = useCart()
  const { isLoggedIn, user, logout } = useAuth()
  const { unreadCount } = useNotifications()
  const navigate = useNavigate()

  const close = () => setOpen(false)

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setUserMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [])

  const handleLogout = () => {
    logout()
    setUserMenuOpen(false)
    close()
    toast.success('Você saiu da conta com sucesso.')
    navigate('/')
  }

  // Pega apenas o primeiro nome para a saudação (só exibe quando os dados do usuário forem validados).
  const primeiroNome = user?.nome ? user.nome.trim().split(' ')[0] : '';
  const showUserMenu = isLoggedIn && Boolean(primeiroNome);
  const isStaff = user?.role === 'ADMIN' || user?.role === 'FUNCIONARIO';
  const adminHome = getStaffHomePath(user);
  const adminHomeLabel = getStaffHomeLabel(user);

  return (
    <>
      <div
        className={`sidebar-overlay ${open ? 'is-open' : ''}`}
        onClick={close}
        aria-hidden="true"
      ></div>

      <header className="navbar">
        <div className="navbar-inner container">
          <Logo />

          <div className="navbar-actions">
            <NavLink
              to="/centro-automotivo"
              className="btn btn-outline btn-sm navbar-oficina-btn"
              title="Centro Automotivo — Oficina & Agendar"
            >
              <FaWrench /> <span className="navbar-oficina-label">Oficina &amp; Agendar</span>
            </NavLink>

            {/* DROPDOWN MINHA CONTA (Visível apenas quando autenticado com perfil validado) */}
            {showUserMenu && (
              <div
                ref={dropdownRef}
                className={`user-dropdown-container ${userMenuOpen ? 'is-open' : ''}`}
              >
                <button
                  type="button"
                  className="user-dropdown-trigger"
                  onClick={() => setUserMenuOpen((v) => !v)}
                  aria-expanded={userMenuOpen}
                  aria-label={`Conta de ${primeiroNome}`}
                >
                  <span className="user-dropdown-name">Olá, {primeiroNome}</span>
                  {user?.fotoPerfilUrl ? (
                    <UserAvatar
                      name={user?.nome}
                      photoUrl={user?.fotoPerfilUrl}
                      size="xs"
                      accent={user?.mecanico ? 'amber' : 'red'}
                    />
                  ) : (
                    <FaRegUserCircle size={20} />
                  )}
                </button>

                {/* Menu que aparece no Hover (desktop) ou Toque (mobile/tablet) */}
                <div className="user-dropdown-menu" onClick={() => setUserMenuOpen(false)}>
                  {isStaff && (
                    <Link to={adminHome} style={{ color: user?.mecanico ? '#d97706' : '#e0122a', fontWeight: 700 }}>
                      {adminHomeLabel}
                    </Link>
                  )}
                  <Link to="/minha-conta">Minha Conta</Link>
                  <Link to="/minha-oficina" style={{ color: '#fbbf24', fontWeight: 600 }}>
                    Minha Garagem &amp; Oficina
                  </Link>
                  <Link to="/meus-pedidos">Meus Pedidos</Link>
                  <Link to="/minhas-mensagens">Mensagens / Chat</Link>
                  <Link to="/notificacoes">
                    Notificações{unreadCount > 0 ? ` (${unreadCount})` : ''}
                  </Link>
                  <Link to="/meu-historico">Meu Histórico</Link>
                  <Link to="/meus-favoritos">Meus Favoritos</Link>
                  <button onClick={handleLogout}>Sair</button>
                </div>
              </div>
            )}

            {showUserMenu && <NotificationBell />}

            <NavLink to="/carrinho" className="navbar-cart" title="Carrinho">
              <FaShoppingCart />
              {itemCount > 0 && <span className="navbar-cart-badge">{itemCount}</span>}
            </NavLink>

            <button
              className="navbar-toggle"
              onClick={() => setOpen(true)}
              aria-label="Abrir menu"
            >
              <FaBars />
            </button>
          </div>
        </div>
      </header>

      <aside className={`sidebar ${open ? 'is-open' : ''}`}>
        <div className="sidebar-header">
          <Logo />
          <button className="sidebar-close" onClick={close} aria-label="Fechar menu">
            <FaTimes />
          </button>
        </div>

        <div className="sidebar-content">
          <div className="sidebar-search">
            <SearchBar compact onSubmit={close} />
          </div>

          <nav className="sidebar-links">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                onClick={close}
                className={({ isActive }) => `sidebar-link ${isActive ? 'is-active' : ''}`}
              >
                {link.label}
              </NavLink>
            ))}
          </nav>

          <div className="sidebar-auth">
            {!isLoggedIn ? (
              <>
                <NavLink to="/login" onClick={close} className="sidebar-auth-link">
                  <FaUser />
                  <span>Login</span>
                </NavLink>
                <NavLink to="/cadastro" onClick={close} className="sidebar-auth-link">
                  <FaUserPlus />
                  <span>Cadastro</span>
                </NavLink>
              </>
            ) : (
              <>
                {isStaff && (
                  <NavLink to={adminHome} onClick={close} className="sidebar-auth-link" style={{ color: user?.mecanico ? '#fbbf24' : 'var(--red)' }}>
                    <FaShieldAlt />
                    <span>{adminHomeLabel}</span>
                  </NavLink>
                )}
                <NavLink to="/minha-conta" onClick={close} className="sidebar-auth-link">
                  <FaUser />
                  <span>Minha Conta</span>
                </NavLink>
                <NavLink to="/minha-oficina" onClick={close} className="sidebar-auth-link" style={{ color: '#fbbf24' }}>
                  <FaWrench />
                  <span>Minha Garagem &amp; Oficina</span>
                </NavLink>
                <NavLink to="/meus-pedidos" onClick={close} className="sidebar-auth-link">
                  <FaBoxOpen />
                  <span>Meus Pedidos</span>
                </NavLink>
                <NavLink to="/minhas-mensagens" onClick={close} className="sidebar-auth-link">
                  <FaComments />
                  <span>Mensagens / Chat</span>
                </NavLink>
                <NavLink to="/notificacoes" onClick={close} className="sidebar-auth-link">
                  <FaBell />
                  <span>
                    Notificações{unreadCount > 0 ? ` (${unreadCount})` : ''}
                  </span>
                </NavLink>
                <NavLink to="/meu-historico" onClick={close} className="sidebar-auth-link">
                  <FaHistory />
                  <span>Meu Histórico</span>
                </NavLink>
                <NavLink to="/meus-favoritos" onClick={close} className="sidebar-auth-link">
                  <FaHeart />
                  <span>Meus Favoritos</span>
                </NavLink>
                <button
                  onClick={handleLogout}
                  className="sidebar-auth-link"
                  style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, width: '100%', textAlign: 'left', fontFamily: 'inherit' }}
                >
                  <FaSignOutAlt />
                  <span>Sair da conta</span>
                </button>
              </>
            )}
          </div>
        </div>
      </aside>
    </>
  )
}