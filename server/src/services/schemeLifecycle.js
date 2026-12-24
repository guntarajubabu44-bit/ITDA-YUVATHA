import cron from 'node-cron'
import Scheme from '../models/Scheme.js'
import User from '../models/User.js'
import { logger } from '../utils/logger.js'
import { notifyUsers } from './notificationService.js'

const studentRoles = ['student', 'youth']
const batchSize = 500
let scheduledTask

function utcDayRange(date) {
  const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
  const end = new Date(start)
  end.setUTCDate(end.getUTCDate() + 1)
  return { start, end }
}

export async function runSchemeLifecycleJobs({ now = new Date(), app } = {}) {
  const expired = await Scheme.updateMany(
    { status: 'active', endDate: { $lt: now } },
    { $set: { status: 'closed' } },
  )

  const reminderDate = new Date(now)
  reminderDate.setUTCDate(reminderDate.getUTCDate() + 3)
  const { start, end } = utcDayRange(reminderDate)
  const endingSchemes = await Scheme.find({
    status: 'active',
    endDate: { $gte: start, $lt: end },
  })
    .select('_id title createdBy')
    .lean()

  let remindersCreated = 0
  const reminderDay = start.toISOString().slice(0, 10)
  for (const scheme of endingSchemes) {
    let afterId = null
    while (true) {
      const filter = { role: { $in: studentRoles }, isActive: true, isVerified: true }
      if (afterId) filter._id = { $gt: afterId }
      const users = await User.find(filter)
        .select('_id email mobile notificationPreferences')
        .sort({ _id: 1 })
        .limit(batchSize)
        .lean()
      if (!users.length) break

      remindersCreated += await notifyUsers({
        users,
        title: `Scheme ending soon: ${scheme.title}`,
        message: `${scheme.title} is scheduled to close on ${reminderDay}. Review the eligibility and apply before it closes.`,
        type: 'scheme_ending_reminder',
        target: { schemeId: String(scheme._id), reminderDate: reminderDay },
        createdBy: scheme.createdBy,
        app,
        dedupeFilter: {
          type: 'scheme_ending_reminder',
          'target.schemeId': String(scheme._id),
          'target.reminderDate': reminderDay,
        },
      })
      afterId = users[users.length - 1]._id
    }
  }

  const result = { schemesClosed: expired.modifiedCount, remindersCreated }
  logger.info('Scheme lifecycle job completed.', result)
  return result
}

export function startSchemeLifecycleJobs(app) {
  if (scheduledTask) return scheduledTask
  scheduledTask = cron.schedule(
    '0 0 * * *',
    () => {
      runSchemeLifecycleJobs({ app }).catch((error) => {
        logger.error('Scheme lifecycle job failed.', { message: error.message, stack: error.stack })
      })
    },
    { timezone: 'UTC' },
  )
  return scheduledTask
}

export function stopSchemeLifecycleJobs() {
  scheduledTask?.stop()
  scheduledTask = undefined
}
