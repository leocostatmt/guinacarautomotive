import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import {
  FaShoppingCart,
  FaArrowLeft,
  FaHeart,
  FaRegHeart,
  FaTag,
  FaTruck,
  FaStore,
  FaCrown,
} from 'react-icons/fa'
import toast from 'react-hot-toast'
import Breadcrumb from '../components/Breadcrumb'
import NotFound from './NotFound'
import { useCart } from '../context/CartContext'
import { useFavorites } from '../context/FavoritesContext'
import { fetchProductBySlug, quoteShipping } from '../services/productsApi'
import { trackProductView } from '../services/userActivityApi'
import { getCategoryBySlug } from '../data/categories'
import { getBrandBySlug } from '../data/brands'
import { formatCurrency } from '../utils/formatCurrency'
import { isReferenceImageUrl } from '../utils/productReferenceImages'
import './ProductDetail.css'

function formatCepMask(value = '') {
  const digits = value.replace(/\D/g, '').slice(0, 8)
  return digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits
}

export default function ProductDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { addToCart } = useCart()
  const { isFavorite, toggleFavorite } = useFavorites()

  const [product, setProduct] = useState(null)
  const [loading, setLoading] = useState(true)
  const [selectedImg, setSelectedImg] = useState('')
  const [quantity, setQuantity] = useState(1)

  const [cepInput, setCepInput] = useState('')
  const [shippingLoading, setShippingLoading] = useState(false)
  const [shippingError, setShippingError] = useState('')
  const [shippingQuotes, setShippingQuotes] = useState([])

  useEffect(() => {
    let active = true
    setLoading(true)
    fetchProductBySlug(id)
      .then((found) => {
        if (!active) return
        setProduct(found)
        setSelectedImg(found?.images?.[0] || found?.image || '')
        if (found?.slug) {
          trackProductView(found.slug)
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [id])

  if (loading) {
    return (
      <div className="page">
        <div className="container page-section">
          <div className="skeleton" style={{ height: 420 }} />
        </div>
      </div>
    )
  }

  if (!product) return <NotFound />

  const favorited = isFavorite(product.id)
  const category = getCategoryBySlug(product.category)
  const gallery =
    Array.isArray(product.images) && product.images.length > 0
      ? product.images
      : product.image
        ? [product.image]
        : []

  const compatList = Array.isArray(product.compatibilidades) ? product.compatibilidades : []
  const compatibleBrands = (product.vehicleBrands || []).map(getBrandBySlug).filter(Boolean)
  const hasPromo =
    Number(product.discountPercent) > 0 && Number(product.originalPrice) > Number(product.price)
  const promoSavings = hasPromo
    ? Math.max(0, Number(product.originalPrice) - Number(product.price))
    : 0
  const promoEndsLabel =
    hasPromo && product.promoEndsAt
      ? new Date(product.promoEndsAt).toLocaleDateString('pt-BR', {
          day: '2-digit',
          month: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
        })
      : null

  const stockCount = typeof product.stock === 'number' ? product.stock : 99
  const isOutOfStock = stockCount <= 0
  const isLowStock = stockCount > 0 && stockCount <= 5

  const handleAdd = () => {
    if (isOutOfStock) {
      toast.error('Produto esgotado no momento.')
      return
    }
    const safeQty = Math.min(quantity, stockCount)
    addToCart(product, safeQty)
    toast.success(`${safeQty}x ${product.name} adicionado ao carrinho`)
  }

  const handleQuoteShipping = async (e) => {
    e.preventDefault()
    const cepLimpo = cepInput.replace(/\D/g, '')
    if (cepLimpo.length !== 8) {
      setShippingError('Informe um CEP válido com 8 dígitos.')
      return
    }
    setShippingLoading(true)
    setShippingError('')
    try {
      const opcoes = await quoteShipping(cepLimpo, [
        { produtoSlug: product.slug || product.id, quantidade: quantity },
      ])
      setShippingQuotes(opcoes)
    } catch (err) {
      setShippingQuotes([])
      setShippingError(err.message || 'Não foi possível calcular o frete agora.')
    } finally {
      setShippingLoading(false)
    }
  }

  return (
    <div className="page">
      <div className="container page-section">
        <button className="btn-voltar" onClick={() => navigate(-1)} aria-label="Voltar para a página anterior">
          <FaArrowLeft /> Voltar
        </button>

        <Breadcrumb
          items={[
            { label: 'Catálogo', to: '/catalogo' },
            ...(category
              ? [{ label: category.name, to: `/categorias/${category.slug}` }]
              : product.categoryName
                ? [{ label: product.categoryName }]
                : []),
            { label: product.name },
          ]}
        />

        <div className="product-detail">
          <div className="product-detail-media-col">
            <div className="product-detail-image panel" style={{ position: 'relative' }}>
              <img src={selectedImg || product.image} alt={product.name} />
              {isReferenceImageUrl(selectedImg || product.image) && (
                <span
                  className="mono"
                  style={{
                    position: 'absolute',
                    left: 12,
                    bottom: 12,
                    padding: '4px 10px',
                    borderRadius: 6,
                    fontSize: '0.72rem',
                    background: 'rgba(11, 11, 14, 0.82)',
                    border: '1px solid rgba(255, 255, 255, 0.16)',
                    color: '#e4e4e7',
                    backdropFilter: 'blur(6px)',
                  }}
                >
                  Imagem meramente ilustrativa (referência do formato da peça)
                </span>
              )}
            </div>
            {gallery.length > 1 && (
              <div className="product-detail-thumbs">
                {gallery.map((url, idx) => (
                  <button
                    key={url + idx}
                    type="button"
                    className={`product-detail-thumb ${(selectedImg || product.image) === url ? 'is-active' : ''}`}
                    onClick={() => setSelectedImg(url)}
                  >
                    <img src={url} alt={`${product.name} - foto ${idx + 1}`} />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="product-detail-info">
            <div className="product-detail-top-meta">
              <span className="eyebrow mono">{product.manufacturer}</span>
              {hasPromo && (
                <span
                  className="product-detail-promo-badge mono"
                  style={
                    product.promoClubeExclusiva
                      ? { background: 'linear-gradient(135deg, #b45309 0%, #f59e0b 100%)', color: '#0b0b0c', fontWeight: 800 }
                      : undefined
                  }
                >
                  {product.promoClubeExclusiva ? <FaCrown /> : <FaTag />} {product.promoBadge || 'OFERTA'}
                </span>
              )}
            </div>
            <h1 className="product-detail-title">{product.name}</h1>

            <div className="product-detail-price-box">
              {hasPromo && (
                <span className="product-detail-old-price mono">
                  {formatCurrency(product.originalPrice)}
                </span>
              )}
              <div className="product-detail-price-row">
                <p className="product-detail-price mono">{formatCurrency(product.price)}</p>
                {hasPromo && (
                  <span className="product-detail-discount-pill mono">
                    {product.discountPercent}% OFF
                  </span>
                )}
              </div>
              {hasPromo && (
                <span className="product-detail-savings">
                  {product.promoClubeExclusiva ? 'Benefício Clube GuinaCar: você economiza ' : 'Você economiza '}
                  <strong>{formatCurrency(promoSavings)}</strong> nesta oferta
                  {promoEndsLabel ? ` · Válida até ${promoEndsLabel}` : ''}
                </span>
              )}
              {Number(product.clubePrice) > 0 && Number(product.clubePrice) < Number(product.price) && (
                <Link
                  to="/login"
                  className="mono"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    marginTop: 8,
                    padding: '8px 12px',
                    borderRadius: 6,
                    border: '1px solid rgba(245, 158, 11, 0.5)',
                    background: 'rgba(245, 158, 11, 0.12)',
                    color: '#fde68a',
                    fontSize: '0.8rem',
                    textDecoration: 'none',
                  }}
                >
                  <FaCrown style={{ color: '#f59e0b' }} />
                  <span>
                    Preço <strong>Clube GuinaCar</strong>:{' '}
                    <strong style={{ color: '#4ade80' }}>{formatCurrency(product.clubePrice)}</strong>
                    {product.clubeDiscountPercent ? ` (-${product.clubeDiscountPercent}%)` : ''} ·{' '}
                    <u>Entre ou cadastre-se grátis</u>
                  </span>
                </Link>
              )}
            </div>

            {product.description && <p className="product-detail-description">{product.description}</p>}

            {product.specs && product.specs.length > 0 && (
              <div className="product-detail-specs">
                <h3>Especificações</h3>
                <ul>
                  {product.specs.map((spec, idx) => (
                    <li key={`${spec.label}-${idx}`}>
                      <span className="mono">{spec.label}</span>
                      <span>{spec.value}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {(compatList.length > 0 || compatibleBrands.length > 0) && (
              <div className="product-detail-compat">
                <h3>Aplicações / Compatibilidade com veículos</h3>
                {compatList.length > 0 ? (
                  <div className="product-detail-compat-list">
                    {compatList.map((c, idx) => (
                      <div key={`${c.modeloId}-${idx}`} className="product-detail-compat-card">
                        <div className="product-detail-compat-head">
                          <strong>
                            {c.montadora} {c.modelo}
                          </strong>
                          <span className="product-detail-compat-year mono">
                            {c.anoInicio}–{c.anoFim || 'Atual'}
                          </span>
                        </div>
                        {(c.motorizacao || c.versao || c.observacoesTecnicas) && (
                          <div className="product-detail-compat-meta">
                            {c.motorizacao && (
                              <span className="compat-meta-pill mono">Motor: {c.motorizacao}</span>
                            )}
                            {c.versao && (
                              <span className="compat-meta-pill mono">Versão: {c.versao}</span>
                            )}
                            {c.observacoesTecnicas && (
                              <span className="compat-meta-obs">{c.observacoesTecnicas}</span>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="product-detail-compat-tags">
                    {compatibleBrands.map((b) => (
                      <span key={b.slug} className="mono">{b.name}</span>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="product-detail-stock-row">
              {isOutOfStock ? (
                <span className="product-stock-pill is-out mono">Produto esgotado no momento</span>
              ) : isLowStock ? (
                <span className="product-stock-pill is-low mono">
                  Restam apenas {stockCount} {stockCount === 1 ? 'unidade' : 'unidades'} em estoque
                </span>
              ) : (
                <span className="product-stock-pill is-ok mono">Em estoque · Envio imediato</span>
              )}
            </div>

            <div className="product-detail-buy">
              <div className="product-qty">
                <button
                  type="button"
                  disabled={isOutOfStock || quantity <= 1}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Diminuir quantidade"
                >
                  −
                </button>
                <span className="mono">{isOutOfStock ? 0 : quantity}</span>
                <button
                  type="button"
                  disabled={isOutOfStock || quantity >= stockCount}
                  onClick={() => setQuantity((q) => Math.min(stockCount, q + 1))}
                  aria-label="Aumentar quantidade"
                >
                  +
                </button>
              </div>
              <button className="btn btn-primary" onClick={handleAdd} disabled={isOutOfStock}>
                <FaShoppingCart /> {isOutOfStock ? 'Produto esgotado' : 'Adicionar ao carrinho'}
              </button>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => toggleFavorite(product)}
                aria-label={favorited ? 'Remover dos favoritos' : 'Salvar nos favoritos'}
              >
                {favorited ? <FaHeart style={{ color: 'var(--red)' }} /> : <FaRegHeart />}
                {favorited ? 'Favoritado' : 'Favoritar'}
              </button>
            </div>

            {/* Simulador de Frete (Melhor Envio) */}
            <div className="product-shipping-box">
              <div className="product-shipping-head">
                <strong>
                  <FaTruck /> Calcular frete e prazo
                </strong>
                <span className="mono">Frete grátis a partir de R$ 300</span>
              </div>
              <form className="product-shipping-form" onSubmit={handleQuoteShipping}>
                <input
                  type="text"
                  className="mono"
                  value={cepInput}
                  onChange={(e) => {
                    setCepInput(formatCepMask(e.target.value))
                    setShippingError('')
                  }}
                  placeholder="Digite seu CEP (00000-000)"
                  maxLength={9}
                  aria-label="CEP para cálculo de frete"
                />
                <button type="submit" className="btn btn-outline" disabled={shippingLoading}>
                  {shippingLoading ? 'Calculando...' : 'Calcular'}
                </button>
              </form>
              {shippingError && <span className="product-shipping-error">{shippingError}</span>}
              {shippingQuotes.length > 0 && (
                <ul className="product-shipping-results">
                  {shippingQuotes.map((opt) => (
                    <li key={opt.id}>
                      <div className="product-shipping-opt-info">
                        <strong>
                          {opt.tipoEntrega === 'RETIRADA' ? <FaStore /> : <FaTruck />} {opt.nome}
                        </strong>
                        <span>{opt.prazoTexto}</span>
                      </div>
                      <span
                        className={`product-shipping-opt-price mono ${Number(opt.valor) === 0 ? 'is-free' : ''}`}
                      >
                        {Number(opt.valor) === 0 ? 'Grátis' : formatCurrency(Number(opt.valor))}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
