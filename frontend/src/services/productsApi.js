import { products as staticProducts, getProductById as getStaticProductById } from '../data/products'
import { API_BASE_URL } from './api'

const API_BASE = API_BASE_URL

function optionalAuthHeaders(extra = {}) {
  const token = typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null
  return token ? { ...extra, Authorization: `Bearer ${token}` } : { ...extra }
}

function slugifyBrand(name = '') {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function buildFallbackImage(name = 'GuinaCar') {
  return `https://placehold.co/600x460/17171a/e0122a?font=oswald&text=${encodeURIComponent(name.slice(0, 24))}`
}

export function normalizeProduct(dto) {
  const images =
    Array.isArray(dto.images) && dto.images.length > 0
      ? dto.images
      : dto.image
        ? [dto.image]
        : [buildFallbackImage(dto.name)]

  const compatibilidades = Array.isArray(dto.compatibilidades) ? dto.compatibilidades : []
  const vehicleBrands = Array.from(
    new Set(compatibilidades.map((c) => slugifyBrand(c.montadora)).filter(Boolean))
  )

  return {
    id: dto.slug,
    dbId: dto.id,
    slug: dto.slug,
    name: dto.name,
    manufacturer: dto.manufacturer,
    price: Number(dto.price),
    originalPrice: dto.originalPrice != null ? Number(dto.originalPrice) : Number(dto.price),
    discountPercent: dto.discountPercent != null ? Number(dto.discountPercent) : null,
    promoBadge: dto.promoBadge || null,
    promoName: dto.promoName || null,
    promoEndsAt: dto.promoEndsAt || null,
    promoClubeExclusiva: Boolean(dto.promoClubeExclusiva),
    clubePrice: dto.clubePrice != null ? Number(dto.clubePrice) : null,
    clubeDiscountPercent: dto.clubeDiscountPercent != null ? Number(dto.clubeDiscountPercent) : null,
    stock: dto.stock ?? 0,
    pesoKg: dto.pesoKg != null ? Number(dto.pesoKg) : 1.0,
    alturaCm: dto.alturaCm ?? 15,
    larguraCm: dto.larguraCm ?? 20,
    comprimentoCm: dto.comprimentoCm ?? 25,
    active: dto.active ?? true,
    category: dto.category?.slug || '',
    categoryName: dto.category?.name || '',
    image: dto.image || images[0],
    images,
    description: dto.description || '',
    specs: Array.isArray(dto.specs) ? dto.specs : [],
    compatibilidades,
    vehicleBrands,
  }
}

export async function validateCoupon(codigo, subtotal) {
  const res = await fetch(`${API_BASE}/api/cupons/validar`, {
    method: 'POST',
    headers: optionalAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ codigo, subtotal }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.message || 'Cupom inválido ou expirado.')
  }
  return data
}

export async function quoteShipping(cepDestino, itens) {
  const res = await fetch(`${API_BASE}/api/frete/cotar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      cepDestino: String(cepDestino || '').replace(/\D/g, ''),
      itens,
    }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.message || 'Não foi possível calcular o frete para este CEP.')
  }
  return Array.isArray(data) ? data : []
}

export async function fetchPaymentConfig() {
  try {
    const res = await fetch(`${API_BASE}/api/pagamentos/config`)
    if (!res.ok) throw new Error('Falha ao buscar configuração de pagamento')
    return await res.json()
  } catch {
    return {
      gateway: 'SIMULADO',
      publicKey: '',
      mercadoPagoAtivo: false,
      allowSimulatedConfirmation: true,
    }
  }
}

export async function fetchPublicVehicles() {
  try {
    const res = await fetch(`${API_BASE}/api/veiculos/montadoras`)
    if (!res.ok) throw new Error('Falha ao buscar montadoras')
    const data = await res.json()
    return Array.isArray(data) ? data : []
  } catch {
    return []
  }
}

export async function fetchCatalogProducts() {
  try {
    const res = await fetch(`${API_BASE}/api/produtos?page=0&size=100`, {
      headers: optionalAuthHeaders(),
    })
    if (!res.ok) throw new Error('Falha ao buscar catálogo')
    const data = await res.json()
    const items = Array.isArray(data?.content) ? data.content.map(normalizeProduct) : []
    return items
  } catch (err) {
    console.warn('API de produtos indisponível, usando fallback local:', err)
    return staticProducts
  }
}

export async function fetchProductBySlug(slug) {
  try {
    const res = await fetch(`${API_BASE}/api/produtos/${encodeURIComponent(slug)}`, {
      headers: optionalAuthHeaders(),
    })
    if (res.ok) {
      const dto = await res.json()
      return normalizeProduct(dto)
    }
  } catch (err) {
    console.warn('Erro ao buscar produto na API:', err)
  }
  return getStaticProductById(slug) || null
}
