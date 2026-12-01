import { useEffect, useState } from 'react'
import Nav from '../components/Nav'
import SiteFooter from '../components/SiteFooter'
import { Alert } from '../components/Field'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { countdownText, fullDate, posterClass, vnd } from '../lib/format'
import { Link, useRouter } from '../lib/router'
import { savedVouchers } from '../lib/vouchers'

const METHODS = [
  { value: 'card', title: 'Thẻ ATM / Visa / Mastercard', note: 'Thanh toán qua cổng mô phỏng' },
  { value: 'wallet', title: 'Ví điện tử', note: 'Momo, ZaloPay, VNPay' },
  { value: 'counter', title: 'Trả sau tại quầy', note: 'Giữ ghế 30 phút, thanh toán trước giờ chiếu' },
]

export default function Checkout({ code }) {
  const { user } = useAuth()
  const { navigate } = useRouter()
  const [booking, setBooking] = useState(null)
  const [method, setMethod] = useState('card')
  const [promo, setPromo] = useState('')
  const [applied, setApplied] = useState(null)
  const [error, setError] = useState('')
  const [promoError, setPromoError] = useState('')
  const [busy, setBusy] = useState(false)
  const [left, setLeft] = useState('')
  const [saved] = useState(() => savedVouchers())

  useEffect(() => {
    api(`/bookings/${code}`)
      .then((data) => {
        setBooking(data.booking)
        setPromo(data.booking.promo_code || '')
      })
      .catch((err) => setError(err.message))
  }, [code])

  useEffect(() => {
    if (!booking) return
    const deadline = booking.hold_expires_at
      ? new Date(booking.hold_expires_at).toISOString()
      : new Date(`${booking.created_at.replace(' ', 'T')}Z`).toISOString()
    const tick = () => setLeft(countdownText(deadline))
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [booking])

  if (error) {
    return (
      <>
        <Nav />
        <main id="main" className="section">
          <div className="container">
            <Alert type="danger">{error}</Alert>
            <Link className="btn btn-outline" to="/movies" style={{ marginTop: 14 }}>Về danh sách phim</Link>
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
        <main id="main" className="section"><div className="container"><p className="small muted">Đang tải đơn đặt vé…</p></div></main>
      </>
    )
  }

  const subtotal = booking.subtotal || 0
  const baseAmount = Number.isFinite(booking.base_amount) ? booking.base_amount : subtotal
  const surcharge = Number.isFinite(booking.surcharge_amount) ? booking.surcharge_amount : Math.max(0, subtotal - baseAmount)
  const discount = applied?.discount || 0
  const total = Math.max(0, subtotal - discount)

  const applyPromo = async (codeArg) => {
    const code = String(codeArg ?? promo).trim().toUpperCase()
    setPromoError('')
    try {
      const data = await api('/promotions/validate', {
        method: 'POST',
        body: { code, showtime_id: booking.showtime_id, subtotal },
      })
      setApplied({ code, discount: data.discount, message: data.message })
    } catch (err) {
      setApplied(null)
      setPromoError(err.message)
    }
  }

  const useSavedVoucher = (code) => {
    setPromo(code)
    applyPromo(code)
  }

  const pay = async () => {
    setBusy(true)
    setError('')
    try {
      await api(`/bookings/${code}/pay`, {
        method: 'POST',
        body: { method, promo_code: applied?.code || '' },
      })
      navigate(`/tickets/${code}`)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <>
      <Nav />
      <main id="main">
        <section className="section" style={{ paddingTop: 20 }}>
          <div className="container">
            <Link className="link-more" to={`/booking/${booking.showtime_id}`}>← Quay lại chọn ghế</Link>
            <h1 className="section-title" style={{ fontSize: 24, margin: '10px 0 16px' }}>Thanh toán</h1>

            <div className="steps" aria-label="Tiến trình đặt vé">
              <div className="step done"><span className="step-dot">✓</span><span className="step-label">Chọn suất</span></div>
              <span className="step-line" />
              <div className="step done"><span className="step-dot">✓</span><span className="step-label">Chọn ghế</span></div>
              <span className="step-line" />
              <div className="step current" aria-current="step"><span className="step-dot">3</span><span className="step-label">Thanh toán</span></div>
              <span className="step-line" />
              <div className="step"><span className="step-dot">4</span><span className="step-label">Hoàn tất</span></div>
            </div>

            <div className="split">
              <div>
                {error && <Alert type="danger">{error}</Alert>}
                <div className="panel" style={{ marginBottom: 16 }}>
                  <h2 className="panel-title">Thông tin liên hệ</h2>
                  <div className="input-group">
                    <div className="field">
                      <label htmlFor="co-name">Họ và tên</label>
                      <input className="input" id="co-name" value={booking.contact_name || user?.name || ''} readOnly />
                    </div>
                    <div className="field">
                      <label htmlFor="co-phone">Số điện thoại</label>
                      <input className="input" id="co-phone" value={booking.contact_phone || ''} readOnly />
                    </div>
                  </div>
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label htmlFor="co-email">Email nhận e-ticket</label>
                    <input className="input" id="co-email" value={booking.contact_email || user?.email || ''} readOnly />
                    <span className="help">E-ticket và nhắc giờ chiếu sẽ được gửi tới địa chỉ này.</span>
                  </div>
                </div>

                <div className="panel" style={{ marginBottom: 16 }}>
                  <h2 className="panel-title">Phương thức thanh toán</h2>
                  {METHODS.map((item) => (
                    <label className={`pay-option ${method === item.value ? 'is-active' : ''}`} key={item.value}>
                      <input type="radio" name="payment" value={item.value} checked={method === item.value} onChange={() => setMethod(item.value)} />
                      <span>
                        <strong>{item.title}</strong>
                        <span className="small muted" style={{ display: 'block' }}>{item.note}</span>
                      </span>
                    </label>
                  ))}
                  <p className="hint">
                    <span aria-hidden="true">🔒</span>
                    Đây là thanh toán mô phỏng cho đồ án. Hệ thống không lưu thông tin thẻ.
                  </p>
                </div>

                <div className="panel">
                  <h2 className="panel-title">Mã khuyến mãi</h2>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <input
                      className="input"
                      style={{ flex: 1, minWidth: 180 }}
                      type="text"
                      aria-label="Mã khuyến mãi"
                      placeholder="Ví dụ: TUE30"
                      value={promo}
                      onChange={(event) => setPromo(event.target.value.toUpperCase())}
                    />
                    <button className="btn btn-outline" type="button" onClick={() => applyPromo()}>Áp dụng</button>
                  </div>
                  {saved.length > 0 && (
                    <div className="voucher-saved">
                      <span className="small muted" style={{ width: '100%' }}>Voucher đã lưu — bấm để áp dụng nhanh</span>
                      {saved.map((voucher) => (
                        <button
                          className="voucher-chip"
                          key={voucher.code}
                          type="button"
                          onClick={() => useSavedVoucher(voucher.code)}
                          title={voucher.title || `Dùng mã ${voucher.code}`}
                        >
                          <strong>{voucher.code}</strong>
                          {voucher.title && <small>{voucher.title.length > 38 ? `${voucher.title.slice(0, 38)}…` : voucher.title}</small>}
                        </button>
                      ))}
                    </div>
                  )}
                  {promoError && <p className="small" style={{ color: '#FCA5A5', margin: '10px 0 0' }}>{promoError}</p>}
                  {applied && <p className="small accent" style={{ margin: '10px 0 0' }}>✓ {applied.message}</p>}
                </div>
              </div>

              <aside className="sticky">
                <div className="panel">
                  <div className="countdown">
                    <span aria-hidden="true">⏱</span> Giữ ghế còn <strong>{left || '10:00'}</strong>
                  </div>
                  <div className="summary-head">
                    <div className="summary-poster"><div className={`poster-art ${posterClass(booking.movie_id)}`} /></div>
                    <div>
                      <h4>{booking.title}</h4>
                      <p>{booking.theater_name} · {booking.room_name}</p>
                      <p>{fullDate(booking.start_time)} · {new Date(booking.start_time.replace(' ', 'T')).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} · {booking.format}</p>
                    </div>
                  </div>
                  <div className="seat-tags">
                    {booking.seats.map((seat) => (
                      <span className="seat-tag" key={seat.label}>{seat.label} · {seat.type_label}</span>
                    ))}
                  </div>
                  <div className="summary-row"><span>Tạm tính ({booking.seats.length} ghế)</span><strong>{vnd(baseAmount)}</strong></div>
                  <div className="summary-row"><span>Phụ thu</span><strong>{vnd(surcharge)}</strong></div>
                  <div className="summary-row">
                    <span>Voucher giảm giá{applied?.code ? ` · ${applied.code}` : ''}</span>
                    <strong className={discount > 0 ? 'accent' : undefined}>{discount > 0 ? `− ${vnd(discount)}` : vnd(0)}</strong>
                  </div>
                  <div className="summary-sep" />
                  <div className="summary-total"><span>Cần thanh toán</span><strong>{vnd(total)}</strong></div>
                  <button className="btn btn-accent btn-block" type="button" onClick={pay} disabled={busy}>
                    {busy ? 'Đang xử lý…' : `Thanh toán ${vnd(total)}`}
                  </button>
                  <p className="hint" style={{ marginTop: 10 }}>
                    <span aria-hidden="true">ⓘ</span>
                    Sau khi thanh toán thành công, e-ticket sẽ hiển thị ngay và được lưu trong “Vé của tôi”.
                  </p>
                </div>
              </aside>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  )
}
