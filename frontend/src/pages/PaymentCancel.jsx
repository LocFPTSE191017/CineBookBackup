import Nav from '../components/Nav'
import SiteFooter from '../components/SiteFooter'
import { Alert } from '../components/Field'
import { Link } from '../lib/router'

export default function PaymentCancel() {
  return (
    <>
      <Nav />
      <main id="main" className="section">
        <div className="container" style={{ maxWidth: 560 }}>
          <h1 className="section-title" style={{ fontSize: 24, marginBottom: 14 }}>
            Đã huỷ thanh toán
          </h1>

          <div className="panel">
            <Alert>Bạn đã huỷ giao dịch. Ghế được giữ tới khi hết thời gian giữ chỗ, sau đó tự trả lại hệ thống.</Alert>

            <div style={{ display: 'flex', gap: 10, marginTop: 16, flexWrap: 'wrap' }}>
              <Link className="btn btn-accent" to="/my-tickets">Vé của tôi</Link>
              <Link className="btn btn-outline" to="/movies">Chọn phim khác</Link>
            </div>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  )
}
