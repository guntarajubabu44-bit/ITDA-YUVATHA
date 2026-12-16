import Notification from '../models/Notification.js'
import User from '../models/User.js'
import { logger } from '../utils/logger.js'
import { createNotificationAdapters } from './notificationAdapters.js'

const adapters = createNotificationAdapters()

function emitNotification(app, notification) {
  const io = app?.get?.('io')
  if (!io) return
  io.to(`user:${notification.recipientId}`).emit('notification:new', {
    id: String(notification._id),
    title: notification.title,
    message: notification.message,
    createdAt: notification.createdAt,
    isRead: false,
  })
}

async function dispatchOptionalChannels(user, content) {
  const preferences = user.notificationPreferences || {}
  for (const channel of ['email', 'sms']) {
    if (preferences[channel] !== true) continue
    const address = channel === 'email' ? user.email : user.mobile
    const adapter = adapters[channel]
    if (!address) {
      logger.warn(
        `Skipping opted-in ${channel} notification for user without a ${channel} address.`,
        {
          userId: String(user._id),
        },
      )
      continue
    }
    if (!adapter) {
      logger.warn(`Skipping opted-in ${channel} notification because no provider is configured.`, {
        userId: String(user._id),
      })
      continue
    }
    await adapter.sendNotification(user, content)
  }
}

export async function notifyUsers({
  users,
  title,
  message,
  type = 'general',
  target = {},
  createdBy,
  app,
  dedupeFilter,
}) {
  if (!users.length) return 0

  let pendingUsers = users
  if (dedupeFilter) {
    const recipientIds = users.map((user) => user._id)
    const alreadyNotified = new Set(
      (
        await Notification.distinct('recipientId', {
          ...dedupeFilter,
          recipientId: { $in: recipientIds },
        })
      ).map(String),
    )
    pendingUsers = users.filter((user) => !alreadyNotified.has(String(user._id)))
  }
  if (!pendingUsers.length) return 0

  const now = new Date()
  const created = await Notification.insertMany(
    pendingUsers.map((user) => ({
      userId: user._id,
      recipientId: user._id,
      title,
      message,
      type,
      target,
      createdBy,
      createdAt: now,
      updatedAt: now,
    })),
  )
  for (const notification of created) emitNotification(app, notification)

  for (const user of pendingUsers) {
    await dispatchOptionalChannels(user, { title, message })
  }
  return created.length
}

export async function sendNotificationToUser({
  userId,
  title,
  message,
  type = 'general',
  target = {},
  createdBy,
  app,
}) {
  const user = await User.findById(userId).select('_id email mobile notificationPreferences').lean()
  if (!user) {
    const error = new Error('Notification recipient not found.')
    error.status = 404
    throw error
  }
  await notifyUsers({ users: [user], title, message, type, target, createdBy, app })
}
