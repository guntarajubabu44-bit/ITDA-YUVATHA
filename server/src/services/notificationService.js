import Notification from '../models/Notification.js'
import User from '../models/User.js'
import { logger } from '../utils/logger.js'
import { publishNotificationCreated } from '../realtime/index.js'
import { createNotificationAdapters } from './notificationAdapters.js'

const adapters = createNotificationAdapters()

function emitNotification(app, notification) {
  if (!app) return
  publishNotificationCreated({ app }, notification)
}

export async function dispatchConfiguredChannels(user, content, channelAdapters = adapters) {
  for (const channel of ['email', 'sms', 'whatsapp', 'voice']) {
    const adapter = channelAdapters[channel]
    if (!adapter || user.notificationPreferences?.[channel] !== true) continue
    const address = channel === 'email' ? user.email : user.mobile
    if (!address) {
      logger.warn(
        `Skipping configured ${channel} notification for user without a ${channel} address.`,
        {
          userId: String(user._id),
        },
      )
      continue
    }
    try {
      await adapter.sendNotification(user, content)
    } catch (error) {
      logger.error(`Configured ${channel} notification delivery failed.`, {
        userId: String(user._id),
        message: error.message,
      })
    }
  }
}

export function configuredNotificationChannels(channelAdapters = adapters) {
  return Object.keys(channelAdapters)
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
    await dispatchConfiguredChannels(user, { title, message })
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
  const user = await User.findById(userId)
    .select('_id email mobile itdaId assignedItda notificationPreferences')
    .lean()
  if (!user) {
    const error = new Error('Notification recipient not found.')
    error.status = 404
    throw error
  }
  await notifyUsers({ users: [user], title, message, type, target, createdBy, app })
}
