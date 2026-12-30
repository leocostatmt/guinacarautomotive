import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { getStaffHomePath } from '../utils/staffHome'

export default function AdminRoute({ children, allowedRoles = ['ADMIN', 'FUNCIONARIO'] }) {
  const { isLoggedIn, user, loadingUser } = useAuth()
  const location = useLocation()

  if (loadingUser) {
    return (
      <div className="page">
        <div className="container page-section">
          <div className="skeleton" style={{ height: 220 }} />
        </div>
      </div>
    )
  }

  if (!isLoggedIn || !user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />
  }

  if (!allowedRoles.includes(user.role)) {
    // Redireciona funcionário/mecânico direto para o seu ambiente operacional principal
    return <Navigate to={getStaffHomePath(user)} replace />
  }

  return children
}
