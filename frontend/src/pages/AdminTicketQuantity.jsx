import { useEffect, useState } from 'react'
import AdminLayout from '../components/AdminLayout'
import { Alert, Field } from '../components/Field'
import { api } from '../lib/api'
import { posterClass, shortDate, vnd } from '../lib/format'
import { Link, useRouter } from '../lib/router'

const localDate = (date = new Date()) => {
  const offset = date.getTimezoneOffset() * 60000
  return new Date(date.getTime() - offset).toISOString().slice(0, 10)
}

export default function AdminTicketQuantity({ id }) {
  const { search } = useRouter()
  const initialDate = new URLSearchParams(search).get('date') || localDate()
  const [movie, setMovie] = useState(null)
  const [date, setDate] = useState(initialDate)
  const [tickets, setTickets] = useState(null)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState({ type: 'success', text: '' })

  const [showtimeIds, setShowtimeIds] = useState([])

  const [actionDialog, setActionDialog] = useState(null) // { type: 'cancel'|'refund', code }
  const [actionReason, setActionReason] = useState('')
  const [actionBusy, setActionBusy] = useState(false)

  const [cancelShowtimeDialog, setCancelShowtimeDialog] = useState(false)
  const [cancelShowtimeReason, setCancelShowtimeReason] = useState('')
  const [cancelShowtimeBusy, setCancelShowtimeBusy] = useState(false)

  useEffect(() => {
    api(`/admin/movies/${id}`)
      .then((data) => setMovie(data.movie))
      .catch((err) => setMessage({ type: 'danger', text: err.message }))
  }, [id])

  const loadTickets = (d) => {
    setLoading(true)
    api(`/admin/tickets?movie_id=${id}&date=${d}`)
      .then((data) => setTickets(data))
      .catch((err) => setMessage({ type: 'danger', text: err.message }))
      .finally(() => setLoading(false))
  }

  const loadShowtimes = (d) => {
    api(`/movies/${id}?date=${d}`)
      .then((data) => {
        const ids = []
        for (const group of data.movie?.showtimes || []) {
          for (const st of group.showtimes || []) ids.push(st.id)
        }
        setShowtimeIds(ids)
      })
      .catch(() => setShowtimeIds([]))
  }

  useEffect(() => {
    loadTickets(date)
    loadShowtimes(date)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, date])

  const openAction = (type, code) => {
    setActionReason('')
    setActionDialog({ type, code })
  }

  const confirmCancelShowtimes = async () => {
    if (showtimeIds.length === 0) {
      setMessage({ type: 'danger', text: 'Không có suất chiếu nào để huỷ trong ngày này.' })
      setCancelShowtimeDialog(false)
      return
    }
    setCancelShowtimeBusy(true)
    try {
      for (const sid of showtimeIds) {
        await api(`/admin/showtimes/${sid}/status`, { method: 'POST', body: { status: 'cancelled', reason: cancelShowtimeReason.trim() } })
      }
      setMessage({ type: 'success', text: 'Đã huỷ các suất chiếu trong ngày.' })
      setCancelShowtimeDialog(false)
      loadTickets(date)
      loadShowtimes(date)
    } catch (err) {
      setMessage({ type: 'danger', text: err.message })
      setCancelShowtimeDialog(false)
    } finally {
      setCancelShowtimeBusy(false)
    }
  }

  const confirmAction = async () => {
    if (!actionDialog) return
    setActionBusy(true)
    try {
      const reason = actionReason.trim()
      if (actionDialog.type === 'cancel') {
        await api(`/admin/bookings/${actionDialog.code}/cancel`, { method: 'POST', body: { reason } })
        setMessage({ type: 'success', text: 'Đã huỷ vé.' })
      } else {
        await api(`/admin/bookings/${actionDialog.code}/refund`, { method: 'POST', body: { reason } })
        setMessage({ type: 'success', text: 'Đã hoàn tiền và huỷ vé.' })
      }
      setActionDialog(null)
      loadTickets(date)
    } catch (err) {
      setMessage({ type: 'danger', text: err.message })
      setActionDialog(null)
    } finally {
      setActionBusy(false)
    }
  }

  return (
    <AdminLayout active="tickets">
      <div className="section-head" style={{ marginBottom: 16 }}>
        <div>
          <h1 className="section-title" style={{ fontSize: 24 }}>Số lượng vé</h1>
          <p className="small muted" style={{ margin: '4px 0 0' }}>
            {movie ? movie.title : 'Đang tải…'}
          </p>
        </div>
        <Link className="btn btn-sm btn-outline" to="/admin/tickets">← Quay lại</Link>
      </div>

      {message.text && <Alert type={message.type}>{message.text}</Alert>}

      <div className="panel" style={{ marginBottom: 16 }}>
        <div className="section-head" style={{ marginBottom: 12 }}>
          <div>
            <h2 className="section-title" style={{ fontSize: 19 }}>
              {movie ? movie.title : ''}
            </h2>
            <p className="small muted" style={{ margin: '4px 0 0' }}>
              {loading ? 'Đang tải…' : `${tickets?.ticket_count || 0} vé đã đặt trong ngày ${shortDate(date)}`}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              className="input"
              type="date"
              aria-label="Lọc theo ngày"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              style={{ maxWidth: 180 }}
            />
            <button className="btn btn-sm btn-danger" type="button" onClick={() => { setCancelShowtimeReason(''); setCancelShowtimeDialog(true) }} disabled={cancelShowtimeBusy || showtimeIds.length === 0}>
              Hủy suất chiếu
            </button>
          </div>
        </div>

        {loading && <p className="small muted">Đang tải danh sách vé…</p>}

        {!loading && tickets && (tickets.bookings || []).length === 0 && (
          <p className="small muted" style={{ margin: 0 }}>Chưa có vé nào được đặt trong ngày này.</p>
        )}

        {!loading && tickets && (tickets.bookings || []).length > 0 && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Tài khoản</th>
                  <th>Mã vé</th>
                  <th>Suất chiếu</th>
                  <th>Ghế</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {tickets.bookings.map((booking) => (
                  <tr key={booking.id}>
                    <td>
                      <strong>{booking.user_name}</strong>
                      <div className="small muted">{booking.user_email}</div>
                    </td>
                    <td>{booking.booking_code}</td>
                    <td className="small muted">
                      {booking.theater_name} · {booking.room_name}<br />
                      {new Date(booking.start_time).toLocaleString('vi-VN')}
                    </td>
                    <td>{booking.seat_labels}</td>
                    <td>{booking.status}</td>
                    <td>
                      <div className="table-actions">
                        <button
                          className="mini-btn"
                          type="button"
                          onClick={() => openAction('refund', booking.booking_code)}
                          disabled={booking.status !== 'paid'}
                        >
                          Hoàn tiền
                        </button>
                        <button
                          className="mini-btn danger"
                          type="button"
                          onClick={() => openAction('cancel', booking.booking_code)}
                          disabled={!['pending', 'paid'].includes(booking.status)}
                        >
                          Hủy vé
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {cancelShowtimeDialog && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget && !cancelShowtimeBusy) setCancelShowtimeDialog(false) }}>
          <div className="modal-panel" role="dialog" aria-modal="true">
            <div className="modal-head">
              <h2 className="panel-title" style={{ marginBottom: 2 }}>Hủy suất chiếu trong ngày</h2>
              <button className="mini-btn" type="button" onClick={() => setCancelShowtimeDialog(false)} aria-label="Đóng">✕</button>
            </div>
            <Field id="cancel-st-reason" label="Lý do hủy">
              <textarea className="input" id="cancel-st-reason" rows={3} value={cancelShowtimeReason} onChange={(e) => setCancelShowtimeReason(e.target.value)} placeholder="Nhập lý do hủy suất chiếu…" />
            </Field>
            <div className="form-actions" style={{ marginTop: 12 }}>
              <button className="btn btn-ghost" type="button" onClick={() => setCancelShowtimeDialog(false)} disabled={cancelShowtimeBusy}>Huỷ</button>
              <button className="btn btn-danger" type="button" onClick={confirmCancelShowtimes} disabled={cancelShowtimeBusy}>
                {cancelShowtimeBusy ? 'Đang hủy…' : 'Xác nhận hủy'}
              </button>
            </div>
          </div>
        </div>
      )}

      {actionDialog && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget && !actionBusy) setActionDialog(null) }}>
          <div className="modal-panel" role="dialog" aria-modal="true">
            <div className="modal-head">
              <h2 className="panel-title" style={{ marginBottom: 2 }}>
                {actionDialog.type === 'cancel' ? 'Hủy vé' : 'Hoàn tiền và hủy vé'} {actionDialog.code}
              </h2>
              <button className="mini-btn" type="button" onClick={() => setActionDialog(null)} aria-label="Đóng">✕</button>
            </div>
            <Field id="action-reason" label="Lý do">
              <textarea className="input" id="action-reason" rows={3} value={actionReason} onChange={(e) => setActionReason(e.target.value)} placeholder="Nhập lý do…" />
            </Field>
            <div className="form-actions" style={{ marginTop: 12 }}>
              <button className="btn btn-ghost" type="button" onClick={() => setActionDialog(null)} disabled={actionBusy}>Huỷ</button>
              <button className={`btn ${actionDialog.type === 'cancel' ? 'btn-danger' : 'btn-accent'}`} type="button" onClick={confirmAction} disabled={actionBusy}>
                {actionBusy ? 'Đang xử lý…' : 'Xác nhận'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}