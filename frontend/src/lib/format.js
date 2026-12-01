// Định dạng tiền tệ, ngày giờ và nhãn trạng thái dùng chung

export function vnd(value) {
  return `${new Intl.NumberFormat('vi-VN').format(Number(value) || 0)} ₫`
}

// SQL Server trả datetime với 7 chữ số phần lẻ giây — JS chỉ đọc được 3.
function parseDate(value) {
  if (value instanceof Date) return value
  return new Date(String(value).replace(' ', 'T').replace(/(\.\d{3})\d+/, '$1'))
}

export function shortDate(value) {
  if (!value) return '—'
  const date = parseDate(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })
}

export function fullDate(value) {
  if (!value) return '—'
  const date = parseDate(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('vi-VN')
}

export function dateTime(value) {
  if (!value) return '—'
  const date = parseDate(value)
  if (Number.isNaN(date.getTime())) return value
  return `${date.toLocaleDateString('vi-VN')} · ${date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`
}

export function dayLabel(value) {
  const date = parseDate(value)
  if (Number.isNaN(date.getTime())) return value
  const today = new Date()
  const diff = Math.round((new Date(date.getFullYear(), date.getMonth(), date.getDate()) - new Date(today.getFullYear(), today.getMonth(), today.getDate())) / 86400000)
  if (diff === 0) return 'Hôm nay'
  if (diff === 1) return 'Ngày mai'
  return date.toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit' })
}

export function timeAgo(value) {
  const date = parseDate(value)
  if (Number.isNaN(date.getTime())) return ''
  const minutes = Math.round((Date.now() - date.getTime()) / 60000)
  if (minutes < 1) return 'vừa xong'
  if (minutes < 60) return `${minutes} phút trước`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} giờ trước`
  const days = Math.round(hours / 24)
  if (days < 7) return `${days} ngày trước`
  return date.toLocaleDateString('vi-VN')
}

export function countdownText(iso) {
  const target = parseDate(iso).getTime()
  const left = Math.max(0, target - Date.now())
  const minutes = Math.floor(left / 60000)
  const seconds = Math.floor((left % 60000) / 1000)
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export function posterClass(id) {
  return `a${(Number(id) % 8) + 1}`
}

export function movieStatus(movie) {
  const map = {
    now_showing: { label: 'Đang chiếu', className: 'badge-success' },
    coming_soon: { label: 'Sắp chiếu', className: 'badge-warn' },
    ended: { label: 'Ngừng chiếu', className: 'badge-muted' },
  }
  return map[movie?.status] || { label: movie?.status_label || '', className: 'badge-outline' }
}

export function stars(rating) {
  const value = Math.max(0, Math.min(5, Math.round(Number(rating) || 0)))
  return '★'.repeat(value) + '☆'.repeat(5 - value)
}

export function initials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}
