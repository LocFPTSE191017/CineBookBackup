import { useEffect, useState } from 'react'
import AccountTabs from '../components/AccountTabs'
import Nav from '../components/Nav'
import SiteFooter from '../components/SiteFooter'
import { Alert } from '../components/Field'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { timeAgo } from '../lib/format'
import { Link } from '../lib/router'

const FILTERS = [
  { key: 'all', label: 'Tất cả' },
  { key: 'booking', label: 'Vé & suất chiếu' },
  { key: 'promotion', label: 'Khuyến mãi' },
  { key: 'review', label: 'Đánh giá' },
  { key: 'system', label: 'Hệ thống' },
]

const ICONS = { booking: '🎟', promotion: '🎁', review: '⭐', system: '🔔', reminder: '⏰' }

export default function Notifications() {
  const { user } = useAuth()
  const [items, setItems] = useState([])
  const [unread, setUnread] = useState(0)
  const [type, setType] = useState('all')
  const [error, setError] = useState('')

  const load = (nextType = type) => {
    const query = nextType === 'all' ? '' : `?type=${nextType}`
    api(`/notifications${query}`)
      .then((data) => {
        setItems(data.notifications || [])
        setUnread(data.unread || 0)
      })
      .catch((err) => setError(err.message))
  }

  useEffect(() => {
    load(type)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type])

  const markRead = async (id) => {
    try {
      const data = await api(`/notifications/${id}/read`, { method: 'POST' })
      setUnread(data.unread)
      setItems(items.map((item) => (item.id === id ? { ...item, unread: false } : item)))
    } catch (err) {
      setError(err.message)
    }
  }

  const markAll = async () => {
    try {
      await api('/notifications/read-all', { method: 'POST' })
      setUnread(0)
      setItems(items.map((item) => ({ ...item, unread: false })))
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <>
      <Nav />
      <main id="main">
        <section className="section" style={{ paddingTop: 24 }}>
          <div className="container" style={{ maxWidth: 1040 }}>
            <h1 className="section-title" style={{ fontSize: 26, marginBottom: 4 }}>Xin chào, {user?.name}</h1>
            <p className="small muted" style={{ margin: '0 0 20px' }}>{user?.email}</p>

            <AccountTabs active="notifications" />

            {error && <Alert type="danger">{error}</Alert>}

            <div className="split">
              <div>
                <div className="section-head" style={{ marginBottom: 12 }}>
                  <h2 className="section-title" style={{ fontSize: 19 }}>
                    Tất cả thông báo
                    {unread > 0 && <span className="badge badge-accent" style={{ verticalAlign: 'middle', marginLeft: 8 }}>{unread} mới</span>}
                  </h2>
                  <button className="btn btn-sm btn-ghost" type="button" onClick={markAll} disabled={unread === 0}>
                    Đánh dấu tất cả đã đọc
                  </button>
                </div>

                <div className="active-filters" style={{ marginBottom: 16 }} role="group" aria-label="Lọc thông báo">
                  {FILTERS.map((filter) => (
                    <button
                      key={filter.key}
                      className={`chip ${type === filter.key ? '' : 'chip--plain'}`}
                      type="button"
                      aria-pressed={type === filter.key}
                      style={type === filter.key ? { borderColor: 'var(--color-accent)', color: '#FDE68A' } : undefined}
                      onClick={() => setType(filter.key)}
                    >
                      {filter.label}
                    </button>
                  ))}
                </div>

                <div className="notif-list">
                  {items.map((item) => (
                    <article className={`notif-item ${item.unread ? 'is-unread' : ''}`} key={item.id}>
                      <div className="notif-icon" aria-hidden="true">{ICONS[item.type] || '🔔'}</div>
                      <div>
                        <h4>
                          {item.title}
                          {item.unread && <span className="dot-new" aria-label="Chưa đọc" />}
                        </h4>
                        <p>{item.message}</p>
                        <time>{timeAgo(item.created_at)}</time>
                      </div>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        {item.link && <Link className="btn btn-sm btn-outline" to={item.link}>Xem</Link>}
                        {item.unread && <button className="btn btn-sm btn-ghost" type="button" onClick={() => markRead(item.id)}>Đã đọc</button>}
                      </div>
                    </article>
                  ))}
                  {items.length === 0 && <p className="small muted">Không có thông báo nào.</p>}
                </div>
              </div>

              <aside style={{ display: 'grid', gap: 16 }}>
                <div className="panel">
                  <h2 className="panel-title">Kênh nhận thông báo</h2>
                  <label className="switch-row">
                    <span><strong>Email</strong><small>{user?.email}</small></span>
                    <input className="toggle" type="checkbox" defaultChecked aria-label="Nhận thông báo qua email" />
                  </label>
                  <label className="switch-row">
                    <span><strong>SMS</strong><small>{user?.phone || 'Chưa có số điện thoại'}</small></span>
                    <input className="toggle" type="checkbox" defaultChecked aria-label="Nhận thông báo qua SMS" />
                  </label>
                  <label className="switch-row">
                    <span><strong>Trong ứng dụng</strong><small>Luôn bật</small></span>
                    <input className="toggle" type="checkbox" checked readOnly aria-label="Nhận thông báo trong ứng dụng" />
                  </label>
                </div>
                <p className="hint">ⓘ Thông báo về vé và giao dịch luôn được gửi qua email, kể cả khi bạn tắt các kênh khác.</p>
              </aside>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  )
}
