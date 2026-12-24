export function notificationCategory(type) {
  const value = String(type || '').toLocaleLowerCase()
  if (value === 'scheme' || value.startsWith('scheme_')) return 'schemes'
  if (value.includes('application')) return 'applications'
  if (value === 'training') return 'training'
  return 'system'
}
