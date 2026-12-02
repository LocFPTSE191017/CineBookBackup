import { useState } from 'react'

function isValidPoster(src) {
  if (!src) return false
  const value = String(src).trim()
  if (!value) return false
  return value.startsWith('http://') || value.startsWith('https://') || value.startsWith('/')
}

export default function MoviePoster({ src, title = '', alt, className = '', fallbackClassName = '' }) {
  const [failed, setFailed] = useState(false)
  const posterSrc = isValidPoster(src) ? String(src).trim() : ''
  const label = (title || alt || '').trim()

  if (!posterSrc || failed) {
    return (
      <div className={`poster-fallback ${fallbackClassName} ${className}`.trim()} aria-label={label || 'Poster phim'}>
        <span className="poster-fallback-icon" aria-hidden="true">🎬</span>
        <span className="poster-fallback-brand">CineBook</span>
        {label && <span className="poster-fallback-title">{label}</span>}
      </div>
    )
  }

  return (
    <img
      src={posterSrc}
      alt={label || 'Poster phim'}
      className={`poster-img ${className}`.trim()}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  )
}