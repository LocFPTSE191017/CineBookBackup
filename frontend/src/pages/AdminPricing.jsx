import { useEffect, useMemo, useState } from 'react'
import AdminLayout from '../components/AdminLayout'
import { Alert, Field } from '../components/Field'
import { api } from '../lib/api'
import { vnd } from '../lib/format'

const TYPE_LABEL = { base: 'Giá cơ bản', weekend: 'Cuối tuần', peak: 'Giờ cao điểm', format: 'Phụ thu định dạng' }
const SEAT_TYPE_LABEL = { standard: 'Standard', vip: 'Gold', couple: 'Platinum' }
const IMAGE_MAX_BYTES = 2 * 1024 * 1024

function scopeText(item) {
  if (!item.theater_name) return 'Tất cả rạp'
  return item.room_name ? `${item.theater_name} · ${item.room_name}` : `${item.theater_name} · Tất cả phòng`
}

export default function AdminPricing() {
  const [data, setData] = useState(null)
  const [message, setMessage] = useState({ type: 'success', text: '' })
  const [dialog, setDialog] = useState(null)
  const [busy, setBusy] = useState(false)

  const [seatTheaterId, setSeatTheaterId] = useState('')
  const [seatRoomId, setSeatRoomId] = useState('')
  const [seatRows, setSeatRows] = useState([])
  const [seatBusy, setSeatBusy] = useState('')

  const load = () => {
    api('/admin/pricing')
      .then(setData)
      .catch((err) => setMessage({ type: 'danger', text: err.message }))
  }

  const loadSeats = async (roomId, init = false) => {
    try {
      const res = await api(`/admin/seats${roomId ? `?room_id=${roomId}` : ''}`)
      setSeatRows(res.seat_layout || [])
      if (init) {
        setSeatTheaterId(res.theater_id ? String(res.theater_id) : '')
        setSeatRoomId(res.room_id ? String(res.room_id) : '')
      }
    } catch (err) {
      setMessage({ type: 'danger', text: err.message })
    }
  }

  useEffect(() => { load(); loadSeats(null, true) }, [])

  const theaters = data?.theaters || []
  const layout = data?.seat_layout || []
  const seatTypeLabel = useMemo(() => {
    const map = {}
    ;(data?.seat_types || []).forEach((item) => { map[item.value] = item.label })
    return map
  }, [data])
  const allSeats = useMemo(
    () => layout.flatMap((row) => row.seats.map((seat) => seat.label)),
    [layout]
  )

  const roomsFor = (theaterId) => theaters.find((t) => String(t.id) === String(theaterId))?.rooms || []
  const seatRooms = roomsFor(seatTheaterId)
  const seatTotals = useMemo(() => {
    const all = seatRows.flatMap((row) => row.seats)
    const active = all.filter((seat) => seat.is_active).length
    return { all: all.length, active, off: all.length - active }
  }, [seatRows])

  const toggleActive = async (rule) => {
    try {
      await api(`/admin/pricing/${rule.id}`, { method: 'PATCH', body: { is_active: !rule.is_active } })
      load()
    } catch (err) {
      setMessage({ type: 'danger', text: err.message })
    }
  }

  const removeRule = async (rule) => {
    if (!window.confirm('Xoá quy tắc này?')) return
    try {
      await api(`/admin/pricing/${rule.id}`, { method: 'DELETE' })
      setMessage({ type: 'success', text: 'Đã xoá quy tắc.' })
      load()
    } catch (err) {
      setMessage({ type: 'danger', text: err.message })
    }
  }

  const togglePromo = async (promo) => {
    try {
      await api(`/admin/promotions/${promo.id}`, { method: 'PATCH', body: { is_active: !promo.is_active } })
      load()
    } catch (err) {
      setMessage({ type: 'danger', text: err.message })
    }
  }

  const removePromo = async (promo) => {
    if (!window.confirm(`Xoá mã khuyến mãi ${promo.code}?`)) return
    try {
      await api(`/admin/promotions/${promo.id}`, { method: 'DELETE' })
      setMessage({ type: 'success', text: 'Đã xoá mã khuyến mãi.' })
      load()
    } catch (err) {
      setMessage({ type: 'danger', text: err.message })
    }
  }

  const openRuleForm = (rule = null) => {
    setMessage({ type: 'success', text: '' })
    setDialog({
      type: 'rule',
      id: rule?.id ?? null,
      values: rule
        ? {
            rule_type: rule.rule_type,
            amount: rule.amount,
            format: rule.format || '',
            seat_labels: rule.seats || [],
            theater_id: rule.theater_id ? String(rule.theater_id) : '',
            room_id: rule.room_id ? String(rule.room_id) : '',
          }
        : { rule_type: '', amount: 10000, format: '', seat_labels: [], theater_id: '', room_id: '' },
    })
  }

  const openPromoForm = (promo = null) => {
    setMessage({ type: 'success', text: '' })
    setDialog({
      type: 'promo',
      id: promo?.id ?? null,
      values: promo
        ? {
            code: promo.code,
            description: promo.description || '',
            discount_type: promo.discount_type,
            amount: promo.amount,
            min_amount: promo.min_amount,
            image: promo.image || null,
            theater_id: promo.theater_id ? String(promo.theater_id) : '',
            room_id: promo.room_id ? String(promo.room_id) : '',
          }
        : { code: '', description: '', discount_type: 'percent', amount: 10, min_amount: 0, image: null, theater_id: '', room_id: '' },
    })
  }

  const closeDialog = () => {
    if (busy) return
    setDialog(null)
  }

  const setValue = (key, value) => {
    setDialog((current) => (current ? { ...current, values: { ...current.values, [key]: value } } : current))
  }

  const setTheater = (value) => {
    setDialog((current) => (
      current
        ? { ...current, values: { ...current.values, theater_id: value, room_id: '' } }
        : current
    ))
  }

  const toggleSeat = (label) => {
    const selected = dialog.values.seat_labels.includes(label)
      ? dialog.values.seat_labels.filter((item) => item !== label)
      : [...dialog.values.seat_labels, label]
    setValue('seat_labels', selected)
  }

  const pickImage = (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setMessage({ type: 'danger', text: 'Vui lòng chọn file hình ảnh.' })
      return
    }
    if (file.size > IMAGE_MAX_BYTES) {
      setMessage({ type: 'danger', text: 'Hình ảnh tối đa 2 MB.' })
      return
    }
    const reader = new FileReader()
    reader.onload = () => setValue('image', String(reader.result || '') || null)
    reader.onerror = () => setMessage({ type: 'danger', text: 'Không đọc được file hình ảnh.' })
    reader.readAsDataURL(file)
  }

  const saveRule = async (event) => {
    event.preventDefault()
    setBusy(true)
    try {
      const body = {
        rule_type: dialog.values.rule_type,
        amount: Number(dialog.values.amount),
        format: dialog.values.format,
        seat_labels: dialog.values.seat_labels,
        theater_id: dialog.values.theater_id ? Number(dialog.values.theater_id) : null,
        room_id: dialog.values.room_id ? Number(dialog.values.room_id) : null,
      }
      if (dialog.id) {
        await api(`/admin/pricing/${dialog.id}`, { method: 'PATCH', body })
        setMessage({ type: 'success', text: 'Đã cập nhật quy tắc.' })
      } else {
        await api('/admin/pricing', { method: 'POST', body: { ...body, adjustment_type: 'fixed' } })
        setMessage({ type: 'success', text: 'Đã thêm quy tắc.' })
      }
      setDialog(null)
      load()
    } catch (err) {
      setMessage({ type: 'danger', text: err.message })
    } finally {
      setBusy(false)
    }
  }

  const savePromo = async (event) => {
    event.preventDefault()
    setBusy(true)
    try {
      const body = {
        code: dialog.values.code,
        description: dialog.values.description,
        discount_type: dialog.values.discount_type,
        amount: Number(dialog.values.amount),
        min_amount: Number(dialog.values.min_amount || 0),
        image: dialog.values.image,
        theater_id: dialog.values.theater_id ? Number(dialog.values.theater_id) : null,
        room_id: dialog.values.room_id ? Number(dialog.values.room_id) : null,
      }
      if (dialog.id) {
        await api(`/admin/promotions/${dialog.id}`, { method: 'PATCH', body })
        setMessage({ type: 'success', text: 'Đã cập nhật mã khuyến mãi.' })
      } else {
        await api('/admin/promotions', { method: 'POST', body })
        setMessage({ type: 'success', text: 'Đã thêm mã khuyến mãi.' })
      }
      setDialog(null)
      load()
    } catch (err) {
      setMessage({ type: 'danger', text: err.message })
    } finally {
      setBusy(false)
    }
  }

  const pickSeatTheater = (value) => {
    setSeatTheaterId(value)
    const first = roomsFor(value)[0]
    if (first) {
      setSeatRoomId(String(first.id))
      loadSeats(first.id)
    } else {
      setSeatRoomId('')
      setSeatRows([])
    }
  }

  const pickSeatRoom = (value) => {
    setSeatRoomId(value)
    if (value) {
      loadSeats(Number(value))
    } else {
      setSeatRows([])
    }
  }

  const applySeat = async (body, key) => {
    if (!seatRoomId) return
    setSeatBusy(key)
    setMessage({ type: 'success', text: '' })
    try {
      const res = await api('/admin/seats', { method: 'PATCH', body: { ...body, room_id: Number(seatRoomId) } })
      setSeatRows(res.seat_layout || [])
      setMessage({ type: 'success', text: res.message || 'Đã cập nhật trạng thái ghế.' })
    } catch (err) {
      setMessage({ type: 'danger', text: err.message })
    } finally {
      setSeatBusy('')
    }
  }

  const seatSummary = (rule) => {
    const seats = rule.seats || []
    if (seats.length === 0) return 'Mọi ghế'
    if (allSeats.length > 0 && seats.length >= allSeats.length) return 'Tất cả ghế'
    return seats.length > 4 ? `${seats.slice(0, 3).join(', ')} +${seats.length - 3}` : seats.join(', ')
  }

  const otherRules = (data?.rules || []).filter((rule) => rule.rule_type !== 'base')

  return (
    <AdminLayout active="pricing">
      <div className="section-head" style={{ marginBottom: 16 }}>
        <div>
          <h1 className="section-title" style={{ fontSize: 24 }}>Quy tắc</h1>
          <p className="small muted" style={{ margin: '4px 0 0' }}>Quy tắc phụ thu · mã khuyến mãi · ghế đang hoạt động</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-sm btn-ghost" type="button" onClick={() => openPromoForm()}>
            + Thêm mã khuyến mãi
          </button>
          <button className="btn btn-sm btn-accent" type="button" onClick={() => openRuleForm()}>
            + Thêm quy tắc
          </button>
        </div>
      </div>

      {message.text && <Alert type={message.type}>{message.text}</Alert>}

      <div className="panel" style={{ padding: 0, overflow: 'hidden', marginBottom: 16 }}>
        <div style={{ padding: '16px 18px 0' }}><h2 className="panel-title">Quy tắc phụ thu đang áp dụng</h2></div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Quy tắc</th><th>Phạm vi</th><th>Ghế áp dụng</th><th>Định dạng</th><th>Giá trị</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
            <tbody>
              {otherRules.map((rule) => (
                <tr key={rule.id}>
                  <td><strong>{TYPE_LABEL[rule.rule_type] || rule.rule_type}</strong></td>
                  <td className="small">{scopeText(rule)}</td>
                  <td className="small" title={(rule.seats || []).join(', ')}>{seatSummary(rule)}</td>
                  <td>{rule.format || 'Mọi định dạng'}</td>
                  <td>{rule.adjustment_type === 'percent' ? `${Number(rule.amount)}%` : vnd(rule.amount)}</td>
                  <td>
                    <button
                      className={`status-toggle ${rule.is_active ? 'is-on' : 'is-off'}`}
                      type="button"
                      onClick={() => toggleActive(rule)}
                      title={rule.is_active ? 'Bấm để tắt quy tắc' : 'Bấm để bật lại quy tắc'}
                    >
                      {rule.is_active ? 'Hoạt động' : 'Tắt'}
                    </button>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button className="mini-btn" type="button" onClick={() => openRuleForm(rule)}>Sửa</button>
                      <button className="mini-btn danger" type="button" onClick={() => removeRule(rule)}>Xoá</button>
                    </div>
                  </td>
                </tr>
              ))}
              {otherRules.length === 0 && (
                <tr><td colSpan={7} className="small muted">Chưa có quy tắc phụ thu nào.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="panel" style={{ marginBottom: 16 }}>
        <h2 className="panel-title">Mã khuyến mãi</h2>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Ảnh</th><th>Mã</th><th>Mô tả</th><th>Phạm vi</th><th>Giảm</th><th>Điều kiện</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
            <tbody>
              {(data?.promotions || []).map((promo) => (
                <tr key={promo.id}>
                  <td>
                    {promo.image
                      ? <img className="promo-thumb" src={promo.image} alt={`Ảnh khuyến mãi ${promo.code}`} />
                      : <span className="promo-thumb promo-thumb--empty" aria-hidden="true">—</span>}
                  </td>
                  <td><strong>{promo.code}</strong></td>
                  <td className="small muted">{promo.description}</td>
                  <td className="small">{scopeText(promo)}</td>
                  <td>{promo.discount_type === 'percent' ? `${Number(promo.amount)}%` : vnd(promo.amount)}</td>
                  <td className="small muted">
                    {promo.before_time ? `Trước ${String(promo.before_time).slice(0, 5)}` : 'Mọi suất'}
                    {Number(promo.min_amount) > 0 ? ` · đơn từ ${vnd(promo.min_amount)}` : ''}
                  </td>
                  <td>
                    <button
                      className={`status-toggle ${promo.is_active ? 'is-on' : 'is-off'}`}
                      type="button"
                      onClick={() => togglePromo(promo)}
                      title={promo.is_active ? 'Bấm để tắt mã' : 'Bấm để kích hoạt mã'}
                    >
                      {promo.is_active ? 'Hoạt động' : 'Tắt'}
                    </button>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button className="mini-btn" type="button" onClick={() => openPromoForm(promo)}>Sửa</button>
                      <button className="mini-btn danger" type="button" onClick={() => removePromo(promo)}>Xoá</button>
                    </div>
                  </td>
                </tr>
              ))}
              {(data?.promotions || []).length === 0 && (
                <tr><td colSpan={8} className="small muted">Chưa có mã khuyến mãi nào.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="hint" style={{ marginTop: 12 }}>ⓘ Mã khuyến mãi chỉ áp dụng được cho suất chiếu thuộc đúng rạp/phòng đã chọn.</p>
      </div>

      <div className="panel">
        <div className="section-head" style={{ marginBottom: 12 }}>
          <div>
            <h2 className="panel-title" style={{ margin: 0 }}>Ghế đang hoạt động</h2>
            <p className="small muted" style={{ margin: '4px 0 0' }}>
              Chọn rạp và phòng, sau đó bật/tắt cả hàng hoặc từng ghế · {seatTotals.active}/{seatTotals.all} ghế đang hoạt động
            </p>
          </div>
          <span className="badge badge-outline">{seatTotals.off} ghế đang tắt</span>
        </div>

        <div className="input-group" style={{ marginBottom: 14 }}>
          <Field id="seat-theater" label="Rạp áp dụng">
            <select
              className="input"
              id="seat-theater"
              value={seatTheaterId}
              onChange={(event) => pickSeatTheater(event.target.value)}
              disabled={theaters.length === 0}
            >
              <option value="">Chọn rạp</option>
              {theaters.map((theater) => (
                <option key={theater.id} value={theater.id}>{theater.name}</option>
              ))}
            </select>
          </Field>
          <Field id="seat-room" label="Phòng áp dụng">
            <select
              className="input"
              id="seat-room"
              value={seatRoomId}
              onChange={(event) => pickSeatRoom(event.target.value)}
              disabled={seatRooms.length === 0}
            >
              <option value="">Chọn phòng</option>
              {seatRooms.map((room) => (
                <option key={room.id} value={room.id}>{room.name}</option>
              ))}
            </select>
          </Field>
        </div>

        {seatRows.length > 0 ? (
          <div className="seat-picker">
            <p className="small muted" style={{ margin: '0 0 8px' }}>
              Bấm vào chữ cái hàng ghế để bật/tắt cả hàng, bấm từng ghế để bật/tắt riêng lẻ.
            </p>
            <div className="seat-picker__screen"><span>Màn hình</span></div>
            <div className="seat-picker__map">
              {seatRows.map((row) => {
                const activeCount = row.seats.filter((seat) => seat.is_active).length
                const state = activeCount === row.seats.length ? 'is-on' : activeCount === 0 ? 'is-off' : 'is-mixed'
                return (
                  <div className="seat-picker__row" key={row.row}>
                    <button
                      className={`row-toggle ${state}`}
                      type="button"
                      disabled={seatBusy === `row-${row.row}`}
                      onClick={() => applySeat({ row: row.row, is_active: !row.seats.every((seat) => seat.is_active) }, `row-${row.row}`)}
                      title={`Bật/tắt hoạt động cả hàng ${row.row}`}
                      aria-label={`Hàng ${row.row}: ${activeCount}/${row.seats.length} ghế hoạt động`}
                    >
                      {row.row}
                    </button>
                    {row.seats.map((seat) => (
                      <button
                        key={seat.label}
                        type="button"
                        disabled={seatBusy === `seat-${seat.label}`}
                        aria-pressed={seat.is_active}
                        title={`${seat.label} · ${SEAT_TYPE_LABEL[seat.type] || seat.type} · ${seat.is_active ? 'Hoạt động' : 'Tắt'}`}
                        className={`pick-seat is-${seat.type}${seat.type === 'couple' ? ' is-wide' : ''} ${seat.is_active ? 'is-seat-on' : 'is-seat-off'}`}
                        onClick={() => applySeat({ label: seat.label, is_active: !seat.is_active }, `seat-${seat.label}`)}
                      >
                        {seat.number}
                      </button>
                    ))}
                  </div>
                )
              })}
            </div>
            <div className="legend">
              <span className="legend-item"><i className="legend-swatch is-seat-on" /> Hoạt động — khách có thể đặt</span>
              <span className="legend-item"><i className="legend-swatch is-seat-off" /> Tắt — khách không thể đặt</span>
              <span className="legend-item"><i className="legend-swatch is-seat-mixed" /> Hàng đang tắt một phần</span>
            </div>
          </div>
        ) : (
          <p className="small muted">Chọn rạp và phòng để xem sơ đồ ghế.</p>
        )}

        <p className="hint" style={{ marginTop: 12 }}>
          ⓘ Ghế đang tắt sẽ hiển thị là ghế không khả dụng trong sơ đồ đặt vé và mọi yêu cầu giữ ghế đều bị từ chối.
        </p>
      </div>

      {dialog?.type === 'rule' && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) => { if (event.target === event.currentTarget) closeDialog() }}
        >
          <div className="modal-panel modal-panel--wide" role="dialog" aria-modal="true" aria-labelledby="rule-dialog-title">
            <div className="modal-head">
              <div>
                <h2 className="panel-title" id="rule-dialog-title" style={{ marginBottom: 2 }}>
                  {dialog.id ? 'Chỉnh sửa quy tắc' : 'Thêm quy tắc'}
                </h2>
                <p className="small muted" style={{ margin: 0 }}>Quy tắc phụ thu áp dụng khi khách chọn ghế.</p>
              </div>
              <button className="mini-btn" type="button" onClick={closeDialog} aria-label="Đóng">✕</button>
            </div>

            <form onSubmit={saveRule} noValidate>
              <div className="input-group">
                <Field
                  id="pr-type"
                  label="Loại quy tắc"
                  help={TYPE_LABEL[dialog.values.rule_type] ? `Quy tắc hệ thống: ${TYPE_LABEL[dialog.values.rule_type]} (giữ nguyên mã khi lưu).` : undefined}
                >
                  <input
                    className="input"
                    id="pr-type"
                    value={dialog.values.rule_type}
                    onChange={(event) => setValue('rule_type', event.target.value)}
                    placeholder="Ví dụ: Phụ thu 3D, giá đêm…"
                    required
                  />
                </Field>
                <Field id="pr-amount" label="Giá trị (₫)">
                  <input
                    className="input"
                    id="pr-amount"
                    type="number"
                    min="0"
                    step="1000"
                    value={dialog.values.amount}
                    onChange={(event) => setValue('amount', event.target.value)}
                  />
                </Field>
                <Field id="pr-format" label="Định dạng áp dụng">
                  <select className="input" id="pr-format" value={dialog.values.format} onChange={(event) => setValue('format', event.target.value)}>
                    <option value="">Tất cả định dạng</option>
                    <option>2D</option><option>3D</option><option>IMAX</option>
                  </select>
                </Field>
              </div>

              <div className="input-group">
                <Field id="pr-theater" label="Rạp áp dụng">
                  <select
                    className="input"
                    id="pr-theater"
                    value={dialog.values.theater_id}
                    onChange={(event) => setTheater(event.target.value)}
                  >
                    <option value="">Tất cả rạp</option>
                    {theaters.map((theater) => (
                      <option key={theater.id} value={theater.id}>{theater.name}</option>
                    ))}
                  </select>
                </Field>
                <Field id="pr-room" label="Phòng áp dụng" help={dialog.values.theater_id ? undefined : 'Chọn rạp để giới hạn theo phòng.'}>
                  <select
                    className="input"
                    id="pr-room"
                    value={dialog.values.room_id}
                    onChange={(event) => setValue('room_id', event.target.value)}
                    disabled={!dialog.values.theater_id}
                  >
                    <option value="">Tất cả phòng</option>
                    {roomsFor(dialog.values.theater_id).map((room) => (
                      <option key={room.id} value={room.id}>{room.name}</option>
                    ))}
                  </select>
                </Field>
              </div>

              <div className="seat-picker">
                <div className="seat-picker__head">
                  <div>
                    <p className="form-section-title" style={{ margin: 0 }}>Vị trí ghế áp dụng</p>
                    <p className="small muted" style={{ margin: '4px 0 0' }}>
                      {dialog.values.seat_labels.length === 0 ? 'Chưa chọn ghế — quy tắc áp dụng cho mọi ghế.' : `Đã chọn ${dialog.values.seat_labels.length} ghế.`}
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button className="mini-btn" type="button" onClick={() => setValue('seat_labels', allSeats)}>Áp dụng cho tất cả</button>
                    <button className="mini-btn" type="button" onClick={() => setValue('seat_labels', [])}>Bỏ chọn</button>
                  </div>
                </div>

                <div className="seat-picker__screen"><span>Màn hình</span></div>
                <div className="seat-picker__map">
                  {layout.map((row) => (
                    <div className="seat-picker__row" key={row.row}>
                      <span className="seat-picker__row-label">{row.row}</span>
                      {row.seats.map((seat) => {
                        const active = dialog.values.seat_labels.includes(seat.label)
                        return (
                          <button
                            key={seat.label}
                            type="button"
                            aria-pressed={active}
                            title={`${seat.label} · ${seatTypeLabel[seat.type] || seat.type}`}
                            className={`pick-seat is-${seat.type}${seat.type === 'couple' ? ' is-wide' : ''}${active ? ' is-on' : ''}`}
                            onClick={() => toggleSeat(seat.label)}
                          >
                            {seat.number}
                          </button>
                        )
                      })}
                    </div>
                  ))}
                </div>
              </div>

              <div className="form-actions" style={{ marginTop: 16 }}>
                <button className="btn btn-ghost" type="button" onClick={closeDialog}>Huỷ</button>
                <button className="btn btn-accent" type="submit" disabled={busy}>
                  {busy ? 'Đang lưu…' : dialog.id ? 'Lưu quy tắc' : 'Thêm quy tắc'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {dialog?.type === 'promo' && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) => { if (event.target === event.currentTarget) closeDialog() }}
        >
          <div className="modal-panel modal-panel--wide" role="dialog" aria-modal="true" aria-labelledby="promo-dialog-title">
            <div className="modal-head">
              <div>
                <h2 className="panel-title" id="promo-dialog-title" style={{ marginBottom: 2 }}>
                  {dialog.id ? 'Chỉnh sửa mã khuyến mãi' : 'Thêm mã khuyến mãi'}
                </h2>
                <p className="small muted" style={{ margin: 0 }}>Mã khách nhập ở bước thanh toán.</p>
              </div>
              <button className="mini-btn" type="button" onClick={closeDialog} aria-label="Đóng">✕</button>
            </div>

            <form onSubmit={savePromo} noValidate>
              <div className="input-group">
                <Field id="pm-code" label="Mã khuyến mãi">
                  <input
                    className="input"
                    id="pm-code"
                    value={dialog.values.code}
                    onChange={(event) => setValue('code', event.target.value.toUpperCase())}
                    placeholder="Ví dụ: CINEBOOK20"
                    required
                  />
                </Field>
                <Field id="pm-desc" label="Mô tả">
                  <input
                    className="input"
                    id="pm-desc"
                    value={dialog.values.description}
                    onChange={(event) => setValue('description', event.target.value)}
                    placeholder="Giảm 20% cho khách mới"
                  />
                </Field>
              </div>

              <div className="input-group">
                <Field id="pm-theater" label="Rạp áp dụng">
                  <select
                    className="input"
                    id="pm-theater"
                    value={dialog.values.theater_id}
                    onChange={(event) => setTheater(event.target.value)}
                  >
                    <option value="">Tất cả rạp</option>
                    {theaters.map((theater) => (
                      <option key={theater.id} value={theater.id}>{theater.name}</option>
                    ))}
                  </select>
                </Field>
                <Field id="pm-room" label="Phòng áp dụng" help={dialog.values.theater_id ? undefined : 'Chọn rạp để giới hạn theo phòng.'}>
                  <select
                    className="input"
                    id="pm-room"
                    value={dialog.values.room_id}
                    onChange={(event) => setValue('room_id', event.target.value)}
                    disabled={!dialog.values.theater_id}
                  >
                    <option value="">Tất cả phòng</option>
                    {roomsFor(dialog.values.theater_id).map((room) => (
                      <option key={room.id} value={room.id}>{room.name}</option>
                    ))}
                  </select>
                </Field>
              </div>

              <div className="input-group">
                <Field id="pm-type" label="Loại giảm">
                  <select className="input" id="pm-type" value={dialog.values.discount_type} onChange={(event) => setValue('discount_type', event.target.value)}>
                    <option value="percent">Giảm theo %</option>
                    <option value="fixed">Giảm số tiền</option>
                  </select>
                </Field>
                <Field id="pm-amount" label={dialog.values.discount_type === 'percent' ? 'Giá trị (%)' : 'Giá trị (₫)'}>
                  <input
                    className="input"
                    id="pm-amount"
                    type="number"
                    min="1"
                    max={dialog.values.discount_type === 'percent' ? 100 : undefined}
                    step={dialog.values.discount_type === 'percent' ? 1 : 1000}
                    value={dialog.values.amount}
                    onChange={(event) => setValue('amount', event.target.value)}
                  />
                </Field>
                <Field id="pm-min" label="Đơn tối thiểu (₫)">
                  <input
                    className="input"
                    id="pm-min"
                    type="number"
                    min="0"
                    step="1000"
                    value={dialog.values.min_amount}
                    onChange={(event) => setValue('min_amount', event.target.value)}
                  />
                </Field>
              </div>

              <Field id="pm-image" label="Hình ảnh khuyến mãi" help="PNG, JPG, WEBP hoặc GIF · tối đa 2 MB">
                <input
                  className="input"
                  id="pm-image"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={pickImage}
                />
              </Field>
              {dialog.values.image && (
                <div className="promo-image-preview">
                  <img src={dialog.values.image} alt="Ảnh khuyến mãi đã chọn" />
                  <button className="mini-btn danger" type="button" onClick={() => setValue('image', null)}>Xoá ảnh</button>
                </div>
              )}

              <div className="form-actions" style={{ marginTop: 16 }}>
                <button className="btn btn-ghost" type="button" onClick={closeDialog}>Huỷ</button>
                <button className="btn btn-accent" type="submit" disabled={busy}>
                  {busy ? 'Đang lưu…' : dialog.id ? 'Lưu mã' : 'Thêm mã'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
