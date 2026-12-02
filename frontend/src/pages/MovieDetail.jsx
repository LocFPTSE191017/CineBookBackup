import { useEffect, useState } from 'react'
import Nav from '../components/Nav'
import MoviePoster from '../components/MoviePoster'
import SiteFooter from '../components/SiteFooter'
import { Alert } from '../components/Field'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { dayLabel, fullDate, shortDate, stars, timeAgo, vnd } from '../lib/format'
import { Link, useRouter } from '../lib/router'

export default function MovieDetail({ id }) {
  const { user } = useAuth()
  const { navigate } = useRouter()
  const [movie, setMovie] = useState(null)
  const [date, setDate] = useState('')
  const [city, setCity] = useState('')
  const [sort, setSort] = useState('newest')
  const [error, setError] = useState('')
  const [review, setReview] = useState({ rating: 0, comment: '' })
  const [reviewState, setReviewState] = useState({ busy: false, message: '', type: 'success' })
  const load = (nextDate = date, nextSort = sort, nextCity = city) => {
    const params = new URLSearchParams()
    if (nextDate) params.set('date', nextDate)
    if (nextCity) params.set('city', nextCity)
    params.set('sort', nextSort)
    api(`/movies/${id}?${params.toString()}`)
      .then((data) => {
        setMovie(data.movie)
        setDate(data.movie.selected_date)
        setError('')
      })
      .catch((err) => setError(err.message))
  }

  useEffect(() => {
    load(date, sort)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, sort])

  useEffect(() => {
    if (movie?.my_review) {
      setReview({ rating: movie.my_review.rating, comment: movie.my_review.comment || '' })
    }
  }, [movie?.my_review])

  const submitReview = async (event) => {
    event.preventDefault()
    if (!user) {
      navigate('/login')
      return
    }
    setReviewState({ busy: true, message: '', type: 'success' })
    try {
      await api('/reviews', { method: 'POST', body: { movie_id: Number(id), rating: review.rating, comment: review.comment } })
      setReviewState({ busy: false, message: 'Cảm ơn bạn đã chia sẻ đánh giá!', type: 'success' })
      load(date, sort)
    } catch (err) {
      setReviewState({ busy: false, message: err.message, type: 'danger' })
    }
  }

  if (error) {
    return (
      <>
        <Nav />
        <main id="main" className="section">
          <div className="container"><Alert type="danger">{error}</Alert></div>
        </main>
        <SiteFooter />
      </>
    )
  }

  if (!movie) {
    return (
      <>
        <Nav />
        <main id="main" className="section"><div className="container"><p className="small muted">Đang tải thông tin phim…</p></div></main>
      </>
    )
  }

  const hasShowtimes = (movie.showtimes || []).length > 0
  const summary = movie.review_summary || { total: 0, average: null, histogram: [] }

  return (
    <>
      <Nav />
      <main id="main">
        <section className="detail-hero" style={movie?.backdrop_path ? { backgroundImage: `linear-gradient(rgba(15,15,35,.72), rgba(15,15,35,.92)), url(${movie.backdrop_path})`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}>
          <div className="container">
            <div className="detail-grid">
              <div className="detail-poster">
                <MoviePoster src={movie.poster} title={movie.title} />
              </div>
              <div>
                <div className="meta-row">
                  <span className={`badge ${movie.status === 'now_showing' ? 'badge-accent' : 'badge-outline'}`}>{movie.status_label}</span>
                  <span className="badge badge-outline">{movie.age_rating || 'P'}</span>
                  <span className="badge badge-outline">{movie.language}</span>
                </div>
                <h1 className="detail-title">{movie.title}</h1>
                <div className="score">
                  <strong>{movie.rating_avg ?? '—'}</strong>
                  <div>
                    <div className="star" aria-label={`${movie.rating_avg || 0} trên 5 sao`}>{stars(movie.rating_avg)}</div>
                    <div className="small muted">{summary.total} lượt đánh giá</div>
                  </div>
                </div>
                <div className="meta-row">
                  <span className="chip chip--plain">{movie.release_date ? new Date(movie.release_date).getFullYear() : '2026'}</span>
                  <span className="chip chip--plain">{movie.duration} phút</span>
                  {(movie.genre_names || []).map((genre) => <span key={genre} className="chip chip--plain">{genre}</span>)}
                  <span className="chip chip--plain">Khởi chiếu {fullDate(movie.release_date)}</span>
                </div>
                <p className="synopsis">{movie.description}</p>
                <div className="hero-actions" style={{ marginTop: 18 }}>
                  <a className="btn btn-accent" href="#showtimes">Chọn suất chiếu</a>
                  {movie.trailer_url ? (
                    <a className="btn btn-outline" href={movie.trailer_url} target="_blank" rel="noreferrer">▶ Xem trailer</a>
                  ) : (
                    <span className="btn btn-outline" style={{ opacity: 0.6, cursor: 'default' }}>Trailer đang cập nhật</span>
                  )}
                </div>

                <h2 style={{ fontFamily: 'var(--font-body)', fontSize: 14, fontWeight: 600, margin: '26px 0 12px', color: '#CBD5E1' }}>
                  Diễn viên &amp; đạo diễn
                </h2>
                <div className="cast">
                  {(movie.actors || '').split(',').map((actor) => actor.trim()).filter(Boolean).map((actor) => (
                    <div className="cast-item" key={actor}>
                      <div className="avatar">{actor.split(' ').slice(-2).map((p) => p[0]).join('')}</div>
                      <span>{actor}</span>
                    </div>
                  ))}
                  {movie.director ? (
                    <div className="cast-item">
                      <div className="avatar">ĐD</div>
                      <span>{movie.director}<br />Đạo diễn</span>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="showtimes">
          <div className="container">
            <div className="split">
              <div>
                <div className="section-head">
                  <h2 className="section-title">Lịch chiếu</h2>
                  <select className="input" style={{ maxWidth: 220 }} value={city} onChange={(event) => { setCity(event.target.value); load(date, sort, event.target.value) }} aria-label="Chọn thành phố">
                    <option value="">Tất cả thành phố</option>
                    {(movie.cities || []).map((item) => <option key={item} value={item}>{item}</option>)}
                  </select>
                </div>

                <div className="tabs" aria-label="Chọn ngày chiếu">
                  {(movie.dates || []).map((item) => (
                    <button
                      key={item}
                      className={`tab ${date === item ? 'active' : ''}`}
                      type="button"
                      onClick={() => { setDate(item); load(item, sort) }}
                    >
                      {dayLabel(item)} · {shortDate(item)}
                    </button>
                  ))}
                  {(movie.dates || []).length === 0 && <span className="small muted" style={{ padding: 12 }}>Chưa có lịch chiếu</span>}
                </div>

                {hasShowtimes ? movie.showtimes.map((group) => (
                  <div className="showtime-group" key={group.theater_id}>
                    <div className="showtime-head">
                      <h4>{group.theater}</h4>
                      <span className="small muted">{group.address}</span>
                    </div>
                    <div className="times">
                      {group.showtimes.map((showtime) => (
                        showtime.sold_out ? (
                          <span className="chip chip--plain" key={showtime.id}>Hết vé {showtime.time}</span>
                        ) : (
                          <Link className="time-chip" key={showtime.id} to={`/booking/${showtime.id}`}>
                            {showtime.time}
                            <small>{showtime.format} · từ {vnd(showtime.price_from)}</small>
                          </Link>
                        )
                      ))}
                    </div>
                  </div>
                )) : (
                  <div className="panel" style={{ textAlign: 'center', padding: 28 }}>
                    <p className="muted">Chưa có lịch chiếu cho ngày này.</p>
                    <Link className="btn btn-sm btn-outline" to="/movies">Chọn phim khác</Link>
                  </div>
                )}
              </div>

              <aside className="sticky">
                <div className="panel">
                  <h3 className="panel-title">Thông tin phim</h3>
                  <div className="summary-row"><span>Đạo diễn</span><strong>{movie.director || '—'}</strong></div>
                  <div className="summary-row"><span>Diễn viên</span><strong>{(movie.actors || '—').split(',').slice(0, 3).join(', ')}</strong></div>
                  <div className="summary-row"><span>Thời lượng</span><strong>{movie.duration} phút</strong></div>
                  <div className="summary-row"><span>Ngôn ngữ</span><strong>{movie.language}</strong></div>
                  <div className="summary-row"><span>Phân loại</span><strong>{movie.age_rating || 'P'}</strong></div>
                  <div className="summary-sep" />
                  <div className="summary-row"><span>Khởi chiếu</span><strong>{fullDate(movie.release_date)}</strong></div>
                  <a className="btn btn-accent btn-block" href="#showtimes" style={{ marginTop: 12 }}>Chọn suất chiếu</a>
                </div>
              </aside>
            </div>
          </div>
        </section>

        <section className="section" style={{ paddingTop: 6 }}>
          <div className="container">
            <div className="section-head">
              <h2 className="section-title">Đánh giá từ khán giả</h2>
              <div className="tabs" style={{ border: 0, margin: 0 }}>
                <button className={`tab ${sort === 'newest' ? 'active' : ''}`} type="button" onClick={() => setSort('newest')}>Mới nhất</button>
                <button className={`tab ${sort === 'rating' ? 'active' : ''}`} type="button" onClick={() => setSort('rating')}>Điểm cao nhất</button>
              </div>
            </div>
            <div className="split">
              <div className="panel">
                {(movie.reviews || []).map((item) => (
                  <div className="review" key={item.id}>
                    <div className="review-head">
                      <div className="avatar" style={{ width: 38, height: 38, fontSize: 13, margin: 0 }}>
                        {item.user_name.split(' ').slice(-2).map((p) => p[0]).join('')}
                      </div>
                      <div>
                        <div className="review-name">{item.user_name}</div>
                        <div className="review-meta"><span className="star">{stars(item.rating)}</span> · {timeAgo(item.created_at)}</div>
                      </div>
                    </div>
                    {item.comment && <p>{item.comment}</p>}
                  </div>
                ))}
                {(movie.reviews || []).length === 0 && <p className="muted small">Chưa có đánh giá nào cho phim này.</p>}

                <div className="summary-sep" style={{ margin: '16px 0' }} />
                <h3 className="panel-title">Viết đánh giá của bạn</h3>
                {reviewState.message && <Alert type={reviewState.type}>{reviewState.message}</Alert>}
                {!user ? (
                  <p className="small muted">
                    Vui lòng <Link className="accent" to="/login">đăng nhập</Link> để đánh giá phim.
                  </p>
                ) : movie.comment_banned ? (
                  <Alert type="danger">Tài khoản của bạn đã bị cấm bình luận. Vui lòng liên hệ quản trị viên CineBook để được hỗ trợ.</Alert>
                ) : !movie.can_review ? (
                  <p className="small muted">Bạn cần có vé đã thanh toán cho phim này trước khi đánh giá.</p>
                ) : (
                  <form onSubmit={submitReview}>
                    <div className="field">
                      <label>Số sao</label>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {[1, 2, 3, 4, 5].map((value) => (
                          <button
                            key={value}
                            type="button"
                            className={`mini-btn ${review.rating >= value ? 'active' : ''}`}
                            style={review.rating >= value ? { borderColor: 'var(--color-accent)', color: '#FDE68A' } : undefined}
                            onClick={() => setReview({ ...review, rating: value })}
                            aria-label={`${value} sao`}
                          >
                            ★
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="field">
                      <label htmlFor="review-comment">Cảm nhận</label>
                      <textarea
                        className="input"
                        id="review-comment"
                        rows={4}
                        maxLength={2000}
                        value={review.comment}
                        onChange={(event) => setReview({ ...review, comment: event.target.value })}
                        placeholder="Chia sẻ cảm nhận của bạn về phim…"
                      />
                    </div>
                    <button className="btn btn-accent" type="submit" disabled={reviewState.busy || review.rating === 0}>
                      {reviewState.busy ? 'Đang gửi…' : movie.my_review ? 'Cập nhật đánh giá' : 'Gửi đánh giá'}
                    </button>
                  </form>
                )}
              </div>

              <aside>
                <div className="panel">
                  <div className="score" style={{ marginBottom: 14 }}>
                    <strong style={{ fontSize: 34 }}>{summary.average ?? '—'}</strong>
                    <div>
                      <div className="star">{stars(summary.average)}</div>
                      <div className="small muted">{summary.total} lượt đánh giá</div>
                    </div>
                  </div>
                  <div className="histogram">
                    {(summary.histogram || []).map((bar) => (
                      <div className="hist-row" key={bar.stars}>
                        <span>{bar.stars} ★</span>
                        <span className="hist-bar"><i style={{ width: `${bar.percent}%` }} /></span>
                        <span>{bar.count}</span>
                      </div>
                    ))}
                  </div>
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
