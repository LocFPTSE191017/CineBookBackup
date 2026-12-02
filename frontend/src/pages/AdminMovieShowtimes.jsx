import { useEffect, useState } from 'react'
import AdminLayout from '../components/AdminLayout'
import { Alert, Field } from '../components/Field'
import { api } from '../lib/api'
import { posterClass, shortDate, vnd } from '../lib/format'
import { Link, useRouter } from '../lib/router'

const FORMATS = ['2D', '3D', 'IMAX']
const localDate = (date = new Date()) => {
  const offset = date.getTimezoneOffset() * 60000
  return new Date(date.getTime() - offset).toISOString().slice(0, 10)
}

export default function AdminMovieShowtimes({ id }) {
  const { navigate } = useRouter()
  const [movie, setMovie] = useState(null)
  const [date, setDate] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState({ type: 'success', text: '' })

  const [theaters, setTheaters] = useState([])
  const [showtimeDialog, setShowtimeDialog] = useState(null)
  const [showtimeForm, setShowtimeForm] = useState({ movie_id: '', date: localDate(), time: '', format: '2D', status: 'scheduled', room_id: '' })
  const [showtimeError, setShowtimeError] = useState('')
  const [showtimeBusy, setShowtimeBusy] = useState(false)
  const [cancelDialog, setCancelDialog] = useState(null)
  const [cancelReason, setCancelReason] = useState('')
  const [cancelBusy, setCancelBusy] = useState(false)

  const load = (nextDate) => {
    const params = new URLSearchParams()
    const d = nextDate || date
    if (d) params.set('date', d)
    api(`/movies/${id}?${params.toString()}`)
      .then((data) => {
        setMovie(data.movie)
        setDate(data.movie.selected_date)
        setError('')
      })
      .catch((err) => setError(err.message))
  }

  useEffect(() => {
    load('')
    api('/admin/theaters').then((d) => setTheaters(d.theaters || [])).catch(() => setTheaters([]))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const rooms = theaters.flatMap((t) => (t.rooms || []).map((r) => ({ ...r, theater_name: t.name, theater_id: t.id })))

  const openCreateShowtime = () => {
    setShowtimeError('')
    setShowtimeDialog({ movieId: Number(id) })
    setShowtimeForm({
      movie_id: String(id),
      date: date || localDate(),
      time: '',
      format: '2D',
      status: 'scheduled',
      room_id: rooms[0] ? String(rooms[0].id) : '',
    })
  }

  const closeShowtime = () => {
    if (showtimeError) { setShowtimeError(''); return }
    setShowtimeDialog(null)
  }

  const saveShowtime = async (event) => {
    event.preventDefault()
    if (!showtimeForm.room_id || !showtimeForm.date || !showtimeForm.time) {
      setShowtimeError('Vui lòng chọn đầy đủ phòng, ngày chiếu và giờ bắt đầu.')
      return
    }
    const selected = new Date(`${showtimeForm.date}T${showtimeForm.time}:00`)
    if (Number.isNaN(selected.getTime()) || selected <= new Date()) {
      setShowtimeError('Không thể thêm suất chiếu trong quá khứ.')
      return
    }
    setShowtimeBusy(true)
    setShowtimeError('')
    try {
      await api('/admin/showtimes', {
        method: 'POST',
        body: {
          movie_id: Number(showtimeForm.movie_id),
          room_id: Number(showtimeForm.room_id),
          start_time: `${showtimeForm.date} ${showtimeForm.time}:00`,
          format: showtimeForm.format,
          status: showtimeForm.status,
        },
      })
      setMessage({ type: 'success', text: 'Đã thêm suất chiếu.' })
      setShowtimeDialog(null)
      load(showtimeForm.date)
    } catch (err) {
      setShowtimeError(err.message)
    } finally {
      setShowtimeBusy(false)
    }
  }

  const openCancelShowtime = (showtime) => {
    setCancelReason('')
    setCancelDialog({ id: showtime.id, time: showtime.time })
  }

  const confirmCancelShowtime = async () => {
    if (!cancelDialog) return
    setCancelBusy(true)
    try {
      await api(`/admin/showtimes/${cancelDialog.id}/status`, {
        method: 'POST',
        body: { status: 'cancelled', reason: cancelReason.trim() },
      })
      setMessage({ type: 'success', text: 'Đã huỷ suất chiếu.' })
      setCancelDialog(null)
      load(date)
    } catch (err) {
      setMessage({ type: 'danger', text: err.message })
      setCancelDialog(null)
    } finally {
      setCancelBusy(false)
    }
  }

  if (error) {
    return (
      <AdminLayout active="now-showing">
        <main id="main" className="section">
          <div className="container"><Alert type="danger">{error}</Alert></div>
        </main>
      </AdminLayout>
    )
  }

  if (!movie) {
    return (
      <AdminLayout active="now-showing">
        <main id="main" className="section">
          <div className="container"><p className="small muted">Đang tải thông tin phim…</p></div>
        </main>
      </AdminLayout>
    )
  }

  const hasShowtimes = (movie.showtimes || []).length > 0

  return (
    <AdminLayout active="now-showing">
      <div className="section-head" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="mini-poster" style={{ width: 48, height: 64 }}>
            <div className={`poster-art ${posterClass(movie.id)}`} style={{ borderRadius: 8 }} />
          </div>
          <div>
            <h1 className="section-title" style={{ fontSize: 24, margin: 0 }}>{movie.title}</h1>
            <p className="small muted" style={{ margin: '4px 0 0' }}>
              {movie.duration} phút · {movie.age_rating || 'P'} · {movie.status_label}
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            className="input"
            type="date"
            aria-label="Lọc theo ngày"
            value={date}
            onChange={(e) => { setDate(e.target.value); load(e.target.value) }}
            style={{ maxWidth: 180 }}
          />
          <button className="btn btn-sm btn-accent" type="button" onClick={openCreateShowtime}>
            + Thêm suất chiếu
          </button>
          <Link className="btn btn-sm btn-outline" to="/admin/now-showing">← Quay lại</Link>
        </div>
      </div>

      {message.text && <Alert type={message.type}>{message.text}</Alert>}

      <div className="panel">
        {hasShowtimes ? movie.showtimes.map((group) => (
          <div className="showtime-group" key={group.theater_id} style={{ marginBottom: 12 }}>
            <div className="showtime-head">
              <h4>{group.theater}</h4>
              <span className="small muted">{group.address}</span>
            </div>
            <div className="times">
              {group.showtimes.map((showtime) => (
                <span key={showtime.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, margin: '2px 4px', width: '100%', justifyContent: 'space-between' }}>
                  <button
                    type="button"
                    className={showtime.sold_out ? 'chip chip--plain' : 'time-chip'}
                    onClick={() => navigate(`/admin/tickets/${id}?date=${date}`)}
                    style={{ cursor: 'pointer', textAlign: 'left' }}
                  >
                    {showtime.time}
                    <small>{showtime.format} · từ {vnd(showtime.price_from)} · {showtime.available}/{showtime.total}{showtime.sold_out ? ' · Hết vé' : ''}</small>
                  </button>
                  <button
                    className="trash-btn"
                    type="button"
                    onClick={() => openCancelShowtime(showtime)}
                    aria-label="Hủy suất chiếu"
                    title="Hủy suất chiếu"
                  >
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <g className="trash-lid-group">
                        <polyline points="3 6 5 6 21 6" />
                        <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                      </g>
                      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                      <path d="M10 11v6M14 11v6" />
                      <circle className="trash-drop" cx="12" cy="2" r="1.2" fill="currentColor" stroke="none" />
                    </svg>
                  </button>
                </span>
              ))}
            </div>
          </div>
        )) : (
          <div className="panel" style={{ textAlign: 'center', padding: 28 }}>
            <p className="muted">Chưa có lịch chiếu cho ngày này.</p>
          </div>
        )}
      </div>

      {showtimeDialog && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) => { if (event.target === event.currentTarget && !showtimeError) setShowtimeDialog(null) }}
        >
          <div className="modal-panel" role="dialog" aria-modal="true">
            <div className="modal-head">
              <div>
                <h2 className="panel-title" style={{ marginBottom: 2 }}>Thêm suất chiếu</h2>
                <p className="small muted" style={{ margin: 0 }}>{movie.title}</p>
              </div>
              <button className="mini-btn" type="button" onClick={closeShowtime} aria-label="Đóng">✕</button>
            </div>
            <form onSubmit={saveShowtime} noValidate>
              <Field id="sm-room" label="Phòng chiếu">
                <select className="input" id="sm-room" value={showtimeForm.room_id} onChange={(e) => setShowtimeForm({ ...showtimeForm, room_id: e.target.value })}>
                  {rooms.map((room) => <option key={room.id} value={room.id}>{room.theater_name} · {room.name} ({room.format})</option>)}
                  {rooms.length === 0 && <option value="">Chưa có phòng</option>}
                </select>
              </Field>
              <div className="input-group">
                <Field id="sm-date" label="Ngày chiếu">
                  <input className="input" id="sm-date" type="date" min={localDate()} value={showtimeForm.date} onChange={(e) => setShowtimeForm({ ...showtimeForm, date: e.target.value })} required />
                </Field>
                <Field id="sm-time" label="Giờ bắt đầu">
                  <input className="input" id="sm-time" type="time" value={showtimeForm.time} onChange={(e) => setShowtimeForm({ ...showtimeForm, time: e.target.value })} required />
                </Field>
                <Field id="sm-format" label="Định dạng">
                  <select className="input" id="sm-format" value={showtimeForm.format} onChange={(e) => setShowtimeForm({ ...showtimeForm, format: e.target.value })}>
                    {FORMATS.map((f) => <option key={f}>{f}</option>)}
                  </select>
                </Field>
                <Field id="sm-status" label="Trạng thái">
                  <select className="input" id="sm-status" value={showtimeForm.status} onChange={(e) => setShowtimeForm({ ...showtimeForm, status: e.target.value })}>
                    <option value="scheduled">Đang mở bán</option>
                    <option value="cancelled">Đã huỷ</option>
                    <option value="completed">Đã chiếu</option>
                  </select>
                </Field>
              </div>
              <div className="form-actions" style={{ marginTop: 0 }}>
                <button className="btn btn-ghost" type="button" onClick={closeShowtime}>Huỷ</button>
                <button className="btn btn-accent" type="submit" disabled={showtimeBusy}>
                  {showtimeBusy ? 'Đang lưu…' : 'Thêm suất chiếu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {cancelDialog && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget && !cancelBusy) setCancelDialog(null) }}>
          <div className="modal-panel" role="dialog" aria-modal="true">
            <div className="modal-head">
              <h2 className="panel-title" style={{ marginBottom: 2 }}>Hủy suất chiếu {cancelDialog.time}</h2>
              <button className="mini-btn" type="button" onClick={() => setCancelDialog(null)} aria-label="Đóng">✕</button>
            </div>
            <Field id="cancel-reason" label="Lý do hủy">
              <textarea className="input" id="cancel-reason" rows={3} value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} placeholder="Nhập lý do hủy suất chiếu…" />
            </Field>
            <div className="form-actions" style={{ marginTop: 12 }}>
              <button className="btn btn-ghost" type="button" onClick={() => setCancelDialog(null)} disabled={cancelBusy}>Huỷ</button>
              <button className="btn btn-danger" type="button" onClick={confirmCancelShowtime} disabled={cancelBusy}>
                {cancelBusy ? 'Đang hủy…' : 'Xác nhận hủy'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showtimeError && (
        <div className="modal-backdrop modal-backdrop--top" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setShowtimeError('') }}>
          <div className="modal-panel modal-panel--sm error-pop" role="alertdialog" aria-modal="true">
            <div className="error-icon" aria-hidden="true">⚠</div>
            <h2 className="panel-title" style={{ marginBottom: 6 }}>Không thể lưu suất chiếu</h2>
            <p className="small muted" style={{ margin: '0 0 16px' }}>{showtimeError}</p>
            <div className="form-actions" style={{ marginTop: 0, justifyContent: 'center' }}>
              <button className="btn btn-accent" type="button" onClick={() => setShowtimeError('')}>Đã hiểu</button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}