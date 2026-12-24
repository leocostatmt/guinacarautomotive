export const REFERENCE_IMAGE_PREFIX = '/images/pecas-catalogo/'

export function isReferenceImageUrl(url) {
  return typeof url === 'string' && url.trim().startsWith(REFERENCE_IMAGE_PREFIX)
}

export const PRODUCT_REFERENCE_GALLERY = [
  { id: 'oleo-motor', label: 'Óleo / Lubrificante', url: '/images/pecas-catalogo/oleo-motor.jpg' },
  { id: 'filtro-oleo', label: 'Filtro de Óleo / Comb.', url: '/images/pecas-catalogo/filtro-oleo.jpg' },
  { id: 'filtro-ar', label: 'Filtro de Ar / Cabine', url: '/images/pecas-catalogo/filtro-ar.jpg' },
  { id: 'pastilha-freio', label: 'Pastilha / Lona Freio', url: '/images/pecas-catalogo/pastilha-freio.jpg' },
  { id: 'disco-freio', label: 'Disco / Tambor Freio', url: '/images/pecas-catalogo/disco-freio.jpg' },
  { id: 'amortecedor', label: 'Amortecedor / Mola', url: '/images/pecas-catalogo/amortecedor.jpg' },
  { id: 'suspensao-direcao', label: 'Suspensão & Direção', url: '/images/pecas-catalogo/suspensao-direcao.jpg' },
  { id: 'rolamento-cubo', label: 'Rolamento / Homocinética', url: '/images/pecas-catalogo/rolamento-cubo.jpg' },
  { id: 'bateria', label: 'Bateria 12V', url: '/images/pecas-catalogo/bateria.jpg' },
  { id: 'vela-ignicao', label: 'Vela / Cabo / Bobina', url: '/images/pecas-catalogo/vela-ignicao.jpg' },
  { id: 'correia-motor', label: 'Correia / Tensor / Polia', url: '/images/pecas-catalogo/correia-motor.jpg' },
  { id: 'embreagem', label: 'Kit Embreagem', url: '/images/pecas-catalogo/embreagem.jpg' },
  { id: 'iluminacao-farol', label: 'Farol / Lanterna / LED', url: '/images/pecas-catalogo/iluminacao-farol.jpg' },
  { id: 'arrefecimento', label: 'Radiador / Aditivo', url: '/images/pecas-catalogo/arrefecimento.svg' },
  { id: 'palheta-limpador', label: 'Palheta / Limpador', url: '/images/pecas-catalogo/palheta-limpador.svg' },
  { id: 'eletrica-sensores', label: 'Elétrica / Sensores', url: '/images/pecas-catalogo/eletrica-sensores.svg' },
  { id: 'escapamento', label: 'Escapamento / Abafador', url: '/images/pecas-catalogo/escapamento.svg' },
  { id: 'peca-geral', label: 'Motor / Peça Geral', url: '/images/pecas-catalogo/peca-geral.svg' },
]

export function buildGoogleImageSearchUrl({ name = '', manufacturer = '', sku = '', codigoBarras = '' } = {}) {
  const parts = [name, manufacturer, codigoBarras || sku, 'autopeça']
    .map((v) => String(v || '').trim())
    .filter(Boolean)
  const query = parts.length > 0 ? parts.join(' ') : 'autopeça automotiva'
  return `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(query)}`
}
