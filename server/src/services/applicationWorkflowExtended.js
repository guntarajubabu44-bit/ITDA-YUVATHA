import Application from '../models/Application.js'
import AuditLog from '../models/AuditLog.js'
import { sendNotificationToUser } from './notificationService.js'
import { sessionOptions, withOptionalTransaction } from './transactions.js'
import { createEventBuffer, queueApplicationStatusChanged } from '../realtime/index.js'
import { emitApplicationChanged } from './applicationWorkflow.js'
import {
  assertValidExtendedTransition,
  extendedApplicationTransitions,
  isValidExtendedTransition,
  newApplicationTransitions,
} from '@yuvatha/shared/application'

// The workflow extension. transitionApplication() in applicationWorkflow.js is unchanged and
// still enforces the original transition map for every existing route; the new routes call
// transitionApplicationExtended(), which allows the original transitions plus the new ones and
// keeps the same guarantees: the status only changes from the status that was read (a lost race
// is HTTP 409), every change appends statusHistory, writes an AuditLog entry and notifies the
// student.

export {
  assertValidExtendedTransition,
  extendedApplicationTransitions,
  isValidExtendedTransition,
  newApplicationTransitions,
}

export const extendedNotificationCopy = {
  draft: ['Application saved as draft', 'Your application has been saved as a draft.'],
  submitted: ['Application submitted', 'Your application has been submitted.'],
  under_itda_review: [
    'Application under ITDA review',
    'Your application is being reviewed by the ITDA.',
  ],
  itda_verified: [
    'Application forwarded for State review',
    'The ITDA verified your application and forwarded it for State review.',
  ],
  itda_rejected: ['Application rejected by ITDA', 'The ITDA rejected your application.'],
  state_approved: ['Application approved', 'Your application was approved by the State Admin.'],
  state_rejected: ['Application rejected', 'Your application was rejected by the State Admin.'],
  more_info_needed: [
    'More information needed',
    'The ITDA requested more information for your application.',
  ],
  withdrawn: ['Application withdrawn', 'You withdrew your application.'],
  returned_to_itda: [
    'Application returned to the ITDA',
    'The State returned your application to the ITDA for another check.',
  ],
  appealed: ['Appeal received', 'Your appeal was received and will be reviewed by the State.'],
  sanctioned: ['Benefit sanctioned', 'The benefit for your application has been sanctioned.'],
  payment_initiated: ['Payment initiated', 'Payment for your application has been initiated.'],
  paid: ['Payment completed', 'The payment for your application has been completed.'],
  payment_failed: [
    'Payment could not be completed',
    'The payment for your application failed. The State will try again.',
  ],
}

function conflict(message) {
  const error = new Error(message)
  error.status = 409
  return error
}

export async function transitionApplicationExtended({
  application,
  toStatus,
  actor,
  request,
  remark = '',
  action,
  filter = {},
  set = {},
  auditAfter = {},
  notification,
}) {
  const fromStatus = application.status
  assertValidExtendedTransition(fromStatus, toStatus)

  const at = new Date()
  const update = {
    $set: { ...set, status: toStatus },
    $push: {
      statusHistory: { status: toStatus, by: actor._id, at, remark },
      ...(remark ? { remarks: { by: actor._id, at, remark } } : {}),
    },
  }
  const audit = {
    actorId: actor._id,
    role: actor.role,
    action: action || `application.status.${toStatus}`,
    entity: 'Application',
    entityId: String(application._id),
    before: { status: fromStatus },
    after: { status: toStatus, remark, ...auditAfter },
    ip: request?.ip || '',
    userAgent: request?.get?.('user-agent') || '',
  }

  const updated = await withOptionalTransaction(async (session) => {
    const result = await Application.findOneAndUpdate(
      { _id: application._id, status: fromStatus, ...filter },
      update,
      sessionOptions(session, { new: true, runValidators: true }),
    )
    if (result) {
      if (session) await AuditLog.create([audit], { session })
      else await AuditLog.create(audit)
    }
    return result
  })
  // Same message as the original workflow: someone else changed it after it was read.
  if (!updated) throw conflict('The application has already been updated.')

  const events = createEventBuffer()
  await queueApplicationStatusChanged(events, updated, { fromStatus, source: request })
  events.flush(request)

  const [title, defaultMessage] = notification || extendedNotificationCopy[toStatus]
  await sendNotificationToUser({
    userId: updated.studentId,
    title,
    message: remark ? `${defaultMessage} ${remark}` : defaultMessage,
    type: 'application_status',
    target: { applicationId: String(updated._id), status: toStatus },
    createdBy: actor._id,
    app: request?.app,
  })
  emitApplicationChanged(request, updated)
  return { application: updated, transitioned: true }
}

// --------------------------------------------------------------------- Rules for new actions

export const withdrawableStatuses = [
  'draft',
  'submitted',
  'more_info_needed',
  'under_itda_review',
  'itda_verified',
  'returned_to_itda',
]

export function assertCanWithdraw(application) {
  if (!withdrawableStatuses.includes(application.status)) {
    throw conflict('This application already has a decision and can no longer be withdrawn.')
  }
}

export const appealableStatuses = ['itda_rejected', 'state_rejected']

// A rejection can be appealed once, within the appeal window counted from the rejection.
export function assertCanAppeal(application, { windowDays, now = new Date() }) {
  if (!appealableStatuses.includes(application.status)) {
    throw conflict('Only a rejected application can be appealed.')
  }
  if (
    application.appeal?.filedAt ||
    application.statusHistory?.some((entry) => entry.status === 'appealed')
  ) {
    throw conflict('This application has already been appealed once.')
  }
  const rejectedAt = [...(application.statusHistory || [])]
    .reverse()
    .find((entry) => entry.status === application.status)?.at
  const since = new Date(rejectedAt || application.updatedAt || now)
  if (now.getTime() - since.getTime() > windowDays * 86_400_000) {
    throw conflict(`Appeals must be filed within ${windowDays} days of the rejection.`)
  }
}

export const paymentActions = {
  initiate: { from: ['sanctioned', 'payment_failed'], to: 'payment_initiated' },
  paid: { from: ['payment_initiated'], to: 'paid' },
  failed: { from: ['payment_initiated'], to: 'payment_failed' },
}
