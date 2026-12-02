import { useEffect, useState } from 'react'
import AdminLayout from '../components/AdminLayout'
import { Alert } from '../components/Field'
import { api } from '../lib/api'
import MoviePoster from '../components/MoviePoster'
import { Link } from '../lib/router'

export default function AdminNowShowing() {
  const [movies, setMovies] = useState([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState({ type: 'success', text: '' })

  const load = () => {
    setLoading(true)
    api('/admin/movies?status=now_showing')
      .then((data) => setMovies(data.movies || []))
      .catch((err) => setMessage({ type: 'danger', text: err.message }))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  return (
    <AdminLayout active="now-showing">
      <div className="section-head" style={{ marginBottom: 16 }}>
        <div>
          <h1 className="section-title" style={{ fontSize: 24 }}>Phim đang chiếu</h1>
          <p className="small muted" style={{ margin: '4px 0 0' }}>
            {loading ? 'Đang tải…' : `${movies.length} phim đang chiếu · bấm vào phim để xem và thêm suất chiếu`}
          </p>
        </div>
        <button className="btn btn-sm btn-outline" type="button" onClick={load}>Tải lại</button>
      </div>

      {message.text && <Alert type={message.type}>{message.text}</Alert>}

      {loading && <p className="small muted">Đang tải danh sách phim…</p>}

      {!loading && movies.length === 0 && (
        <div className="panel" style={{ textAlign: 'center', padding: 28 }}>
          <p className="muted">Chưa có phim nào đang chiếu.</p>
        </div>
      )}

      <div className="grid-movies">
        {movies.map((movie) => (
          <article className="movie-card" key={movie.id}>
            <div className="poster">
              <Link className="poster-hit" to={`/admin/movies/${movie.id}/showtimes`} aria-label={`Xem suất chiếu ${movie.title}`}>
                <MoviePoster src={movie.poster} title={movie.title} />
                {movie.rating_avg ? <span className="rating-pill">★ {movie.rating_avg}</span> : null}
                <span className="poster-label">{movie.title}</span>
              </Link>
            </div>
            <h3><Link to={`/admin/movies/${movie.id}/showtimes`}>{movie.title}</Link></h3>
            <div className="sub">
              {(movie.genre_names || []).slice(0, 2).join(', ') || movie.language || 'Phim'} · {movie.duration} phút
            </div>
          </article>
        ))}
      </div>
    </AdminLayout>
  )
}