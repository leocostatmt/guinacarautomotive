import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { motion } from 'framer-motion'
import { FaEye, FaEyeSlash } from 'react-icons/fa' // Importação dos ícones
import { API_BASE_URL } from '../services/api'
import './AuthPages.css'

const initialForm = {
  nome: '',
  cpf: '',
  telefone: '',
  email: '',
  senha: '',
  confirmarSenha: '',
  aceitaTermos: false,
}

function formatCpfMask(value = '') {
  const d = value.replace(/\D/g, '').slice(0, 11)
  return d
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2')
}

function formatPhoneMask(value = '') {
  const d = value.replace(/\D/g, '').slice(0, 11)
  if (d.length <= 10) {
    return d.replace(/(\d{2})(\d)/, '($1) $2').replace(/(\d{4})(\d)/, '$1-$2')
  }
  return d.replace(/(\d{2})(\d)/, '($1) $2').replace(/(\d{5})(\d)/, '$1-$2')
}

function isValidCpf(raw = '') {
  const cpf = raw.replace(/\D/g, '')
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false
  let sum = 0
  for (let i = 0; i < 9; i++) sum += Number(cpf[i]) * (10 - i)
  let d1 = 11 - (sum % 11)
  if (d1 >= 10) d1 = 0
  if (d1 !== Number(cpf[9])) return false
  sum = 0
  for (let i = 0; i < 10; i++) sum += Number(cpf[i]) * (11 - i)
  let d2 = 11 - (sum % 11)
  if (d2 >= 10) d2 = 0
  return d2 === Number(cpf[10])
}

export default function Register() {
  const navigate = useNavigate()
  const [form, setForm] = useState(initialForm)
  const [errors, setErrors] = useState({})
  const [isLoading, setIsLoading] = useState(false)
  
  // Estados para visibilidade das senhas
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    let nextValue = type === 'checkbox' ? checked : value
    if (name === 'cpf') nextValue = formatCpfMask(value)
    if (name === 'telefone') nextValue = formatPhoneMask(value)
    setForm((f) => ({ ...f, [name]: nextValue }))
    setErrors((prev) => ({ ...prev, [name]: undefined }))
  }

  const validate = () => {
    const next = {}
    if (form.nome.trim().split(' ').filter(Boolean).length < 2) {
      next.nome = 'Informe seu nome completo.'
    }
    if (!isValidCpf(form.cpf)) {
      next.cpf = 'Informe um CPF válido.'
    }
    if (form.telefone.replace(/\D/g, '').length < 10) {
      next.telefone = 'Informe um telefone válido com DDD.'
    }
    if (!/^\S+@\S+\.\S+$/.test(form.email)) {
      next.email = 'Informe um e-mail válido.'
    }
    if (form.senha.length < 8) {
      next.senha = 'A senha deve ter no mínimo 8 caracteres.'
    } else if (!/[A-Z]/.test(form.senha) || !/[a-z]/.test(form.senha) || !/\d/.test(form.senha)) {
      next.senha = 'A senha deve conter letra maiúscula, minúscula e número.'
    }
    if (form.confirmarSenha !== form.senha) {
      next.confirmarSenha = 'As senhas não coincidem.'
    }
    if (!form.aceitaTermos) {
      next.aceitaTermos = 'Você precisa aceitar os Termos de Uso e a Política de Privacidade.'
    }
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validate()) return

    setIsLoading(true)

    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/cadastro`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          nome: form.nome,
          cpf: form.cpf.replace(/\D/g, ''), 
          telefone: form.telefone.replace(/\D/g, ''), 
          email: form.email,
          senha: form.senha,
          confirmarSenha: form.confirmarSenha
        })
      })

      if (response.ok) {
        toast.success('Conta criada com sucesso! Faça login para continuar.')
        navigate('/login')
      } else {
        let errorMessage = 'Este e-mail ou CPF já está cadastrado em nosso sistema.'
        
        try {
          const errorData = await response.json()
          if (errorData.message) errorMessage = errorData.message
          else if (errorData.error) errorMessage = errorData.error
        } catch (e) {
          const errorText = await response.text()
          if (errorText && errorText.trim() !== '') {
            errorMessage = errorText
          }
        }
        toast.error(errorMessage)
      }
    } catch (error) {
      toast.error('Ocorreu um erro ao criar sua conta. Tente novamente mais tarde.')
      console.error(error)
    } finally {
      setIsLoading(false)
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
          <span className="eyebrow">Junte-se à GuinaCar</span>
          <h1 className="section-heading">Criar conta</h1>

          <form onSubmit={handleSubmit} noValidate>
            <div className="form-field">
              <label htmlFor="nome">Nome completo</label>
              <input id="nome" name="nome" value={form.nome} onChange={handleChange} placeholder="Seu nome completo" disabled={isLoading} />
              {errors.nome && <span className="form-error">{errors.nome}</span>}
            </div>
            <div className="form-field">
              <label htmlFor="cpf">CPF</label>
              <input id="cpf" name="cpf" value={form.cpf} onChange={handleChange} placeholder="000.000.000-00" disabled={isLoading} />
              {errors.cpf && <span className="form-error">{errors.cpf}</span>}
            </div>
            <div className="form-field">
              <label htmlFor="telefone">Telefone</label>
              <input id="telefone" name="telefone" value={form.telefone} onChange={handleChange} placeholder="(11) 90000-0000" disabled={isLoading} />
              {errors.telefone && <span className="form-error">{errors.telefone}</span>}
            </div>
            <div className="form-field">
              <label htmlFor="email">E-mail</label>
              <input id="email" name="email" type="email" value={form.email} onChange={handleChange} placeholder="voce@email.com" disabled={isLoading} />
              {errors.email && <span className="form-error">{errors.email}</span>}
            </div>
            
            <div className="form-field">
              <label htmlFor="senha">Senha</label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <input 
                  id="senha" 
                  name="senha" 
                  type={showPassword ? "text" : "password"} 
                  value={form.senha} 
                  onChange={handleChange} 
                  placeholder="••••••••" 
                  disabled={isLoading}
                  style={{ width: '100%', paddingRight: '40px' }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{
                    position: 'absolute', right: '12px', background: 'transparent',
                    border: 'none', color: '#888', cursor: 'pointer', padding: 0,
                    display: 'flex', alignItems: 'center', justifyContent: 'center'
                  }}
                  tabIndex="-1"
                >
                  {showPassword ? <FaEyeSlash size={18} /> : <FaEye size={18} />}
                </button>
              </div>
              {errors.senha && <span className="form-error">{errors.senha}</span>}
            </div>
            
            <div className="form-field">
              <label htmlFor="confirmarSenha">Confirmar senha</label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <input 
                  id="confirmarSenha" 
                  name="confirmarSenha" 
                  type={showConfirmPassword ? "text" : "password"} 
                  value={form.confirmarSenha} 
                  onChange={handleChange} 
                  placeholder="••••••••" 
                  disabled={isLoading}
                  style={{ width: '100%', paddingRight: '40px' }}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  style={{
                    position: 'absolute', right: '12px', background: 'transparent',
                    border: 'none', color: '#888', cursor: 'pointer', padding: 0,
                    display: 'flex', alignItems: 'center', justifyContent: 'center'
                  }}
                  tabIndex="-1"
                >
                  {showConfirmPassword ? <FaEyeSlash size={18} /> : <FaEye size={18} />}
                </button>
              </div>
              {errors.confirmarSenha && <span className="form-error">{errors.confirmarSenha}</span>}
            </div>

            <div className="form-field">
              <label
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 10,
                  textTransform: 'none',
                  fontSize: '0.82rem',
                  color: 'var(--gray)',
                  cursor: 'pointer',
                  lineHeight: 1.45,
                }}
              >
                <input
                  type="checkbox"
                  name="aceitaTermos"
                  checked={form.aceitaTermos}
                  onChange={handleChange}
                  disabled={isLoading}
                  style={{ width: 16, height: 16, marginTop: 2, accentColor: 'var(--red)', flexShrink: 0 }}
                />
                <span>
                  Li e concordo com os{' '}
                  <Link to="/termos-de-uso" style={{ color: 'var(--white)', textDecoration: 'underline' }}>
                    Termos de Uso
                  </Link>{' '}
                  e a{' '}
                  <Link to="/politica-de-privacidade" style={{ color: 'var(--white)', textDecoration: 'underline' }}>
                    Política de Privacidade (LGPD)
                  </Link>
                  .
                </span>
              </label>
              {errors.aceitaTermos && <span className="form-error">{errors.aceitaTermos}</span>}
            </div>

            <button type="submit" className="btn btn-primary btn-block" disabled={isLoading}>
              {isLoading ? 'Criando Conta...' : 'Criar Conta'}
            </button>
          </form>

          <div className="auth-links">
            <span>
              Já possui conta? <Link to="/login">Fazer login</Link>
            </span>
          </div>
        </motion.div>
      </div>
    </div>
  )
}