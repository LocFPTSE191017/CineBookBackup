import { useEffect, useState } from 'react'
import AdminLayout from '../components/AdminLayout'
import { Alert } from '../components/Field'
import { api } from '../lib/api'
import { timeAgo, vnd } from '../lib/format'
import { Link } from '../lib/router'

function revenueShort(value) {
  const amount = Number(value) || 0
  if (amount >= 1000000) return `${(amount / 1000000).toFixed(1).replace('.', ',')} tr`
  if (amount >= 1000) return `${Math.round(amount / 1000)} ng`
  return `${amount}`
}

export default function AdminDashboard() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  const load = () => {
    api('/admin/dashboard')
      .then((result) => setData(result))
      .catch((err) => setError(err.message))
  }

  useEffect(() => { load() }, [])

  const kpi = data?.kpi
  const chartMax = Math.max(1, ...(data?.chart || []).map((item) => item.revenue))
  const today = new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })

  return (
    <AdminLayout active="dashboard">
      <div className="section-head" style={{ marginBottom: 16 }}>
        <div>
          <h1 className="section-title" style={{ fontSize: 24 }}>Tổng quan</h1>
          <p className="small muted" style={{ margin: '4px 0 0' }}>{today} · số liệu trực tiếp từ hệ thống</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-sm btn-outline" type="button" onClick={load}>Làm mới</button>
          <Link className="btn btn-sm btn-accent" to="/admin/cinemas">+ Thêm suất chiếu</Link>
        </div>
      </div>

      {error && <Alert type="danger">{error}</Alert>}

      <div className="kpi-grid">
        <div className="kpi">
          <small>Doanh thu hôm nay</small>
          <strong>{kpi ? vnd(kpi.revenue_today) : '—'}</strong>
          <div className={kpi?.revenue_change >= 0 ? 'delta' : 'muted small'}>
            {kpi?.revenue_change === null || kpi?.revenue_change === undefined
              ? 'Chưa có dữ liệu hôm qua'
              : `${kpi.revenue_change >= 0 ? '▲' : '▼'} ${Math.abs(kpi.revenue_change)}% so với hôm qua`}
          </div>
        </div>
        <div className="kpi">
          <small>Vé đã bán hôm nay</small>
          <strong>{kpi?.tickets_today ?? '—'}</strong>
          <div className="muted small">Chỉ tính đơn đã thanh toán</div>
        </div>
        <div className="kpi">
          <small>Suất chiếu hôm nay</small>
          <strong>{kpi?.showtimes_today ?? '—'}</strong>
          <div className="muted small">Chưa gồm suất đã huỷ</div>
        </div>
        <div className="kpi">
          <small>Tỷ lệ lấp ghế</small>
          <strong>{kpi ? `${kpi.occupancy_rate}%` : '—'}</strong>
          <div className="muted small">{kpi ? `${kpi.booked_seats}/${kpi.total_seats} ghế đã bán` : ''}</div>
        </div>
      </div>

      <div className="panel" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, marginBottom: 8 }}>
          <h2 className="panel-title" style={{ margin: 0 }}>Doanh thu 7 ngày</h2>
          <span className="chip chip--plain">VND</span>
        </div>
        <div className="chart" role="img" aria-label={data ? `Biểu đồ doanh thu 7 ngày, cao nhất ${vnd(chartMax)}` : 'Biểu đồ doanh thu 7 ngày'}>
          {(data?.chart || []).map((bar) => (
            <div className="chart-col" key={bar.date} title={`${bar.weekday} ${bar.label}: ${vnd(bar.revenue)} · ${bar.bookings} vé`}>
              <div className="chart-bar" style={{ height: `${Math.max(4, Math.round(bar.revenue * 100 / chartMax))}%` }} />
              <span>{bar.label}</span>
            </div>
          ))}
        </div>
        {data && data.chart.every((item) => item.revenue === 0) && (
          <p className="hint" style={{ marginTop: 10 }}>ⓘ Chưa có giao dịch nào trong 7 ngày gần đây.</p>
        )}
      </div>

      <div className="split" style={{ gridTemplateColumns: 'minmax(0,1.6fr) minmax(0,1fr)', gap: 16 }}>
        <div className="panel" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '16px 18px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 }}>
            <h2 className="panel-title" style={{ margin: 0 }}>Suất chiếu hôm nay</h2>
            <Link className="link-more" to="/admin/cinemas">Quản lý →</Link>
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Giờ</th><th>Phim</th><th>Rạp / phòng</th><th>Ghế bán</th><th>Giá từ</th></tr></thead>
              <tbody>
                {(data?.showtimes || []).map((row) => (
                  <tr key={row.id}>
                    <td><strong>{row.time}</strong></td>
                    <td>{row.title}</td>
                    <td className="small muted">{row.theater_name} · {row.room_name}</td>
                    <td>{row.booked_seats}/{row.total_seats}</td>
                    <td>{vnd(row.price_from)}</td>
                  </tr>
                ))}
                {data && data.showtimes.length === 0 && (
                  <tr><td colSpan={5} className="small muted" style={{ textAlign: 'center', padding: 24 }}>Hôm nay chưa có suất chiếu.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div style={{ display: 'grid', gap: 16, alignContent: 'start' }}>
          <div className="panel">
            <h2 className="panel-title">Phim doanh thu cao</h2>
            {(data?.top_movies || []).map((movie) => (
              <div className="device-row" key={movie.title}>
                <span className="small">{movie.title}</span>
                <strong className="small">{revenueShort(movie.revenue)} ₫</strong>
              </div>
            ))}
            {data && data.top_movies.length === 0 && <p className="small muted">Chưa có dữ liệu.</p>}
          </div>
        </div>
      </div>

      <div className="panel" style={{ padding: 0, overflow: 'hidden', marginTop: 16 }}>
        <div style={{ padding: '16px 18px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 }}>
          <h2 className="panel-title" style={{ margin: 0 }}>Giao dịch gần nhất</h2>
          <span className="chip chip--plain">{data?.recent_bookings?.length || 0} vé</span>
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Mã vé</th><th>Khách hàng</th><th>Phim</th><th>Số tiền</th><th>Thời gian</th></tr></thead>
            <tbody>
              {(data?.recent_bookings || []).map((row) => (
                <tr key={row.booking_code}>
                  <td><strong>{row.booking_code}</strong></td>
                  <td>{row.user_name}</td>
                  <td>{row.title}</td>
                  <td>{vnd(row.total_amount)}</td>
                  <td className="small muted">{row.paid_at ? timeAgo(row.paid_at) : '—'}</td>
                </tr>
              ))}
              {data && data.recent_bookings.length === 0 && (
                <tr><td colSpan={5} className="small muted" style={{ textAlign: 'center', padding: 24 }}>Chưa có giao dịch.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AdminLayout>
  )
}
