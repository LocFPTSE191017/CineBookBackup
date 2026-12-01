import { useEffect, useMemo, useState } from 'react'
import Nav from '../components/Nav'
import SiteFooter from '../components/SiteFooter'
import { Alert } from '../components/Field'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { fullDate, posterClass, vnd } from '../lib/format'
import { Link, useRouter } from '../lib/router'

function Steps({ current = 2 }) {
  const labels = ['Chọn suất', 'Chọn ghế', 'Thanh toán', 'Hoàn tất']
  return (
    <div className="steps" aria-label="Tiến trình đặt vé">
      {labels.map((label, index) => {
        const number = index + 1
        const state = number < current ? 'done' : number === current ? 'current' : ''
        return (
          <div key={label} style={{ display: 'contents' }}>
            {number > 1 && <span className="step-line" />}
            <div className={`step ${state}`} aria-current={number === current ? 'step' : undefined}>
              <span className="step-dot">{number < current ? '✓' : number}</span>
              <span className="step-label">{label}</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default function Booking({ showtimeId }) {
  const { user } = useAuth()
  const { navigate } = useRouter()
  const [showtime, setShowtime] = useState(null)
  const [selected, setSelected] = useState([])
  const [contact, setContact] = useState({ name: '', email: '', phone: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = () => {
    api(`/showtimes/${showtimeId}`)
      .then((data) => {
        setShowtime(data.showtime)
        setError('')
      })
      .catch((err) => setError(err.message))
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showtimeId])

  useEffect(() => {
    if (user) setContact({ name: user.name || '', email: user.email || '', phone: user.phone || '' })
  }, [user])

  const priceOf = (seat) => seat?.price ?? showtime?.prices?.[seat?.type]?.price ?? 0

  const totals = useMemo(() => {
    if (!showtime) return { subtotal: 0 }
    const subtotal = selected.reduce((sum, seat) => sum + priceOf(seat), 0)
    return { subtotal }
  }, [selected, showtime])

  const toggleSeat = (seat) => {
    if (!showtime) return
    const taken = seat.status === 'disabled' || seat.status === 'booked' || (seat.status === 'held' && !seat.selected_by_me)
    if (taken) return
    const exists = selected.find((item) => item.id === seat.id)
    if (exists) {
      setSelected(selected.filter((item) => item.id !== seat.id))
      return
    }
    if (selected.length >= (showtime.max_seats || 8)) {
      setError(`Mỗi giao dịch chỉ được chọn tối đa ${showtime.max_seats || 8} ghế.`)
      return
    }
    setError('')
    setSelected([...selected, seat])
  }

  const continueToCheckout = async () => {
    if (!user) {
      navigate('/login')
      return
    }
    if (selected.length === 0) {
      setError('Vui lòng chọn ít nhất một ghế.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const data = await api('/bookings', {
        method: 'POST',
        body: {
          showtime_id: Number(showtimeId),
          seat_ids: selected.map((seat) => seat.id),
          contact_name: contact.name,
          contact_email: contact.email,
          contact_phone: contact.phone,
        },
      })
      navigate(`/checkout/${data.booking.booking_code}`)
    } catch (err) {
      setError(err.message)
      setSelected([])
      load()
    } finally {
      setBusy(false)
    }
  }

  if (!showtime) {
    return (
      <>
        <Nav />
        <main id="main" className="section">
          <div className="container">
            {error ? <Alert type="danger">{error}</Alert> : <p className="small muted">Đang tải sơ đồ ghế…</p>}
          </div>
        </main>
        <SiteFooter />
      </>
    )
  }

  return (
    <>
      <Nav />
      <main id="main">
        <section className="section" style={{ paddingTop: 20 }}>
          <div className="container">
            <Link className="link-more" to={`/movies/${showtime.movie_id}`}>← Đổi suất chiếu</Link>
            <h1 className="section-title" style={{ fontSize: 24, margin: '10px 0 16px' }}>Chọn ghế</h1>
            <Steps current={2} />

            <div className="split">
              <div className="panel">
                <div className="section-head" style={{ marginBottom: 10 }}>
                  <div>
                    <h2 className="panel-title" style={{ margin: 0 }}>{showtime.title}</h2>
                    <p className="small muted" style={{ margin: '4px 0 0' }}>
                      {showtime.theater_name} · {showtime.room_name} · {showtime.format} · {fullDate(showtime.start_time)} {showtime.time}
                    </p>
                  </div>
                  <span className="chip chip--plain">{showtime.age_rating || 'P'}</span>
                </div>

                <div className="screen-wrap">
                  <div className="screen" />
                  <small>Màn hình</small>
                </div>

                <div className="seat-map">
                  <div className="seat-rows">
                    {showtime.seats.map((row) => (
                      <div className="seat-row" key={row.row}>
                        <span className="row-label">{row.row}</span>
                        {row.seats.map((seat) => {
                          const isSelected = selected.some((item) => item.id === seat.id)
                          const disabled = seat.status === 'disabled'
                          const taken = disabled || seat.status === 'booked' || (seat.status === 'held' && !seat.selected_by_me)
                          return (
                            <button
                              key={seat.id}
                              type="button"
                              className={`seat ${seat.type === 'couple' ? 'seat--wide' : ''}`}
                              aria-pressed={isSelected}
                              disabled={taken}
                              onClick={() => toggleSeat(seat)}
                              aria-label={`Ghế ${seat.label}, hạng ${seat.type_label}, ${disabled ? 'tạm ngưng hoạt động' : taken ? 'đã bán' : isSelected ? 'đang chọn' : 'còn trống'}`}
                            >
                              {seat.type === 'couple' ? `${row.row}${seat.number}` : seat.number}
                            </button>
                          )
                        })}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="legend">
                  <span className="legend-item"><i className="legend-swatch" /> Còn trống</span>
                  <span className="legend-item"><i className="legend-swatch is-selected" /> Đang chọn</span>
                  <span className="legend-item"><i className="legend-swatch is-taken" /> Đã bán</span>
                  <span className="legend-item"><i className="legend-swatch is-couple" /> Ghế đôi</span>
                </div>

                <div className="summary-sep" style={{ marginTop: 16 }} />
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="small muted">
                    {Object.values(showtime.prices || {}).map((item) => `${item.label}: ${vnd(item.price)}`).join(' · ')}
                  </span>
                  <span className="chip chip--plain">Tối đa {showtime.max_seats} ghế / giao dịch</span>
                </div>
              </div>

              <aside className="sticky">
                <div className="panel">
                  <div className="countdown">
                    <span aria-hidden="true">⏱</span> Ghế được giữ {showtime.hold_minutes} phút sau khi xác nhận
                  </div>
                  <div className="summary-head">
                    <div className="summary-poster"><div className={`poster-art ${posterClass(showtime.movie_id)}`} /></div>
                    <div>
                      <h4>{showtime.title}</h4>
                      <p>{showtime.theater_name} · {showtime.room_name}</p>
                      <p>{fullDate(showtime.start_time)} · {showtime.time} · {showtime.format}</p>
                    </div>
                  </div>

                  {error && <Alert type="danger">{error}</Alert>}

                  <div className="seat-tags">
                    {selected.map((seat) => (
                      <span className="seat-tag" key={seat.id}>{seat.label} · {seat.type_label}</span>
                    ))}
                    {selected.length === 0 && <span className="small muted">Chưa chọn ghế</span>}
                  </div>

                  <div className="summary-row">
                    <span>{selected.length} ghế</span>
                    <strong>{vnd(totals.subtotal)}</strong>
                  </div>
                  <div className="summary-row"><span>Phí tiện ích</span><strong>0 ₫</strong></div>
                  <div className="summary-sep" />
                  <div className="summary-total"><span>Tổng cộng</span><strong>{vnd(totals.subtotal)}</strong></div>

                  <div className="field" style={{ marginTop: 4 }}>
                    <label htmlFor="bk-name">Họ và tên</label>
                    <input className="input" id="bk-name" value={contact.name} onChange={(event) => setContact({ ...contact, name: event.target.value })} />
                  </div>
                  <div className="field">
                    <label htmlFor="bk-email">Email nhận e-ticket</label>
                    <input className="input" id="bk-email" type="email" value={contact.email} onChange={(event) => setContact({ ...contact, email: event.target.value })} />
                  </div>
                  <div className="field">
                    <label htmlFor="bk-phone">Số điện thoại</label>
                    <input className="input" id="bk-phone" type="tel" value={contact.phone} onChange={(event) => setContact({ ...contact, phone: event.target.value })} />
                  </div>

                  <button className="btn btn-accent btn-block" type="button" onClick={continueToCheckout} disabled={busy || selected.length === 0}>
                    {busy ? 'Đang giữ ghế…' : 'Tiếp tục thanh toán'}
                  </button>
                  {!user && (
                    <p className="hint" style={{ marginTop: 10 }}>
                      <span aria-hidden="true">ⓘ</span> Bạn cần đăng nhập để hoàn tất đặt vé.
                    </p>
                  )}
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
