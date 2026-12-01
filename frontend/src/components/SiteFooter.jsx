import { Link } from '../lib/router'

export default function SiteFooter() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <div className="logo" style={{ marginBottom: 10 }}>
              Cine<span>Book</span>
            </div>
            <p className="small muted" style={{ maxWidth: '34ch' }}>
              Đặt vé nhanh, chọn ghế trực quan và nhận e-ticket tức thì tại hơn 40 cụm rạp.
            </p>
            <p className="small muted">Hotline: 1900 1234 · hotro@cinebook.vn</p>
          </div>
          <div>
            <h4>Khám phá</h4>
            <ul>
              <li><Link to="/movies">Phim đang chiếu</Link></li>
              <li><Link to="/movies">Phim sắp chiếu</Link></li>
              <li><Link to="/#promo">Khuyến mãi</Link></li>
              <li><Link to="/#cinemas">Hệ thống rạp</Link></li>
            </ul>
          </div>
          <div>
            <h4>Hỗ trợ</h4>
            <ul>
              <li><Link to="/#promo">Hướng dẫn đặt vé</Link></li>
              <li><Link to="/my-tickets">Vé của tôi</Link></li>
              <li><Link to="/account">Tài khoản</Link></li>
              <li><Link to="/notifications">Thông báo</Link></li>
            </ul>
          </div>
          <div>
            <h4>Tài khoản</h4>
            <ul>
              <li><Link to="/login">Đăng nhập</Link></li>
              <li><Link to="/register">Đăng ký</Link></li>
              <li><Link to="/my-tickets">Vé của tôi</Link></li>
              <li><Link to="/admin">Quản trị</Link></li>
            </ul>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© 2026 CineBook · Đồ án Aptech eProject</span>
          <span>Điều khoản · Bảo mật · Cookie</span>
        </div>
      </div>
    </footer>
  )
}
