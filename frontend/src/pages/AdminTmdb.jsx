import { useCallback, useEffect, useState } from 'react'
import AdminLayout from '../components/AdminLayout'
import { Alert } from '../components/Field'
import { api } from '../lib/api'
import MoviePoster from '../components/MoviePoster'

export default function AdminTmdb({ embedded = false }) {
  const [tab, setTab] = useState('search')
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [results, setResults] = useState([])
  const [error, setError] = useState('')
  const [message, setMessage] = useState({ type: 'success', text: '' })
  const [importing, setImporting] = useState({})
  const [detail, setDetail] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)

  const loadList = useCallback(async (endpoint) => {
    setLoading(true)
    setError('')
    setResults([])
    try {
      const data = await api(endpoint)
      setResults(data.results || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (tab === 'popular') loadList('/admin/tmdb/popular')
    if (tab === 'now_playing') loadList('/admin/tmdb/now-playing')
    if (tab === 'upcoming') loadList('/admin/tmdb/upcoming')
  }, [tab, loadList])

  const search = async (e) => {
    e?.preventDefault()
    const q = query.trim()
    if (!q) return
    setTab('search')
    await loadList(`/admin/tmdb/search?query=${encodeURIComponent(q)}`)
  }

  const openDetail = async (tmdbId) => {
    setDetailLoading(true)
    setDetail(null)
    try {
      const data = await api(`/admin/tmdb/movies/${tmdbId}`)
      setDetail(data)
    } catch (err) {
      setMessage({ type: 'danger', text: err.message })
    } finally {
      setDetailLoading(false)
    }
  }

  const importMovie = async (tmdbId) => {
    setImporting((s) => ({ ...s, [tmdbId]: true }))
    setMessage({ type: 'success', text: '' })
    try {
      const data = await api(`/admin/tmdb/import/${tmdbId}`, { method: 'POST' })
      setMessage({ type: data.imported ? 'success' : 'info', text: data.message || 'Hoàn tất.' })
      if (data.imported && detail?.movie?.tmdb_id === tmdbId) {
        setDetail((d) => d ? { ...d, exists: true, local_movie: data.movie } : d)
      }
    } catch (err) {
      setMessage({ type: 'danger', text: err.message })
    } finally {
      setImporting((s) => ({ ...s, [tmdbId]: false }))
    }
  }

  const syncNow = async () => {
    setMessage({ type: 'success', text: '' })
    try {
      const data = await api('/admin/tmdb/sync', { method: 'POST', body: { list: 'all' } })
      setMessage({ type: 'success', text: data.message || 'Đồng bộ hoàn tất.' })
    } catch (err) {
      setMessage({ type: 'danger', text: err.message })
    }
  }

  const content = (
    <>
      <div className="section-head" style={{ marginBottom: 16 }}>
        <div>
          <h1 className="section-title" style={{ fontSize: 24 }}>Đồng bộ & nhập phim từ TMDB</h1>
          <p className="small muted" style={{ margin: '4px 0 0' }}>
            Tìm kiếm, xem chi tiết và import phim. Dữ liệu lấy qua backend (không lộ API key). Phim mới ở trạng thái chờ duyệt.
          </p>
        </div>
        <button className="btn btn-sm btn-accent" type="button" onClick={syncNow}>Đồng bộ TMDB ngay</button>
      </div>

      {message.text && <Alert type={message.type}>{message.text}</Alert>}
      {error && <Alert type="danger">{error}</Alert>}

      <div className="toolbar" style={{ marginBottom: 16 }}>
        <form onSubmit={search} style={{ display: 'flex', gap: 8, flex: 1 }}>
          <input
            className="input"
            type="search"
            placeholder="Tìm phim trên TMDB (ví dụ: Dune, Spider-Man...)"
            aria-label="Tìm phim TMDB"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{ flex: 1 }}
          />
          <button className="btn btn-sm btn-accent" type="submit" disabled={loading || !query.trim()}>Tìm kiếm</button>
        </form>
        <button className={`mini-btn ${tab === 'popular' ? 'active' : ''}`} type="button" onClick={() => setTab('popular')}>Phổ biến</button>
        <button className={`mini-btn ${tab === 'now_playing' ? 'active' : ''}`} type="button" onClick={() => setTab('now_playing')}>Đang chiếu</button>
        <button className={`mini-btn ${tab === 'upcoming' ? 'active' : ''}`} type="button" onClick={() => setTab('upcoming')}>Sắp ra mắt</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: detail || detailLoading ? '1fr 360px' : '1fr', gap: 16, alignItems: 'start' }}>
        <div className="panel" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Phim</th><th>Ngày phát hành</th><th>Đánh giá TMDB</th><th>Thao tác</th></tr>
              </thead>
              <tbody>
                {loading && <tr><td colSpan={4} className="small muted" style={{ padding: 20, textAlign: 'center' }}>Đang tải từ TMDB…</td></tr>}
                {!loading && results.map((m) => (
                  <tr key={m.tmdb_id}>
                    <td>
                      <div className="cell-user">
                        <div className="mini-poster" style={{ background: '#1a1a2e', overflow: 'hidden' }}>
                          <MoviePoster src={m.poster} title={m.title} />
                        </div>
                        <div>
                          <strong>{m.title}</strong>
                          <small className="muted">TMDB #{m.tmdb_id} · {m.language?.toUpperCase() || '—'}</small>
                        </div>
                      </div>
                    </td>
                    <td>{m.release_date || '—'}</td>
                    <td>{m.vote_average ? `★ ${m.vote_average.toFixed(1)}` : '—'}</td>
                    <td>
                      <div className="table-actions">
                        <button className="mini-btn" type="button" onClick={() => openDetail(m.tmdb_id)}>Chi tiết</button>
                        <button className="mini-btn" type="button" disabled={!!importing[m.tmdb_id]} onClick={() => importMovie(m.tmdb_id)}>
                          {importing[m.tmdb_id] ? 'Đang nhập…' : 'Import'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!loading && results.length === 0 && (
                  <tr><td colSpan={4} className="small muted" style={{ textAlign: 'center', padding: 26 }}>
                    {tab === 'search' ? 'Nhập từ khóa và bấm Tìm kiếm.' : 'Không có kết quả.'}
                  </td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {(detail || detailLoading) && (
          <aside className="panel" style={{ position: 'sticky', top: 16 }}>
            {detailLoading && <p className="small muted">Đang tải chi tiết…</p>}
            {detail?.movie && (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'start' }}>
                  <h3 className="panel-title" style={{ marginBottom: 8 }}>{detail.movie.title}</h3>
                  <button className="mini-btn" type="button" onClick={() => setDetail(null)}>Đóng</button>
                </div>
                <MoviePoster src={detail.movie.poster} title={detail.movie.title} />
                <p className="small muted" style={{ marginTop: 0 }}>{detail.movie.description || 'Không có mô tả.'}</p>
                <div className="small" style={{ display: 'grid', gap: 4 }}>
                  <div><strong>Ngày phát hành:</strong> {detail.movie.release_date || '—'}</div>
                  <div><strong>Thời lượng:</strong> {detail.movie.duration ? `${detail.movie.duration} phút` : '—'}</div>
                  <div><strong>Ngôn ngữ:</strong> {detail.movie.language || '—'}</div>
                  <div><strong>Đạo diễn:</strong> {detail.movie.director || '—'}</div>
                  <div><strong>Diễn viên:</strong> {detail.movie.actors || '—'}</div>
                  <div><strong>Thể loại:</strong> {(detail.movie.genres || []).map((g) => g.name).join(', ') || '—'}</div>
                  <div><strong>TMDB:</strong> ★ {detail.movie.vote_average?.toFixed(1) ?? '—'}</div>
                </div>
                <div style={{ marginTop: 12 }}>
                  {detail.exists ? (
                    <span className="badge badge-muted">Đã có trong CineBook (ID {detail.local_movie?.id})</span>
                  ) : (
                    <button className="btn btn-sm btn-accent" type="button" disabled={!!importing[detail.movie.tmdb_id]} onClick={() => importMovie(detail.movie.tmdb_id)}>
                      {importing[detail.movie.tmdb_id] ? 'Đang nhập…' : 'Import vào CineBook'}
                    </button>
                  )}
                </div>
              </>
            )}
          </aside>
        )}
      </div>
    </>
  )

  if (embedded) return content
  return <AdminLayout active="movies">{content}</AdminLayout>
}
