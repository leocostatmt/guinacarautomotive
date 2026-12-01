import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  FaMinus,
  FaPlus,
  FaTrash,
  FaShoppingBag,
  FaArrowLeft,
  FaTicketAlt,
  FaTimes,
  FaTruck,
} from 'react-icons/fa'
import toast from 'react-hot-toast'
import Breadcrumb from '../components/Breadcrumb'
import { useCart } from '../context/CartContext'
import { useAuth } from '../context/AuthContext'
import { validateCoupon, quoteShipping } from '../services/productsApi'
import { formatCurrency } from '../utils/formatCurrency'
import './Cart.css'

const PENDING_COUPON_KEY = 'guinacar_pending_coupon'

function formatCepMask(value = '') {
  const digits = value.replace(/\D/g, '').slice(0, 8)
  return digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits
}

export default function Cart() {
  const { items, removeFromCart, updateQuantity, subtotal, shipping } = useCart()
  const navigate = useNavigate()
  const { isLoggedIn } = useAuth()

  const [couponInput, setCouponInput] = useState('')
  const [appliedCoupon, setAppliedCoupon] = useState(null)
  const [couponLoading, setCouponLoading] = useState(false)
  const [couponError, setCouponError] = useState('')

  const [cepInput, setCepInput] = useState('')
  const [shippingQuotes, setShippingQuotes] = useState([])
  const [shippingLoading, setShippingLoading] = useState(false)
  const [shippingError, setShippingError] = useState('')

  // Restaura cupom salvo na sessão caso o usuário volte ao carrinho
  useEffect(() => {
    const saved = sessionStorage.getItem(PENDING_COUPON_KEY)
    if (saved && subtotal > 0) {
      setCouponInput(saved)
      validateCoupon(saved, subtotal)
        .then((data) => {
          setAppliedCoupon(data)
          setCouponError('')
        })
        .catch(() => {
          sessionStorage.removeItem(PENDING_COUPON_KEY)
          setAppliedCoupon(null)
        })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Recalcula o desconto se o subtotal mudar enquanto há cupom aplicado
  useEffect(() => {
    if (!appliedCoupon) return
    if (subtotal <= 0) {
      setAppliedCoupon(null)
      sessionStorage.removeItem(PENDING_COUPON_KEY)
      return
    }
    let active = true
    validateCoupon(appliedCoupon.codigo, subtotal)
      .then((data) => {
        if (active) setAppliedCoupon(data)
      })
      .catch((err) => {
        if (active) {
          setAppliedCoupon(null)
          sessionStorage.removeItem(PENDING_COUPON_KEY)
          toast.error(err.message || 'Cupom removido após alteração no carrinho.')
        }
      })
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtotal])

  const handleApplyCoupon = async (e) => {
    e.preventDefault()
    const code = couponInput.trim().toUpperCase().replace(/\s+/g, '')
    if (!code) {
      setCouponError('Digite o código do cupom.')
      return
    }
    setCouponLoading(true)
    setCouponError('')
    try {
      const data = await validateCoupon(code, subtotal)
      setAppliedCoupon(data)
      setCouponInput(data.codigo)
      sessionStorage.setItem(PENDING_COUPON_KEY, data.codigo)
      toast.success(`Cupom ${data.codigo} aplicado! Desconto de ${formatCurrency(Number(data.descontoCalculado))}`)
    } catch (err) {
      setCouponError(err.message || 'Cupom inválido ou expirado.')
    } finally {
      setCouponLoading(false)
    }
  }

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null)
    setCouponInput('')
    setCouponError('')
    sessionStorage.removeItem(PENDING_COUPON_KEY)
    toast.success('Cupom removido.')
  }

  const handleQuoteShipping = async (e) => {
    e.preventDefault()
    const clean = cepInput.replace(/\D/g, '')
    if (clean.length !== 8) {
      setShippingError('Informe um CEP válido com 8 dígitos.')
      return
    }
    setShippingLoading(true)
    setShippingError('')
    try {
      const opcoes = await quoteShipping(
        clean,
        items.map((item) => ({ produtoSlug: item.id, quantidade: item.quantity }))
      )
      setShippingQuotes(opcoes)
    } catch (err) {
      setShippingQuotes([])
      setShippingError(err.message || 'Não foi possível cotar o frete agora.')
    } finally {
      setShippingLoading(false)
    }
  }

  const lowestQuotedShipping =
    shippingQuotes.length > 0
      ? Math.min(...shippingQuotes.filter((o) => o.tipoEntrega !== 'RETIRADA').map((o) => Number(o.valor)))
      : null
  const displayShipping =
    lowestQuotedShipping !== null && Number.isFinite(lowestQuotedShipping)
      ? lowestQuotedShipping
      : shipping

  const couponDiscount = appliedCoupon ? Number(appliedCoupon.descontoCalculado) || 0 : 0
  const totalWithCoupon = Math.max(0, Number((subtotal + displayShipping - couponDiscount).toFixed(2)))

  const handleCheckout = () => {
    if (!isLoggedIn) {
      toast.error('Faça login para continuar para o checkout!')
      navigate('/login', { state: { from: '/checkout' } })
      return
    }
    navigate('/checkout', { state: { coupon: appliedCoupon } })
  }

  return (
    <div className="page">
      <div className="container page-section">
        <button className="btn-voltar" onClick={() => navigate(-1)} aria-label="Voltar para a página anterior">
          <FaArrowLeft /> Voltar
        </button>

        <Breadcrumb items={[{ label: 'Carrinho' }]} />
        <span className="eyebrow">Seu pedido</span>
        <h1 className="section-heading">Carrinho de compras</h1>

        {items.length === 0 ? (
          <div className="cart-empty panel">
            <FaShoppingBag />
            <p>Seu carrinho está vazio.</p>
            <Link to="/catalogo" className="btn btn-primary">Ver Catálogo</Link>
          </div>
        ) : (
          <div className="cart-layout">
            <div className="cart-items">
              {items.map((item) => (
                <div key={item.id} className="cart-item panel">
                  <img src={item.image} alt={item.name} />
                  <div className="cart-item-info">
                    <h3>{item.name}</h3>
                    <span className="mono cart-item-price">{formatCurrency(item.price)}</span>
                  </div>
                  <div className="cart-item-qty">
                    <button onClick={() => updateQuantity(item.id, item.quantity - 1)} aria-label="Diminuir quantidade">
                      <FaMinus />
                    </button>
                    <span className="mono">{item.quantity}</span>
                    <button onClick={() => updateQuantity(item.id, item.quantity + 1)} aria-label="Aumentar quantidade">
                      <FaPlus />
                    </button>
                  </div>
                  <span className="mono cart-item-total">{formatCurrency(item.price * item.quantity)}</span>
                  <button className="cart-item-remove" onClick={() => removeFromCart(item.id)} aria-label="Remover item">
                    <FaTrash />
                  </button>
                </div>
              ))}
            </div>

            <aside className="cart-summary panel">
              <h3>Resumo do pedido</h3>

              <div className="cart-coupon-box">
                <label htmlFor="cart-coupon-input" className="cart-coupon-label mono">
                  <FaTicketAlt /> Cupom de desconto
                </label>
                {appliedCoupon ? (
                  <div className="cart-coupon-applied">
                    <div className="cart-coupon-applied-info">
                      <strong className="mono">{appliedCoupon.codigo}</strong>
                      <span>
                        {appliedCoupon.descricao ||
                          `Desconto de ${formatCurrency(couponDiscount)}`}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="cart-coupon-remove"
                      onClick={handleRemoveCoupon}
                      aria-label="Remover cupom"
                      title="Remover cupom"
                    >
                      <FaTimes />
                    </button>
                  </div>
                ) : (
                  <form className="cart-coupon-form" onSubmit={handleApplyCoupon}>
                    <input
                      id="cart-coupon-input"
                      type="text"
                      className="mono"
                      style={{ textTransform: 'uppercase' }}
                      value={couponInput}
                      onChange={(e) => {
                        setCouponInput(e.target.value)
                        setCouponError('')
                      }}
                      placeholder="Digite seu cupom"
                      maxLength={40}
                    />
                    <button
                      type="submit"
                      className="btn btn-outline btn-sm"
                      disabled={couponLoading}
                    >
                      {couponLoading ? '...' : 'Aplicar'}
                    </button>
                  </form>
                )}
                {couponError && <span className="cart-coupon-error">{couponError}</span>}
              </div>

              <div className="cart-coupon-box">
                <label htmlFor="cart-cep-input" className="cart-coupon-label mono">
                  <FaTruck /> Simular frete (Melhor Envio)
                </label>
                <form className="cart-coupon-form" onSubmit={handleQuoteShipping}>
                  <input
                    id="cart-cep-input"
                    type="text"
                    className="mono"
                    value={cepInput}
                    onChange={(e) => {
                      setCepInput(formatCepMask(e.target.value))
                      setShippingError('')
                    }}
                    placeholder="00000-000"
                    maxLength={9}
                  />
                  <button
                    type="submit"
                    className="btn btn-outline btn-sm"
                    disabled={shippingLoading}
                  >
                    {shippingLoading ? '...' : 'Calcular'}
                  </button>
                </form>
                {shippingError && <span className="cart-coupon-error">{shippingError}</span>}
                {shippingQuotes.length > 0 && (
                  <ul className="cart-shipping-quotes">
                    {shippingQuotes.slice(0, 3).map((opt) => (
                      <li key={opt.id}>
                        <span>
                          <strong>{opt.nome}</strong>
                          <small>{opt.prazoTexto}</small>
                        </span>
                        <span className={`mono ${Number(opt.valor) === 0 ? 'is-free' : ''}`}>
                          {Number(opt.valor) === 0 ? 'Grátis' : formatCurrency(Number(opt.valor))}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="cart-summary-row">
                <span>Subtotal</span>
                <span className="mono">{formatCurrency(subtotal)}</span>
              </div>
              {couponDiscount > 0 && (
                <div className="cart-summary-row cart-summary-discount">
                  <span>Cupom ({appliedCoupon.codigo})</span>
                  <span className="mono">- {formatCurrency(couponDiscount)}</span>
                </div>
              )}
              <div className="cart-summary-row">
                <span>Frete estimado</span>
                <span className="mono">
                  {displayShipping === 0 ? 'Grátis' : formatCurrency(displayShipping)}
                </span>
              </div>
              <div className="cart-summary-row cart-summary-total">
                <span>Total</span>
                <span className="mono">{formatCurrency(totalWithCoupon)}</span>
              </div>
              <button className="btn btn-primary btn-block" onClick={handleCheckout}>
                Continuar para o Checkout
              </button>
            </aside>
          </div>
        )}
      </div>
    </div>
  )
}
