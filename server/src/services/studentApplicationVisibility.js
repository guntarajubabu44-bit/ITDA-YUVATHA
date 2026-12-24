import Notification from '../models/Notification.js'

export const finalStateStatuses = ['state_approved', 'state_rejected']

export async function releasedDecisionStatuses(userId, applications) {
  const pending = applications.filter((application) =>
    finalStateStatuses.includes(application.status),
  )
  if (!pending.length) return new Map()
  const notifications = await Notification.find({
    recipientId: userId,
    type: 'application_status',
    'target.applicationId': { $in: pending.map((application) => String(application._id)) },
    'target.status': { $in: finalStateStatuses },
  })
    .select('target')
    .sort({ createdAt: -1 })
    .lean()
  const statuses = new Map()
  for (const notification of notifications) {
    const applicationId = String(notification.target?.applicationId || '')
    if (applicationId && !statuses.has(applicationId)) {
      statuses.set(applicationId, notification.target?.status)
    }
  }
  return statuses
}

export function visibleApplicationStatus(application, previouslyReleasedStatus = '') {
  if (
    !finalStateStatuses.includes(application.status) ||
    previouslyReleasedStatus === application.status
  ) {
    return application.status
  }
  return finalStateStatuses.includes(previouslyReleasedStatus)
    ? previouslyReleasedStatus
    : 'itda_verified'
}
