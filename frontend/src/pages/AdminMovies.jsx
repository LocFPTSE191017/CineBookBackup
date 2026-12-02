import { useEffect, useState } from 'react'
import AdminLayout from '../components/AdminLayout'
import { Alert } from '../components/Field'
import { api } from '../lib/api'
import AdminTmdb from './AdminTmdb'
import MoviePoster from '../components/MoviePoster'
import { fullDate, posterClass, shortDate } from '../lib/format'
import { Link } from '../lib/router'

export default function AdminMovies() {
  const [data, setData] = useState(null)
  const [filters, setFilters] = useState({ q: '', status: '', genre: '' })
  const [message, setMessage] = useState({ type: 'success', text: '' })
  const [view, setView] = useState('local')

  const load = () => {
    const params = new URLSearchParams()
    if (filters.q) params.set('q', filters.q)
    if (filters.status) params.set('status', filters.status)
    if (filters.genre) params.set('genre', filters.genre)
    api(`/admin/movies?${params.toString()}`)
      .then(setData)
      .catch((err) => setMessage({ type: 'danger', text: err.message }))
  }

  useEffect(() => {
    const timer = setTimeout(load, 200)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters])

  const remove = async (movie) => {
    if (!window.confirm(`Xoá phim "${movie.title}"? Phim đã có suất chiếu sẽ chỉ chuyển sang Ngừng chiếu.`)) return
    try {
      const result = await api(`/admin/movies/${movie.id}`, { method: 'DELETE' })
      setMessage({ type: 'success', text: result.message || 'Đã xoá phim.' })
      load()
    } catch (err) {
      setMessage({ type: 'danger', text: err.message })
    }
  }

  if (view === 'tmdb') {
    return (
      <AdminLayout active="movies">
        <AdminTmdb embedded />
      </AdminLayout>
    )
  }

  return (
    <AdminLayout active="movies">
      <div className="section-head" style={{ marginBottom: 16 }}>
        <div>
          <h1 className="section-title" style={{ fontSize: 24 }}>Quản lý phim</h1>
          <p className="small muted" style={{ margin: '4px 0 0' }}>
            {data ? `${data.stats.total} phim · ${data.stats.now_showing} đang chiếu · ${data.stats.coming_soon} sắp chiếu` : 'Đang tải…'}
          </p>
        </div>
        <Link className="btn btn-sm btn-accent" to="/admin/movies/new">+ Thêm phim</Link>
      </div>

      <div className="tabs" style={{ marginBottom: 16 }}>
        <button className={`tab ${view === 'local' ? 'active' : ''}`} type="button" onClick={() => setView('local')}>Phim nội bộ</button>
        <button className={`tab ${view === 'tmdb' ? 'active' : ''}`} type="button" onClick={() => setView('tmdb')}>Đồng bộ TMDB</button>
      </div>

      {message.text && <Alert type={message.type}>{message.text}</Alert>}

      <div className="toolbar">
        <input
          className="input"
          type="search"
          placeholder="Tìm theo tên phim, đạo diễn…"
          aria-label="Tìm phim"
          value={filters.q}
          onChange={(event) => setFilters({ ...filters, q: event.target.value })}
        />
        <select className="input" aria-label="Trạng thái" value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value })}>
          <option value="">Tất cả trạng thái</option>
          <option value="now_showing">Đang chiếu</option>
          <option value="coming_soon">Sắp chiếu</option>
          <option value="ended">Ngừng chiếu</option>
        </select>
        <select className="input" aria-label="Thể loại" value={filters.genre} onChange={(event) => setFilters({ ...filters, genre: event.target.value })}>
          <option value="">Tất cả thể loại</option>
          {(data?.genres || []).map((genre) => <option key={genre.id} value={genre.name}>{genre.name}</option>)}
        </select>
        <span />
      </div>

      <div className="panel" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Phim</th><th>Thể loại</th><th>Thời lượng</th><th>Khởi chiếu</th><th>Đánh giá</th><th>Trạng thái</th><th>Thao tác</th></tr>
            </thead>
            <tbody>
              {(data?.movies || []).map((movie) => (
                <tr key={movie.id}>
                  <td>
                    <div className="cell-user">
                      <div className="mini-poster"><MoviePoster src={movie.poster} title={movie.title} /></div>
                      <div>
                        <strong>{movie.title}</strong>
                        <small>Đạo diễn: {movie.director || '—'} · {movie.age_rating || 'P'}</small>
                      </div>
                    </div>
                  </td>
                  <td>{(movie.genre_names || []).join(', ') || '—'}</td>
                  <td>{movie.duration} phút</td>
                  <td>{movie.release_date ? shortDate(movie.release_date) : '—'}</td>
                  <td>{movie.rating_avg ? `★ ${movie.rating_avg} (${movie.rating_count})` : '—'}</td>
                  <td>
                    <span className={`badge ${movie.status === 'now_showing' ? 'badge-success' : movie.status === 'coming_soon' ? 'badge-warn' : 'badge-muted'}`}>
                      {movie.status_label}
                    </span>
                  </td>
                  <td>
                    <div className="table-actions">
                      <Link className="mini-btn" to={`/admin/movies/${movie.id}/edit`}>Sửa</Link>
                      <button className="mini-btn danger" type="button" onClick={() => remove(movie)}>Xoá</button>
                    </div>
                  </td>
                </tr>
              ))}
              {data && data.movies.length === 0 && (
                <tr><td colSpan={7} className="small muted" style={{ textAlign: 'center', padding: 26 }}>Không tìm thấy phim phù hợp.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <p className="hint" style={{ marginTop: 16 }}>ⓘ Xoá phim sẽ ẩn khỏi trang khách hàng nhưng giữ lại lịch sử vé và đánh giá.</p>
      <p className="small muted" style={{ marginTop: 6 }}>Cập nhật lần cuối: {fullDate(new Date())}</p>
    </AdminLayout>
  )
}
