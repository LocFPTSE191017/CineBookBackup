import { useEffect, useState } from 'react'
import AdminLayout from '../components/AdminLayout'
import { Alert } from '../components/Field'
import { api } from '../lib/api'
import { fullDate, stars } from '../lib/format'

const FILTERS = [
  { key: 'all', label: 'Tất cả' },
  { key: 'approved', label: 'Đã đăng' },
  { key: 'hidden', label: 'Bị ẩn' },
]

export default function AdminReviews() {
  const [data, setData] = useState(null)
  const [status, setStatus] = useState('all')
  const [q, setQ] = useState('')
  const [message, setMessage] = useState({ type: 'success', text: '' })

  const load = (nextStatus = status, nextQ = q) => {
    api(`/admin/reviews?status=${nextStatus}&q=${encodeURIComponent(nextQ)}`)
      .then(setData)
      .catch((err) => setMessage({ type: 'danger', text: err.message }))
  }

  useEffect(() => {
    const timer = setTimeout(() => load(), 200)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, q])

  const update = async (review, body, successText) => {
    try {
      const result = await api(`/admin/reviews/${review.id}`, { method: 'PATCH', body })
      setMessage({ type: 'success', text: result?.message || successText })
      load()
    } catch (err) {
      setMessage({ type: 'danger', text: err.message })
    }
  }

  const toggleBan = (review) => {
    const next = !review.comment_banned
    if (next && !window.confirm(`Cấm ${review.user_name} bình luận? Người dùng sẽ không gửi được đánh giá mới cho bất kỳ phim nào.`)) {
      return
    }
    update(review, { comment_banned: next }, next ? 'Đã cấm người dùng bình luận.' : 'Đã bỏ cấm bình luận.')
  }

  const remove = async (review) => {
    if (!window.confirm('Xoá đánh giá này?')) return
    try {
      await api(`/admin/reviews/${review.id}`, { method: 'DELETE' })
      setMessage({ type: 'success', text: 'Đã xoá đánh giá.' })
      load()
    } catch (err) {
      setMessage({ type: 'danger', text: err.message })
    }
  }

  const stats = data?.stats

  return (
    <AdminLayout active="reviews">
      <div className="section-head" style={{ marginBottom: 16 }}>
        <div>
          <h1 className="section-title" style={{ fontSize: 24 }}>Đánh giá của khách hàng</h1>
          <p className="small muted" style={{ margin: '4px 0 0' }}>
            {stats ? `${stats.total} đánh giá · ${stats.hidden} bị ẩn · ${stats.banned} người bị cấm bình luận` : 'Đang tải…'}
          </p>
        </div>
        <button className="btn btn-sm btn-outline" type="button" onClick={() => load()}>Tải lại</button>
      </div>

      {message.text && <Alert type={message.type}>{message.text}</Alert>}

      {stats && (
        <div className="kpi-grid">
          <div className="kpi"><small>Điểm trung bình</small><strong>{stats.average ?? '—'}</strong><div className="delta">{stats.positive_rate}% đánh giá 4–5 sao</div></div>
          <div className="kpi"><small>Tổng đánh giá</small><strong>{stats.total}</strong><div className="muted small">Toàn bộ đánh giá đã gửi</div></div>
          <div className="kpi"><small>Bị ẩn</small><strong>{stats.hidden}</strong><div className="muted small">Không hiển thị với khách</div></div>
          <div className="kpi"><small>Bị cấm bình luận</small><strong>{stats.banned}</strong><div className="muted small">Không thể gửi đánh giá mới</div></div>
        </div>
      )}

      <div className="toolbar">
        <input className="input" type="search" placeholder="Tìm theo nội dung, tên khách…" aria-label="Tìm đánh giá" value={q} onChange={(event) => setQ(event.target.value)} />
        <select className="input" aria-label="Trạng thái" value={status} onChange={(event) => setStatus(event.target.value)}>
          {FILTERS.map((filter) => <option key={filter.key} value={filter.key}>{filter.label}</option>)}
        </select>
        <span /><span />
      </div>

      <div className="split" style={{ gridTemplateColumns: 'minmax(0,1fr)', gap: 16 }}>
        <div>
          {(data?.reviews || []).map((review) => (
            <article className="review-card" key={review.id}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                <div className="cell-user">
                  <span className="avatar-sm" aria-hidden="true">{review.user_name.split(' ').slice(-2).map((p) => p[0]).join('')}</span>
                  <div>
                    <strong style={{ fontSize: 14 }}>{review.user_name}</strong>
                    {review.comment_banned && <span className="badge badge-danger" style={{ marginLeft: 8 }}>Đang bị cấm</span>}
                    <small className="muted">{review.movie_title} · <span className="star">{stars(review.rating)}</span> · {fullDate(review.created_at)}</small>
                  </div>
                </div>
                <span className={`badge ${review.status === 'approved' ? 'badge-success' : 'badge-muted'}`}>
                  {review.status === 'approved' ? 'Đã đăng' : 'Bị ẩn'}
                </span>
              </div>
              <p className="small" style={{ margin: '10px 0', color: '#CBD5E1' }}>{review.comment || '(Không có nội dung)'}</p>
              <div className="table-actions">
                {review.status === 'approved'
                  ? <button className="mini-btn" type="button" onClick={() => update(review, { status: 'hidden' }, 'Đã ẩn đánh giá.')}>Ẩn</button>
                  : <button className="mini-btn" type="button" onClick={() => update(review, { status: 'approved' }, 'Đã đăng lại đánh giá.')}>Đăng lại</button>}
                <button
                  className={`mini-btn ${review.comment_banned ? '' : 'danger'}`}
                  type="button"
                  onClick={() => toggleBan(review)}
                >
                  {review.comment_banned ? 'Bỏ cấm' : 'Cấm bình luận'}
                </button>
                <button className="mini-btn danger" type="button" onClick={() => remove(review)}>Xoá</button>
              </div>
            </article>
          ))}
          {data && data.reviews.length === 0 && <p className="small muted">Không có đánh giá phù hợp.</p>}
        </div>

        <aside style={{ display: 'grid', gap: 16, alignContent: 'start' }}>
          <div className="panel">
            <h2 className="panel-title">Phân bố số sao</h2>
            <div className="histogram">
              {[5, 4, 3, 2, 1].map((rate) => {
                const count = stats?.distribution?.[rate] || 0
                const percent = stats?.total ? Math.round(count * 100 / stats.total) : 0
                return (
                  <div className="hist-row" key={rate}>
                    <span>{rate} ★</span>
                    <div className="hist-bar"><i style={{ width: `${percent}%` }} /></div>
                    <span>{count}</span>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="panel">
            <h2 className="panel-title">Phim được đánh giá nhiều</h2>
            {(stats?.top_movies || []).map((movie) => (
              <div className="device-row" key={movie.title}>
                <span className="small">{movie.title}</span>
                <strong className="small">★ {movie.average} · {movie.total}</strong>
              </div>
            ))}
          </div>

          <p className="hint">ⓘ Đánh giá bị ẩn vẫn được lưu để đối soát, khách hàng không thấy trên trang phim. Người bị cấm bình luận không gửi được đánh giá mới cho bất kỳ phim nào.</p>
        </aside>
      </div>
    </AdminLayout>
  )
}
