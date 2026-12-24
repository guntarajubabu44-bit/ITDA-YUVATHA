import cron from 'node-cron'
import Application from '../models/Application.js'
import Document from '../models/Document.js'
import User from '../models/User.js'
import { config } from '../config/env.js'
import { logger } from '../utils/logger.js'
import { transitionApplication } from './applicationWorkflow.js'

// Applications still waiting for an ITDA decision.
const pendingStatuses = ['submitted', 'under_itda_review']
const batchSize = 200
let scheduledTask

export const autoForwardRemark = (hours) =>
  `No ITDA decision within ${hours} hours, so the application was forwarded for State review automatically.`
export const autoMoreInfoRemark = (hours) =>
  `No ITDA decision within ${hours} hours and not every document is verified yet, so more information is needed.`

// The clock starts at the latest submission (a resubmission after "more info needed" restarts it).
export function decisionClockStart(application) {
  const submissions = (application.statusHistory || []).filter(
    (entry) => entry.status === 'submitted',
  )
  const latest = submissions[submissions.length - 1]?.at
  return new Date(latest || application.createdAt)
}

async function documentsAllVerified(applicationId) {
  const documents = await Document.find({ applicationId }).select('verifiedStatus').lean()
  return (
    documents.length > 0 && documents.every((document) => document.verifiedStatus === 'verified')
  )
}

// Act as the ITDA admin who started the review, else an active admin of the same ITDA,
// so the audit log and status history name a real responsible account.
async function findItdaActor(application) {
  const reviewer = [...(application.statusHistory || [])]
    .reverse()
    .find((entry) => entry.status === 'under_itda_review')?.by
  if (reviewer) {
    const user = await User.findOne({ _id: reviewer, role: 'itda_admin' }).select('_id role').lean()
    if (user) return user
  }
  return User.findOne({
    role: 'itda_admin',
    isActive: true,
    status: { $ne: 'blocked' },
    $or: [{ itdaId: application.itdaId }, { assignedItda: application.itdaId }],
  })
    .select('_id role')
    .sort({ createdAt: 1 })
    .lean()
}

async function decideApplication(application, { hours, app }) {
  const actor = await findItdaActor(application)
  if (!actor) return 'skipped_no_itda_admin'

  const request = { app }
  let current = application
  if (current.status === 'submitted') {
    const result = await transitionApplication({
      application: current,
      toStatus: 'under_itda_review',
      actor,
      request,
      action: 'system.application.auto_start_review',
      filter: { itdaId: application.itdaId },
      idempotent: true,
    })
    current = result.application
  }

  const forward = await documentsAllVerified(application._id)
  await transitionApplication({
    application: current,
    toStatus: forward ? 'itda_verified' : 'more_info_needed',
    actor,
    request,
    remark: forward ? autoForwardRemark(hours) : autoMoreInfoRemark(hours),
    action: forward
      ? 'system.application.auto_forward'
      : 'system.application.auto_more_info_needed',
    filter: { itdaId: application.itdaId },
  })
  return forward ? 'forwarded' : 'more_info_needed'
}

export async function runItdaAutoDecisions({
  now = new Date(),
  app,
  hours = config.itdaAutoDecisionHours,
} = {}) {
  const result = { forwarded: 0, more_info_needed: 0, skipped_no_itda_admin: 0, failed: 0 }
  if (!(hours > 0)) return result

  const cutoff = new Date(now.getTime() - hours * 60 * 60 * 1000)
  // createdAt is a cheap pre-filter; the exact clock (latest submission) is checked below.
  const candidates = await Application.find({
    status: { $in: pendingStatuses },
    createdAt: { $lte: cutoff },
  })
    .select('_id applicationNo studentId itdaId status statusHistory createdAt')
    .sort({ createdAt: 1 })
    .limit(batchSize)
    .lean()

  for (const application of candidates) {
    if (decisionClockStart(application) > cutoff) continue
    try {
      result[await decideApplication(application, { hours, app })] += 1
    } catch (error) {
      // 409 means an ITDA admin acted in the meantime; anything else is logged and retried next run.
      if (error.status !== 409) {
        result.failed += 1
        logger.error('ITDA auto-decision failed.', {
          applicationId: String(application._id),
          message: error.message,
        })
      }
    }
  }

  if (
    result.forwarded ||
    result.more_info_needed ||
    result.skipped_no_itda_admin ||
    result.failed
  ) {
    logger.info('ITDA auto-decision job completed.', result)
  }
  return result
}

export function startItdaAutoDecisionJobs(app) {
  if (scheduledTask || !(config.itdaAutoDecisionHours > 0)) return scheduledTask
  scheduledTask = cron.schedule('*/5 * * * *', () => {
    runItdaAutoDecisions({ app }).catch((error) => {
      logger.error('ITDA auto-decision job failed.', { message: error.message, stack: error.stack })
    })
  })
  return scheduledTask
}

export function stopItdaAutoDecisionJobs() {
  scheduledTask?.stop()
  scheduledTask = undefined
}
