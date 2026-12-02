import { useEffect, useRef, useState } from 'react'
import { api } from '../lib/api'
import { initials, useAuth } from '../lib/auth'
import { Link, useRouter } from '../lib/router'

// Danh sách thể loại chỉ cần tải một lần cho cả phiên xem
let genreCache = null

export default function Nav() {
  const { user, isAdmin, logout } = useAuth()
  const { navigate, path } = useRouter()
  const [unread, setUnread] = useState(0)
  const [genres, setGenres] = useState(genreCache || [])
  const [query, setQuery] = useState('')
  const searchRef = useRef(null)

  useEffect(() => {
    if (!user) {
      setUnread(0)
      return
    }
    let cancelled = false
    api('/notifications')
      .then((data) => {
        if (!cancelled) setUnread(data.unread || 0)
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [user, path])

  useEffect(() => {
    if (isAdmin || genreCache) return
    let cancelled = false
    api('/genres')
      .then((data) => {
        if (cancelled) return
        genreCache = data.genres || []
        setGenres(genreCache)
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [isAdmin])

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const submitSearch = (event) => {
    event.preventDefault()
    const keyword = query.trim()
    navigate(keyword ? `/movies?q=${encodeURIComponent(keyword)}` : '/movies')
    searchRef.current?.blur()
  }

  return (
    <header className="nav">
      <div className="container nav-inner">
        <Link className="logo" to={isAdmin ? '/admin' : '/'} style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <img src="/logo.svg" alt="CineBook" width="28" height="28" style={{ display: 'block' }} />
          Cine<span>Book</span>
        </Link>

        {isAdmin && (
          <span className="badge badge-outline" style={{ marginLeft: 4 }}>
            Admin
          </span>
        )}

        <nav className="nav-links" aria-label="Điều hướng chính">
          {!isAdmin && (
            <>
              <Link className={`nav-link ${path === '/' ? 'active' : ''}`} to="/">
                Trang chủ
              </Link>

              <div className="nav-drop">
                <Link className={`nav-link ${path === '/movies' ? 'active' : ''}`} to="/movies" aria-haspopup="true">
                  Phim <span className="nav-caret" aria-hidden="true">▾</span>
                </Link>
                <div className="nav-drop-menu">
                  <div className="nav-drop-head">
                    <span className="nav-drop-label">Thể loại phim</span>
                    <Link className="nav-drop-all" to="/movies">Tất cả phim →</Link>
                  </div>
                  <div className="nav-drop-grid">
                    {genres.map((genre) => (
                      <Link
                        className="nav-drop-item"
                        key={genre.id}
                        to={`/movies?genre=${encodeURIComponent(genre.name)}`}
                      >
                        {genre.name}
                      </Link>
                    ))}
                    {genres.length === 0 && <span className="small muted">Đang tải thể loại…</span>}
                  </div>
                  <div className="nav-drop-foot">
                    <Link className="nav-drop-foot-link" to="/movies?status=now_showing">Đang chiếu</Link>
                    <Link className="nav-drop-foot-link" to="/movies?status=coming_soon">Sắp chiếu</Link>
                    <Link className="nav-drop-foot-link" to="/movies?status=ended">Ngừng chiếu</Link>
                  </div>
                </div>
              </div>
            </>
          )}


          {user && !isAdmin && (
            <>
              <Link className="nav-link" to="/my-tickets">
                Vé của tôi
              </Link>
              <Link className="nav-link" to="/notifications" style={{ position: 'relative' }}>
                Thông báo
                {unread > 0 && (
                  <span className="nav-badge" aria-label={`${unread} thông báo chưa đọc`}>
                    {unread > 9 ? '9+' : unread}
                  </span>
                )}
              </Link>
            </>
          )}
        </nav>

        <div className="nav-actions">
          {!isAdmin && (
            <form className="nav-search" role="search" onSubmit={submitSearch}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-3.5-3.5" />
              </svg>
              <input
                ref={searchRef}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Tìm phim, diễn viên…"
                aria-label="Tìm kiếm phim theo từ khóa"
              />
            </form>
          )}

          {!user && (
            <>
              <Link className="btn btn-sm btn-outline" to="/register">
                Đăng ký
              </Link>
              <Link className="btn btn-sm btn-accent" to="/login">
                Đăng nhập
              </Link>
            </>
          )}

          {user && (
            <>
              <button className="btn btn-sm btn-ghost" type="button" onClick={handleLogout}>
                Đăng xuất
              </button>
              <Link
                className="nav-avatar"
                to={isAdmin ? '/admin' : '/account'}
                aria-label={`Tài khoản của ${user.name}`}
                title={user.name}
              >
                {initials(user.name)}
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
