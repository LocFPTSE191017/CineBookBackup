import Nav from './Nav'

export default function AuthLayout({ badge, quote, description, bullets, children }) {
  return (
    <>
      <Nav />
      <main id="main">
        <div className="auth-wrap">
          <div className="auth-art">
            <div>
              <div className="badge badge-accent" style={{ marginBottom: 16 }}>
                {badge}
              </div>
              <blockquote>{quote}</blockquote>
              {description && (
                <p className="small" style={{ color: '#C7D2FE', marginTop: 16, maxWidth: '32ch' }}>
                  {description}
                </p>
              )}
              {bullets && (
                <ul className="small" style={{ color: '#C7D2FE', marginTop: 18, display: 'grid', gap: 8, maxWidth: '32ch' }}>
                  {bullets.map((item) => (
                    <li key={item}>✓ {item}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="auth-form">
            <div className="auth-card">{children}</div>
          </div>
        </div>
      </main>
    </>
  )
}
