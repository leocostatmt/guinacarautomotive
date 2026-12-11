import { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  FaEye,
  FaSearch,
  FaShoppingBag,
  FaBolt,
  FaTrashAlt,
  FaTimes,
  FaShoppingCart,
  FaRedo,
  FaClock,
  FaArrowRight,
  FaWrench,
} from 'react-icons/fa'
import AccountLayout from '../components/AccountLayout'
import ProductCard from '../components/ProductCard'
import { useCart } from '../context/CartContext'
import {
  fetchViewedProducts,
  removeViewedProduct,
  clearViewedProducts,
  fetchSearchHistory,
  removeSearchHistoryItem,
  clearSearchHistory,
  fetchPurchaseHistory,
  fetchRecommendations,
} from '../services/userActivityApi'
import { formatCurrency } from '../utils/formatCurrency'

const TABS = [
  { key: 'VISTOS', label: 'Vistos recentemente', icon: <FaEye /> },
  { key: 'BUSCAS', label: 'Pesquisas recentes', icon: <FaSearch /> },
  { key: 'COMPRAS', label: 'Histórico de compras', icon: <FaShoppingBag /> },
  { key: 'RECOMENDADOS', label: 'Recomendados p/ você', icon: <FaBolt /> },
]

function formatDateTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function MyHistory() {
  const navigate = useNavigate()
  const { addToCart } = useCart()

  const [tab, setTab] = useState('VISTOS')
  const [loading, setLoading] = useState(true)
  const [viewed, setViewed] = useState([])
  const [searches, setSearches] = useState([])
  const [purchases, setPurchases] = useState([])
  const [recommendations, setRecommendations] = useState([])

  const loadAll = useCallback(async () => {
    setLoading(true)
    try {
      const [v, s, c, r] = await Promise.all([
        fetchViewedProducts(24),
        fetchSearchHistory(24),
        fetchPurchaseHistory(),
        fetchRecommendations(12),
      ])
      setViewed(v)
      setSearches(s)
      setPurchases(c)
      setRecommendations(r)
    } catch {
      toast.error('Erro ao carregar seu histórico.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  const handleRemoveViewed = async (slug) => {
    try {
      await removeViewedProduct(slug)
      setViewed((prev) => prev.filter((item) => item.produto?.slug !== slug))
      toast.success('Produto removido do histórico.')
    } catch {
      toast.error('Não foi possível remover este item.')
    }
  }

  const handleClearViewed = async () => {
    try {
      await clearViewedProducts()
      setViewed([])
      toast.success('Histórico de produtos visualizados limpo.')
    } catch {
      toast.error('Erro ao limpar histórico.')
    }
  }

  const handleRemoveSearch = async (id) => {
    try {
      await removeSearchHistoryItem(id)
      setSearches((prev) => prev.filter((s) => s.id !== id))
    } catch {
      toast.error('Erro ao remover pesquisa.')
    }
  }

  const handleClearSearches = async () => {
    try {
      await clearSearchHistory()
      setSearches([])
      toast.success('Histórico de pesquisas limpo.')
    } catch {
      toast.error('Erro ao limpar pesquisas.')
    }
  }

  const handleRepeatSearch = (item) => {
    const params = new URLSearchParams()
    if (item.termo) params.set('busca', item.termo)
    if (item.categoriaSlug) params.set('categoria', item.categoriaSlug)
    if (item.montadoraSlug) params.set('marca', item.montadoraSlug)
    navigate(`/catalogo?${params.toString()}`)
  }

  const handleBuyAgain = (item) => {
    const productPayload = item.produtoAtual || {
      id: item.produtoSlug,
      slug: item.produtoSlug,
      name: item.nome,
      price: Number(item.ultimoPrecoPago),
      image: item.imagem || '',
    }
    if (item.produtoAtual && item.produtoAtual.stock <= 0) {
      toast.error('Este produto está esgotado no momento.')
      return
    }
    addToCart(productPayload, 1)
    toast.success(`${item.nome} adicionado ao carrinho!`)
    navigate('/carrinho')
  }

  const tabCounts = {
    VISTOS: viewed.length,
    BUSCAS: searches.length,
    COMPRAS: purchases.length,
    RECOMENDADOS: recommendations.length,
  }

  return (
    <AccountLayout
      eyebrow="Sua atividade na loja"
      title="Meu Histórico & Recomendações"
      subtitle="Retome de onde parou: reveja peças visitadas, pesquisas recentes, compras anteriores e ofertas selecionadas para você."
      breadcrumbLabel="Meu Histórico"
    >
      <div className="history-tabs">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            className={`history-tab-btn ${tab === t.key ? 'is-active' : ''}`}
            onClick={() => setTab(t.key)}
          >
            {t.icon}
            <span>{t.label}</span>
            {tabCounts[t.key] > 0 && (
              <span className="history-tab-count mono">{tabCounts[t.key]}</span>
            )}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="history-grid">
          <div className="skeleton" style={{ height: 320 }} />
          <div className="skeleton" style={{ height: 320 }} />
          <div className="skeleton" style={{ height: 320 }} />
        </div>
      ) : (
        <>
          {/* ABA 1: PRODUTOS VISTOS RECENTEMENTE */}
          {tab === 'VISTOS' && (
            <div className="history-section">
              {viewed.length > 0 && (
                <div className="history-bar">
                  <span className="mono">{viewed.length} produto(s) visitado(s) recentemente</span>
                  <button type="button" className="history-clear-btn mono" onClick={handleClearViewed}>
                    <FaTrashAlt /> Limpar histórico de visitas
                  </button>
                </div>
              )}

              {viewed.length === 0 ? (
                <div className="account-empty panel">
                  <FaEye />
                  <h3>Nenhum produto visualizado ainda</h3>
                  <p>
                    Conforme você explora o catálogo, salvamos aqui as peças que você visitou para
                    facilitar sua comparação e enviar ofertas relevantes.
                  </p>
                  <Link to="/catalogo" className="btn btn-primary">
                    Explorar Catálogo
                  </Link>
                </div>
              ) : (
                <div className="history-grid">
                  {viewed.map((item) => {
                    const prod = item.produto
                    if (!prod) return null
                    return (
                      <div key={item.id} className="history-product-wrap">
                        <button
                          type="button"
                          className="history-remove-pill"
                          title="Remover do histórico"
                          onClick={() => handleRemoveViewed(prod.slug)}
                        >
                          <FaTimes />
                        </button>
                        <div className="history-visit-meta mono">
                          <FaClock size={10} /> Visto em {formatDateTime(item.visualizadoEm)}
                          {item.visualizacoes > 1 ? ` · ${item.visualizacoes}x` : ''}
                        </div>
                        <ProductCard product={prod} />
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {/* ABA 2: PESQUISAS RECENTES */}
          {tab === 'BUSCAS' && (
            <div className="history-section">
              {searches.length > 0 && (
                <div className="history-bar">
                  <span className="mono">{searches.length} busca(s) registrada(s)</span>
                  <button type="button" className="history-clear-btn mono" onClick={handleClearSearches}>
                    <FaTrashAlt /> Limpar histórico de pesquisas
                  </button>
                </div>
              )}

              {searches.length === 0 ? (
                <div className="account-empty panel">
                  <FaSearch />
                  <h3>Seu histórico de pesquisas está vazio</h3>
                  <p>
                    Suas pesquisas por peças, marcas ou veículos aparecem aqui para você retomar com
                    1 clique — e nos ajudam a recomendar ofertas compatíveis!
                  </p>
                  <Link to="/catalogo" className="btn btn-primary">
                    Pesquisar Peças
                  </Link>
                </div>
              ) : (
                <div className="history-search-list panel">
                  {searches.map((s) => (
                    <div key={s.id} className="history-search-row">
                      <button
                        type="button"
                        className="history-search-main"
                        onClick={() => handleRepeatSearch(s)}
                      >
                        <FaSearch className="history-search-icon" />
                        <div className="history-search-info">
                          <strong>{s.termo}</strong>
                          <span className="mono">
                            {formatDateTime(s.buscadoEm)}
                            {s.categoriaSlug ? ` · Categoria: ${s.categoriaSlug}` : ''}
                            {s.montadoraSlug ? ` · Montadora: ${s.montadoraSlug}` : ''}
                            {typeof s.resultadosCount === 'number'
                              ? ` · ${s.resultadosCount} resultado(s)`
                              : ''}
                          </span>
                        </div>
                        <span className="history-search-go mono">
                          Buscar novamente <FaArrowRight size={10} />
                        </span>
                      </button>
                      <button
                        type="button"
                        className="notif-icon-btn is-danger"
                        title="Remover pesquisa"
                        onClick={() => handleRemoveSearch(s.id)}
                      >
                        <FaTimes />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ABA 3: HISTÓRICO DE COMPRAS ("COMPRAR NOVAMENTE") */}
          {tab === 'COMPRAS' && (
            <div className="history-section">
              {purchases.length === 0 ? (
                <div className="account-empty panel">
                  <FaShoppingBag />
                  <h3>Você ainda não possui compras registradas</h3>
                  <p>
                    Os itens que você adquirir aparecem aqui organizados para reposição rápida com
                    um clique.
                  </p>
                  <Link to="/catalogo" className="btn btn-primary">
                    Ver Catálogo
                  </Link>
                </div>
              ) : (
                <div className="history-purchases-list">
                  {purchases.map((item) => {
                    const current = item.produtoAtual
                    const outOfStock = current && current.stock <= 0
                    const hasPromo =
                      current &&
                      Number(current.discountPercent) > 0 &&
                      Number(current.originalPrice) > Number(current.price)

                    return (
                      <article key={item.produtoSlug} className="history-purchase-card panel">
                        <Link to={`/produto/${item.produtoSlug}`} className="history-purchase-thumb">
                          {current?.image || item.imagem ? (
                            <img src={current?.image || item.imagem} alt={item.nome} />
                          ) : (
                            <div className="order-item-thumb-placeholder">
                              <FaWrench />
                            </div>
                          )}
                        </Link>

                        <div className="history-purchase-info">
                          <Link to={`/produto/${item.produtoSlug}`} className="history-purchase-name">
                            {item.nome}
                          </Link>
                          <div className="history-purchase-meta mono">
                            <span>Última compra em {formatDateTime(item.ultimaCompraEm)}</span>
                            <span>
                              Comprado {item.vezesComprado}x ({item.quantidadeTotal} un.)
                            </span>
                            <Link to={`/meus-pedidos?pedido=${item.ultimoPedidoId}`}>
                              Pedido #{String(item.ultimoPedidoId).padStart(4, '0')}
                            </Link>
                          </div>
                          <div className="history-purchase-prices mono">
                            <span>Pago na compra: {formatCurrency(Number(item.ultimoPrecoPago))}</span>
                            {current && (
                              <strong className="history-purchase-now">
                                Hoje: {formatCurrency(Number(current.price))}
                                {hasPromo && (
                                  <em className="history-promo-chip">-{current.discountPercent}% OFF</em>
                                )}
                              </strong>
                            )}
                          </div>
                        </div>

                        <div className="history-purchase-actions">
                          <button
                            type="button"
                            className="btn btn-primary"
                            disabled={Boolean(outOfStock)}
                            onClick={() => handleBuyAgain(item)}
                          >
                            {outOfStock ? (
                              'Esgotado'
                            ) : (
                              <>
                                <FaRedo /> Comprar novamente
                              </>
                            )}
                          </button>
                          <Link to={`/produto/${item.produtoSlug}`} className="btn btn-outline">
                            <FaShoppingCart /> Ver peça
                          </Link>
                        </div>
                      </article>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {/* ABA 4: RECOMENDADOS PARA VOCÊ */}
          {tab === 'RECOMENDADOS' && (
            <div className="history-section">
              <div className="history-bar">
                <span className="mono">
                  Sugestões personalizadas com base nas suas pesquisas, visitas, favoritos e compras
                </span>
              </div>

              {recommendations.length === 0 ? (
                <div className="account-empty panel">
                  <FaBolt />
                  <h3>Ainda estamos aprendendo suas preferências</h3>
                  <p>
                    Pesquise peças ou visite produtos do seu veículo para desbloquear recomendações
                    e ofertas sob medida.
                  </p>
                  <Link to="/catalogo" className="btn btn-primary">
                    Explorar Catálogo
                  </Link>
                </div>
              ) : (
                <div className="history-grid">
                  {recommendations.map((rec) => (
                    <div key={rec.produto.slug} className="history-product-wrap">
                      <div className="history-reason-badge mono">
                        <FaBolt size={10} /> {rec.motivo}
                      </div>
                      <ProductCard product={rec.produto} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </AccountLayout>
  )
}
