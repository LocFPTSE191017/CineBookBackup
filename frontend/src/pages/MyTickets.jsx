import { useEffect, useState } from 'react'
import AccountTabs from '../components/AccountTabs'
import Nav from '../components/Nav'
import SiteFooter from '../components/SiteFooter'
import { Alert } from '../components/Field'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import MoviePoster from '../components/MoviePoster'
import { fullDate, vnd } from '../lib/format'
import { Link } from '../lib/router'

function TicketRow({ booking, past, onCancel }) {
  const paid = booking.status === 'paid'
  return (
    <div className={`ticket-row ${past ? 'is-past' : ''}`}>
      <div className="summary-poster" style={{ width: '100%' }}>
        <MoviePoster src={null} title={booking.title} />
      </div>
      <div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6, flexWrap: 'wrap' }}>
          <span className={`badge ${paid ? 'badge-success' : 'badge-warn'}`}>
            {paid ? (past ? 'Đã xem' : 'Đã xác nhận') : booking.status === 'cancelled' ? 'Đã huỷ' : 'Chờ thanh toán'}
          </span>
          <span className="badge badge-outline">{booking.booking_code}</span>
        </div>
        <h4>{booking.title}</h4>
        <div className="meta-line">
          <span>{booking.theater_name} · {booking.room_name}</span>
          <span>{fullDate(booking.start_time)} · {new Date(booking.start_time.replace(' ', 'T')).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</span>
          <span>Ghế {booking.seat_labels || '—'}</span>
        </div>
        <div className="seat-tags" style={{ marginTop: 10 }}>
          <span className="seat-tag">{vnd(booking.total_amount)}</span>
          {booking.format && <span className="seat-tag">{booking.format}</span>}
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <Link className="btn btn-sm btn-accent" to={`/tickets/${booking.booking_code}`}>Xem e-ticket</Link>
        {!past && booking.can_cancel && (
          <button className="btn btn-sm btn-outline" type="button" onClick={() => onCancel(booking.booking_code)}>Huỷ vé</button>
        )}
        {past && paid && (
          <Link className="btn btn-sm btn-outline" to={`/movies/${booking.movie_id}`}>Viết đánh giá</Link>
        )}
      </div>
    </div>
  )
}

export default function MyTickets() {
  const { user } = useAuth()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = () => {
    api('/bookings')
      .then((result) => setData(result))
      .catch((err) => setError(err.message))
  }

  useEffect(() => {
    load()
  }, [])

  const cancel = async (code) => {
    setNotice('')
    try {
      await api(`/bookings/${code}/cancel`, { method: 'POST' })
      setNotice(`Đã huỷ vé ${code}.`)
      load()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <>
      <Nav />
      <main id="main">
        <section className="section" style={{ paddingTop: 24 }}>
          <div className="container" style={{ maxWidth: 900 }}>
            <h1 className="section-title" style={{ fontSize: 26, marginBottom: 4 }}>Xin chào, {user?.name}</h1>
            <p className="small muted" style={{ margin: '0 0 20px' }}>
              {user?.email} · Thành viên CineBook
            </p>

            <AccountTabs active="tickets" />

            {error && <Alert type="danger">{error}</Alert>}
            {notice && <Alert type="success">{notice}</Alert>}

            <div className="section-head" style={{ marginBottom: 12 }}>
              <h2 className="section-title" style={{ fontSize: 19 }}>Sắp tới</h2>
              <span className="chip chip--plain">{data?.upcoming?.length || 0} vé</span>
            </div>

            {(data?.upcoming || []).map((booking) => (
              <TicketRow key={booking.booking_code} booking={booking} onCancel={cancel} />
            ))}
            {data && data.upcoming.length === 0 && (
              <div className="panel" style={{ textAlign: 'center', padding: 26 }}>
                <p className="muted" style={{ marginBottom: 10 }}>Bạn chưa có vé sắp tới.</p>
                <Link className="btn btn-sm btn-accent" to="/movies">Khám phá phim</Link>
              </div>
            )}

            <div className="section-head" style={{ margin: '26px 0 12px' }}>
              <h2 className="section-title" style={{ fontSize: 19 }}>Đã qua</h2>
              <span className="chip chip--plain">{(data?.past || []).length} vé</span>
            </div>

            {(data?.past || []).map((booking) => (
              <TicketRow key={booking.booking_code} booking={booking} past onCancel={cancel} />
            ))}
            {data && data.past.length === 0 && <p className="small muted">Chưa có vé đã qua.</p>}
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  )
}
