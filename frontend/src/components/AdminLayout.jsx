import { useAuth } from '../lib/auth'
import { Link } from '../lib/router'
import Nav from './Nav'

const LINKS = [
  { section: 'Tổng quan', items: [{ key: 'dashboard', label: '▤ Dashboard', to: '/admin' }] },
  {
    section: 'Quản lý',
    items: [
      { key: 'movies', label: '🎬 Phim', to: '/admin/movies' },
      { key: 'now-showing', label: '🕒 Suất chiếu', to: '/admin/now-showing' },
      { key: 'tickets', label: '🎫 Vé', to: '/admin/tickets' },
      { key: 'cinemas', label: '🏢 Rạp & phòng chiếu', to: '/admin/cinemas' },
      { key: 'pricing', label: '💲 Quy tắc', to: '/admin/pricing' },
      { key: 'reviews', label: '⭐ Đánh giá', to: '/admin/reviews' },
      { key: 'users', label: '👤 Người dùng', to: '/admin/users' },
    ],
  },
  { section: 'Phân tích', items: [{ key: 'reports', label: '📊 Báo cáo doanh thu', to: '/admin/reports' }] },
]

export default function AdminLayout({ active = 'dashboard', children }) {
  const { user } = useAuth()

  return (
    <>
      <Nav />
      <main id="main">
        <div className="admin-shell">
          <aside className="sidebar" aria-label="Điều hướng quản trị">
            {LINKS.map((group) => (
              <div key={group.section}>
                <div className="side-title">{group.section}</div>
                {group.items.map((item) => (
                  <Link key={item.key} className={`side-item ${active === item.key ? 'active' : ''}`} to={item.to}>
                    {item.label}
                  </Link>
                ))}
              </div>
            ))}

            <div className="side-title">Tài khoản</div>
            <Link className="side-item" to="/account">⚙ Hồ sơ của tôi</Link>

            <p className="muted small" style={{ padding: '10px 12px', margin: 0 }}>
              Đang đăng nhập với quyền <strong style={{ color: '#FDE68A' }}>ADMIN</strong>
              <br />
              {user?.email}
            </p>
          </aside>

          <div className="admin-main">{children}</div>
        </div>
      </main>
    </>
  )
}
