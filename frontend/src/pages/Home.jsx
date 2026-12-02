import { useEffect, useState } from 'react'
import MovieCard from '../components/MovieCard'
import MoviePoster from '../components/MoviePoster'
import Nav from '../components/Nav'
import SiteFooter from '../components/SiteFooter'
import { api } from '../lib/api'
import { Link } from '../lib/router'
import { saveVoucher } from '../lib/vouchers'

const MOVIE_TABS = [
  { key: 'now_showing', label: 'Đang chiếu', more: '/movies?status=now_showing' },
  { key: 'coming_soon', label: 'Sắp chiếu', more: '/movies?status=coming_soon' },
  { key: 'imax', label: 'Phim IMAX', more: '/movies?status=now_showing&format=IMAX' },
]

const PROMOS_PER_PAGE = 4

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    try {
      const field = document.createElement('textarea')
      field.value = text
      field.setAttribute('readonly', '')
      field.style.position = 'fixed'
      field.style.opacity = '0'
      document.body.appendChild(field)
      field.select()
      const ok = document.execCommand('copy')
      document.body.removeChild(field)
      return ok
    } catch {
      return false
    }
  }
}

export default function Home() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState('now_showing')
  const [page, setPage] = useState(0)
  const [copiedCode, setCopiedCode] = useState('')
  const [voucherNote, setVoucherNote] = useState('')

  useEffect(() => {
    api('/home')
      .then(setData)
      .catch((err) => setError(err.message))
  }, [])

  const slides = data?.now_showing?.length ? data.now_showing : data?.hero ? [data.hero] : []
  const [index, setIndex] = useState(0)

  useEffect(() => {
    if (slides.length < 2) return undefined
    const timer = setInterval(() => setIndex((current) => (current + 1) % slides.length), 6000)
    return () => clearInterval(timer)
  }, [slides.length])

  const active = slides.length ? index % slides.length : 0
  const slide = slides[active] || null
  const go = (step) => setIndex((current) => (current + step + slides.length) % slides.length)

  const activeTab = MOVIE_TABS.find((item) => item.key === tab) || MOVIE_TABS[0]
  const movies = data?.[tab] || []
  const promotions = data?.promotions || []
  const pageCount = Math.max(1, Math.ceil(promotions.length / PROMOS_PER_PAGE))
  const safePage = Math.min(page, pageCount - 1)
  const visiblePromotions = promotions.slice(safePage * PROMOS_PER_PAGE, safePage * PROMOS_PER_PAGE + PROMOS_PER_PAGE)


  const copyVoucher = async (promo) => {
    const ok = await copyText(promo.code)
    saveVoucher({ code: promo.code, title: promo.description, image: promo.image })
    setCopiedCode(promo.code)
    setVoucherNote(
      ok
        ? `Đã sao chép và lưu voucher ${promo.code} — chọn mã này ở bước thanh toán.`
        : `Đã lưu voucher ${promo.code} — mở thanh toán để dùng mã.`
    )
  }

  return (
    <>
      <Nav />
      <main id="main">
        <section className="hero" aria-label="Phim đang chiếu">
          <div className="container">
            <div className="hero-slider">
              {slide ? (
                <div className="hero-card hero-slide" key={slide.id}>
                  <div className="hero-copy">
                    <div className="hero-kicker">
                      <span className="badge badge-accent">Đang chiếu</span>
                      <span className="badge badge-outline">{slide.age_rating || 'P'}</span>
                      <span className="badge badge-outline">{(slide.genre_names || [])[0] || 'Điện ảnh'}</span>
                    </div>
                    <h1 className="hero-title">{slide.title}</h1>
                    <div className="hero-meta">
                      <span>{slide.release_date ? new Date(slide.release_date).getFullYear() : '2026'}</span>
                      <span>·</span>
                      <span>{slide.duration} phút</span>
                      <span>·</span>
                      <span>{(slide.genre_names || []).join(', ')}</span>
                      <span>·</span>
                      <span className="star">
                        {slide.rating_avg ? `★ ${slide.rating_avg} (${slide.rating_count} đánh giá)` : 'Chưa có đánh giá'}
                      </span>
                    </div>
                    <p className="hero-sub">{slide.description}</p>
                    <div className="hero-actions">
                      <Link className="btn btn-accent" to={`/movies/${slide.id}`}>
                        Đặt vé ngay
                      </Link>
                      <Link className="btn btn-outline" to={`/movies/${slide.id}`}>
                        Xem lịch chiếu
                      </Link>
                    </div>
                  </div>
                  <div className="hero-visual">
                    <MoviePoster src={slide.poster} title={slide.title} />
                    <div className="hero-glow" />
                    <span className="hero-count">{active + 1} / {slides.length}</span>
                  </div>
                </div>
              ) : (
                <div className="hero-card">
                  <div className="hero-copy">
                    <p className="muted">{error || 'Đang tải phim nổi bật…'}</p>
                  </div>
                </div>
              )}

              {slides.length > 1 && (
                <>
                  <button className="hero-arrow is-prev" type="button" aria-label="Phim trước" onClick={() => go(-1)}>
                    ‹
                  </button>
                  <button className="hero-arrow is-next" type="button" aria-label="Phim tiếp theo" onClick={() => go(1)}>
                    ›
                  </button>
                  <div className="hero-dots">
                    {slides.map((item, itemIndex) => (
                      <button
                        key={item.id}
                        type="button"
                        className={`hero-dot ${itemIndex === active ? 'is-on' : ''}`}
                        aria-label={`Xem ${item.title}`}
                        aria-current={itemIndex === active}
                        onClick={() => setIndex(itemIndex)}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </section>

        <section className="section" id="movies">
          <div className="container">
            <div className="subnav">
              <h2 className="subnav-title">Phim</h2>
              <div className="subnav-tabs" role="tablist" aria-label="Danh mục phim">
                {MOVIE_TABS.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    role="tab"
                    id={`home-tab-${item.key}`}
                    aria-selected={tab === item.key}
                    aria-controls="home-movie-panel"
                    className={`subnav-tab ${tab === item.key ? 'is-on' : ''}`}
                    onClick={() => setTab(item.key)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {data ? (
              <div className="grid-movies grid-movies--4" id="home-movie-panel" role="tabpanel" aria-labelledby={`home-tab-${tab}`}>
                {movies.map((movie) => <MovieCard key={movie.id} movie={movie} />)}
                {movies.length === 0 && (
                  <p className="small muted" style={{ gridColumn: '1 / -1' }}>
                    Hiện chưa có phim trong mục {activeTab.label.toLowerCase()}.
                  </p>
                )}
              </div>
            ) : (
              <p className="small muted">{error || 'Đang tải danh sách phim…'}</p>
            )}

            <div className="grid-more">
              <Link className="btn btn-more" to={activeTab.more}>Xem thêm</Link>
            </div>
          </div>
        </section>

        <section className="section" id="promo">
          <div className="container">
            <div className="section-head">
              <div>
                <h2 className="section-title">Tin tức &amp; khuyến mãi</h2>
                <p className="small muted" style={{ margin: '6px 0 0' }}>
                  Sao chép voucher để dùng nhanh ở bước thanh toán.
                </p>
              </div>
              {pageCount > 1 && (
                <div className="promo-nav">
                  <button
                    className="promo-nav-btn"
                    type="button"
                    aria-label="Nhóm khuyến mãi trước"
                    disabled={safePage === 0}
                    onClick={() => setPage(Math.max(0, safePage - 1))}
                  >
                    ‹
                  </button>
                  <span className="small muted">{safePage + 1} / {pageCount}</span>
                  <button
                    className="promo-nav-btn"
                    type="button"
                    aria-label="Nhóm khuyến mãi tiếp theo"
                    disabled={safePage >= pageCount - 1}
                    onClick={() => setPage(Math.min(pageCount - 1, safePage + 1))}
                  >
                    ›
                  </button>
                </div>
              )}
            </div>

            {promotions.length > 0 ? (
              <div className="promo-slider">
                {visiblePromotions.map((promo) => (
                  <article className="promo-card" key={promo.code}>
                    <div className="promo-card-media">
                      {promo.image ? (
                        <img src={promo.image} alt={`Khuyến mãi ${promo.code}`} loading="lazy" />
                      ) : (
                        <div className="promo-card-art" aria-hidden="true">
                          <span>{promo.code}</span>
                        </div>
                      )}
                      <div className="promo-card-overlay">
                        <button
                          className={`btn btn-sm ${copiedCode === promo.code ? 'is-copied' : 'btn-accent'}`}
                          type="button"
                          onClick={() => copyVoucher(promo)}
                        >
                          {copiedCode === promo.code ? 'Đã lưu ✓' : 'Sao chép voucher'}
                        </button>
                      </div>
                    </div>
                    <div className="promo-card-body">
                      <h3 className="promo-card-title">{promo.description || `Ưu đãi ${promo.code}`}</h3>
                      <p className="promo-card-code">Mã <strong>{promo.code}</strong></p>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p className="small muted">Chưa có khuyến mãi đang áp dụng.</p>
            )}

            {voucherNote && <p className="small accent" role="status" style={{ marginTop: 12 }}>✓ {voucherNote}</p>}
          </div>
        </section>

        <section className="section" id="cinemas">
          <div className="container">
            <div className="section-head">
              <h2 className="section-title">Rạp gần bạn</h2>
              <span className="small muted">TP. Hồ Chí Minh</span>
            </div>
            <div className="panel" style={{ padding: '6px 18px' }}>
              {(data?.theaters || []).map((theater, theaterIndex, list) => (
                <div
                  key={theater.id}
                  style={{
                    display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between',
                    alignItems: 'center', padding: '14px 0',
                    borderBottom: theaterIndex < list.length - 1 ? '1px solid rgba(148,163,184,.1)' : 'none',
                  }}
                >
                  <div>
                    <h4 style={{ fontFamily: 'var(--font-body)', fontSize: 15, fontWeight: 600 }}>{theater.name}</h4>
                    <p className="small muted" style={{ margin: '4px 0 0' }}>
                      {theater.address} · {theater.room_count} phòng chiếu
                      {theater.formats?.length ? ` · ${theater.formats.join(', ')}` : ''}
                    </p>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <span className="chip chip--plain">{theater.seat_count} ghế</span>
                    <Link className="btn btn-sm btn-outline" to="/movies">Xem lịch chiếu</Link>
                  </div>
                </div>
              ))}
              {data && (data.theaters || []).length === 0 && <p className="small muted" style={{ padding: '14px 0' }}>Chưa có rạp nào.</p>}
            </div>
            <p className="hint" style={{ marginTop: 10 }}>
              <span aria-hidden="true">ⓘ</span>
              Giá vé hiển thị tại bước chọn ghế, đã bao gồm phụ thu cuối tuần và giờ cao điểm.
            </p>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  )
}
