import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { FaEye, FaEyeSlash, FaCheckCircle, FaExclamationTriangle } from 'react-icons/fa'
import { API_BASE_URL } from '../services/api'
import './AuthPages.css'

export default function ResetPassword() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const token = searchParams.get('token') || ''

  const [novaSenha, setNovaSenha] = useState('')
  const [confirmarSenha, setConfirmarSenha] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)

  const validate = () => {
    const next = {}
    if (novaSenha.length < 8) {
      next.novaSenha = 'A nova senha deve ter no mínimo 8 caracteres.'
    } else if (!/[A-Z]/.test(novaSenha) || !/[a-z]/.test(novaSenha) || !/\d/.test(novaSenha)) {
      next.novaSenha = 'Use ao menos uma letra maiúscula, uma minúscula e um número.'
    }
    if (confirmarSenha !== novaSenha) {
      next.confirmarSenha = 'As senhas não coincidem.'
    }
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!token) {
      toast.error('Link de redefinição inválido ou incompleto.')
      return
    }
    if (!validate()) return

    setLoading(true)
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/redefinir-senha`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, novaSenha }),
      })
      if (res.ok) {
        setDone(true)
        toast.success('Senha redefinida com sucesso!')
        setTimeout(() => navigate('/login', { replace: true }), 2200)
      } else {
        const data = await res.json().catch(() => ({}))
        toast.error(data.message || 'Token inválido ou expirado. Solicite um novo link.')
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
          <span className="eyebrow">Segurança da conta</span>
          <h1 className="section-heading">Redefinir senha</h1>

          {!token ? (
            <div className="auth-success" style={{ borderColor: 'var(--red)' }}>
              <FaExclamationTriangle style={{ color: 'var(--red)', marginRight: 8 }} />
              Link inválido ou expirado.{' '}
              <Link to="/recuperar-senha" style={{ color: 'var(--red)', fontWeight: 600 }}>
                Solicitar novo link
              </Link>
              .
            </div>
          ) : done ? (
            <div className="auth-success">
              <FaCheckCircle style={{ color: '#4ade80', marginRight: 8 }} />
              Sua senha foi atualizada! Redirecionando para o login...
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate>
              <p style={{ color: 'var(--gray)', fontSize: '0.88rem', marginBottom: 18 }}>
                Crie uma nova senha forte com no mínimo 8 caracteres, incluindo letra maiúscula,
                minúscula e número.
              </p>

              <div className="form-field">
                <label htmlFor="novaSenha">Nova senha</label>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <input
                    id="novaSenha"
                    type={showPass ? 'text' : 'password'}
                    value={novaSenha}
                    onChange={(e) => setNovaSenha(e.target.value)}
                    placeholder="••••••••"
                    disabled={loading}
                    style={{ width: '100%', paddingRight: '40px' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label={showPass ? 'Ocultar senha' : 'Mostrar senha'}
                    style={{
                      position: 'absolute',
                      right: '12px',
                      background: 'transparent',
                      border: 'none',
                      color: '#888',
                      cursor: 'pointer',
                      padding: 0,
                      display: 'flex',
                    }}
                    tabIndex={-1}
                  >
                    {showPass ? <FaEyeSlash size={18} /> : <FaEye size={18} />}
                  </button>
                </div>
                {errors.novaSenha && <span className="form-error">{errors.novaSenha}</span>}
              </div>

              <div className="form-field">
                <label htmlFor="confirmarSenha">Confirmar nova senha</label>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <input
                    id="confirmarSenha"
                    type={showConfirm ? 'text' : 'password'}
                    value={confirmarSenha}
                    onChange={(e) => setConfirmarSenha(e.target.value)}
                    placeholder="••••••••"
                    disabled={loading}
                    style={{ width: '100%', paddingRight: '40px' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((v) => !v)}
                    aria-label={showConfirm ? 'Ocultar confirmação' : 'Mostrar confirmação'}
                    style={{
                      position: 'absolute',
                      right: '12px',
                      background: 'transparent',
                      border: 'none',
                      color: '#888',
                      cursor: 'pointer',
                      padding: 0,
                      display: 'flex',
                    }}
                    tabIndex={-1}
                  >
                    {showConfirm ? <FaEyeSlash size={18} /> : <FaEye size={18} />}
                  </button>
                </div>
                {errors.confirmarSenha && (
                  <span className="form-error">{errors.confirmarSenha}</span>
                )}
              </div>

              <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
                {loading ? 'Salvando...' : 'Salvar nova senha'}
              </button>
            </form>
          )}

          <div className="auth-links">
            <span>
              Voltar para o <Link to="/login">Login</Link>
            </span>
          </div>
        </motion.div>
      </div>
    </div>
  )
}
