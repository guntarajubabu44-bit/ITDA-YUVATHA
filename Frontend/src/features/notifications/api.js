import api from '../../services/axios'
import { localizeValue, unwrapResponse } from '../../services/backendApi'

const typeForKind = (kind, opportunity) => {
  if (kind?.startsWith('application_')) return 'alert'
  if (['reminder_1d', 'reminder_3d'].includes(kind)) return 'alert'
  if (opportunity?.type === 'exam') return 'exam'
  if (['job', 'apprenticeship', 'jobfair'].includes(opportunity?.type)) return 'job'
  if (['training', 'skill_course', 'coaching'].includes(opportunity?.type)) return 'training'
  return 'alert'
}

export async function fetchNotifications(params = {}) {
  const { page = 1, limit = 50, ...filters } = params
  const data = unwrapResponse(await api.get('/notifications', { params: { page, limit, ...filters } }))
  return {
    ...data,
    items: (data.items || []).map((item) => ({
      ...item,
      id: item.id || item._id,
      title: localizeValue(item.title),
      body: localizeValue(item.body),
      type: typeForKind(item.kind, item.opportunity),
      itdaId: item.itda?._id || item.itda || item.data?.itdaId,
      itdaName: item.itda?.name || item.data?.itdaName || '',
      opportunityId: item.opportunity?._id || item.opportunity?.id || item.data?.opportunityId,
      deadline: item.opportunity?.lastDate || item.data?.deadline,
      ageRange: item.opportunity?.eligibility ? { min: item.opportunity.eligibility.minAge, max: item.opportunity.eligibility.maxAge } : null,
      qualification: item.opportunity?.eligibility?.qualifications?.[0] || '',
      lastDeliveredChannel: item.lastDeliveredChannel || 'in_app',
    })),
  }
}

export async function markNotificationRead(id) {
  return unwrapResponse(await api.patch(`/notifications/${encodeURIComponent(id)}/read`))
}

export async function markNotificationUnread(id) {
  return unwrapResponse(await api.patch(`/notifications/${encodeURIComponent(id)}/unread`))
}

export async function markAllNotificationsRead() {
  return unwrapResponse(await api.patch('/notifications/read-all'))
}

export async function deleteNotification(id) {
  return unwrapResponse(await api.delete(`/notifications/${encodeURIComponent(id)}`))
}

export async function fetchNotificationPreferences() {
  const profile = unwrapResponse(await api.get('/users/me'))
  const prefs = profile.notificationPreferences || {}
  const consent = profile.notificationConsent || {}
  return {
    channels: {
      dashboard: prefs.web ?? true,
      sms: Boolean(prefs.sms && consent.smsGrantedAt),
      whatsapp: Boolean(prefs.whatsapp && consent.whatsappGrantedAt),
      email: Boolean(prefs.email && consent.emailGrantedAt),
      push: Boolean(prefs.push && consent.pushGrantedAt),
    },
    categories: [...new Set([...(profile.interestedTrainings || []), ...(profile.interestedJobs || []), ...(profile.interestedExams || [])])],
    quietHours: profile.notificationQuietHours || { enabled: true, startHour: 21, endHour: 8, timezone: 'Asia/Kolkata' },
    digest: profile.notificationDigest || 'immediate',
  }
}

export async function updateNotificationPreferences(preferences) {
  const channels = preferences.channels || {}
  const saved = unwrapResponse(await api.patch('/users/me/notification-preferences', {
    web: channels.dashboard,
    sms: channels.sms,
    whatsapp: channels.whatsapp,
    email: channels.email,
    push: channels.push,
    quietHours: preferences.quietHours,
    digest: preferences.digest,
  }))
  if (Array.isArray(preferences.categories)) {
    await api.patch('/users/me', {
      interestedTrainings: preferences.categories,
      interestedJobs: preferences.categories,
      interestedExams: preferences.categories,
    })
  }
  return {
    channels: {
      dashboard: saved.web ?? channels.dashboard,
      sms: saved.sms ?? channels.sms,
      whatsapp: saved.whatsapp ?? channels.whatsapp,
      email: saved.email ?? channels.email,
      push: saved.push ?? channels.push,
    },
    categories: preferences.categories || [],
    quietHours: saved.quietHours,
    digest: saved.digest,
  }
}

export async function registerPushToken(token) {
  return unwrapResponse(await api.post('/users/me/device-tokens', { token }))
}

export async function unregisterPushToken(token) {
  return unwrapResponse(await api.delete('/users/me/device-tokens', { data: { token } }))
}
