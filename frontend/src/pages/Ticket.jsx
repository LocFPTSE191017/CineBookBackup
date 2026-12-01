import { useEffect, useState } from 'react'
import Nav from '../components/Nav'
import SiteFooter from '../components/SiteFooter'
import { Alert } from '../components/Field'
import { api } from '../lib/api'
import { fullDate, posterClass, vnd } from '../lib/format'
import { Link } from '../lib/router'

function QrCode({ text }) {
  const size = 21
  let hash = 7
  for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) % 100003
  const cells = []
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const finder =
        (x < 7 && y < 7) || (x > size - 8 && y < 7) || (x < 7 && y > size - 8)
      const value = ((hash >> (x % 16)) ^ (y * 13 + x * 7)) % 3 === 0
      if (finder || value) cells.push([x, y])
    }
  }
  return (
    <svg className="qr" viewBox="0 0 21 21" role="img" aria-label="Mã QR soát vé (mô phỏng)">
      <rect width="21" height="21" fill="#fff" />
      <g fill="#0F0F23">
        {cells.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" />)}
        <rect x="1" y="1" width="5" height="5" fill="#fff" />
        <rect x="2" y="2" width="3" height="3" fill="#0F0F23" />
        <rect x="15" y="1" width="5" height="5" fill="#fff" />
        <rect x="16" y="2" width="3" height="3" fill="#0F0F23" />
        <rect x="1" y="15" width="5" height="5" fill="#fff" />
        <rect x="2" y="16" width="3" height="3" fill="#0F0F23" />
      </g>
    </svg>
  )
}

export default function Ticket({ code }) {
  const [booking, setBooking] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api(`/bookings/${code}`)
      .then((data) => setBooking(data.booking))
      .catch((err) => setError(err.message))
  }, [code])

  if (error) {
    return (
      <>
        <Nav />
        <main id="main" className="section">
          <div className="container" style={{ maxWidth: 720 }}>
            <Alert type="danger">{error}</Alert>
            <Link className="btn btn-outline" to="/my-tickets" style={{ marginTop: 14 }}>Về vé của tôi</Link>
          </div>
        </main>
        <SiteFooter />
      </>
    )
  }

  if (!booking) {
    return (
      <>
        <Nav />
        <main id="main" className="section"><div className="container"><p className="small muted">Đang tải e-ticket…</p></div></main>
      </>
    )
  }

  const paid = booking.status === 'paid'

  return (
    <>
      <Nav />
      <main id="main">
        <section className="section" style={{ paddingTop: 12 }}>
          <div className="container" style={{ maxWidth: 820 }}>
            <div className="steps" aria-label="Tiến trình đặt vé">
              <div className={`step ${paid ? 'done' : 'current'}`}><span className="step-dot">{paid ? '✓' : '3'}</span><span className="step-label">Thanh toán</span></div>
              <span className="step-line" />
              <div className={`step ${paid ? 'current' : ''}`} aria-current={paid ? 'step' : undefined}><span className="step-dot">4</span><span className="step-label">Hoàn tất</span></div>
            </div>

            <div className="success-hero">
              <div className="success-icon" aria-hidden="true">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12.5l5 5L20 6.5" /></svg>
              </div>
              <h1 style={{ fontSize: 26, marginBottom: 6 }}>{paid ? 'Đặt vé thành công!' : 'Đơn đặt vé đang chờ thanh toán'}</h1>
              <p className="muted" style={{ margin: 0 }}>
                {paid
                  ? <>E-ticket đã được gửi tới <strong style={{ color: '#E2E8F0' }}>{booking.contact_email}</strong>. Vui lòng có mặt trước giờ chiếu 15 phút.</>
                  : 'Hoàn tất thanh toán để nhận e-ticket và giữ ghế chính thức.'}
              </p>
            </div>

            <div className="ticket-card" style={{ marginTop: 24 }}>
              <div className="ticket-top">
                <div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
                    <span className={`badge ${paid ? 'badge-success' : 'badge-warn'}`}>{paid ? 'Đã xác nhận' : 'Chờ thanh toán'}</span>
                    <span className="badge badge-outline">{booking.format}</span>
                  </div>
                  <h2 style={{ fontSize: 24 }}>{booking.title}</h2>
                  <p className="small muted" style={{ margin: '4px 0 0' }}>
                    {booking.theater_name} · {booking.room_name} · {fullDate(booking.start_time)} · {new Date(booking.start_time.replace(' ', 'T')).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
                <div style={{ textAlign: 'left' }}>
                  <div className="small muted">Mã đặt vé</div>
                  <div className="ticket-code">{booking.booking_code}</div>
                </div>
              </div>

              <div className="ticket-divider" />

              <div className="ticket-bottom">
                <div>
                  <div className="ticket-facts">
                    <div className="fact"><small>Rạp</small><span>{booking.theater_name}</span></div>
                    <div className="fact"><small>Phòng chiếu</small><span>{booking.room_name} · {booking.format}</span></div>
                    <div className="fact"><small>Suất chiếu</small><span>{fullDate(booking.start_time)} · {new Date(booking.start_time.replace(' ', 'T')).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</span></div>
                    <div className="fact"><small>Ghế</small><span>{booking.seat_labels}</span></div>
                    <div className="fact"><small>Hạng ghế</small><span>{booking.seat_types}</span></div>
                    <div className="fact"><small>Tổng tiền</small><span className="accent">{vnd(booking.total_amount)}</span></div>
                  </div>
                  <p className="hint" style={{ marginTop: 16 }}>
                    <span aria-hidden="true">ⓘ</span>
                    Xuất trình mã QR tại cổng soát vé. E-ticket chỉ sử dụng một lần.
                  </p>
                </div>
                <div>
                  <QrCode text={booking.qr_text} />
                  <p className="small muted" style={{ textAlign: 'center', margin: '8px 0 0' }}>Soát vé tại cổng</p>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 20 }}>
              <Link className="btn btn-outline" to="/my-tickets">Xem vé của tôi</Link>
              <button className="btn btn-outline" type="button" onClick={() => window.print()}>In vé</button>
              <Link className="btn btn-accent" to="/" style={{ marginLeft: 'auto' }}>Về trang chủ</Link>
            </div>

            <div className="panel" style={{ marginTop: 22, display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <span aria-hidden="true" style={{ fontSize: 18 }}>🔔</span>
              <div>
                <h3 style={{ fontFamily: 'var(--font-body)', fontSize: 14, fontWeight: 600, marginBottom: 4 }}>Nhắc giờ chiếu</h3>
                <p className="small muted" style={{ margin: 0 }}>
                  CineBook gửi thông báo nhắc bạn trước giờ chiếu 2 tiếng qua email và ứng dụng.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  )
}
