import Nav from '../components/Nav'
import { Link } from '../lib/router'

export default function NotFound() {
  return (
    <>
      <Nav />
      <main id="main">
        <section className="section">
          <div className="container" style={{ maxWidth: 620 }}>
            <div className="panel" style={{ textAlign: 'center' }}>
              <div className="badge badge-outline" style={{ marginBottom: 14 }}>
                404
              </div>
              <h1 className="section-title" style={{ fontSize: 24 }}>
                Không tìm thấy trang
              </h1>
              <p className="small muted" style={{ margin: '10px 0 20px' }}>
                Đường dẫn bạn mở không tồn tại hoặc đã được thay đổi.
              </p>
              <Link className="btn btn-accent" to="/">
                Về trang chủ
              </Link>
            </div>
          </div>
        </section>
      </main>
    </>
  )
}
