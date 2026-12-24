// The one shape every notification has when it leaves the server, for REST and socket events.
// `body` mirrors `message` because the web client renders `body`.
export function publicNotification(notification) {
  return {
    id: String(notification._id),
    title: notification.title,
    message: notification.message,
    body: notification.message,
    type: notification.type || 'general',
    trainingId: notification.trainingId ? String(notification.trainingId) : null,
    applicationId: notification.target?.applicationId || null,
    opportunityId: notification.target?.schemeId || null,
    schemeId: notification.target?.schemeId || null,
    eligible: notification.target?.eligible ?? null,
    reasons: notification.target?.reasons || [],
    itdaId: null,
    itdaName: null,
    createdAt: notification.createdAt,
    isRead: Boolean(notification.isRead),
    readAt: notification.readAt || null,
  }
}
