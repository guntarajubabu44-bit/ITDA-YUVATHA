const studentRefreshLock = 'yuvatha-student-session-refresh'
const adminRefreshLock = 'yuvatha-admin-session-refresh'

export function withStudentSessionRefreshLock(refresh) {
  const lockManager = globalThis.navigator?.locks
  if (!lockManager?.request) return refresh()
  return lockManager.request(studentRefreshLock, refresh)
}

export function withAdminSessionRefreshLock(refresh) {
  const lockManager = globalThis.navigator?.locks
  if (!lockManager?.request) return refresh()
  return lockManager.request(adminRefreshLock, refresh)
}
