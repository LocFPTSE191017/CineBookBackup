// Voucher khách đã sao chép ở trang chủ — dùng lại ở bước thanh toán
const STORAGE_KEY = 'cinebook.vouchers.v1'
const CHANGE_EVENT = 'cinebook:vouchers'

export function savedVouchers() {
  try {
    const raw = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '[]')
    if (!Array.isArray(raw)) return []
    return raw.filter((item) => item && typeof item.code === 'string' && item.code.trim() !== '')
  } catch {
    return []
  }
}

export function saveVoucher(voucher) {
  const code = String(voucher?.code || '').trim().toUpperCase()
  if (!code) return savedVouchers()
  const next = [
    { code, title: voucher.title || '', image: voucher.image || '' },
    ...savedVouchers().filter((item) => item.code !== code),
  ].slice(0, 20)
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    window.dispatchEvent(new Event(CHANGE_EVENT))
  } catch {
    // Trình duyệt chặn localStorage — voucher vẫn dùng được bằng cách nhập mã tay.
  }
  return next
}

export function removeVoucher(code) {
  const next = savedVouchers().filter((item) => item.code !== code)
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    window.dispatchEvent(new Event(CHANGE_EVENT))
  } catch {
    // bỏ qua
  }
  return next
}

export { CHANGE_EVENT }
