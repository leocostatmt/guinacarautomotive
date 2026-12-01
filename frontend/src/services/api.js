/**
 * URL base centralizada da API backend.
 * Em produção, configure VITE_API_URL no ambiente (ex.: https://api.guinacar.com.br).
 */
export const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8081').replace(
  /\/+$/,
  ''
)
