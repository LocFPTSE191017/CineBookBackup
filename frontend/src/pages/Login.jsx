import { useEffect, useState } from 'react'
import AuthLayout from '../components/AuthLayout'
import { Alert, Field } from '../components/Field'
import { useAuth } from '../lib/auth'
import { Link, useRouter } from '../lib/router'

export default function Login() {
  const { login, user } = useAuth()
  const { navigate } = useRouter()

  const [contact, setContact] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (user) navigate(user.role === 'ADMIN' ? '/admin' : '/', { replace: true })
  }, [user, navigate])

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setErrors({})
    setMessage('')

    try {
      const signedIn = await login(contact, password, remember)
      navigate(signedIn.role === 'ADMIN' ? '/admin' : signedIn.email_verified === false ? '/verify-email' : '/')
    } catch (error) {
      setErrors(error.errors || {})
      setMessage(error.message)
    } finally {
      setBusy(false)
    }
  }

  const hasFieldErrors = Object.keys(errors).length > 0

  const quickLogin = async (contact, password) => {
    setBusy(true)
    setErrors({})
    setMessage('')
    try {
      const signedIn = await login(contact, password, true)
      navigate(signedIn.role === 'ADMIN' ? '/admin' : signedIn.email_verified === false ? '/verify-email' : '/')
    } catch (error) {
      setErrors(error.errors || {})
      setMessage(error.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      badge="Thành viên CineBook"
      quote={
        <>
          Mỗi tấm vé
          <br />
          là một đêm khác.
        </>
      }
      description="Tích điểm mỗi lần đặt vé, nhận ưu đãi riêng và giữ ghế yêu thích của bạn."
    >
      <h1>Đăng nhập</h1>
      <p className="muted small" style={{ marginBottom: 22 }}>
        Chào mừng trở lại! Tiếp tục đặt vé và xem lịch sử đặt vé của bạn.
      </p>

      {message && !hasFieldErrors && <Alert>{message}</Alert>}

      <form onSubmit={submit} noValidate>
        <Field id="login-contact" label="Email hoặc số điện thoại" error={errors.contact}>
          <input
            className={`input ${errors.contact ? 'is-error' : ''}`}
            id="login-contact"
            name="contact"
            type="text"
            inputMode="email"
            autoComplete="username"
            value={contact}
            onChange={(event) => setContact(event.target.value)}
            required
          />
        </Field>

        <Field id="login-password" label="Mật khẩu" error={errors.password}>
          <input
            className={`input ${errors.password ? 'is-error' : ''}`}
            id="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </Field>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, margin: '4px 0 18px' }}>
          <label className="small" style={{ display: 'flex', gap: 8, alignItems: 'center', color: '#CBD5E1' }}>
            <input
              type="checkbox"
              checked={remember}
              onChange={(event) => setRemember(event.target.checked)}
              style={{ accentColor: 'var(--color-accent)', width: 16, height: 16 }}
            />
            Ghi nhớ đăng nhập 30 ngày
          </label>
          <Link className="small accent" to="/forgot-password">
            Quên mật khẩu?
          </Link>
        </div>

        <button className="btn btn-accent btn-block" type="submit" disabled={busy}>
          {busy ? 'Đang đăng nhập…' : 'Đăng nhập'}
        </button>
      </form>

      <div className="divider">hoặc</div>
      <Link className="btn btn-outline btn-block" to="/">
        Tiếp tục với tư cách khách
      </Link>

      <p className="small muted" style={{ textAlign: 'center', marginTop: 20 }}>
        Chưa có tài khoản?{' '}
        <Link className="accent" to="/register">
          Đăng ký ngay
        </Link>
      </p>

      <div className="panel" style={{ marginTop: 22, padding: '14px 16px' }}>
        <p className="small muted" style={{ margin: 0, marginBottom: 12 }}>
          <strong style={{ color: '#E2E8F0' }}>Tài khoản demo</strong>
          <br />
          Khách: minhanh@example.com / cinebook2026
          <br />
          Admin: admin@cinebook.vn / admin2026
        </p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={busy}
            onClick={() => quickLogin('minhanh@example.com', 'cinebook2026')}
            style={{ flex: 1 }}
          >
            {busy ? 'Đang đăng nhập…' : 'Đăng nhập khách'}
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={busy}
            onClick={() => quickLogin('admin@cinebook.vn', 'admin2026')}
            style={{ flex: 1 }}
          >
            {busy ? 'Đang đăng nhập…' : 'Đăng nhập admin'}
          </button>
        </div>
      </div>
    </AuthLayout>
  )
}
