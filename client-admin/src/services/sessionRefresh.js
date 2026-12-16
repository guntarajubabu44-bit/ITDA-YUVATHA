const adminRefreshLock = 'yuvatha-admin-session-refresh'

export function withAdminSessionRefreshLock(refresh) {
  const lockManager = globalThis.navigator?.locks
  if (!lockManager?.request) return refresh()
  return lockManager.request(adminRefreshLock, refresh)
}
