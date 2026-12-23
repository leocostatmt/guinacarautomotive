import { useState, useEffect } from 'react'
import { API_BASE_URL } from '../services/api'
import './UserAvatar.css'

export function resolveAvatarUrl(url) {
  if (!url || typeof url !== 'string') return ''
  const trimmed = url.trim()
  if (!trimmed) return ''
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('data:') || trimmed.startsWith('blob:')) {
    return trimmed
  }
  if (trimmed.startsWith('/')) {
    return `${API_BASE_URL}${trimmed}`
  }
  return trimmed
}

export function getInitials(name = '') {
  const parts = String(name || '')
    .replace(/\([^)]*\)/g, ' ')
    .trim()
    .split(/\s+/)
    .map((p) => p.replace(/[^a-zA-ZÀ-ÿ0-9]/g, ''))
    .filter(Boolean)
  if (parts.length === 0) return 'GC'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export default function UserAvatar({
  name = '',
  photoUrl = '',
  size = 'md', // 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  accent = 'red', // 'red' | 'amber' | 'blue' | 'bot' | 'neutral'
  className = '',
  title,
}) {
  const [imgFailed, setImgFailed] = useState(false)
  const resolved = resolveAvatarUrl(photoUrl)

  useEffect(() => {
    setImgFailed(false)
  }, [resolved])

  const showImg = Boolean(resolved) && !imgFailed

  return (
    <span
      className={`gc-avatar gc-avatar-${size} gc-avatar-${accent} ${showImg ? 'has-photo' : ''} ${className}`}
      title={title || name}
      aria-label={name ? `Foto de ${name}` : 'Foto de perfil'}
    >
      {showImg ? (
        <img
          src={resolved}
          alt={name || 'Avatar'}
          onError={() => setImgFailed(true)}
          loading="lazy"
        />
      ) : (
        <span className="gc-avatar-initials mono">{getInitials(name)}</span>
      )}
    </span>
  )
}
