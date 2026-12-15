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

export async function adminFetch(path, { method = 'GET', body, params } = {}) {
  const token = localStorage.getItem('token')
  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  const response = await fetch(`${API_BASE}${path}${buildQuery(params)}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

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

  const response = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers,
    body: formData,
  })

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

  const response = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers,
    body: formData,
  })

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

  const response = await fetch(`${API_BASE}${path}${buildQuery(params)}`, {
    method: 'GET',
    headers,
  })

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
