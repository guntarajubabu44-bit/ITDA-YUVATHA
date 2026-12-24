import { REALTIME_EVENTS } from '@yuvatha/shared/realtime'

// Every query that shows the student's applications, in the classic and the redesigned UI.
const applicationQueries = [
  ['student', 'applications'],
  ['student', 'application'],
  ['youth', 'applications'],
  ['youth', 'dashboard'],
]

function patchApplication(data, applicationId, changes) {
  if (Array.isArray(data)) {
    return data.map((item) =>
      String(item?.id || item?._id) === applicationId ? { ...item, ...changes } : item,
    )
  }
  if (data && String(data.id || data._id) === applicationId) return { ...data, ...changes }
  return data
}

// Patch what the event already tells us (so the screen changes at once), then refetch, because
// the event deliberately carries no remarks or timeline.
export function applyStudentRealtimeEvent(queryClient, event, payload) {
  if (event === REALTIME_EVENTS.schemeChanged) {
    queryClient.invalidateQueries({ queryKey: ['schemes'] })
    queryClient.invalidateQueries({ queryKey: ['notifications'] })
    return true
  }
  const applicationId = payload?.applicationId ? String(payload.applicationId) : ''
  if (!applicationId) return false
  if (
    event === REALTIME_EVENTS.applicationStatusChanged ||
    event === REALTIME_EVENTS.applicationCreated
  ) {
    const changes = {
      status: payload.status,
      ...(payload.updatedAt ? { updatedAt: payload.updatedAt } : {}),
    }
    for (const queryKey of applicationQueries) {
      queryClient.setQueriesData({ queryKey }, (data) =>
        patchApplication(data, applicationId, changes),
      )
    }
  } else if (event !== REALTIME_EVENTS.documentVerified) {
    return false
  }
  for (const queryKey of applicationQueries) queryClient.invalidateQueries({ queryKey })
  return true
}

export function applyStudentNotification(queryClient, notification) {
  if (
    ![
      'scheme_published',
      'scheme_eligible',
      'scheme_not_eligible',
      'scheme_ending_reminder',
    ].includes(notification?.type)
  ) {
    return false
  }
  queryClient.invalidateQueries({ queryKey: ['schemes'] })
  queryClient.invalidateQueries({ queryKey: ['student', 'applications'] })
  return true
}

// After a reconnect, anything may have changed while the socket was down.
export function refreshStudentRealtimeQueries(queryClient) {
  for (const queryKey of [...applicationQueries, ['notifications'], ['schemes']]) {
    queryClient.invalidateQueries({ queryKey })
  }
}
