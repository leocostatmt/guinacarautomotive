import { useEffect } from 'react'
import { Routes, Route, useLocation } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import ScrollToTop from './components/ScrollToTop'

// Importação dos Contextos (Providers)
import { CartProvider } from './context/CartContext'
import { AuthProvider } from './context/AuthContext'
import { FavoritesProvider } from './context/FavoritesContext'
import { NotificationsProvider } from './context/NotificationsContext'
import PrivateRoute from './components/PrivateRoute'
import AdminRoute from './components/AdminRoute'

import Home from './pages/Home'
import Catalog from './pages/Catalog'
import Categories from './pages/Categories'
import CategoryProducts from './pages/CategoryProducts'
import Brands from './pages/Brands'
import BrandProducts from './pages/BrandProducts'
import ProductDetail from './pages/ProductDetail'
import Login from './pages/Login'
import Register from './pages/Register'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'
import Cart from './pages/Cart'
import Checkout from './pages/Checkout'
import Contact from './pages/Contact'
import LegalPage from './pages/LegalPage'
import MyAccount from './pages/MyAccount'
import MyOrders from './pages/MyOrders'
import MyFavorites from './pages/MyFavorites'
import Notifications from './pages/Notifications'
import MyHistory from './pages/MyHistory'
import AdminDashboard from './pages/admin/AdminDashboard'
import AdminOrders from './pages/admin/AdminOrders'
import AdminProducts from './pages/admin/AdminProducts'
import AdminSuppliers from './pages/admin/AdminSuppliers'
import AdminPromotions from './pages/admin/AdminPromotions'
import AdminUsers from './pages/admin/AdminUsers'
import AdminReports from './pages/admin/AdminReports'
import AdminPdvAudit from './pages/admin/AdminPdvAudit'
import AdminNotasFiscais from './pages/admin/AdminNotasFiscais'
import OficinaDashboard from './pages/oficina/OficinaDashboard'
import OficinaOrdens from './pages/oficina/OficinaOrdens'
import OficinaVeiculos from './pages/oficina/OficinaVeiculos'
import OficinaServicos from './pages/oficina/OficinaServicos'
import OficinaRelatorios from './pages/oficina/OficinaRelatorios'
import OsPublica from './pages/oficina/OsPublica'
import PdvTerminal from './pages/pdv/PdvTerminal'
import NotFound from './pages/NotFound'

// Reseta a rolagem da página sempre que a rota muda
function ScrollReset() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

export default function App() {
  const { pathname } = useLocation()
  const isFullscreenStandalone = pathname.startsWith('/pdv') || pathname.startsWith('/os/')

  return (
    <AuthProvider>
      <NotificationsProvider>
      <FavoritesProvider>
        <CartProvider>
          <ScrollReset />
          {!isFullscreenStandalone && <Navbar />}

          <main>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/catalogo" element={<Catalog />} />
              <Route path="/categorias" element={<Categories />} />
              <Route path="/categorias/:slug" element={<CategoryProducts />} />
              <Route path="/marcas" element={<Brands />} />
              <Route path="/marcas/:slug" element={<BrandProducts />} />
              <Route path="/produto/:id" element={<ProductDetail />} />
              <Route path="/login" element={<Login />} />
              <Route path="/cadastro" element={<Register />} />
              <Route path="/recuperar-senha" element={<ForgotPassword />} />
              <Route path="/redefinir-senha" element={<ResetPassword />} />
              <Route path="/carrinho" element={<Cart />} />
              <Route
                path="/checkout"
                element={
                  <PrivateRoute>
                    <Checkout />
                  </PrivateRoute>
                }
              />
              <Route path="/contato" element={<Contact />} />
              <Route path="/politica-de-trocas" element={<LegalPage type="trocas" />} />
              <Route path="/politica-de-privacidade" element={<LegalPage type="privacidade" />} />
              <Route path="/termos-de-uso" element={<LegalPage type="termos" />} />
              <Route path="/sobre" element={<LegalPage type="sobre" />} />
              <Route path="/os/:token" element={<OsPublica />} />
              <Route
                path="/minha-conta"
                element={
                  <PrivateRoute>
                    <MyAccount />
                  </PrivateRoute>
                }
              />
              <Route
                path="/meus-pedidos"
                element={
                  <PrivateRoute>
                    <MyOrders />
                  </PrivateRoute>
                }
              />
              <Route
                path="/meus-favoritos"
                element={
                  <PrivateRoute>
                    <MyFavorites />
                  </PrivateRoute>
                }
              />
              <Route
                path="/notificacoes"
                element={
                  <PrivateRoute>
                    <Notifications />
                  </PrivateRoute>
                }
              />
              <Route
                path="/meu-historico"
                element={
                  <PrivateRoute>
                    <MyHistory />
                  </PrivateRoute>
                }
              />

              {/* Central do Vendedor / Administrador */}
              <Route
                path="/admin"
                element={
                  <AdminRoute allowedRoles={['ADMIN']}>
                    <AdminDashboard />
                  </AdminRoute>
                }
              />
              <Route
                path="/admin/pedidos"
                element={
                  <AdminRoute allowedRoles={['ADMIN', 'FUNCIONARIO']}>
                    <AdminOrders />
                  </AdminRoute>
                }
              />
              <Route
                path="/admin/produtos"
                element={
                  <AdminRoute allowedRoles={['ADMIN', 'FUNCIONARIO']}>
                    <AdminProducts />
                  </AdminRoute>
                }
              />
              <Route
                path="/admin/fornecedores"
                element={
                  <AdminRoute allowedRoles={['ADMIN']}>
                    <AdminSuppliers />
                  </AdminRoute>
                }
              />
              <Route
                path="/admin/promocoes"
                element={
                  <AdminRoute allowedRoles={['ADMIN']}>
                    <AdminPromotions />
                  </AdminRoute>
                }
              />
              <Route
                path="/admin/clientes"
                element={
                  <AdminRoute allowedRoles={['ADMIN']}>
                    <AdminUsers mode="CLIENTES" />
                  </AdminRoute>
                }
              />
              <Route
                path="/admin/funcionarios"
                element={
                  <AdminRoute allowedRoles={['ADMIN']}>
                    <AdminUsers mode="FUNCIONARIOS" />
                  </AdminRoute>
                }
              />
              <Route
                path="/admin/relatorios"
                element={
                  <AdminRoute allowedRoles={['ADMIN']}>
                    <AdminReports />
                  </AdminRoute>
                }
              />
              <Route
                path="/admin/pdv-auditoria"
                element={
                  <AdminRoute allowedRoles={['ADMIN']}>
                    <AdminPdvAudit />
                  </AdminRoute>
                }
              />
              <Route
                path="/admin/notas-fiscais"
                element={
                  <AdminRoute allowedRoles={['ADMIN', 'FUNCIONARIO']}>
                    <AdminNotasFiscais />
                  </AdminRoute>
                }
              />

              {/* Centro Automotivo / Oficina Mecânica */}
              <Route
                path="/admin/oficina"
                element={
                  <AdminRoute allowedRoles={['ADMIN', 'FUNCIONARIO']}>
                    <OficinaDashboard />
                  </AdminRoute>
                }
              />
              <Route
                path="/admin/oficina/ordens"
                element={
                  <AdminRoute allowedRoles={['ADMIN', 'FUNCIONARIO']}>
                    <OficinaOrdens />
                  </AdminRoute>
                }
              />
              <Route
                path="/admin/oficina/veiculos"
                element={
                  <AdminRoute allowedRoles={['ADMIN', 'FUNCIONARIO']}>
                    <OficinaVeiculos />
                  </AdminRoute>
                }
              />
              <Route
                path="/admin/oficina/servicos"
                element={
                  <AdminRoute allowedRoles={['ADMIN', 'FUNCIONARIO']}>
                    <OficinaServicos />
                  </AdminRoute>
                }
              />
              <Route
                path="/admin/oficina/relatorios"
                element={
                  <AdminRoute allowedRoles={['ADMIN']}>
                    <OficinaRelatorios />
                  </AdminRoute>
                }
              />
              <Route
                path="/pdv"
                element={
                  <AdminRoute allowedRoles={['ADMIN', 'FUNCIONARIO']}>
                    <PdvTerminal />
                  </AdminRoute>
                }
              />

              <Route path="*" element={<NotFound />} />
            </Routes>
          </main>

          {!isFullscreenStandalone && <Footer />}
          {!isFullscreenStandalone && <ScrollToTop />}

          <Toaster
            position="bottom-right"
            toastOptions={{
              style: {
                background: '#212124',
                color: '#f4f4f3',
                border: '1px solid #2b2b2f',
                fontFamily: 'Inter, sans-serif',
                fontSize: '0.9rem',
              },
              success: { iconTheme: { primary: '#e0122a', secondary: '#f4f4f3' } },
            }}
          />
        </CartProvider>
      </FavoritesProvider>
      </NotificationsProvider>
    </AuthProvider>
  )
}