import { API_BASE_URL } from './api'

const API_BASE = API_BASE_URL

export class ApiError extends Error {
  constructor(message, status, fieldErrors = null) {
    super(message)
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

function buildQuery(params = {}) {
  const qs = new URLSearchParams()
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== '') {
      qs.set(key, String(val))
    }
  })
  const str = qs.toString()
  return str ? `?${str}` : ''
}

const RETRYABLE_HTTP_STATUSES = new Set([502, 503, 504])
const IDEMPOTENT_METHODS = new Set(['GET', 'HEAD', 'OPTIONS', 'PUT', 'PATCH', 'DELETE'])
const NETWORK_ERROR_MSG =
  'Não foi possível conectar ao servidor (ele pode estar iniciando ou a internet oscilou). Aguarde alguns segundos e tente novamente.'

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function isNetworkFetchError(err) {
  if (!err) return false
  if (err.name === 'TypeError') return true
  const msg = String(err.message || '').toLowerCase()
  return (
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('load failed') ||
    msg.includes('network request failed')
  )
}

async function pingBackendHealth() {
  try {
    await fetch(`${API_BASE}/api/health`, { method: 'GET', cache: 'no-store' })
  } catch {
    // Apenas acorda/aquece a conexão com o servidor; erro tratado no retry principal
  }
}

export async function adminFetch(
  path,
  { method = 'GET', body, params, retryOnNetworkError = false } = {}
) {
  const token = localStorage.getItem('token')
  const normalizedMethod = String(method || 'GET').toUpperCase()
  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  const url = `${API_BASE}${path}${buildQuery(params)}`
  const payload = body !== undefined ? JSON.stringify(body) : undefined
  const canRetry = retryOnNetworkError || IDEMPOTENT_METHODS.has(normalizedMethod)
  const maxAttempts = canRetry ? 3 : 1

  let response = null
  let lastNetworkError = null

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      response = await fetch(url, {
        method: normalizedMethod,
        headers,
        body: payload,
      })
      if (RETRYABLE_HTTP_STATUSES.has(response.status) && attempt < maxAttempts) {
        await sleep(attempt * 1300)
        continue
      }
      lastNetworkError = null
      break
    } catch (err) {
      if (!isNetworkFetchError(err)) {
        throw err
      }
      lastNetworkError = err
      if (attempt < maxAttempts) {
        await pingBackendHealth()
        await sleep(attempt * 1300)
        continue
      }
    }
  }

  if (lastNetworkError || !response) {
    throw new ApiError(NETWORK_ERROR_MSG, 0)
  }

  if (response.status === 204) return null

  const data = await response.json().catch(() => null)

  if (!response.ok) {
    let msg = data?.message || `Erro ${response.status} ao comunicar com o servidor.`
    if (data?.fieldErrors && typeof data.fieldErrors === 'object') {
      const firstErr = Object.values(data.fieldErrors)[0]
      if (firstErr) msg = firstErr
    }
    throw new ApiError(msg, response.status, data?.fieldErrors || null)
  }

  return data
}

export async function adminUpload(path, files) {
  const token = localStorage.getItem('token')
  const formData = new FormData()
  Array.from(files).forEach((file) => {
    formData.append('files', file)
  })

  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`

  let response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers,
      body: formData,
    })
  } catch (err) {
    if (isNetworkFetchError(err)) throw new ApiError(NETWORK_ERROR_MSG, 0)
    throw err
  }

  const data = await response.json().catch(() => null)
  if (!response.ok) {
    throw new ApiError(
      data?.message || `Erro ${response.status} ao enviar imagens.`,
      response.status
    )
  }
  return data
}

export async function adminUploadFile(path, file, extraFields = {}) {
  const token = localStorage.getItem('token')
  const formData = new FormData()
  formData.append('file', file)
  Object.entries(extraFields).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') {
      formData.append(k, String(v))
    }
  })

  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`

  let response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers,
      body: formData,
    })
  } catch (err) {
    if (isNetworkFetchError(err)) throw new ApiError(NETWORK_ERROR_MSG, 0)
    throw err
  }

  const data = await response.json().catch(() => null)
  if (!response.ok) {
    throw new ApiError(
      data?.message || `Erro ${response.status} ao enviar arquivo.`,
      response.status
    )
  }
  return data
}

export async function adminDownload(path, { params, fallbackFilename = 'exportacao.xlsx' } = {}) {
  const token = localStorage.getItem('token')
  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`

  let response
  try {
    response = await fetch(`${API_BASE}${path}${buildQuery(params)}`, {
      method: 'GET',
      headers,
    })
  } catch (err) {
    if (isNetworkFetchError(err)) throw new ApiError(NETWORK_ERROR_MSG, 0)
    throw err
  }

  if (!response.ok) {
    const data = await response.json().catch(() => null)
    throw new ApiError(
      data?.message || `Erro ${response.status} ao gerar exportação.`,
      response.status
    )
  }

  const blob = await response.blob()
  const disposition = response.headers.get('content-disposition') || ''
  const match = disposition.match(/filename\*?=(?:UTF-8'')?["']?([^"';]+)["']?/i)
  const filename = match?.[1] ? decodeURIComponent(match[1].trim()) : fallbackFilename

  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return filename
}
