// Client gọi CineBook API (PHP) – session cookie + CSRF token

let csrfToken = null

export function setCsrfToken(token) {
  if (token) csrfToken = token
}

export class ApiError extends Error {
  constructor(message, status, errors = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors
  }
}

export async function api(path, { method = 'GET', body } = {}) {
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (method !== 'GET' && csrfToken) headers['X-CSRF-Token'] = csrfToken

  const response = await fetch(`/api${path}`, {
    method,
    headers,
    credentials: 'include',
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  let payload = null
  try {
    payload = await response.json()
  } catch {
    // server trả về nội dung không phải JSON
  }

  if (payload?.data?.csrf_token) setCsrfToken(payload.data.csrf_token)

  if (!response.ok) {
    throw new ApiError(
      payload?.message || `Yêu cầu thất bại (${response.status})`,
      response.status,
      payload?.errors || {},
    )
  }

  return payload?.data ?? {}
}
