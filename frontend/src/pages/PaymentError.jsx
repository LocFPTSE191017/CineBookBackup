import Nav from '../components/Nav'
import SiteFooter from '../components/SiteFooter'
import { Alert } from '../components/Field'
import { Link } from '../lib/router'

export default function PaymentError() {
  return (
    <>
      <Nav />
      <main id="main" className="section">
        <div className="container" style={{ maxWidth: 560 }}>
          <h1 className="section-title" style={{ fontSize: 24, marginBottom: 14 }}>
            Thanh toán không thành công
          </h1>
          <div className="panel">
            <Alert type="danger">
              Giao dịch chưa hoàn tất hoặc đã xảy ra lỗi. Ghế vẫn được giữ tới khi hết thời gian giữ chỗ.
            </Alert>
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
