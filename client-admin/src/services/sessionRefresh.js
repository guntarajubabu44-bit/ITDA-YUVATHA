const adminRefreshLock = 'yuvatha-admin-session-refresh'
const adminAuthenticationPaths = [
  '/admin-auth/login',
  '/admin-auth/super-admin-setup',
  '/admin-auth/forgot-password',
  '/admin-auth/reset-password',
  '/admin-auth/2fa/setup',
  '/admin-auth/2fa/enable',
  '/admin-auth/2fa/verify',
]

export function isAdminAuthenticationRequest(url = '') {
  const path = String(url).split('?')[0]
  return adminAuthenticationPaths.some((endpoint) => path.endsWith(endpoint))
}

export function shouldRefreshAdminSession(error) {
  const request = error?.config
  const url = request?.url || ''
  const isRefreshRequest = url.includes('/auth/refresh') || url.includes('/admin-auth/refresh')
  return (
    error?.response?.status === 401 &&
    Boolean(request) &&
    !request._retry &&
    !isRefreshRequest &&
    !isAdminAuthenticationRequest(url)
  )
}

export function adminAuthenticationErrorMessage(error) {
  const response = error?.response?.data?.data || error?.response?.data
  const message = response?.message
  return typeof message === 'string' ? message.trim() : ''
}

export function withAdminSessionRefreshLock(refresh) {
  const lockManager = globalThis.navigator?.locks
  if (!lockManager?.request) return refresh()
  return lockManager.request(adminRefreshLock, refresh)
}
