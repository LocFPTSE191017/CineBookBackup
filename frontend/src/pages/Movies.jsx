import { useEffect, useMemo, useState } from 'react'
import MovieCard from '../components/MovieCard'
import Nav from '../components/Nav'
import SiteFooter from '../components/SiteFooter'
import { api } from '../lib/api'
import { useRouter } from '../lib/router'

export default function Movies() {
  const { search } = useRouter()
  const [status, setStatus] = useState('now_showing')
  const [filters, setFilters] = useState({ q: '', genre: '', language: '', format: '', sort: '' })
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Đồng bộ bộ lọc với từ khóa / thể loại trên URL (ô tìm kiếm và menu Phim ở navbar)
  useEffect(() => {
    const params = new URLSearchParams(search)
    setStatus(params.get('status') || 'now_showing')
    setFilters({
      q: params.get('q') || '',
      genre: params.get('genre') || '',
      language: params.get('language') || '',
      format: params.get('format') || '',
      sort: params.get('sort') || '',
    })
  }, [search])

  const query = useMemo(() => {
    const params = new URLSearchParams({ status })
    if (filters.q.trim()) params.set('q', filters.q.trim())
    if (filters.genre) params.set('genre', filters.genre)
    if (filters.language) params.set('language', filters.language)
    if (filters.format) params.set('format', filters.format)
    if (filters.sort) params.set('sort', filters.sort)
    return params.toString()
  }, [status, filters])

  useEffect(() => {
    let alive = true
    setLoading(true)
    const timer = setTimeout(() => {
      api(`/movies?${query}`)
        .then((result) => {
          if (!alive) return
          setData(result)
          setError('')
        })
        .catch((err) => alive && setError(err.message))
        .finally(() => alive && setLoading(false))
    }, 200)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [query])

  return (
    <>
      <Nav />
      <main id="main">
        <section className="section" style={{ paddingTop: 26 }}>
          <div className="container">
            <div className="section-head" style={{ marginBottom: 14 }}>
              <div>
                <h1 className="section-title" style={{ fontSize: 28 }}>Phim tại TP. Hồ Chí Minh</h1>
                <p className="small muted" style={{ margin: '6px 0 0' }}>
                  {data ? `${data.total} phim phù hợp` : 'Đang tải…'} · cập nhật theo dữ liệu hệ thống
                </p>
              </div>
              <div className="tabs" style={{ border: 0, margin: 0 }}>
                <button className={`tab ${status === 'now_showing' ? 'active' : ''}`} type="button" onClick={() => { setStatus('now_showing'); setFilters({ ...filters, format: '' }) }}>
                  Đang chiếu
                </button>
                <button className={`tab ${status === 'coming_soon' ? 'active' : ''}`} type="button" onClick={() => { setStatus('coming_soon'); setFilters({ ...filters, format: '' }) }}>
                  Sắp chiếu
                </button>
                <button className={`tab ${status === 'ended' ? 'active' : ''}`} type="button" onClick={() => { setStatus('ended'); setFilters({ ...filters, format: '' }) }}>
                  Ngừng chiếu
                </button>
                <button className={`tab ${filters.format === 'IMAX' ? 'active' : ''}`} type="button" onClick={() => { setFilters({ ...filters, format: filters.format === 'IMAX' ? '' : 'IMAX' }) }}>
                  IMAX
                </button>
              </div>
            </div>

            <form className="filter-bar" role="search" aria-label="Bộ lọc phim" onSubmit={(event) => event.preventDefault()}>
              <div className="search-wrap">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" />
                  <path d="M20 20l-3.5-3.5" />
                </svg>
                <input
                  className="input"
                  type="search"
                  placeholder="Tên phim, diễn viên, đạo diễn"
                  aria-label="Từ khóa tìm kiếm"
                  value={filters.q}
                  onChange={(event) => setFilters({ ...filters, q: event.target.value })}
                />
              </div>
              <select className="input" aria-label="Thể loại" value={filters.genre} onChange={(event) => setFilters({ ...filters, genre: event.target.value })}>
                <option value="">Tất cả thể loại</option>
                {(data?.genres || []).map((genre) => <option key={genre.id} value={genre.name}>{genre.name}</option>)}
              </select>
              <select className="input" aria-label="Ngôn ngữ" value={filters.language} onChange={(event) => setFilters({ ...filters, language: event.target.value })}>
                <option value="">Tất cả ngôn ngữ</option>
                {(data?.languages || []).map((language) => <option key={language} value={language}>{language}</option>)}
              </select>
              <select className="input" aria-label="Sắp xếp kết quả" value={filters.sort} onChange={(event) => setFilters({ ...filters, sort: event.target.value })}>
                <option value="">Phổ biến nhất</option>
                <option value="rating">Điểm đánh giá cao</option>
                <option value="newest">Mới cập nhật</option>
              </select>
              <button
                className="btn btn-outline"
                type="button"
                onClick={() => setFilters({ q: '', genre: '', language: '', format: '', sort: '' })}
              >
                Xóa lọc
              </button>
            </form>

            {(filters.genre || filters.language || filters.q || filters.format) && (
              <div className="active-filters">
                {filters.q && <span className="chip">“{filters.q}”</span>}
                {filters.genre && <span className="chip">{filters.genre}</span>}
                {filters.language && <span className="chip">{filters.language}</span>}
                {filters.format && (
                  <button className="chip" type="button" onClick={() => setFilters({ ...filters, format: '' })}>
                    Định dạng {filters.format} ✕
                  </button>
                )}
              </div>
            )}

            {error && <p className="alert alert-danger">{error}</p>}

            {loading && !data ? (
              <p className="small muted">Đang tải danh sách phim…</p>
            ) : (data?.movies || []).length > 0 ? (
              <div className="grid-movies">
                {data.movies.map((movie) => <MovieCard key={movie.id} movie={movie} />)}
              </div>
            ) : (
              <div className="panel" style={{ textAlign: 'center', padding: 34 }}>
                <p className="muted" style={{ marginBottom: 12 }}>Không tìm thấy phim phù hợp.</p>
                <button className="btn btn-sm btn-outline" type="button" onClick={() => { setFilters({ q: '', genre: '', language: '', format: '', sort: '' }); setStatus('now_showing') }}>
                  Xoá bộ lọc
                </button>
              </div>
            )}
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  )
}
