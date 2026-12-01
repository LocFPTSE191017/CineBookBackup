import { useEffect, useState } from 'react'
import { Link } from '../lib/router'
import { movieStatus, posterClass, shortDate } from '../lib/format'

function trailerEmbed(url) {
  if (!url) return ''
  try {
    const parsed = new URL(url)
    if (parsed.hostname.includes('youtu.be')) {
      return `https://www.youtube.com/embed/${parsed.pathname.replace('/', '')}`
    }
    if (parsed.hostname.includes('youtube.com')) {
      if (parsed.pathname.startsWith('/embed/')) return url
      const id = parsed.searchParams.get('v')
      if (id) return `https://www.youtube.com/embed/${id}`
    }
    return url
  } catch {
    return ''
  }
}

export default function MovieCard({ movie }) {
  const status = movieStatus(movie)
  const [trailerOpen, setTrailerOpen] = useState(false)
  const trailer = trailerEmbed(movie.trailer_url)

  useEffect(() => {
    if (!trailerOpen) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') setTrailerOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [trailerOpen])

  return (
    <article className="movie-card">
      <div className="poster">
        <Link className="poster-hit" to={`/movies/${movie.id}`} aria-label={`Xem phim ${movie.title}`}>
          <div className={`poster-art ${posterClass(movie.id)}`} />
          <div className="poster-initial">{movie.title?.slice(0, 2).toUpperCase()}</div>
          {movie.rating_avg ? <span className="rating-pill">★ {movie.rating_avg}</span> : null}
          {movie.status !== 'now_showing' ? (
            <span className={`badge ${status.className}`} style={{ position: 'absolute', top: 10, right: 10, background: 'rgba(15,15,35,.85)' }}>
              {status.label}
            </span>
          ) : null}
          <span className="poster-label">{movie.title}</span>
        </Link>
        <div className="poster-actions">
          <Link className="btn btn-sm btn-accent" to={`/movies/${movie.id}`}>Đặt vé</Link>
          <button
            className="btn btn-sm poster-trailer-btn"
            type="button"
            aria-haspopup="dialog"
            onClick={() => setTrailerOpen(true)}
          >
            Trailer
          </button>
        </div>
      </div>
      <h3><Link to={`/movies/${movie.id}`}>{movie.title}</Link></h3>
      <div className="sub">
        {(movie.genre_names || []).slice(0, 2).join(', ') || movie.language || 'Phim'} · {movie.duration} phút
        {movie.status === 'coming_soon' && movie.release_date ? ` · ${shortDate(movie.release_date)}` : ''}
      </div>

      {trailerOpen && (
        <div className="modal-backdrop" role="presentation" onClick={() => setTrailerOpen(false)}>
          <div
            className="modal-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby={`trailer-title-${movie.id}`}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-head">
              <div>
                <h2 className="panel-title" id={`trailer-title-${movie.id}`} style={{ marginBottom: 2 }}>Trailer · {movie.title}</h2>
                <p className="small muted" style={{ margin: 0 }}>{movie.duration} phút · {movie.age_rating || 'P'}</p>
              </div>
              <button className="mini-btn" type="button" onClick={() => setTrailerOpen(false)} aria-label="Đóng trailer">✕</button>
            </div>
            {trailer ? (
              <div className="trailer-frame">
                <iframe
                  src={trailer}
                  title={`Trailer ${movie.title}`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            ) : (
              <div className="trailer-empty">
                <p className="muted" style={{ margin: 0 }}>Trailer của phim đang được cập nhật.</p>
                <Link className="btn btn-sm btn-outline" to={`/movies/${movie.id}`} onClick={() => setTrailerOpen(false)}>
                  Xem lịch chiếu
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </article>
  )
}
