import api from '../../services/axios'

export async function fetchNotifications(params = {}) {
  const { data } = await api.get('/notifications', { params })
  return data
}

export async function markNotificationRead(id) {
  const { data } = await api.patch(`/notifications/${encodeURIComponent(id)}/read`)
  return data
}

export async function markNotificationUnread(id) {
  const { data } = await api.patch(`/notifications/${encodeURIComponent(id)}/unread`)
  return data
}

export async function markAllNotificationsRead() {
  const { data } = await api.patch('/notifications/read-all')
  return data
}

export async function deleteNotification(id) {
  const { data } = await api.delete(`/notifications/${encodeURIComponent(id)}`)
  return data
}

export async function fetchNotificationPreferences() {
  const { data } = await api.get('/youth/notification-preferences')
  return data
}

export async function updateNotificationPreferences(preferences) {
  const { data } = await api.patch('/youth/notification-preferences', preferences)
  return data
}

export async function registerPushToken(token) {
  const { data } = await api.post('/notifications/push-token', { token })
  return data
}

export async function unregisterPushToken(token) {
  const { data } = await api.delete('/notifications/push-token', { data: { token } })
  return data
}
