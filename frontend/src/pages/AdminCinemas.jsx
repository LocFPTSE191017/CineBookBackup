import { useEffect, useMemo, useState } from 'react'
import AdminLayout from '../components/AdminLayout'
import { Alert, Field } from '../components/Field'
import { api } from '../lib/api'
import { useRouter } from '../lib/router'
import { vnd } from '../lib/format'

const EMPTY_THEATER = { id: null, name: '', address: '', city: 'TP. Hồ Chí Minh', phone: '', status: 'ACTIVE' }
const CITIES = ['TP. Hồ Chí Minh', 'Hà Nội', 'Đà Nẵng', 'Cần Thơ', 'Hải Phòng']
const STATUS_CYCLE = ['ACTIVE', 'MAINTENANCE', 'CLOSED']
const STATUS_META = {
  ACTIVE: { label: 'Hoạt động', cls: 'active' },
  MAINTENANCE: { label: 'Bảo trì', cls: 'maintenance' },
  CLOSED: { label: 'Ngừng hoạt động', cls: 'closed' },
}
const FORMATS = ['2D', '3D', 'IMAX']

const localDate = (date = new Date()) => {
  const offset = date.getTimezoneOffset() * 60000
  return new Date(date.getTime() - offset).toISOString().slice(0, 10)
}

const nextStatus = (status) => {
  const index = STATUS_CYCLE.indexOf(status)
  return STATUS_CYCLE[(index + 1) % STATUS_CYCLE.length]
}
const statusLabel = (status) => STATUS_META[status]?.label || 'Chưa rõ'
const statusClass = (status) => STATUS_META[status]?.cls || 'closed'

export default function AdminCinemas() {
  const { navigate } = useRouter()
  const [data, setData] = useState(null)
  const [message, setMessage] = useState({ type: 'success', text: '' })
  const [theaterForm, setTheaterForm] = useState(null)
  const [roomForm, setRoomForm] = useState(null)
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  const [selectedTheaterId, setSelectedTheaterId] = useState(null)
  const [selectedRoomId, setSelectedRoomId] = useState(null)
  const [roomDetail, setRoomDetail] = useState(null)
  const [roomLoading, setRoomLoading] = useState(false)

  const load = () => {
    api('/admin/theaters')
      .then((result) => {
        setData(result)
        setSelectedTheaterId((prev) => (result.theaters.some((theater) => theater.id === prev) ? prev : (result.theaters[0]?.id ?? null)))
      })
      .catch((err) => setMessage({ type: 'danger', text: err.message }))
  }

  useEffect(() => {
    load()
  }, [])

  const selectedTheater = useMemo(
    () => (data?.theaters || []).find((theater) => theater.id === selectedTheaterId) || null,
    [data, selectedTheaterId],
  )

  const loadRoomDetail = (roomId) => {
    if (!roomId) {
      setRoomDetail(null)
      return
    }
    setRoomLoading(true)
    api(`/admin/rooms/${roomId}/showtimes?date=${localDate()}&days=1`)
      .then(setRoomDetail)
      .catch((err) => {
        setRoomDetail(null)
        setMessage({ type: 'danger', text: err.message })
      })
      .finally(() => setRoomLoading(false))
  }

  useEffect(() => {
    loadRoomDetail(selectedRoomId)
  }, [selectedRoomId])

  // Nhóm suất chiếu theo khung giờ: mỗi giờ hiện các phim chiếu cùng giờ và những ngày có suất.
  const slotGroups = useMemo(() => {
    if (!roomDetail) return []
    const byTime = new Map()
    for (const showtime of roomDetail.showtimes) {
      if (!byTime.has(showtime.time)) byTime.set(showtime.time, { time: showtime.time, movies: new Map() })
      const slot = byTime.get(showtime.time)
      if (!slot.movies.has(showtime.movie_id)) {
        slot.movies.set(showtime.movie_id, {
          movie_id: showtime.movie_id,
          title: showtime.title,
          duration: showtime.duration,
          age_rating: showtime.age_rating,
          showtimes: [],
        })
      }
      slot.movies.get(showtime.movie_id).showtimes.push(showtime)
    }
    return [...byTime.values()]
      .sort((a, b) => a.time.localeCompare(b.time))
      .map((slot) => ({
        time: slot.time,
        movies: [...slot.movies.values()].map((movie) => ({
          ...movie,
          showtimes: movie.showtimes.slice().sort((a, b) => a.date.localeCompare(b.date)),
        })),
      }))
  }, [roomDetail])

  /* ---------------- Rạp ---------------- */

  const saveTheater = async (event) => {
    event.preventDefault()
    setBusy(true)
    setErrors({})
    try {
      const body = { name: theaterForm.name, address: theaterForm.address, city: theaterForm.city, phone: theaterForm.phone, status: theaterForm.status }
      await api(theaterForm.id ? `/admin/theaters/${theaterForm.id}` : '/admin/theaters', {
        method: theaterForm.id ? 'PATCH' : 'POST',
        body,
      })
      setMessage({ type: 'success', text: theaterForm.id ? 'Đã cập nhật rạp.' : 'Đã thêm rạp mới.' })
      setTheaterForm(null)
      load()
    } catch (err) {
      setErrors(err.errors || {})
      setMessage({ type: 'danger', text: err.message })
    } finally {
      setBusy(false)
    }
  }

  const removeTheater = async (theater) => {
    if (!window.confirm(`Xoá rạp "${theater.name}" cùng toàn bộ phòng chiếu?`)) return
    try {
      await api(`/admin/theaters/${theater.id}`, { method: 'DELETE' })
      setMessage({ type: 'success', text: 'Đã xoá rạp.' })
      setSelectedRoomId(null)
      load()
    } catch (err) {
      setMessage({ type: 'danger', text: err.message })
    }
  }

  const cycleTheaterStatus = async (theater) => {
    const status = nextStatus(theater.status)
    try {
      await api(`/admin/theaters/${theater.id}/status`, { method: 'POST', body: { status } })
      setData((prev) => (prev
        ? { ...prev, theaters: prev.theaters.map((item) => (item.id === theater.id ? { ...item, status } : item)) }
        : prev))
      setMessage({ type: 'success', text: `${theater.name}: ${statusLabel(status)}` })
    } catch (err) {
      setMessage({ type: 'danger', text: err.message })
    }
  }

  const selectTheater = (theater) => {
    if (selectedTheaterId === theater.id) return
    setSelectedTheaterId(theater.id)
    setSelectedRoomId(null)
    setRoomDetail(null)
  }

  /* ---------------- Phòng ---------------- */

  const saveRoom = async (event) => {
    event.preventDefault()
    setBusy(true)
    setErrors({})
    try {
      if (roomForm.id) {
        await api(`/admin/rooms/${roomForm.id}`, {
          method: 'PATCH',
          body: { name: roomForm.name, format: roomForm.format, status: roomForm.status },
        })
        setMessage({ type: 'success', text: 'Đã cập nhật phòng chiếu.' })
      } else {
        await api(`/admin/theaters/${roomForm.theater_id}/rooms`, {
          method: 'POST',
          body: { name: roomForm.name, format: roomForm.format, rows: Number(roomForm.rows), columns: Number(roomForm.columns) },
        })
        setMessage({ type: 'success', text: 'Đã thêm phòng chiếu và tạo sơ đồ ghế.' })
      }
      setRoomForm(null)
      load()
      if (roomForm.id && selectedRoomId === roomForm.id) loadRoomDetail(roomForm.id)
    } catch (err) {
      setErrors(err.errors || {})
      setMessage({ type: 'danger', text: err.message })
    } finally {
      setBusy(false)
    }
  }

  const removeRoom = async (room) => {
    if (!window.confirm(`Xoá ${room.name}?`)) return
    try {
      await api(`/admin/rooms/${room.id}`, { method: 'DELETE' })
      setMessage({ type: 'success', text: 'Đã xoá phòng chiếu.' })
      if (selectedRoomId === room.id) setSelectedRoomId(null)
      load()
    } catch (err) {
      setMessage({ type: 'danger', text: err.message })
    }
  }

  const cycleRoomStatus = async (room) => {
    const status = nextStatus(room.status)
    try {
      await api(`/admin/rooms/${room.id}/status`, { method: 'POST', body: { status } })
      setData((prev) => (prev
        ? {
          ...prev,
          theaters: prev.theaters.map((theater) => ({
            ...theater,
            rooms: theater.rooms.map((item) => (item.id === room.id ? { ...item, status } : item)),
          })),
        }
        : prev))
      setRoomDetail((prev) => (prev && prev.room.id === room.id ? { ...prev, room: { ...prev.room, status } } : prev))
      setMessage({ type: 'success', text: `${room.name}: ${statusLabel(status)}` })
    } catch (err) {
      setMessage({ type: 'danger', text: err.message })
    }
  }

  /* ---------------- Phòng ---------------- */

  const addRoomForSelected = () => {
    const theaterId = selectedTheaterId ?? data?.theaters?.[0]?.id
    if (!theaterId) return
    setRoomForm({ theater_id: theaterId, name: '', format: '2D', rows: 8, columns: 10 })
  }

  return (
    <AdminLayout active="cinemas">
      <div className="section-head" style={{ marginBottom: 16 }}>
        <div>
          <h1 className="section-title" style={{ fontSize: 24 }}>Rạp &amp; phòng chiếu</h1>
          <p className="small muted" style={{ margin: '4px 0 0' }}>
            {data ? `${data.stats.theaters} rạp · ${data.stats.rooms} phòng · ${data.stats.seats} ghế` : 'Đang tải…'}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-sm btn-outline" type="button" onClick={() => setTheaterForm({ ...EMPTY_THEATER })}>+ Thêm rạp</button>
          <button className="btn btn-sm btn-accent" type="button" onClick={addRoomForSelected} disabled={!data?.theaters?.length}>
            + Thêm phòng
          </button>
        </div>
      </div>

      {message.text && <Alert type={message.type}>{message.text}</Alert>}

      {theaterForm && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setTheaterForm(null) }}>
          <div className="modal-panel" role="dialog" aria-modal="true">
            <div className="modal-head">
              <h2 className="panel-title" style={{ marginBottom: 2 }}>{theaterForm.id ? 'Chỉnh sửa rạp' : 'Thêm rạp mới'}</h2>
              <button className="mini-btn" type="button" onClick={() => setTheaterForm(null)} aria-label="Đóng">✕</button>
            </div>
          <form onSubmit={saveTheater} noValidate>
            <div className="input-group">
              <Field id="th-name" label="Tên rạp" error={errors.name}>
                <input className="input" id="th-name" value={theaterForm.name} onChange={(event) => setTheaterForm({ ...theaterForm, name: event.target.value })} required />
              </Field>
              <Field id="th-city" label="Thành phố" error={errors.city}>
                <select className="input" id="th-city" value={theaterForm.city} onChange={(event) => setTheaterForm({ ...theaterForm, city: event.target.value })}>
                  {CITIES.map((city) => <option key={city}>{city}</option>)}
                </select>
              </Field>
              <Field id="th-address" label="Địa chỉ" error={errors.address}>
                <input className="input" id="th-address" value={theaterForm.address} onChange={(event) => setTheaterForm({ ...theaterForm, address: event.target.value })} required />
              </Field>
              <Field id="th-phone" label="Hotline">
                <input className="input" id="th-phone" value={theaterForm.phone || ''} onChange={(event) => setTheaterForm({ ...theaterForm, phone: event.target.value })} />
              </Field>
              <Field id="th-status" label="Trạng thái">
                <select className="input" id="th-status" value={theaterForm.status} onChange={(event) => setTheaterForm({ ...theaterForm, status: event.target.value })}>
                  <option value="ACTIVE">Hoạt động</option>
                  <option value="MAINTENANCE">Bảo trì</option>
                  <option value="CLOSED">Ngừng hoạt động</option>
                </select>
              </Field>
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="btn btn-accent" type="submit" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu rạp'}</button>
              <button className="btn btn-ghost" type="button" onClick={() => setTheaterForm(null)}>Huỷ</button>
            </div>
          </form>
        </div>
      </div>
      )}

      {roomForm && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setRoomForm(null) }}>
          <div className="modal-panel" role="dialog" aria-modal="true">
            <div className="modal-head">
              <h2 className="panel-title" style={{ marginBottom: 2 }}>{roomForm.id ? 'Chỉnh sửa phòng chiếu' : 'Thêm phòng chiếu'}</h2>
              <button className="mini-btn" type="button" onClick={() => setRoomForm(null)} aria-label="Đóng">✕</button>
            </div>
          <form onSubmit={saveRoom} noValidate>
            <div className="input-group">
              {!roomForm.id && (
                <Field id="rm-theater" label="Rạp">
                  <select className="input" id="rm-theater" value={roomForm.theater_id} onChange={(event) => setRoomForm({ ...roomForm, theater_id: Number(event.target.value) })}>
                    {(data?.theaters || []).map((theater) => <option key={theater.id} value={theater.id}>{theater.name}</option>)}
                  </select>
                </Field>
              )}
              <Field id="rm-name" label="Tên phòng" error={errors.name}>
                <input className="input" id="rm-name" value={roomForm.name} onChange={(event) => setRoomForm({ ...roomForm, name: event.target.value })} required />
              </Field>
              <Field id="rm-format" label="Định dạng">
                <select className="input" id="rm-format" value={roomForm.format} onChange={(event) => setRoomForm({ ...roomForm, format: event.target.value })}>
                  {FORMATS.map((format) => <option key={format}>{format}</option>)}
                </select>
              </Field>
              {!roomForm.id && (
                <>
                  <Field id="rm-rows" label="Số hàng ghế">
                    <input className="input" id="rm-rows" type="number" min="4" max="15" value={roomForm.rows} onChange={(event) => setRoomForm({ ...roomForm, rows: event.target.value })} />
                  </Field>
                  <Field id="rm-cols" label="Số ghế mỗi hàng">
                    <input className="input" id="rm-cols" type="number" min="6" max="20" value={roomForm.columns} onChange={(event) => setRoomForm({ ...roomForm, columns: event.target.value })} />
                  </Field>
                </>
              )}
              {roomForm.id && (
                <Field id="rm-status" label="Trạng thái">
                  <select className="input" id="rm-status" value={roomForm.status} onChange={(event) => setRoomForm({ ...roomForm, status: event.target.value })}>
                    <option value="ACTIVE">Hoạt động</option>
                    <option value="MAINTENANCE">Bảo trì</option>
                    <option value="CLOSED">Ngừng hoạt động</option>
                  </select>
                </Field>
              )}
            </div>
            <p className="hint" style={{ marginBottom: 12 }}>ⓘ Hàng 4 cuối là Gold, hàng cuối là ghế đôi (Platinum); ghế tự sinh theo số hàng/cột.</p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="btn btn-accent" type="submit" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu phòng'}</button>
              <button className="btn btn-ghost" type="button" onClick={() => setRoomForm(null)}>Huỷ</button>
            </div>
          </form>
        </div>
      </div>
      )}

      <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit,minmax(250px,1fr))', marginBottom: 18 }}>
        {(data?.theaters || []).map((theater) => {
          const selected = theater.id === selectedTheaterId
          return (
            <div
              className={`panel theater-card ${selected ? 'is-selected' : ''}`}
              key={theater.id}
              role="button"
              tabIndex={0}
              aria-pressed={selected}
              onClick={() => selectTheater(theater)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  selectTheater(theater)
                }
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 8 }}>
                <strong>{theater.name}</strong>
                <button
                  className={`status-btn status-btn--${statusClass(theater.status)}`}
                  type="button"
                  title="Nhấn để chuyển trạng thái: Hoạt động → Bảo trì → Ngừng hoạt động"
                  onClick={(event) => {
                    event.stopPropagation()
                    cycleTheaterStatus(theater)
                  }}
                >
                  {statusLabel(theater.status)}
                </button>
              </div>
              <p className="small muted" style={{ margin: '0 0 10px' }}>{theater.address}, {theater.city}</p>
              <div className="seat-tags">
                <span className="seat-tag">{theater.room_count} phòng</span>
                <span className="seat-tag">{theater.seat_count} ghế</span>
                {theater.formats?.map((format) => <span className="seat-tag" key={format}>{format}</span>)}
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                <button
                  className="btn btn-sm btn-ghost"
                  type="button"
                  style={{ padding: 0 }}
                  onClick={(event) => {
                    event.stopPropagation()
                    setTheaterForm({ ...theater })
                  }}
                >
                  Chỉnh sửa rạp →
                </button>
                <button
                  className="mini-btn danger"
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation()
                    removeTheater(theater)
                  }}
                >
                  Xoá
                </button>
              </div>
            </div>
          )
        })}
      </div>

      <div className="panel" style={{ padding: 0, overflow: 'hidden', marginBottom: 16 }}>
        <div className="section-head" style={{ padding: '16px 18px 6px', margin: 0 }}>
          <div>
            <h2 className="section-title" style={{ fontSize: 19 }}>
              {selectedTheater ? `Phòng chiếu · ${selectedTheater.name}` : 'Danh sách phòng chiếu'}
            </h2>
            <p className="small muted" style={{ margin: '4px 0 0' }}>
              {selectedTheater ? `${selectedTheater.address}, ${selectedTheater.city}` : 'Chọn một rạp để xem phòng chiếu'}
            </p>
          </div>
          {selectedTheater && (
            <button className="btn btn-sm btn-outline" type="button" onClick={addRoomForSelected}>+ Thêm phòng cho rạp này</button>
          )}
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Phòng</th><th>Định dạng</th><th>Cơ cấu ghế</th><th>Số ghế</th><th>Trạng thái</th><th>Thao tác</th></tr>
            </thead>
            <tbody>
              {(selectedTheater?.rooms || []).map((room) => (
                <tr
                  key={room.id}
                  className={`room-row ${room.id === selectedRoomId ? 'is-selected' : ''}`}
                  onClick={() => setSelectedRoomId(room.id)}
                  style={{ cursor: 'pointer' }}
                >
                  <td><strong>{room.name}</strong></td>
                  <td>{room.format || '2D'}</td>
                  <td className="small muted">{room.standard_count} Standard · {room.vip_count} Gold · {room.couple_count} Platinum</td>
                  <td>{room.seat_count}</td>
                  <td>
                    <button
                      className={`status-btn status-btn--${statusClass(room.status)}`}
                      type="button"
                      title="Nhấn để chuyển trạng thái: Hoạt động → Bảo trì → Ngừng hoạt động"
                      onClick={(event) => {
                        event.stopPropagation()
                        cycleRoomStatus(room)
                      }}
                    >
                      {statusLabel(room.status)}
                    </button>
                  </td>
                  <td>
                    <div className="table-actions">
                      <button
                        className="mini-btn"
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation()
                          setRoomForm({ ...room, format: room.format || '2D' })
                        }}
                      >
                        Sửa
                      </button>
                      <button
                        className="mini-btn danger"
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation()
                          removeRoom(room)
                        }}
                      >
                        Xoá
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {selectedTheater && selectedTheater.rooms.length === 0 && (
                <tr><td colSpan={6} className="small muted" style={{ textAlign: 'center', padding: 26 }}>Rạp này chưa có phòng chiếu.</td></tr>
              )}
              {!selectedTheater && (
                <tr><td colSpan={6} className="small muted" style={{ textAlign: 'center', padding: 26 }}>Chọn một rạp ở trên để xem danh sách phòng.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="panel">
        <div className="section-head" style={{ marginBottom: 12 }}>
          <div>
            <h2 className="section-title" style={{ fontSize: 19 }}>
              Phim đang chiếu hôm nay {roomDetail ? `· ${roomDetail.room.name}` : ''}
            </h2>
            <p className="small muted" style={{ margin: '4px 0 0' }}>
              {roomDetail
                ? `${roomDetail.room.theater_name} · ${roomDetail.showtimes.length} suất trong hôm nay`
                : 'Chọn một phòng chiếu để xem phim và khung giờ.'}
            </p>
          </div>
          {roomDetail && (
            <span className={`status-btn status-btn--${statusClass(roomDetail.room.status)}`}>{statusLabel(roomDetail.room.status)}</span>
          )}
        </div>

        {roomLoading && <p className="small muted" style={{ margin: 0 }}>Đang tải lịch chiếu…</p>}

        {!roomLoading && roomDetail && slotGroups.length === 0 && (
          <p className="small muted" style={{ margin: 0 }}>
            Phòng này chưa có suất chiếu nào trong hôm nay.
          </p>
        )}

        {!roomLoading && slotGroups.map((slot) => (
          <div className="slot-row" key={slot.time}>
            <div className="slot-time">
              <strong>{slot.time}</strong>
              <span className="small muted">{slot.movies.length} phim</span>
            </div>
            <div className="slot-movies">
              {slot.movies.map((movie) => (
                <div className="slot-movie" key={movie.movie_id}>
                  <button className="slot-movie-name" type="button" onClick={() => navigate(`/admin/movies/${movie.movie_id}/showtimes`)}>
                    <strong>{movie.title}</strong>
                    <span className="small muted"> · {movie.duration} phút · {movie.age_rating || 'P'}</span>
                  </button>
                  <div className="slot-days">
                    {movie.showtimes.map((showtime) => (
                      <span
                        className={`day-chip is-${showtime.status}`}
                        key={showtime.id}
                        title={`${showtime.status_label} · ${showtime.booked_seats}/${showtime.total_seats} ghế đã bán · từ ${vnd(showtime.price_from)}`}
                      >
                        {showtime.format}
                        <small>{showtime.booked_seats}/{showtime.total_seats} ghế</small>
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}

        {roomDetail && slotGroups.length > 0 && (
          <p className="hint" style={{ marginTop: 12 }}>
            ⓘ Mỗi khung giờ liệt kê các phim chiếu cùng giờ trong hôm nay.
          </p>
        )}
      </div>

    </AdminLayout>
  )
}
