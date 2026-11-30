import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { FaShoppingCart, FaArrowLeft, FaHeart, FaRegHeart, FaTag } from 'react-icons/fa'
import toast from 'react-hot-toast'
import Breadcrumb from '../components/Breadcrumb'
import NotFound from './NotFound'
import { useCart } from '../context/CartContext'
import { useFavorites } from '../context/FavoritesContext'
import { fetchProductBySlug } from '../services/productsApi'
import { getCategoryBySlug } from '../data/categories'
import { getBrandBySlug } from '../data/brands'
import { formatCurrency } from '../utils/formatCurrency'
import './ProductDetail.css'

export default function ProductDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { addToCart } = useCart()
  const { isFavorite, toggleFavorite } = useFavorites()

  const [product, setProduct] = useState(null)
  const [loading, setLoading] = useState(true)
  const [selectedImg, setSelectedImg] = useState('')
  const [quantity, setQuantity] = useState(1)

  useEffect(() => {
    let active = true
    setLoading(true)
    fetchProductBySlug(id)
      .then((found) => {
        if (!active) return
        setProduct(found)
        setSelectedImg(found?.images?.[0] || found?.image || '')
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

  const handleAdd = () => {
    addToCart(product, quantity)
    toast.success(`${quantity}x ${product.name} adicionado ao carrinho`)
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
            <div className="product-detail-image panel">
              <img src={selectedImg || product.image} alt={product.name} />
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
                <span className="product-detail-promo-badge mono">
                  <FaTag /> {product.promoBadge || 'OFERTA'}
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
                  Você economiza <strong>{formatCurrency(promoSavings)}</strong> nesta oferta
                  {promoEndsLabel ? ` · Válida até ${promoEndsLabel}` : ''}
                </span>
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

            <div className="product-detail-buy">
              <div className="product-qty">
                <button type="button" onClick={() => setQuantity((q) => Math.max(1, q - 1))} aria-label="Diminuir quantidade">−</button>
                <span className="mono">{quantity}</span>
                <button type="button" onClick={() => setQuantity((q) => q + 1)} aria-label="Aumentar quantidade">+</button>
              </div>
              <button className="btn btn-primary" onClick={handleAdd}>
                <FaShoppingCart /> Adicionar ao carrinho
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
          </div>
        </div>
      </div>
    </div>
  )
}
