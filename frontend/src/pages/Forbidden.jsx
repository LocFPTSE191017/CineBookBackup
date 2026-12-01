import Nav from '../components/Nav'
import { useAuth } from '../lib/auth'
import { Link } from '../lib/router'

export default function Forbidden() {
  const { isAdmin } = useAuth()

  return (
    <>
      <Nav />
      <main id="main">
        <section className="section">
          <div className="container" style={{ maxWidth: 620 }}>
            <div className="panel" style={{ textAlign: 'center' }}>
              <div className="badge badge-danger" style={{ marginBottom: 14 }}>
                403 · Không có quyền
              </div>
              <h1 className="section-title" style={{ fontSize: 24 }}>
                Khu vực này chỉ dành cho quản trị viên
              </h1>
              <p className="small muted" style={{ margin: '10px 0 20px' }}>
                Tài khoản của bạn là khách hàng nên không thể truy cập trang quản trị. Nếu bạn cho rằng đây là nhầm lẫn,
                hãy liên hệ hotro@cinebook.vn.
              </p>
              <Link className="btn btn-accent" to={isAdmin ? '/admin' : '/dashboard'}>
                Về trang dashboard
              </Link>
            </div>
          </div>
        </section>
      </main>
    </>
  )
}
