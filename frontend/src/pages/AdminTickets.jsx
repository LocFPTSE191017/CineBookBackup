import { useEffect, useState } from 'react'
import AdminLayout from '../components/AdminLayout'
import { Alert } from '../components/Field'
import { api } from '../lib/api'
import MoviePoster from '../components/MoviePoster'
import { useRouter } from '../lib/router'

export default function AdminTickets() {
  const { navigate } = useRouter()
  const [movies, setMovies] = useState([])
  const [loadingMovies, setLoadingMovies] = useState(true)
  const [message, setMessage] = useState({ type: 'success', text: '' })

  const loadMovies = () => {
    setLoadingMovies(true)
    api('/admin/movies?status=now_showing')
      .then((data) => setMovies(data.movies || []))
      .catch((err) => setMessage({ type: 'danger', text: err.message }))
      .finally(() => setLoadingMovies(false))
  }

  useEffect(() => {
    loadMovies()
  }, [])

  return (
    <AdminLayout active="tickets">
      <div className="section-head" style={{ marginBottom: 16 }}>
        <div>
          <h1 className="section-title" style={{ fontSize: 24 }}>Vé</h1>
          <p className="small muted" style={{ margin: '4px 0 0' }}>
            {loadingMovies ? 'Đang tải…' : `${movies.length} phim đang chiếu · bấm vào phim để xem số lượng vé`}
          </p>
        </div>
        <button className="btn btn-sm btn-outline" type="button" onClick={loadMovies}>
          Tải lại
        </button>
      </div>

      {message.text && <Alert type={message.type}>{message.text}</Alert>}

      {loadingMovies && <p className="small muted">Đang tải danh sách phim…</p>}

      {!loadingMovies && movies.length === 0 && (
        <div className="panel" style={{ textAlign: 'center', padding: 28 }}>
          <p className="muted">Chưa có phim nào đang chiếu.</p>
        </div>
      )}

      <div className="grid-movies" style={{ marginBottom: 18 }}>
        {movies.map((movie) => (
          <article
            className="movie-card"
            key={movie.id}
            style={{ cursor: 'pointer' }}
            onClick={() => navigate(`/admin/tickets/${movie.id}`)}
          >
            <div className="poster">
              <MoviePoster src={movie.poster} title={movie.title} />
              {movie.rating_avg ? <span className="rating-pill">★ {movie.rating_avg}</span> : null}
              <span className="poster-label">{movie.title}</span>
            </div>
            <h3>{movie.title}</h3>
            <div className="sub">
              {(movie.genre_names || []).slice(0, 2).join(', ') || movie.language || 'Phim'} · {movie.duration} phút
            </div>
          </article>
        ))}
      </div>
    </AdminLayout>
  )
}