import { API_BASE_URL } from './api'
import { normalizeProduct } from './productsApi'

function getToken() {
  return localStorage.getItem('token')
}

async function authFetch(path, options = {}) {
  const token = getToken()
  if (!token) return null

  const headers = {
    Authorization: `Bearer ${token}`,
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers || {}),
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  })

  if (res.status === 204) return true
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.message || `Erro HTTP ${res.status}`)
  }
  return res.json()
}

// ==================== NOTIFICAÇÕES ====================

export async function fetchNotifications(tipo = 'TODAS') {
  const query = tipo && tipo !== 'TODAS' ? `?tipo=${encodeURIComponent(tipo)}` : ''
  const data = await authFetch(`/api/notificacoes${query}`)
  return data || { naoLidas: 0, itens: [] }
}

export async function fetchUnreadNotificationsCount() {
  const data = await authFetch('/api/notificacoes/nao-lidas')
  return typeof data?.count === 'number' ? data.count : 0
}

export async function markNotificationRead(id) {
  return authFetch(`/api/notificacoes/${id}/lida`, { method: 'PATCH' })
}

export async function markAllNotificationsRead() {
  return authFetch('/api/notificacoes/ler-todas', { method: 'PATCH' })
}

export async function deleteNotification(id) {
  return authFetch(`/api/notificacoes/${id}`, { method: 'DELETE' })
}

export async function clearReadNotifications() {
  return authFetch('/api/notificacoes/lidas', { method: 'DELETE' })
}

export async function refreshPersonalizedOffers() {
  return authFetch('/api/notificacoes/atualizar-ofertas', { method: 'POST' })
}

// ==================== HISTÓRICO DE VISUALIZAÇÕES ====================

export async function trackProductView(produtoSlug) {
  if (!produtoSlug || !getToken()) return
  try {
    await authFetch(`/api/historico/visualizacoes/${encodeURIComponent(produtoSlug)}`, {
      method: 'POST',
    })
  } catch {
    // Rastreamento silencioso — não interrompe a navegação do usuário
  }
}

export async function fetchViewedProducts(limit = 24) {
  const data = await authFetch(`/api/historico/visualizacoes?limit=${limit}`)
  if (!Array.isArray(data)) return []
  return data.map((item) => ({
    ...item,
    produto: item.produto ? normalizeProduct(item.produto) : null,
  }))
}

export async function removeViewedProduct(produtoSlug) {
  return authFetch(`/api/historico/visualizacoes/${encodeURIComponent(produtoSlug)}`, {
    method: 'DELETE',
  })
}

export async function clearViewedProducts() {
  return authFetch('/api/historico/visualizacoes', { method: 'DELETE' })
}

// ==================== HISTÓRICO DE PESQUISAS ====================

export async function trackSearchQuery({ termo, categoriaSlug, montadoraSlug, resultadosCount }) {
  if (!termo || termo.trim().length < 2 || !getToken()) return
  try {
    await authFetch('/api/historico/buscas', {
      method: 'POST',
      body: {
        termo: termo.trim(),
        categoriaSlug: categoriaSlug || null,
        montadoraSlug: montadoraSlug || null,
        resultadosCount: typeof resultadosCount === 'number' ? resultadosCount : null,
      },
    })
  } catch {
    // Rastreamento silencioso
  }
}

export async function fetchSearchHistory(limit = 20) {
  const data = await authFetch(`/api/historico/buscas?limit=${limit}`)
  return Array.isArray(data) ? data : []
}

export async function removeSearchHistoryItem(id) {
  return authFetch(`/api/historico/buscas/${id}`, { method: 'DELETE' })
}

export async function clearSearchHistory() {
  return authFetch('/api/historico/buscas', { method: 'DELETE' })
}

// ==================== HISTÓRICO DE COMPRAS & RECOMENDAÇÕES ====================

export async function fetchPurchaseHistory() {
  const data = await authFetch('/api/historico/compras')
  if (!Array.isArray(data)) return []
  return data.map((item) => ({
    ...item,
    produtoAtual: item.produtoAtual ? normalizeProduct(item.produtoAtual) : null,
  }))
}

export async function fetchRecommendations(limit = 12) {
  const data = await authFetch(`/api/historico/recomendacoes?limit=${limit}`)
  if (!Array.isArray(data)) return []
  return data
    .filter((item) => item?.produto)
    .map((item) => ({
      ...item,
      produto: normalizeProduct(item.produto),
    }))
}
