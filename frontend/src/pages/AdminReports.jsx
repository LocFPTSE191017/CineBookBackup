import { useEffect, useState } from 'react'
import AdminLayout from '../components/AdminLayout'
import { Alert } from '../components/Field'
import { api } from '../lib/api'
import { shortDate, vnd } from '../lib/format'

const METHODS = { card: 'Thẻ ngân hàng', wallet: 'Ví điện tử', counter: 'Tại quầy' }

function revenueShort(value) {
  const amount = Number(value) || 0
  if (amount >= 1000000) return `${(amount / 1000000).toFixed(1).replace('.', ',')} tr`
  if (amount >= 1000) return `${Math.round(amount / 1000)} ng`
  return `${amount}`
}

export default function AdminReports() {
  const [range, setRange] = useState(7)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api(`/admin/reports?range=${range}`)
      .then(setData)
      .catch((err) => setError(err.message))
  }, [range])

  const chartMax = Math.max(1, ...(data?.chart || []).map((item) => item.revenue))
  const totals = data?.totals

  return (
    <AdminLayout active="reports">
      <div className="section-head" style={{ marginBottom: 16 }}>
        <div>
          <h1 className="section-title" style={{ fontSize: 24 }}>Báo cáo doanh thu</h1>
          <p className="small muted" style={{ margin: '4px 0 0' }}>
            {data ? `${range} ngày gần nhất · ${totals.bookings} giao dịch đã thanh toán` : 'Đang tải…'}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {[7, 14, 30].map((value) => (
            <button
              key={value}
              className={`btn btn-sm ${range === value ? 'btn-accent' : 'btn-outline'}`}
              type="button"
              onClick={() => setRange(value)}
            >
              {value} ngày
            </button>
          ))}
        </div>
      </div>

      {error && <Alert type="danger">{error}</Alert>}

      {totals && (
        <div className="kpi-grid">
          <div className="kpi"><small>Doanh thu</small><strong>{vnd(totals.revenue)}</strong><div className="delta">Đã trừ khuyến mãi</div></div>
          <div className="kpi"><small>Vé đã bán</small><strong>{totals.tickets}</strong><div className="muted small">{totals.bookings} giao dịch</div></div>
          <div className="kpi"><small>Giá vé trung bình</small><strong>{vnd(totals.avg_ticket)}</strong><div className="muted small">Mỗi ghế</div></div>
          <div className="kpi"><small>Tỷ lệ lấp ghế</small><strong>{totals.occupancy_rate}%</strong><div className="muted small">Giảm giá {vnd(totals.discount)}</div></div>
        </div>
      )}

      <div className="panel" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, marginBottom: 8 }}>
          <h2 className="panel-title" style={{ margin: 0 }}>Doanh thu theo ngày</h2>
          <span className="chip chip--plain">VND</span>
        </div>
        <div className="chart" role="img" aria-label={data ? `Biểu đồ doanh thu ${range} ngày, cao nhất ${vnd(chartMax)}` : 'Biểu đồ doanh thu'}>
          {(data?.chart || []).map((bar) => (
            <div className="chart-col" key={bar.date} title={`${bar.weekday} ${bar.label}: ${vnd(bar.revenue)} · ${bar.bookings} vé`}>
              <div className="chart-bar" style={{ height: `${Math.max(4, Math.round(bar.revenue * 100 / chartMax))}%` }} />
              <span>{bar.label}</span>
            </div>
          ))}
        </div>
        <p className="hint" style={{ marginTop: 10 }}>ⓘ Rê chuột lên cột để xem doanh thu và số vé của ngày đó.</p>
      </div>

      <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))' }}>
        <div className="panel" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '16px 18px 0' }}><h2 className="panel-title">Theo phim</h2></div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Phim</th><th>Vé</th><th>Doanh thu</th></tr></thead>
              <tbody>
                {(data?.by_movie || []).map((row) => (
                  <tr key={row.movie_id}>
                    <td>{row.title}</td>
                    <td>{row.tickets}</td>
                    <td><strong>{vnd(row.revenue)}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="panel" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '16px 18px 0' }}><h2 className="panel-title">Theo rạp</h2></div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Rạp</th><th>Giao dịch</th><th>Doanh thu</th></tr></thead>
              <tbody>
                {(data?.by_theater || []).map((row) => (
                  <tr key={row.name}>
                    <td>{row.name}</td>
                    <td>{row.bookings}</td>
                    <td><strong>{vnd(row.revenue)}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="panel">
          <h2 className="panel-title">Phương thức thanh toán</h2>
          {(data?.methods || []).map((row) => {
            const percent = totals?.revenue ? Math.round(row.amount * 100 / totals.revenue) : 0
            return (
              <div className="device-row" key={row.payment_method}>
                <span>
                  <strong className="small" style={{ display: 'block' }}>{METHODS[row.payment_method] || row.payment_method}</strong>
                  <span className="small muted">{row.total} giao dịch</span>
                </span>
                <span style={{ textAlign: 'right' }}>
                  <strong className="small" style={{ display: 'block' }}>{vnd(row.amount)}</strong>
                  <span className="small muted">{percent}%</span>
                </span>
              </div>
            )
          })}
          <p className="hint" style={{ marginTop: 10 }}>ⓘ Số liệu chỉ gồm giao dịch thành công trong khoảng {range} ngày.</p>
        </div>
      </div>

      {data && (
        <p className="small muted" style={{ marginTop: 16 }}>
          Kỳ báo cáo: {shortDate(data.chart[0]?.date)} – {shortDate(data.chart[data.chart.length - 1]?.date)} · đơn vị tiền tệ VND
        </p>
      )}
    </AdminLayout>
  )
}
