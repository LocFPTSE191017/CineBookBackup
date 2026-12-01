import { useState } from 'react'
import AuthLayout from '../components/AuthLayout'
import { Alert, Field } from '../components/Field'
import { api } from '../lib/api'
import { Link } from '../lib/router'

const STEP_LABELS = ['Nhập email', 'Xác thực OTP', 'Mật khẩu mới']

function Steps({ current }) {
  return (
    <div className="steps" aria-label="Tiến trình khôi phục mật khẩu" style={{ marginBottom: 22 }}>
      {STEP_LABELS.map((label, index) => {
        const number = index + 1
        const state = number < current ? 'done' : number === current ? 'current' : ''
        return (
          <div key={label} style={{ display: 'contents' }}>
            {number > 1 && <span className="step-line" />}
            <div
              className={`step ${state}`}
              aria-current={number === current ? 'step' : undefined}
            >
              <span className="step-dot">{number < current ? '✓' : number}</span>
              <span className="step-label">{label}</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default function ForgotPassword() {
  const [step, setStep] = useState(1)
  const [contact, setContact] = useState('')
  const [deliveryEmail, setDeliveryEmail] = useState('')
  const [demoCode, setDemoCode] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const requestCode = async (event) => {
    event?.preventDefault()
    setBusy(true)
    setErrors({})
    setMessage('')
    try {
      const data = await api('/auth/forgot-password', { method: 'POST', body: { contact } })
      setDeliveryEmail(data.email || contact)
      setDemoCode(data.demo_code || '')
      setCode('')
      setStep(2)
    } catch (error) {
      setErrors(error.errors || {})
      setMessage(error.message)
    } finally {
      setBusy(false)
    }
  }

  const verifyCode = (event) => {
    event.preventDefault()
    if (!/^\d{6}$/.test(code.trim())) {
      setErrors({ code: 'Mã xác thực gồm 6 chữ số.' })
      return
    }
    setErrors({})
    setMessage('')
    setStep(3)
  }

  const resetPassword = async (event) => {
    event.preventDefault()
    setBusy(true)
    setErrors({})
    setMessage('')
    try {
      await api('/auth/reset-password', {
        method: 'POST',
        body: {
          contact: deliveryEmail || contact,
          code: code.trim(),
          password,
          password_confirmation: confirmation,
        },
      })
      setStep(4)
    } catch (error) {
      setErrors(error.errors || {})
      setMessage(error.message)
      if (error.errors?.code) setStep(2)
    } finally {
      setBusy(false)
    }
  }

  const hasFieldErrors = Object.keys(errors).length > 0

  return (
    <AuthLayout
      badge="Khôi phục tài khoản"
      quote={
        <>
          Quên mật khẩu?
          <br />
          Không sao cả.
        </>
      }
      description="Chỉ cần email hoặc số điện thoại đã đăng ký — vé và điểm thành viên của bạn vẫn được giữ nguyên."
    >
      <Link className="small muted" to="/login" style={{ display: 'inline-block', marginBottom: 16 }}>
        ← Về trang đăng nhập
      </Link>
      <h1>Quên mật khẩu</h1>
      <p className="muted small" style={{ marginBottom: 20 }}>
        Nhập email hoặc số điện thoại đã đăng ký, chúng tôi sẽ gửi mã xác thực để bạn đặt lại mật khẩu.
      </p>

      <Steps current={step} />

      {message && !hasFieldErrors && <Alert>{message}</Alert>}

      {step === 1 && (
        <form onSubmit={requestCode} noValidate>
          <Field
            id="fp-contact"
            label="Email hoặc số điện thoại"
            error={errors.contact}
            help="Ví dụ: minhanh@example.com hoặc 0901 234 567."
          >
            <input
              className={`input ${errors.contact ? 'is-error' : ''}`}
              id="fp-contact"
              type="text"
              inputMode="email"
              autoComplete="username"
              placeholder="minhanh@example.com"
              value={contact}
              onChange={(event) => setContact(event.target.value)}
              required
            />
          </Field>

          <button className="btn btn-accent btn-block" type="submit" disabled={busy}>
            {busy ? 'Đang gửi…' : 'Gửi mã xác thực'}
          </button>
        </form>
      )}

      {step === 2 && (
        <form onSubmit={verifyCode} noValidate>
          <Alert type="info">
            Mã xác thực đã được tạo cho <strong>{deliveryEmail}</strong>. Mã có hiệu lực 15 phút và chỉ dùng một lần.
          </Alert>

          {demoCode && (
            <div className="panel" style={{ padding: '14px 16px', marginBottom: 16 }}>
              <p className="small muted" style={{ margin: '0 0 8px' }}>
                Chế độ demo chưa cấu hình SMTP — mã của bạn hiển thị tại đây:
              </p>
              <div className="row-between">
                <span className="demo-code">{demoCode}</span>
                <button className="mini-btn" type="button" onClick={() => setCode(demoCode)}>
                  Điền mã
                </button>
              </div>
            </div>
          )}

          <Field id="fp-code" label="Mã xác thực (6 chữ số)" error={errors.code}>
            <input
              className={`input ${errors.code ? 'is-error' : ''}`}
              id="fp-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="••••••"
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
              required
            />
          </Field>

          <button className="btn btn-accent btn-block" type="submit">
            Xác thực mã
          </button>
          <button className="btn btn-ghost btn-block" type="button" onClick={requestCode} disabled={busy} style={{ marginTop: 8 }}>
            {busy ? 'Đang gửi lại…' : 'Gửi lại mã'}
          </button>
        </form>
      )}

      {step === 3 && (
        <form onSubmit={resetPassword} noValidate>
          <Field
            id="fp-password"
            label="Mật khẩu mới"
            error={errors.password}
            help="Ít nhất 8 ký tự, có cả chữ và số."
          >
            <input
              className={`input ${errors.password ? 'is-error' : ''}`}
              id="fp-password"
              type="password"
              autoComplete="new-password"
              placeholder="Ít nhất 8 ký tự"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </Field>

          <Field id="fp-confirm" label="Xác nhận mật khẩu mới" error={errors.password_confirmation}>
            <input
              className={`input ${errors.password_confirmation ? 'is-error' : ''}`}
              id="fp-confirm"
              type="password"
              autoComplete="new-password"
              placeholder="Nhập lại mật khẩu mới"
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              required
            />
          </Field>

          <button className="btn btn-accent btn-block" type="submit" disabled={busy}>
            {busy ? 'Đang cập nhật…' : 'Đặt lại mật khẩu'}
          </button>
        </form>
      )}

      {step === 4 && (
        <>
          <Alert type="success">Đặt lại mật khẩu thành công. Hãy đăng nhập bằng mật khẩu mới.</Alert>
          <Link className="btn btn-accent btn-block" to="/login">
            Đăng nhập ngay
          </Link>
        </>
      )}

      <div className="panel" style={{ marginTop: 22, padding: '14px 16px', display: 'flex', gap: 10, alignItems: 'flex-start' }}>
        <span aria-hidden="true">ⓘ</span>
        <p className="small muted" style={{ margin: 0 }}>
          Liên kết đặt lại mật khẩu có hiệu lực <strong style={{ color: '#E2E8F0' }}>15 phút</strong> và chỉ dùng một lần.
          Nếu không thấy email, hãy kiểm tra mục Spam hoặc gửi lại.
        </p>
      </div>
    </AuthLayout>
  )
}
