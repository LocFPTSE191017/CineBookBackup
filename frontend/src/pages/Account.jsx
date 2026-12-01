import { useEffect, useState } from 'react'
import AccountTabs from '../components/AccountTabs'
import Nav from '../components/Nav'
import SiteFooter from '../components/SiteFooter'
import { Alert, Field } from '../components/Field'
import { api } from '../lib/api'
import { initials, useAuth } from '../lib/auth'
import { Link, useRouter } from '../lib/router'

function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value.replace(' ', 'T'))
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('vi-VN')
}

export default function Account() {
  const { user, isAdmin, refresh, logout } = useAuth()
  const { navigate } = useRouter()

  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [profileState, setProfileState] = useState({ busy: false, message: '', type: 'success', errors: {} })

  const [passwords, setPasswords] = useState({ current_password: '', new_password: '', new_password_confirmation: '' })
  const [passwordState, setPasswordState] = useState({ busy: false, message: '', type: 'success', errors: {} })

  useEffect(() => {
    if (!user) return
    setName(user.name)
    setPhone(user.phone || '')
  }, [user])

  const saveProfile = async (event) => {
    event.preventDefault()
    setProfileState({ busy: true, message: '', type: 'success', errors: {} })
    try {
      await api('/account/profile', { method: 'POST', body: { name, phone } })
      await refresh()
      setProfileState({ busy: false, message: 'Đã cập nhật hồ sơ.', type: 'success', errors: {} })
    } catch (error) {
      setProfileState({ busy: false, message: error.message, type: 'danger', errors: error.errors || {} })
    }
  }

  const changePassword = async (event) => {
    event.preventDefault()
    setPasswordState({ busy: true, message: '', type: 'success', errors: {} })
    try {
      await api('/account/password', { method: 'POST', body: passwords })
      setPasswords({ current_password: '', new_password: '', new_password_confirmation: '' })
      setPasswordState({ busy: false, message: 'Đổi mật khẩu thành công.', type: 'success', errors: {} })
    } catch (error) {
      setPasswordState({ busy: false, message: error.message, type: 'danger', errors: error.errors || {} })
    }
  }

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  return (
    <>
      <Nav />
      <main id="main">
        <section className="section" style={{ paddingTop: 24 }}>
          <div className="container" style={{ maxWidth: 1040 }}>
            <h1 className="section-title" style={{ fontSize: 26, marginBottom: 4 }}>
              Xin chào, {user.name}
            </h1>
            <p className="small muted" style={{ margin: '0 0 20px' }}>
              {isAdmin ? 'Quản trị viên CineBook' : 'Thành viên CineBook'} · Tham gia {formatDate(user.created_at)}
            </p>

            <AccountTabs active="profile" />
            {isAdmin && (
              <p className="small muted" style={{ marginTop: -8 }}>
                Bạn là quản trị viên — <Link className="accent" to="/admin/users">quản lý người dùng</Link> trong trang quản trị.
              </p>
            )}

            <div className="split">
              <div style={{ display: 'grid', gap: 16 }}>
                <div className="panel">
                  <h2 className="panel-title">Thông tin cá nhân</h2>
                  {profileState.message && <Alert type={profileState.type}>{profileState.message}</Alert>}

                  <form onSubmit={saveProfile} noValidate>
                    <Field id="acc-name" label="Họ và tên" error={profileState.errors.name}>
                      <input
                        className={`input ${profileState.errors.name ? 'is-error' : ''}`}
                        id="acc-name"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        required
                      />
                    </Field>

                    <Field id="acc-phone" label="Số điện thoại" error={profileState.errors.phone}>
                      <input
                        className={`input ${profileState.errors.phone ? 'is-error' : ''}`}
                        id="acc-phone"
                        type="tel"
                        inputMode="tel"
                        value={phone}
                        onChange={(event) => setPhone(event.target.value)}
                      />
                    </Field>

                    <Field id="acc-email" label="Email" help="Email dùng để đăng nhập, không thể thay đổi tại đây.">
                      <input className="input" id="acc-email" value={user.email} readOnly disabled />
                    </Field>

                    <button className="btn btn-accent" type="submit" disabled={profileState.busy}>
                      {profileState.busy ? 'Đang lưu…' : 'Lưu thay đổi'}
                    </button>
                  </form>
                </div>

                <div className="panel">
                  <h2 className="panel-title">Đổi mật khẩu</h2>
                  <p className="small muted" style={{ marginBottom: 18 }}>
                    Sau khi đổi, các phiên đăng nhập khác sẽ bị đăng xuất để bảo vệ tài khoản.
                  </p>
                  {passwordState.message && <Alert type={passwordState.type}>{passwordState.message}</Alert>}

                  <form onSubmit={changePassword} noValidate>
                    <Field id="cp-current" label="Mật khẩu hiện tại" error={passwordState.errors.current_password}>
                      <input
                        className={`input ${passwordState.errors.current_password ? 'is-error' : ''}`}
                        id="cp-current"
                        type="password"
                        autoComplete="current-password"
                        value={passwords.current_password}
                        onChange={(event) => setPasswords({ ...passwords, current_password: event.target.value })}
                        required
                      />
                    </Field>

                    <Field
                      id="cp-new"
                      label="Mật khẩu mới"
                      error={passwordState.errors.new_password}
                      help="Ít nhất 8 ký tự, có cả chữ và số."
                    >
                      <input
                        className={`input ${passwordState.errors.new_password ? 'is-error' : ''}`}
                        id="cp-new"
                        type="password"
                        autoComplete="new-password"
                        value={passwords.new_password}
                        onChange={(event) => setPasswords({ ...passwords, new_password: event.target.value })}
                        required
                      />
                    </Field>

                    <Field id="cp-confirm" label="Xác nhận mật khẩu mới" error={passwordState.errors.new_password_confirmation}>
                      <input
                        className={`input ${passwordState.errors.new_password_confirmation ? 'is-error' : ''}`}
                        id="cp-confirm"
                        type="password"
                        autoComplete="new-password"
                        value={passwords.new_password_confirmation}
                        onChange={(event) => setPasswords({ ...passwords, new_password_confirmation: event.target.value })}
                        required
                      />
                    </Field>

                    <button className="btn btn-accent" type="submit" disabled={passwordState.busy}>
                      {passwordState.busy ? 'Đang cập nhật…' : 'Cập nhật mật khẩu'}
                    </button>
                  </form>
                </div>
              </div>

              <aside style={{ display: 'grid', gap: 16 }}>
                <div className="panel">
                  <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 14 }}>
                    <span className="avatar-sm" aria-hidden="true" style={{ width: 44, height: 44, fontSize: 15 }}>
                      {initials(user.name)}
                    </span>
                    <div>
                      <strong style={{ display: 'block' }}>{user.name}</strong>
                      <span className="small muted">{user.email}</span>
                    </div>
                  </div>

                  <div className="device-row">
                    <span className="small muted">Vai trò</span>
                    <span className={`badge ${isAdmin ? 'badge-accent' : 'badge-outline'}`}>
                      {isAdmin ? 'Quản trị viên' : 'Khách hàng'}
                    </span>
                  </div>
                  <div className="device-row">
                    <span className="small muted">Trạng thái</span>
                    <span className="badge badge-success">
                      {user.status === 'ACTIVE' ? 'Hoạt động' : 'Tạm khoá'}
                    </span>
                  </div>
                  <div className="device-row">
                    <span className="small muted">Đăng nhập gần nhất</span>
                    <strong className="small">{formatDate(user.last_login_at)}</strong>
                  </div>
                  <div className="device-row">
                    <span className="small muted">Số điện thoại</span>
                    <strong className="small">{user.phone || '—'}</strong>
                  </div>

                  <button className="btn btn-sm btn-outline btn-block" type="button" style={{ marginTop: 14 }} onClick={handleLogout}>
                    Đăng xuất
                  </button>
                </div>

                <div className="panel">
                  <h2 className="panel-title">Bảo mật</h2>
                  <p className="small muted" style={{ margin: '0 0 10px' }}>
                    Quên mật khẩu? Bạn có thể nhận mã OTP qua email đăng ký.
                  </p>
                  <Link className="btn btn-sm btn-ghost btn-block" to="/forgot-password">
                    Gửi mã đặt lại mật khẩu
                  </Link>
                </div>
              </aside>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  )
}
