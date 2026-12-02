import { useCallback, useEffect, useMemo, useState } from 'react'
import AdminLayout from '../components/AdminLayout'
import { Alert, Field } from '../components/Field'
import { api } from '../lib/api'
import { initials, useAuth } from '../lib/auth'

const blankUser = { name: '', email: '', phone: '', password: '', role: 'USER', status: 'ACTIVE' }

function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value.replace(' ', 'T'))
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('vi-VN')
}

export default function AdminUsers() {
  const { user: currentAdmin } = useAuth()

  const [filters, setFilters] = useState({ q: '', role: '', status: '' })
  const [users, setUsers] = useState([])
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [banner, setBanner] = useState({ type: 'success', message: '' })
  const [showCreate, setShowCreate] = useState(false)
  const [createForm, setCreateForm] = useState(blankUser)
  const [createErrors, setCreateErrors] = useState({})
  const [creating, setCreating] = useState(false)
  const [pendingId, setPendingId] = useState(null)

  const query = useMemo(() => {
    const params = new URLSearchParams()
    if (filters.q.trim()) params.set('q', filters.q.trim())
    if (filters.role) params.set('role', filters.role)
    if (filters.status) params.set('status', filters.status)
    const string = params.toString()
    return string ? `?${string}` : ''
  }, [filters])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await api(`/admin/users${query}`)
      setUsers(data.users || [])
      setStats(data.stats || null)
    } catch (error) {
      setBanner({ type: 'danger', message: error.message })
    } finally {
      setLoading(false)
    }
  }, [query])

  useEffect(() => {
    const timer = setTimeout(load, 200)
    return () => clearTimeout(timer)
  }, [load])

  const patchUser = async (id, patch) => {
    setPendingId(id)
    setBanner({ type: 'success', message: '' })
    try {
      const data = await api(`/admin/users/${id}`, { method: 'PATCH', body: patch })
      setUsers((list) => list.map((item) => (item.id === id ? data.user : item)))
      setBanner({ type: 'success', message: `Đã cập nhật ${data.user.name}.` })
      const refreshed = await api(`/admin/users${query}`)
      setStats(refreshed.stats || null)
    } catch (error) {
      setBanner({ type: 'danger', message: error.message })
    } finally {
      setPendingId(null)
    }
  }

  const createUser = async (event) => {
    event.preventDefault()
    setCreating(true)
    setCreateErrors({})
    setBanner({ type: 'success', message: '' })
    try {
      await api('/admin/users', { method: 'POST', body: createForm })
      setCreateForm(blankUser)
      setShowCreate(false)
      setBanner({ type: 'success', message: 'Đã tạo tài khoản mới.' })
      await load()
    } catch (error) {
      setCreateErrors(error.errors || {})
      setBanner({ type: 'danger', message: error.message })
    } finally {
      setCreating(false)
    }
  }

  const deleteUser = async (row) => {
    if (!window.confirm(`Xoá người dùng "${row.name}"? Hành động này không thể hoàn tác.`)) return
    setPendingId(row.id)
    setBanner({ type: 'success', message: '' })
    try {
      await api(`/admin/users/${row.id}`, { method: 'DELETE' })
      setBanner({ type: 'success', message: `Đã xoá ${row.name}.` })
      await load()
    } catch (error) {
      setBanner({ type: 'danger', message: error.message })
    } finally {
      setPendingId(null)
    }
  }

  const isSelf = (row) => row.id === currentAdmin?.id

  return (
    <AdminLayout active="users">
      <div className="section-head" style={{ marginBottom: 16 }}>
        <div>
          <h1 className="section-title" style={{ fontSize: 24 }}>
            Người dùng &amp; phân quyền
          </h1>
          <p className="small muted" style={{ margin: '4px 0 0' }}>
            Gán quyền khách hàng / quản trị viên và khoá tài khoản vi phạm.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-sm btn-outline" type="button" onClick={load}>
            Tải lại
          </button>
          <button className="btn btn-sm btn-accent" type="button" onClick={() => setShowCreate((value) => !value)}>
            {showCreate ? 'Đóng form' : '+ Thêm người dùng'}
          </button>
        </div>
      </div>

      {banner.message && <Alert type={banner.type}>{banner.message}</Alert>}

      {stats && (
        <div className="kpi-grid">
          <div className="kpi">
            <small>Tổng tài khoản</small>
            <strong>{stats.total}</strong>
            <div className="muted small">{stats.new_this_month} mới trong tháng</div>
          </div>
          <div className="kpi">
            <small>Quản trị viên</small>
            <strong>{stats.admins}</strong>
            <div className="muted small">Toàn quyền hệ thống</div>
          </div>
          <div className="kpi">
            <small>Khách hàng</small>
            <strong>{stats.users}</strong>
            <div className="muted small">Chỉ đặt vé &amp; xem vé của mình</div>
          </div>
          <div className="kpi">
            <small>Tạm khoá</small>
            <strong>{stats.inactive}</strong>
            <div className="small" style={{ color: '#FCA5A5' }}>
              Không thể đăng nhập
            </div>
          </div>
        </div>
      )}

      {showCreate && (
        <div className="panel" style={{ marginBottom: 16 }}>
          <h2 className="panel-title">Tạo tài khoản mới</h2>
          <form onSubmit={createUser} noValidate>
            <div className="form-grid">
              <Field id="nu-name" label="Họ và tên" error={createErrors.name}>
                <input
                  className={`input ${createErrors.name ? 'is-error' : ''}`}
                  id="nu-name"
                  value={createForm.name}
                  onChange={(event) => setCreateForm({ ...createForm, name: event.target.value })}
                  required
                />
              </Field>
              <Field id="nu-email" label="Email" error={createErrors.email}>
                <input
                  className={`input ${createErrors.email ? 'is-error' : ''}`}
                  id="nu-email"
                  type="email"
                  value={createForm.email}
                  onChange={(event) => setCreateForm({ ...createForm, email: event.target.value })}
                  required
                />
              </Field>
              <Field id="nu-phone" label="Số điện thoại" error={createErrors.phone}>
                <input
                  className={`input ${createErrors.phone ? 'is-error' : ''}`}
                  id="nu-phone"
                  type="tel"
                  value={createForm.phone}
                  onChange={(event) => setCreateForm({ ...createForm, phone: event.target.value })}
                />
              </Field>
              <Field id="nu-password" label="Mật khẩu ban đầu" error={createErrors.password} help="Ít nhất 8 ký tự, có chữ và số.">
                <input
                  className={`input ${createErrors.password ? 'is-error' : ''}`}
                  id="nu-password"
                  type="password"
                  autoComplete="new-password"
                  value={createForm.password}
                  onChange={(event) => setCreateForm({ ...createForm, password: event.target.value })}
                  required
                />
              </Field>
              <Field id="nu-role" label="Vai trò">
                <select
                  className="input"
                  id="nu-role"
                  value={createForm.role}
                  onChange={(event) => setCreateForm({ ...createForm, role: event.target.value })}
                >
                  <option value="USER">Khách hàng</option>
                  <option value="ADMIN">Quản trị viên</option>
                </select>
              </Field>
              <Field id="nu-status" label="Trạng thái">
                <select
                  className="input"
                  id="nu-status"
                  value={createForm.status}
                  onChange={(event) => setCreateForm({ ...createForm, status: event.target.value })}
                >
                  <option value="ACTIVE">Hoạt động</option>
                  <option value="INACTIVE">Tạm khoá</option>
                </select>
              </Field>
            </div>

            <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
              <button className="btn btn-accent" type="submit" disabled={creating}>
                {creating ? 'Đang tạo…' : 'Tạo tài khoản'}
              </button>
              <button className="btn btn-ghost" type="button" onClick={() => setShowCreate(false)}>
                Huỷ
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="toolbar">
        <input
          className="input"
          type="search"
          placeholder="Tìm theo tên, email, số điện thoại…"
          aria-label="Tìm người dùng"
          value={filters.q}
          onChange={(event) => setFilters({ ...filters, q: event.target.value })}
        />
        <select
          className="input"
          aria-label="Vai trò"
          value={filters.role}
          onChange={(event) => setFilters({ ...filters, role: event.target.value })}
        >
          <option value="">Tất cả vai trò</option>
          <option value="USER">Khách hàng</option>
          <option value="ADMIN">Quản trị viên</option>
        </select>
        <select
          className="input"
          aria-label="Trạng thái"
          value={filters.status}
          onChange={(event) => setFilters({ ...filters, status: event.target.value })}
        >
          <option value="">Tất cả trạng thái</option>
          <option value="ACTIVE">Hoạt động</option>
          <option value="INACTIVE">Tạm khoá</option>
        </select>
      </div>

      <div className="panel" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Người dùng</th>
                <th>Số điện thoại</th>
                <th>Vai trò</th>
                <th>Trạng thái</th>
                <th>Tham gia</th>
                <th>Đăng nhập cuối</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {users.map((row) => (
                <tr key={row.id}>
                  <td>
                    <div className="cell-user">
                      <span className="avatar-sm" aria-hidden="true">
                        {initials(row.name)}
                      </span>
                      <div>
                        <strong>
                          {row.name}
                          {isSelf(row) && <span className="badge badge-outline" style={{ marginLeft: 6 }}>Bạn</span>}
                        </strong>
                        <small>{row.email}</small>
                      </div>
                    </div>
                  </td>
                  <td>{row.phone || '—'}</td>
                  <td>
                    <select
                      className="role-select"
                      aria-label={`Vai trò của ${row.name}`}
                      value={row.role}
                      disabled={pendingId === row.id || isSelf(row)}
                      onChange={(event) => patchUser(row.id, { role: event.target.value })}
                    >
                      <option value="USER">Khách hàng</option>
                      <option value="ADMIN">Quản trị viên</option>
                    </select>
                  </td>
                  <td>
                    <span className={`badge ${row.status === 'ACTIVE' ? 'badge-success' : 'badge-danger'}`}>
                      {row.status === 'ACTIVE' ? 'Hoạt động' : 'Tạm khoá'}
                    </span>
                  </td>
                  <td>{formatDate(row.created_at)}</td>
                  <td>{formatDate(row.last_login_at)}</td>
                  <td>
                    <div className="table-actions">
                      <button
                        className={`mini-btn ${row.status === 'ACTIVE' ? 'danger' : ''}`}
                        type="button"
                        disabled={pendingId === row.id || isSelf(row)}
                        onClick={() => patchUser(row.id, { status: row.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' })}
                      >
                        {row.status === 'ACTIVE' ? 'Khoá' : 'Mở khoá'}
                      </button>
                      <button
                        className="mini-btn danger"
                        type="button"
                        disabled={pendingId === row.id || isSelf(row)}
                        onClick={() => deleteUser(row)}
                      >
                        Xoá
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {!loading && users.length === 0 && (
                <tr>
                  <td colSpan={7} className="muted small" style={{ textAlign: 'center', padding: '28px 12px' }}>
                    Không tìm thấy người dùng phù hợp.
                  </td>
                </tr>
              )}

              {loading && (
                <tr>
                  <td colSpan={7} className="muted small" style={{ textAlign: 'center', padding: '28px 12px' }}>
                    Đang tải danh sách…
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="panel" style={{ marginTop: 16 }}>
        <h2 className="panel-title">Quy tắc phân quyền</h2>
        <p className="small muted" style={{ margin: '0 0 6px' }}>
          <strong style={{ color: '#E2E8F0' }}>Khách hàng</strong> chỉ truy cập trang đặt vé và vé của mình — mọi API quản trị trả về 403.
        </p>
        <p className="small muted" style={{ margin: 0 }}>
          <strong style={{ color: '#E2E8F0' }}>Quản trị viên</strong> quản lý phim, rạp, suất chiếu và người dùng. Hệ thống chặn tự hạ quyền,
          tự khoá và luôn giữ lại ít nhất một quản trị viên đang hoạt động.
        </p>
      </div>
    </AdminLayout>
  )
}
