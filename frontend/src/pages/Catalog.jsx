import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import Breadcrumb from '../components/Breadcrumb'
import ProductCard from '../components/ProductCard'
import ProductCardSkeleton from '../components/ProductCardSkeleton'
import { FaArrowLeft, FaCar, FaTimes } from 'react-icons/fa'
import { fetchCatalogProducts, fetchPublicVehicles } from '../services/productsApi'
import { trackSearchQuery } from '../services/userActivityApi'
import { useAuth } from '../context/AuthContext'
import { adminFetch } from '../services/adminApi'
import { categories } from '../data/categories'
import { brands as staticBrands } from '../data/brands'
import './Catalog.css'

const PAGE_SIZE = 12
const CURRENT_YEAR = new Date().getFullYear()
const YEAR_LIST = Array.from({ length: CURRENT_YEAR + 1 - 1985 + 1 }, (_, i) => CURRENT_YEAR + 1 - i)

function slugifyText(value = '') {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

export default function Catalog() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [products, setProducts] = useState([])
  const [vehicles, setVehicles] = useState([])
  const [myGarageCars, setMyGarageCars] = useState([])
  const [loading, setLoading] = useState(true)
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const navigate = useNavigate()
  const { isLoggedIn } = useAuth()

  const term = searchParams.get('busca') || ''
  const categoryFilter = searchParams.get('categoria') || ''
  const brandFilter = searchParams.get('marca') || ''
  const modelFilter = searchParams.get('modelo') || ''
  const yearFilter = searchParams.get('ano') || ''
  const sort = searchParams.get('ordenar') || ''

  useEffect(() => {
    let active = true
    setLoading(true)
    Promise.all([fetchCatalogProducts(), fetchPublicVehicles()])
      .then(([list, montadoras]) => {
        if (!active) return
        setProducts(list)
        setVehicles(montadoras)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!isLoggedIn) {
      setMyGarageCars([])
      return
    }
    adminFetch('/api/minha-oficina/veiculos')
      .then((list) => setMyGarageCars(Array.isArray(list) ? list : []))
      .catch(() => setMyGarageCars([]))
  }, [isLoggedIn])

  useEffect(() => {
    setVisibleCount(PAGE_SIZE)
  }, [term, categoryFilter, brandFilter, modelFilter, yearFilter, sort])

  const brandOptions = useMemo(() => {
    if (vehicles.length > 0) {
      return vehicles.map((v) => ({ slug: v.slug, name: v.name, modelos: v.modelos || [] }))
    }
    return staticBrands.map((b) => ({ slug: b.slug, name: b.name, modelos: [] }))
  }, [vehicles])

  const selectedBrandObj = useMemo(
    () => brandOptions.find((b) => b.slug === brandFilter) || null,
    [brandOptions, brandFilter]
  )

  const modelOptions = selectedBrandObj?.modelos || []

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams)
    if (value) next.set(key, value)
    else next.delete(key)
    if (key === 'marca') {
      next.delete('modelo')
      next.delete('ano')
    }
    setSearchParams(next)
  }

  const clearFilters = () => {
    setSearchParams(new URLSearchParams())
  }

  const hasActiveFilters = Boolean(term || categoryFilter || brandFilter || modelFilter || yearFilter || sort)

  const filtered = useMemo(() => {
    let list = [...products]

    if (term) {
      const q = term.toLowerCase()
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.manufacturer.toLowerCase().includes(q) ||
          (p.description && p.description.toLowerCase().includes(q)) ||
          (p.compatibilidades || []).some(
            (c) =>
              (c.montadora && c.montadora.toLowerCase().includes(q)) ||
              (c.modelo && c.modelo.toLowerCase().includes(q))
          )
      )
    }

    if (categoryFilter) {
      list = list.filter((p) => p.category === categoryFilter)
    }

    if (brandFilter || modelFilter || yearFilter) {
      const yearNum = yearFilter ? Number(yearFilter) : null
      list = list.filter((p) => {
        const compats = Array.isArray(p.compatibilidades) ? p.compatibilidades : []
        if (compats.length > 0) {
          return compats.some((c) => {
            const matchBrand = !brandFilter || slugifyText(c.montadora || '') === brandFilter
            const matchModel =
              !modelFilter || (c.modelo || '').toLowerCase() === modelFilter.toLowerCase()
            const start = Number(c.anoInicio) || 1900
            const end = c.anoFim ? Number(c.anoFim) : CURRENT_YEAR + 1
            const matchYear = !yearNum || (yearNum >= start && yearNum <= end)
            return matchBrand && matchModel && matchYear
          })
        }
        if (modelFilter || yearNum) return false
        return (p.vehicleBrands || []).includes(brandFilter)
      })
    }

    if (sort === 'menor-preco') list.sort((a, b) => a.price - b.price)
    if (sort === 'maior-preco') list.sort((a, b) => b.price - a.price)

    return list
  }, [products, term, categoryFilter, brandFilter, modelFilter, yearFilter, sort])

  // Registra buscas relevantes no histórico do usuário autenticado (com debounce)
  useEffect(() => {
    if (loading) return
    const cleanTerm = term.trim()
    if (cleanTerm.length < 2) return
    const timer = setTimeout(() => {
      trackSearchQuery({
        termo: cleanTerm,
        categoriaSlug: categoryFilter || null,
        montadoraSlug: brandFilter || null,
        resultadosCount: filtered.length,
      })
    }, 1100)
    return () => clearTimeout(timer)
  }, [loading, term, categoryFilter, brandFilter, filtered.length])

  const visible = filtered.slice(0, visibleCount)

  return (
    <div className="page">
      <div className="container page-section">
        <button className="btn-voltar" onClick={() => navigate(-1)} aria-label="Voltar para a página anterior">
          <FaArrowLeft /> Voltar
        </button>

        <Breadcrumb items={[{ label: 'Catálogo' }]} />
        <span className="eyebrow">Catálogo completo</span>
        <h1 className="section-heading">Todas as peças</h1>
        <p className="section-sub">
          Filtre por nome, categoria ou selecione seu veículo (montadora, modelo e ano) para ver peças compatíveis.
        </p>

        {/* Barra de Busca Inteligente por Veículo */}
        <div className="catalog-vehicle-bar panel">
          <div className="catalog-vehicle-bar-head">
            <strong>
              <FaCar /> Buscar por veículo compatível
            </strong>
            {hasActiveFilters && (
              <button type="button" className="catalog-clear-btn mono" onClick={clearFilters}>
                <FaTimes /> Limpar filtros
              </button>
            )}
          </div>
          {myGarageCars.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
              <span className="mono" style={{ fontSize: '0.74rem', color: '#fbbf24' }}>
                Minha Garagem (1 clique):
              </span>
              {myGarageCars.map((car) => {
                const bSlug = slugifyText(car.montadora)
                const isCarActive =
                  brandFilter === bSlug &&
                  modelFilter.toLowerCase() === String(car.modelo || '').toLowerCase()
                return (
                  <button
                    key={car.id}
                    type="button"
                    className="btn btn-outline btn-sm"
                    style={
                      isCarActive
                        ? { borderColor: '#f59e0b', background: 'rgba(245,158,11,0.18)', color: '#fef3c7' }
                        : { fontSize: '0.76rem', padding: '5px 11px' }
                    }
                    onClick={() => {
                      const next = new URLSearchParams(searchParams)
                      next.set('marca', bSlug)
                      next.set('modelo', car.modelo)
                      if (car.anoModelo) next.set('ano', String(car.anoModelo))
                      else next.delete('ano')
                      setSearchParams(next)
                    }}
                  >
                    <FaCar /> {car.montadora} {car.modelo} {car.anoModelo || ''}
                  </button>
                )
              })}
            </div>
          )}
          <div className="catalog-vehicle-grid">
            <div className="form-field">
              <label htmlFor="marca">Montadora</label>
              <select
                id="marca"
                value={brandFilter}
                onChange={(e) => updateParam('marca', e.target.value)}
              >
                <option value="">Todas as montadoras</option>
                {brandOptions.map((b) => (
                  <option key={b.slug} value={b.slug}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="modelo">Modelo</label>
              <select
                id="modelo"
                value={modelFilter}
                disabled={!brandFilter || modelOptions.length === 0}
                onChange={(e) => updateParam('modelo', e.target.value)}
              >
                <option value="">
                  {brandFilter ? 'Todos os modelos' : 'Selecione a montadora'}
                </option>
                {modelOptions.map((m) => (
                  <option key={m.id || m.nome} value={m.nome}>
                    {m.nome}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="ano">Ano do veículo</label>
              <select
                id="ano"
                value={yearFilter}
                onChange={(e) => updateParam('ano', e.target.value)}
              >
                <option value="">Todos os anos</option>
                {YEAR_LIST.map((y) => (
                  <option key={y} value={String(y)}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="catalog-filters panel">
          <div className="form-field">
            <label htmlFor="busca">Buscar por peça ou fabricante</label>
            <input
              id="busca"
              type="text"
              placeholder="Ex: pastilha de freio, Bosch, Onix..."
              value={term}
              onChange={(e) => updateParam('busca', e.target.value)}
            />
          </div>
          <div className="form-field">
            <label htmlFor="categoria">Categoria</label>
            <select
              id="categoria"
              value={categoryFilter}
              onChange={(e) => updateParam('categoria', e.target.value)}
            >
              <option value="">Todas</option>
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="ordenar">Ordenar por preço</label>
            <select
              id="ordenar"
              value={sort}
              onChange={(e) => updateParam('ordenar', e.target.value)}
            >
              <option value="">Mais recentes</option>
              <option value="menor-preco">Menor preço</option>
              <option value="maior-preco">Maior preço</option>
            </select>
          </div>
        </div>

        <p className="catalog-count mono">{filtered.length} produto(s) encontrado(s)</p>

        {loading ? (
          <div className="grid-auto">
            {Array.from({ length: 8 }).map((_, i) => (
              <ProductCardSkeleton key={i} />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="catalog-empty panel">
            <p>Nenhum produto encontrado com esses filtros. Tente ajustar sua busca.</p>
            {hasActiveFilters && (
              <button type="button" className="btn btn-outline" style={{ marginTop: 14 }} onClick={clearFilters}>
                Limpar filtros
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="grid-auto">
              {visible.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
            {visibleCount < filtered.length && (
              <div className="catalog-load-more">
                <button
                  className="btn btn-outline"
                  onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                >
                  Carregar mais produtos
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
