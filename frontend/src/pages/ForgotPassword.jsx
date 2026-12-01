import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { FaCheckCircle } from 'react-icons/fa'
import { API_BASE_URL } from '../services/api'
import './AuthPages.css'

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('Informe um e-mail válido.')
      return
    }
    setError('')
    setLoading(true)
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/recuperar-senha`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      })
      if (res.ok) {
        setSent(true)
      } else {
        const data = await res.json().catch(() => ({}))
        toast.error(data.message || 'Não foi possível solicitar a recuperação agora.')
      }
    } catch {
      toast.error('Erro ao conectar com o servidor. Tente novamente.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="page auth-page">
      <div className="container auth-container">
        <motion.div
          className="auth-card panel"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          <span className="eyebrow">Recuperação de senha</span>
          <h1 className="section-heading">Esqueceu sua senha?</h1>

          {!sent ? (
            <form onSubmit={handleSubmit} noValidate>
              <p style={{ color: 'var(--gray)', fontSize: '0.88rem', marginBottom: 18 }}>
                Informe seu e-mail cadastrado para receber o link de redefinição de senha.
              </p>
              <div className="form-field">
                <label htmlFor="email">E-mail</label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="voce@email.com"
                  disabled={loading}
                />
                {error && <span className="form-error">{error}</span>}
              </div>
              <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
                {loading ? 'Enviando...' : 'Enviar link de recuperação'}
              </button>
            </form>
          ) : (
            <div className="auth-success">
              <FaCheckCircle style={{ color: 'var(--red)', marginRight: 8 }} />
              Se este e-mail estiver cadastrado, enviamos um link de redefinição válido por 30
              minutos para <strong>{email}</strong>. Verifique sua caixa de entrada e o spam.
            </div>
          )}

          <div className="auth-links">
            <span>
              Lembrou a senha? <Link to="/login">Voltar para o login</Link>
            </span>
          </div>
        </motion.div>
      </div>
    </div>
  )
}
