import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { FaShoppingCart, FaHeart, FaRegHeart, FaTag, FaCrown } from 'react-icons/fa'
import toast from 'react-hot-toast'
import { EASE_AUTO } from './MotionPrimitives'
import { useCart } from '../context/CartContext'
import { useFavorites } from '../context/FavoritesContext'
import { formatCurrency } from '../utils/formatCurrency'
import { getCategoryBySlug } from '../data/categories'
import { isReferenceImageUrl } from '../utils/productReferenceImages'
import './ProductCard.css'

export default function ProductCard({ product }) {
  const { addToCart } = useCart()
  const { isFavorite, toggleFavorite } = useFavorites()
  const category = getCategoryBySlug(product.category)
  const categoryLabel = product.categoryName || category?.name
  const favorited = isFavorite(product.id)
  const hasPromo =
    Number(product.discountPercent) > 0 && Number(product.originalPrice) > Number(product.price)
  const hasClubeTeaser =
    Number(product.clubePrice) > 0 && Number(product.clubePrice) < Number(product.price)
  const stockCount = typeof product.stock === 'number' ? product.stock : 99
  const isOutOfStock = stockCount <= 0
  const isLowStock = stockCount > 0 && stockCount <= 5
  const isIllustrative = isReferenceImageUrl(product.image)

  const handleAdd = (e) => {
    e.preventDefault()
    if (isOutOfStock) {
      toast.error('Produto temporariamente esgotado.')
      return
    }
    addToCart(product, 1)
    toast.success(`${product.name} adicionado ao carrinho`)
  }

  const handleToggleFavorite = (e) => {
    e.preventDefault()
    e.stopPropagation()
    toggleFavorite(product)
  }

  return (
    <motion.article
      className="product-card panel"
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{ duration: 0.32, ease: EASE_AUTO }}
    >
      <div className="product-card-media-wrap">
        <Link to={`/produto/${product.id}`} className="product-card-media">
          <img
            src={product.image}
            alt={product.name}
            loading="lazy"
            className={isOutOfStock ? 'is-soldout-img' : ''}
          />
          {isOutOfStock ? (
            <span className="product-card-soldout-tag mono">Esgotado</span>
          ) : hasPromo ? (
            <>
              <span className={`product-card-promo-tag mono ${product.promoClubeExclusiva ? 'is-clube' : ''}`}>
                {product.promoClubeExclusiva ? <FaCrown /> : <FaTag />} {product.promoBadge || 'OFERTA'}
              </span>
              {categoryLabel && (
                <span className="product-card-cat-pill mono">{categoryLabel}</span>
              )}
            </>
          ) : (
            categoryLabel && <span className="product-card-tag">{categoryLabel}</span>
          )}
          {isIllustrative && (
            <span
              className="mono"
              style={{
                position: 'absolute',
                left: 8,
                bottom: 8,
                padding: '2px 7px',
                borderRadius: 4,
                fontSize: '0.62rem',
                letterSpacing: '0.03em',
                background: 'rgba(11, 11, 14, 0.78)',
                border: '1px solid rgba(255, 255, 255, 0.14)',
                color: '#d4d4d8',
                backdropFilter: 'blur(4px)',
              }}
              title="Imagem ilustrativa de referência do tipo de peça"
            >
              Foto ilustrativa
            </span>
          )}
        </Link>
        <motion.button
          type="button"
          className={`product-card-fav ${favorited ? 'is-active' : ''}`}
          onClick={handleToggleFavorite}
          whileTap={{ scale: 0.82 }}
          whileHover={{ scale: 1.12 }}
          aria-label={favorited ? 'Remover dos favoritos' : 'Salvar nos favoritos'}
          title={favorited ? 'Remover dos favoritos' : 'Salvar nos favoritos'}
        >
          {favorited ? <FaHeart /> : <FaRegHeart />}
        </motion.button>
      </div>
      <div className="product-card-body">
        <span className="product-card-brand mono">{product.manufacturer}</span>
        <h3 className="product-card-name">{product.name}</h3>
        <div className="product-card-price-block">
          {hasPromo && (
            <span className="product-card-old-price mono">
              {formatCurrency(product.originalPrice)}
            </span>
          )}
          <div className="product-card-price-row">
            <p className="product-card-price mono">{formatCurrency(product.price)}</p>
            {hasPromo && (
              <span className="product-card-discount-pill mono">
                {product.discountPercent}% OFF
              </span>
            )}
          </div>
          {hasClubeTeaser && (
            <Link to="/login" className="product-card-clube-teaser mono" title="Faça login ou cadastre-se para pagar com preço Clube GuinaCar">
              <FaCrown /> Clube GuinaCar: <strong>{formatCurrency(product.clubePrice)}</strong>
              {product.clubeDiscountPercent ? ` (-${product.clubeDiscountPercent}%)` : ''}
            </Link>
          )}
          {isLowStock && (
            <span className="product-card-lowstock mono">
              Últimas {stockCount} {stockCount === 1 ? 'unidade' : 'unidades'}
            </span>
          )}
        </div>
        <div className="product-card-actions">
          <Link to={`/produto/${product.id}`} className="btn btn-outline">
            Ver detalhes
          </Link>
          <button
            className="btn btn-primary"
            onClick={handleAdd}
            disabled={isOutOfStock}
            title={isOutOfStock ? 'Produto esgotado no momento' : 'Adicionar ao carrinho'}
          >
            <FaShoppingCart /> {isOutOfStock ? 'Esgotado' : 'Adicionar'}
          </button>
        </div>
      </div>
    </motion.article>
  )
}
