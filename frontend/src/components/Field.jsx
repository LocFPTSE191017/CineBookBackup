export function Field({ id, label, error, help, children }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {error && (
        <span className="err" role="alert">
          <span aria-hidden="true">⚠</span> {error}
        </span>
      )}
      {!error && help && <span className="help">{help}</span>}
    </div>
  )
}

export function Alert({ type = 'danger', children }) {
  if (!children) return null
  return (
    <div className={`alert alert-${type}`} role={type === 'danger' ? 'alert' : 'status'} style={{ marginBottom: 16 }}>
      <span aria-hidden="true">{type === 'success' ? '✓' : type === 'info' ? 'ⓘ' : '⚠'}</span>
      <span>{children}</span>
    </div>
  )
}

export function Spinner({ label = 'Đang tải…' }) {
  return (
    <div className="loading-screen" role="status">
      {label}
    </div>
  )
}
