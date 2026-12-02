import { useEffect, useState } from 'react'
import Nav from '../components/Nav'
import SiteFooter from '../components/SiteFooter'
import { Alert } from '../components/Field'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { Link, useRouter } from '../lib/router'

export default function VerifyEmail() {
  const { user, ready, refresh } = useAuth()
  const { navigate, search } = useRouter()
  const demoCode = new URLSearchParams(search).get('demo') || ''

  const [code, setCode] = useState(demoCode)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  useEffect(() => {
    if (user?.email_verified) setDone(true)
  }, [user])

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await api('/auth/verify-email', { method: 'POST', body: { code } })
      await refresh()
      setDone(true)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const resend = async () => {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const data = await api('/auth/resend-verification', { method: 'POST' })
      setNotice(
        data.demo_code
          ? `Đã gửi mã mới (chế độ thử nghiệm): ${data.demo_code}`
          : `Đã gửi mã mới tới ${user?.email || 'email của bạn'}.`,
      )
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Nav />
      <main id="main" className="section">
        <div className="container" style={{ maxWidth: 560 }}>
          <h1 className="section-title" style={{ fontSize: 24, marginBottom: 14 }}>
            Xác thực email
          </h1>

          {!ready && <p className="small muted">Đang kiểm tra phiên đăng nhập…</p>}

          {ready && !user && (
            <div className="panel">
              <Alert type="danger">Bạn cần đăng nhập để xác thực email.</Alert>
              <Link className="btn btn-accent" to="/login" style={{ marginTop: 14 }}>
                Đăng nhập
              </Link>
            </div>
          )}

          {ready && user && done && (
            <div className="panel">
              <Alert>Email {user.email} đã được xác thực. Bạn có thể đặt vé ngay.</Alert>
              <div style={{ display: 'flex', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
                <Link className="btn btn-accent" to="/movies">Chọn phim</Link>
                <Link className="btn btn-outline" to="/my-tickets">Vé của tôi</Link>
              </div>
            </div>
          )}

          {ready && user && !done && (
            <div className="panel">
              <p className="small muted" style={{ marginTop: 0 }}>
                Mã gồm 6 chữ số đã được gửi tới <strong style={{ color: '#E2E8F0' }}>{user.email}</strong>.
                Bạn vẫn đăng nhập và xem phim bình thường, nhưng cần xác thực email trước khi giữ ghế.
              </p>

              {error && <Alert type="danger">{error}</Alert>}
              {notice && <Alert>{notice}</Alert>}

              <form onSubmit={submit} noValidate style={{ marginTop: 14 }}>
                <div className="field">
                  <label htmlFor="verify-code">Mã xác thực</label>
                  <input
                    className={`input ${error ? 'is-error' : ''}`}
                    id="verify-code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    placeholder="123456"
                    value={code}
                    onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                    style={{ letterSpacing: 6, fontSize: 20, textAlign: 'center' }}
                    required
                  />
                  <span className="help">Mã có hiệu lực 10 phút và chỉ dùng một lần.</span>
                </div>

                <button className="btn btn-accent btn-block" type="submit" disabled={busy || code.length < 6}>
                  {busy ? 'Đang xác thực…' : 'Xác thực email'}
                </button>
              </form>

              <div style={{ display: 'flex', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
                <button className="btn btn-outline btn-sm" type="button" onClick={resend} disabled={busy}>
                  Gửi lại mã
                </button>
                <button
                  className="btn btn-outline btn-sm"
                  type="button"
                  onClick={() => navigate('/')}
                  disabled={busy}
                >
                  Để sau
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
      <SiteFooter />
    </>
  )
}
