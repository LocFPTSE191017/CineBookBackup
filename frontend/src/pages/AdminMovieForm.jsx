import { useEffect, useState } from 'react'
import AdminLayout from '../components/AdminLayout'
import { Alert, Field } from '../components/Field'
import { api } from '../lib/api'
import { Link, useRouter } from '../lib/router'

const EMPTY = {
  title: '', director: '', duration: 100, release_date: '', language: 'Tiếng Việt',
  actors: '', description: '', trailer_url: '', poster: '', status: 'coming_soon', age_rating: 'P', genres: [],
  price_standard: '', theater_ids: [],
}

// Admin nhập giá theo định dạng VNĐ: tự thêm dấu chấm phân cách nghìn khi gõ.
const formatVndInput = (value) => String(value ?? '')
  .replace(/[^\d]/g, '')
  .replace(/\B(?=(\d{3})+(?!\d))/g, '.')
const priceText = (value) => (value === null || value === undefined || value === ''
  ? ''
  : formatVndInput(Math.round(Number(value) || 0)))
const parseVndInput = (value) => {
  const digits = String(value ?? '').replace(/[^\d]/g, '')
  return digits === '' ? null : Number(digits)
}

export default function AdminMovieForm({ id }) {
  const editing = Boolean(id)
  const { navigate } = useRouter()
  const [form, setForm] = useState(EMPTY)
  const [genres, setGenres] = useState([])
  const [theaters, setTheaters] = useState([])
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [posterFile, setPosterFile] = useState(null)
  const [posterPreview, setPosterPreview] = useState('')
  const [trailerFile, setTrailerFile] = useState(null)

  useEffect(() => {
    api(editing ? `/admin/movies/${id}` : '/admin/movies')
      .then((data) => {
        setGenres(data.genres || [])
        setTheaters(data.theaters || [])
        if (editing && data.movie) {
          setForm({
            ...EMPTY,
            ...data.movie,
            genres: data.movie.genre_ids || [],
            theater_ids: data.movie.theater_ids || [],
            price_standard: priceText(data.movie.price_standard),
            release_date: data.movie.release_date ? String(data.movie.release_date).slice(0, 10) : '',
          })
        }
      })
      .catch((err) => setMessage(err.message))
  }, [id, editing])

  const update = (key) => (event) => setForm({ ...form, [key]: event.target.value })
  const toggleGenre = (genreId) => {
    setForm({
      ...form,
      genres: form.genres.includes(genreId) ? form.genres.filter((item) => item !== genreId) : [...form.genres, genreId],
    })
  }

  const toggleTheater = (theaterId) => {
    setForm({
      ...form,
      theater_ids: form.theater_ids.includes(theaterId)
        ? form.theater_ids.filter((item) => item !== theaterId)
        : [...form.theater_ids, theaterId],
    })
  }

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setErrors({})
    setMessage('')

    // Giá vé theo VNĐ, mệnh giá nhỏ nhất 1.000 ₫.
    const price = parseVndInput(form.price_standard)
    if (price !== null && price < 1000) {
      setErrors({ price_standard: 'Giá vé tối thiểu 1.000 ₫.' })
      setMessage('Vui lòng kiểm tra lại giá vé.')
      setBusy(false)
      return
    }

    try {
      const payload = {
        ...form,
        duration: Number(form.duration),
        price_standard: parseVndInput(form.price_standard),
        theaters: form.theater_ids,
      }
      let body
      if (posterFile || trailerFile) {
        const fd = new FormData()
        Object.entries(payload).forEach(([key, value]) => {
          if (Array.isArray(value)) {
            value.forEach((item) => fd.append(`${key}[]`, item))
          } else if (value !== null && value !== undefined) {
            fd.append(key, value)
          }
        })
        if (posterFile) fd.append('poster_file', posterFile)
        if (trailerFile) fd.append('trailer_file', trailerFile)
        body = fd
      } else {
        body = payload
      }
      await api(editing ? `/admin/movies/${id}` : '/admin/movies', {
        method: 'POST',
        body,
      })
      navigate('/admin/movies')
    } catch (err) {
      setErrors(err.errors || {})
      setMessage(err.message)
      setBusy(false)
    }
  }

  return (
    <AdminLayout active="movies">
      <Link className="back-link" to="/admin/movies">← Quay lại danh sách phim</Link>
      <div className="page-head">
        <div>
          <h1 className="section-title" style={{ fontSize: 24 }}>{editing ? 'Chỉnh sửa phim' : 'Thêm phim mới'}</h1>
          <p className="small muted" style={{ margin: '4px 0 0' }}>
            {editing ? `Mã phim #${id}` : 'Điền thông tin phim và chọn thể loại'}
          </p>
        </div>
        <span className="badge badge-outline">{form.status === 'now_showing' ? 'Đang chiếu' : form.status === 'coming_soon' ? 'Sắp chiếu' : 'Ngừng chiếu'}</span>
      </div>

      {message && <Alert type="danger">{message}</Alert>}

      <form onSubmit={submit} noValidate>
        <div className="split">
          <div>
            <div className="panel">
              <div className="form-section">
                <h2 className="form-section-title">Thông tin cơ bản</h2>
                <Field id="movie-title" label="Tên phim" error={errors.title}>
                  <input className="input" id="movie-title" value={form.title} onChange={update('title')} required />
                </Field>
                <div className="input-group">
                  <Field id="movie-director" label="Đạo diễn">
                    <input className="input" id="movie-director" value={form.director || ''} onChange={update('director')} />
                  </Field>
                  <Field id="movie-duration" label="Thời lượng (phút)" error={errors.duration}>
                    <input className="input" id="movie-duration" type="number" min="1" max="400" value={form.duration} onChange={update('duration')} required />
                  </Field>
                  <Field id="movie-release" label="Ngày khởi chiếu">
                    <input className="input" id="movie-release" type="date" value={form.release_date || ''} onChange={update('release_date')} />
                  </Field>
                  <Field id="movie-language" label="Ngôn ngữ">
                    <select className="input" id="movie-language" value={form.language} onChange={update('language')}>
                      <option>Tiếng Việt</option>
                      <option>Tiếng Anh – phụ đề Việt</option>
                      <option>Tiếng Hàn – phụ đề Việt</option>
                      <option>Tiếng Nhật – phụ đề Việt</option>
                      <option>Lồng tiếng Việt</option>
                    </select>
                  </Field>
                </div>
              </div>

              <div className="form-section">
                <h2 className="form-section-title">Nội dung & truyền thông</h2>
                <Field id="movie-trailer" label="Trailer (URL hoặc upload)">
                  <input className="input" id="movie-trailer" type="url" value={form.trailer_url || ''} onChange={(e) => { setTrailerFile(null); update('trailer_url')(e) }} placeholder="https://www.youtube.com/watch?v=…" />
                  <div style={{ display: 'flex', gap: 8, marginTop: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <label className="btn btn-sm btn-outline" style={{ cursor: 'pointer' }}>
                      Chọn video từ thiết bị
                      <input type="file" accept="video/mp4,video/webm" style={{ display: 'none' }} onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (!file) return
                        setTrailerFile(file)
                        setForm((f) => ({ ...f, trailer_url: '' }))
                        e.target.value = ''
                      }} />
                    </label>
                    {trailerFile && <span className="small muted">{trailerFile.name} ({Math.round(trailerFile.size / 1024 / 1024)}MB)</span>}
                    {trailerFile && <button type="button" className="mini-btn danger" onClick={() => setTrailerFile(null)}>Xóa video</button>}
                  </div>
                  {trailerFile && (
                    <video src={URL.createObjectURL(trailerFile)} controls style={{ width: '100%', marginTop: 8, borderRadius: 8 }} />
                  )}
                  {!trailerFile && form.trailer_url && form.trailer_url.startsWith('/') && (
                    <video src={form.trailer_url} controls style={{ width: '100%', marginTop: 8, borderRadius: 8 }} />
                  )}
                </Field>
                <Field id="movie-poster" label="Poster (URL hoặc upload)">
                  <input className="input" id="movie-poster" value={form.poster || ''} onChange={(e) => { setPosterFile(null); setPosterPreview(''); update('poster')(e) }} placeholder="Đường dẫn ảnh poster (không bắt buộc)" />
                  <div style={{ display: 'flex', gap: 8, marginTop: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <label className="btn btn-sm btn-outline" style={{ cursor: 'pointer' }}>
                      Chọn ảnh từ thiết bị
                      <input type="file" accept="image/jpeg,image/png,image/webp" style={{ display: 'none' }} onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (!file) return
                        setPosterFile(file)
                        setPosterPreview(URL.createObjectURL(file))
                        setForm((f) => ({ ...f, poster: '' }))
                        e.target.value = ''
                      }} />
                    </label>
                    {posterFile && <span className="small muted">{posterFile.name}</span>}
                    {posterFile && <button type="button" className="mini-btn danger" onClick={() => { setPosterFile(null); setPosterPreview('') }}>Xóa ảnh</button>}
                  </div>
                  <div style={{ width: 120, aspectRatio: '2 / 3', marginTop: 8, borderRadius: 8, overflow: 'hidden', border: '1px solid rgba(148,163,184,.2)' }}>
                    {posterPreview ? (
                      <img src={posterPreview} alt="preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : form.poster ? (
                      <img src={form.poster} alt="preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} onError={(e) => { e.currentTarget.style.display = 'none' }} />
                    ) : (
                      <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center' }} className="muted small">Chưa có poster</div>
                    )}
                  </div>
                </Field>
                <Field id="movie-desc" label="Mô tả nội dung">
                  <textarea className="input" id="movie-desc" rows={5} value={form.description || ''} onChange={update('description')} />
                </Field>
              </div>

              <div className="form-section">
                <h2 className="form-section-title">Phân loại phim</h2>
                <div className="field" style={{ marginBottom: 12 }}>
                  <label>Thể loại</label>
                  <div className="check-grid">
                    {genres.map((genre) => (
                      <label className="check" key={genre.id}>
                        <input type="checkbox" checked={form.genres.includes(genre.id)} onChange={() => toggleGenre(genre.id)} />
                        {genre.name}
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              <div className="form-section">
                <h2 className="form-section-title">Giá vé</h2>
                <Field id="movie-price" label="Giá vé (VNĐ)" error={errors.price_standard}>
                  <div className="price-input">
                    <input
                      className="input"
                      id="movie-price"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="75.000"
                      value={form.price_standard ?? ''}
                      onChange={(event) => setForm({ ...form, price_standard: formatVndInput(event.target.value) })}
                    />
                    <span className="price-suffix" aria-hidden="true">₫</span>
                  </div>
                </Field>
                <p className="hint">ⓘ Nhập giá vé theo VNĐ, dấu chấm phân cách nghìn được thêm tự động khi gõ (ví dụ 75.000). Mệnh giá nhỏ nhất là 1.000 ₫. Để trống để dùng giá chung tại <a className="accent" href="/admin/pricing">Quy tắc</a>.</p>
              </div>

              <div className="form-section">
                <h2 className="form-section-title">Phim đang chiếu ở rạp nào</h2>
                <div className="field">
                  <label>Đánh dấu các rạp có chiếu phim này</label>
                  {theaters.length > 0 ? (
                    <div className="check-grid">
                      {theaters.map((theater) => (
                        <label className="check" key={theater.id}>
                          <input
                            type="checkbox"
                            checked={form.theater_ids.includes(theater.id)}
                            onChange={() => toggleTheater(theater.id)}
                          />
                          <span>
                            {theater.name}
                            <span className="small muted" style={{ display: 'block' }}>{theater.city}</span>
                          </span>
                        </label>
                      ))}
                    </div>
                  ) : (
                    <p className="small muted" style={{ margin: 0 }}>Chưa có rạp nào trong hệ thống.</p>
                  )}
                </div>
              </div>
            </div>

            <div className="form-actions">
              <Link className="btn btn-sm btn-outline" to="/admin/movies">Huỷ</Link>
              <button className="btn btn-sm btn-accent" type="submit" disabled={busy}>
                {busy ? 'Đang lưu…' : editing ? 'Lưu thay đổi' : 'Thêm phim'}
              </button>
            </div>
          </div>

          <aside>
            <div className="panel" style={{ marginBottom: 16 }}>
              <h2 className="panel-title">Poster</h2>
              <div style={{ width: 150, aspectRatio: '2 / 3', borderRadius: 10, border: '1px solid rgba(148,163,184,.2)', display: 'grid', placeItems: 'center', textAlign: 'center', padding: 10, background: 'linear-gradient(160deg,#2A1A4D,#14122B)', marginBottom: 12 }}>
                <span className="small muted">Poster 2:3<br />600 × 900 px</span>
              </div>
              <p className="hint">ⓘ Giao diện dùng poster CSS khi chưa có ảnh.</p>
            </div>

            <div className="panel">
              <h2 className="panel-title">Trạng thái hiển thị</h2>
              <Field id="movie-status" label="Trạng thái">
                <select className="input" id="movie-status" value={form.status} onChange={update('status')}>
                  <option value="coming_soon">Sắp chiếu</option>
                  <option value="now_showing">Đang chiếu</option>
                  <option value="ended">Ngừng chiếu</option>
                </select>
              </Field>
              <Field id="movie-age" label="Phân loại độ tuổi">
                <select className="input" id="movie-age" value={form.age_rating || 'P'} onChange={update('age_rating')}>
                  <option value="P">P — Mọi lứa tuổi</option>
                  <option value="T13">T13</option>
                  <option value="T16">T16</option>
                  <option value="T18">T18</option>
                </select>
              </Field>
            </div>
          </aside>
        </div>
      </form>
    </AdminLayout>
  )
}
