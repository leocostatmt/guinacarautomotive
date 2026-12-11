import { useState, useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { FaSearch, FaHistory, FaTimes } from 'react-icons/fa'
import { useAuth } from '../context/AuthContext'
import {
  fetchSearchHistory,
  trackSearchQuery,
  removeSearchHistoryItem,
} from '../services/userActivityApi'
import './SearchBar.css'

export default function SearchBar({ onSubmit, compact = false }) {
  const [term, setTerm] = useState('')
  const [recentSearches, setRecentSearches] = useState([])
  const [showDropdown, setShowDropdown] = useState(false)
  const wrapRef = useRef(null)
  const navigate = useNavigate()
  const { isLoggedIn } = useAuth()

  useEffect(() => {
    const handleOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setShowDropdown(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  const loadRecent = async () => {
    if (!isLoggedIn) return
    try {
      const list = await fetchSearchHistory(6)
      setRecentSearches(list)
    } catch {
      // ignore
    }
  }

  const handleFocus = () => {
    if (isLoggedIn) {
      setShowDropdown(true)
      loadRecent()
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    const clean = term.trim()
    if (clean.length >= 2) {
      trackSearchQuery({ termo: clean })
    }
    setShowDropdown(false)
    navigate(`/catalogo?busca=${encodeURIComponent(clean)}`)
    if (onSubmit) onSubmit(clean)
  }

  const handleSelectRecent = (item) => {
    setTerm(item.termo)
    setShowDropdown(false)
    const params = new URLSearchParams()
    if (item.termo) params.set('busca', item.termo)
    if (item.categoriaSlug) params.set('categoria', item.categoriaSlug)
    if (item.montadoraSlug) params.set('marca', item.montadoraSlug)
    navigate(`/catalogo?${params.toString()}`)
    if (onSubmit) onSubmit(item.termo)
  }

  const handleRemoveRecent = async (e, id) => {
    e.stopPropagation()
    try {
      await removeSearchHistoryItem(id)
      setRecentSearches((prev) => prev.filter((s) => s.id !== id))
    } catch {
      // ignore
    }
  }

  return (
    <div ref={wrapRef} className={`search-bar-wrap ${compact ? 'search-bar--compact' : ''}`}>
      <form className={`search-bar ${compact ? 'search-bar--compact' : ''}`} onSubmit={handleSubmit} role="search">
        <FaSearch className="search-bar-icon" aria-hidden="true" />
        <input
          type="search"
          placeholder="Buscar peças, marcas ou categorias..."
          value={term}
          onFocus={handleFocus}
          onChange={(e) => setTerm(e.target.value)}
          aria-label="Pesquisar produtos"
        />
        <button type="submit" className="search-bar-submit">
          Buscar
        </button>
      </form>

      {showDropdown && isLoggedIn && recentSearches.length > 0 && (
        <div className="search-history-dropdown">
          <div className="search-history-head mono">
            <span>Pesquisas recentes</span>
            <Link to="/meu-historico" onClick={() => { setShowDropdown(false); if (onSubmit) onSubmit('') }}>
              Ver histórico
            </Link>
          </div>
          {recentSearches.map((item) => (
            <div key={item.id} className="search-history-item">
              <button
                type="button"
                className="search-history-btn"
                onClick={() => handleSelectRecent(item)}
              >
                <FaHistory size={11} />
                <span>{item.termo}</span>
              </button>
              <button
                type="button"
                className="search-history-del"
                aria-label={`Remover pesquisa ${item.termo}`}
                onClick={(e) => handleRemoveRecent(e, item.id)}
              >
                <FaTimes size={10} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
