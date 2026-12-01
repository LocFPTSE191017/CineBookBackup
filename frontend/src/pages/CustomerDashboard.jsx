import Nav from '../components/Nav'
import { initials, useAuth } from '../lib/auth'
import { Link, useRouter } from '../lib/router'

function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value.replace(' ', 'T'))
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('vi-VN')
}

const QUICK_ACTIONS = [
  { label: 'Đặt vé xem phim', hint: 'Chọn phim, rạp và suất chiếu', to: '/', icon: '🎟' },
  { label: 'Hồ sơ của tôi', hint: 'Cập nhật thông tin cá nhân', to: '/account', icon: '👤' },
  { label: 'Đổi mật khẩu', hint: 'Bảo vệ tài khoản của bạn', to: '/account', icon: '🔒' },
  { label: 'Ưu đãi thành viên', hint: 'Điểm thưởng và quà tặng', to: '/', icon: '🎁' },
]

export default function CustomerDashboard() {
  const { user, logout } = useAuth()
  const { navigate } = useRouter()

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  return (
    <>
      <Nav />
      <main id="main">
        <section className="section" style={{ paddingTop: 26 }}>
          <div className="container" style={{ maxWidth: 1100 }}>
            <div className="section-head" style={{ marginBottom: 18 }}>
              <div>
                <span className="badge badge-accent" style={{ marginBottom: 8, display: 'inline-block' }}>
                  Khách hàng
                </span>
                <h1 className="section-title" style={{ fontSize: 26, margin: 0 }}>
                  Xin chào, {user.name}
                </h1>
                <p className="small muted" style={{ margin: '4px 0 0' }}>
                  Đây là khu vực đặt vé và theo dõi hoạt động của bạn tại CineBook.
                </p>
              </div>
              <Link className="btn btn-accent btn-sm" to="/">
                Đặt vé ngay
              </Link>
            </div>

            <div className="kpi-grid">
              <div className="kpi">
                <small>Vé đã đặt</small>
                <strong>0</strong>
                <div className="muted small">Chưa có giao dịch</div>
              </div>
              <div className="kpi">
                <small>Điểm CineBook</small>
                <strong>0</strong>
                <div className="muted small">Tích điểm mỗi lần đặt vé</div>
              </div>
              <div className="kpi">
                <small>Ưu đãi khả dụng</small>
                <strong>0</strong>
                <div className="muted small">Voucher và quà tặng</div>
              </div>
              <div className="kpi">
                <small>Hạng thành viên</small>
                <strong>Bạc</strong>
                <div className="muted small">Chi tiêu 0đ trong 12 tháng</div>
              </div>
            </div>

            <div className="split">
              <div style={{ display: 'grid', gap: 16 }}>
                <div className="panel">
                  <h2 className="panel-title">Vé của tôi</h2>
                  <p className="small muted" style={{ margin: '0 0 16px' }}>
                    Lịch sử đặt vé và e-ticket sẽ xuất hiện tại đây sau khi bạn hoàn tất đơn đặt vé đầu tiên.
                  </p>
                  <div style={{ display: 'grid', gap: 10 }}>
                    <Link className="btn btn-accent btn-sm" to="/">
                      Khám phá phim đang chiếu
                    </Link>
                    <Link className="btn btn-outline btn-sm" to="/account">
                      Xem hồ sơ cá nhân
                    </Link>
                  </div>
                </div>

                <div className="panel">
                  <h2 className="panel-title">Thao tác nhanh</h2>
                  <div style={{ display: 'grid', gap: 10 }}>
                    {QUICK_ACTIONS.map((action) => (
                      <Link
                        key={action.label}
                        to={action.to}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 12,
                          padding: '12px 14px',
                          borderRadius: 12,
                          border: '1px solid rgba(148, 163, 184, .22)',
                          textDecoration: 'none',
                          color: 'inherit',
                        }}
                      >
                        <span aria-hidden="true" style={{ fontSize: 18 }}>
                          {action.icon}
                        </span>
                        <span>
                          <strong style={{ display: 'block', fontSize: 14 }}>{action.label}</strong>
                          <span className="small muted">{action.hint}</span>
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              </div>

              <aside style={{ display: 'grid', gap: 16 }}>
                <div className="panel">
                  <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 14 }}>
                    <span className="avatar-sm" aria-hidden="true" style={{ width: 44, height: 44, fontSize: 15 }}>
                      {initials(user.name)}
                    </span>
                    <div>
                      <strong style={{ display: 'block' }}>{user.name}</strong>
                      <span className="small muted">{user.email}</span>
                    </div>
                  </div>

                  <div className="device-row">
                    <span className="small muted">Vai trò</span>
                    <span className="badge badge-outline">Khách hàng</span>
                  </div>
                  <div className="device-row">
                    <span className="small muted">Trạng thái</span>
                    <span className="badge badge-success">
                      {user.status === 'ACTIVE' ? 'Hoạt động' : 'Tạm khoá'}
                    </span>
                  </div>
                  <div className="device-row">
                    <span className="small muted">Đăng nhập gần nhất</span>
                    <strong className="small">{formatDate(user.last_login_at)}</strong>
                  </div>
                  <div className="device-row">
                    <span className="small muted">Số điện thoại</span>
                    <strong className="small">{user.phone || '—'}</strong>
                  </div>

                  <Link className="btn btn-sm btn-outline btn-block" to="/account" style={{ marginTop: 14 }}>
                    Chỉnh sửa hồ sơ
                  </Link>
                  <button className="btn btn-sm btn-ghost btn-block" type="button" style={{ marginTop: 8 }} onClick={handleLogout}>
                    Đăng xuất
                  </button>
                </div>

                <div className="panel">
                  <h2 className="panel-title">Hỗ trợ</h2>
                  <p className="small muted" style={{ margin: '0 0 10px' }}>
                    Cần giúp đỡ với vé hoặc tài khoản? Gửi mã đặt lại mật khẩu hoặc liên hệ hotro@cinebook.vn.
                  </p>
                  <Link className="btn btn-sm btn-ghost btn-block" to="/forgot-password">
                    Đặt lại mật khẩu
                  </Link>
                </div>
              </aside>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="container">
          <div className="footer-bottom" style={{ marginTop: 0, borderTop: 0 }}>
            <span>© 2026 CineBook · Đồ án Aptech eProject</span>
            <span>Hỗ trợ: 1900 1234 · hotro@cinebook.vn</span>
          </div>
        </div>
      </footer>
    </>
  )
}
