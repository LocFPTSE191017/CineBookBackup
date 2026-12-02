import { useState } from 'react'
import AuthLayout from '../components/AuthLayout'
import { Alert, Field } from '../components/Field'
import { useAuth } from '../lib/auth'
import { Link, useRouter } from '../lib/router'

const empty = {
  name: '',
  email: '',
  phone: '',
  password: '',
  password_confirmation: '',
}

export default function Register() {
  const { register } = useAuth()
  const { navigate } = useRouter()

  const [form, setForm] = useState(empty)
  const [terms, setTerms] = useState(false)
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const update = (key) => (event) => setForm({ ...form, [key]: event.target.value })

  const submit = async (event) => {
    event.preventDefault()
    setErrors({})
    setMessage('')

    if (!terms) {
      setErrors({ terms: 'Bạn cần đồng ý với điều khoản sử dụng.' })
      return
    }

    setBusy(true)
    try {
      const data = await register(form)
      // Bắt buộc xác thực email trước khi đặt vé; chế độ thử nghiệm trả kèm mã OTP.
      navigate(data?.demo_code ? `/verify-email?demo=${data.demo_code}` : '/verify-email')
    } catch (error) {
      setErrors(error.errors || {})
      setMessage(error.message)
    } finally {
      setBusy(false)
    }
  }

  const hasFieldErrors = Object.keys(errors).length > 0

  return (
    <AuthLayout
      badge="Miễn phí · 30 giây"
      quote={
        <>
          Một tài khoản,
          <br />
          mọi suất chiếu.
        </>
      }
      bullets={[
        'Giữ ghế trước, thanh toán sau',
        'E-ticket gửi ngay qua email',
        'Tích điểm và nhận ưu đãi riêng',
        'Nhắc giờ chiếu trước 2 tiếng',
      ]}
    >
      <Link className="small muted" to="/login" style={{ display: 'inline-block', marginBottom: 14 }}>
        ← Về trang đăng nhập
      </Link>
      <h1>Tạo tài khoản</h1>
      <p className="muted small" style={{ marginBottom: 20 }}>
        Đăng ký bằng email hoặc số điện thoại để đặt vé và nhận e-ticket.
      </p>

      {message && !hasFieldErrors && <Alert>{message}</Alert>}

      <form onSubmit={submit} noValidate>
        <Field id="reg-name" label="Họ và tên" error={errors.name}>
          <input
            className={`input ${errors.name ? 'is-error' : ''}`}
            id="reg-name"
            type="text"
            placeholder="Nguyễn Minh Anh"
            autoComplete="name"
            value={form.name}
            onChange={update('name')}
            required
          />
        </Field>

        <div className="form-grid">
          <Field id="reg-email" label="Email" error={errors.email}>
            <input
              className={`input ${errors.email ? 'is-error' : ''}`}
              id="reg-email"
              type="email"
              inputMode="email"
              placeholder="minhanh@example.com"
              autoComplete="email"
              value={form.email}
              onChange={update('email')}
              required
            />
          </Field>

          <Field id="reg-phone" label="Số điện thoại" error={errors.phone}>
            <input
              className={`input ${errors.phone ? 'is-error' : ''}`}
              id="reg-phone"
              type="tel"
              inputMode="tel"
              placeholder="0901 234 567"
              autoComplete="tel"
              value={form.phone}
              onChange={update('phone')}
            />
          </Field>
        </div>

        <Field
          id="reg-password"
          label="Mật khẩu"
          error={errors.password}
          help="Ít nhất 8 ký tự, có cả chữ và số."
        >
          <input
            className={`input ${errors.password ? 'is-error' : ''}`}
            id="reg-password"
            type="password"
            placeholder="Ít nhất 8 ký tự"
            autoComplete="new-password"
            value={form.password}
            onChange={update('password')}
            required
          />
        </Field>

        <Field id="reg-password2" label="Xác nhận mật khẩu" error={errors.password_confirmation}>
          <input
            className={`input ${errors.password_confirmation ? 'is-error' : ''}`}
            id="reg-password2"
            type="password"
            placeholder="Nhập lại mật khẩu"
            autoComplete="new-password"
            value={form.password_confirmation}
            onChange={update('password_confirmation')}
            required
          />
        </Field>

        <div className="field" style={{ marginBottom: 18 }}>
          <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontWeight: 400, color: '#CBD5E1' }}>
            <input
              type="checkbox"
              checked={terms}
              onChange={(event) => setTerms(event.target.checked)}
              style={{ accentColor: 'var(--color-accent)', width: 17, height: 17, marginTop: 2 }}
            />
            <span className="small">
              Tôi đồng ý với <a className="accent" href="#terms">Điều khoản sử dụng</a> và{' '}
              <a className="accent" href="#privacy">Chính sách bảo mật</a> của CineBook.
            </span>
          </label>
          {errors.terms && (
            <span className="err" role="alert">
              <span aria-hidden="true">⚠</span> {errors.terms}
            </span>
          )}
        </div>

        <button className="btn btn-accent btn-block" type="submit" disabled={busy}>
          {busy ? 'Đang tạo tài khoản…' : 'Tạo tài khoản'}
        </button>
      </form>

      <div className="divider">hoặc</div>
      <Link className="btn btn-outline btn-block" to="/">
        Tiếp tục với tư cách khách
      </Link>

      <p className="small muted" style={{ textAlign: 'center', marginTop: 20 }}>
        Đã có tài khoản?{' '}
        <Link className="accent" to="/login">
          Đăng nhập
        </Link>
      </p>
    </AuthLayout>
  )
}
