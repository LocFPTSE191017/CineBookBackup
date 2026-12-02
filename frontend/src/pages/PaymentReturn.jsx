import { useEffect, useRef, useState } from 'react'
import Nav from '../components/Nav'
import SiteFooter from '../components/SiteFooter'
import { Alert, Spinner } from '../components/Field'
import { api } from '../lib/api'
import { Link, useRouter } from '../lib/router'

export default function PaymentReturn() {
  const { search, navigate } = useRouter()
  const params = new URLSearchParams(search)
  const bookingCode = params.get('booking') || params.get('orderCode') || ''

  const [message, setMessage] = useState('Đang kiểm tra kết quả thanh toán…')
  const [error, setError] = useState('')
  const [resolvedCode, setResolvedCode] = useState(bookingCode)
  const tries = useRef(0)

  useEffect(() => {
    if (!bookingCode) {
      setError('Thiếu mã đơn hàng. Vui lòng mở “Vé của tôi” để kiểm tra.')
      return
    }

    let cancelled = false
    let timer = null

    const check = async () => {
      try {
        const data = await api(`/bookings/${bookingCode}/payment-status`)
        if (cancelled) return

        if (data.booking_status === 'paid') {
          navigate(`/tickets/${bookingCode}`)
          return
        }

        if (['cancelled', 'expired'].includes(data.booking_status)) {
          setError('Giao dịch đã bị huỷ hoặc hết hạn. Ghế được trả lại hệ thống.')
          return
        }

        tries.current += 1
        if (tries.current >= 20) {
          setMessage('')
          setError('Chưa nhận được xác nhận thanh toán. Nếu bạn đã chuyển khoản, vé sẽ tự cập nhật trong ít phút.')
          return
        }
        timer = setTimeout(check, 3000)
      } catch (err) {
        if (!cancelled) setError(err.message)
      }
    }

    check()

    return () => {
      cancelled = true
      if (timer) clearTimeout(timer)
    }
  }, [bookingCode, navigate])

  return (
    <>
      <Nav />
      <main id="main" className="section">
        <div className="container" style={{ maxWidth: 560 }}>
          <h1 className="section-title" style={{ fontSize: 24, marginBottom: 14 }}>
            Kết quả thanh toán
          </h1>

          <div className="panel">
            {error ? <Alert type="danger">{error}</Alert> : <Spinner label={message} />}

            <div style={{ display: 'flex', gap: 10, marginTop: 16, flexWrap: 'wrap' }}>
              {resolvedCode && (
                <Link className="btn btn-accent" to={`/tickets/${resolvedCode}`}>
                  Xem vé
                </Link>
              )}
              <Link className="btn btn-outline" to="/my-tickets">Vé của tôi</Link>
              <Link className="btn btn-outline" to="/movies">Về danh sách phim</Link>
            </div>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  )
}
