import Application from '../models/Application.js'
import AuditLog from '../models/AuditLog.js'
import { sendNotificationToUser } from './notificationService.js'
import { sessionOptions, withOptionalTransaction } from './transactions.js'
import {
  createEventBuffer,
  queueApplicationCreated,
  queueApplicationStatusChanged,
} from '../realtime/index.js'
import {
  applicationTransitions,
  assertValidApplicationTransition,
  isValidApplicationTransition,
} from '@yuvatha/shared/application'

const notificationCopy = {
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
}

export { applicationTransitions, assertValidApplicationTransition, isValidApplicationTransition }

export function assertCanOverrideStateDecision(role, fromStatus, toStatus) {
  if (role !== 'super_admin') {
    const error = new Error('Only a Super Admin can override a State decision.')
    error.status = 403
    throw error
  }
  if (
    !['state_approved', 'state_rejected'].includes(fromStatus) ||
    !['state_approved', 'state_rejected'].includes(toStatus) ||
    fromStatus === toStatus
  ) {
    const error = new Error(
      'Choose a different State decision for an application with a final decision.',
    )
    error.status = 409
    throw error
  }
}

function auditValues(request, actor, application, fromStatus, toStatus, remark) {
  return {
    actorId: actor._id,
    role: actor.role,
    action: `application.status.${toStatus}`,
    entity: 'Application',
    entityId: String(application._id),
    before: { status: fromStatus },
    after: { status: toStatus, remark },
    ip: request?.ip || '',
    userAgent: request?.get?.('user-agent') || '',
  }
}

// Deprecated: the 'application:changed' event for older admin clients.
export function emitApplicationChanged(request, application) {
  const io = request?.app?.get?.('io')
  if (!io || !application) return

  const itdaIds = [
    application.itdaId?._id || application.itdaId,
    request?.adminScope?.itdaId,
    request?.adminScope?.itdaCode,
  ]
    .filter(Boolean)
    .map(String)
  const payload = {
    applicationId: String(application._id),
    applicationNo: application.applicationNo,
    status: application.status,
    updatedAt: application.updatedAt || null,
  }
  for (const itdaId of new Set(itdaIds)) {
    io.to(`itda:${itdaId}`).emit('application:changed', payload)
  }
}

export async function transitionApplication({
  application,
  toStatus,
  actor,
  request,
  remark = '',
  action,
  filter = {},
  idempotent = false,
  notifyStudent = true,
}) {
  const fromStatus = application.status
  assertValidApplicationTransition(fromStatus, toStatus)

  const at = new Date()
  const update = {
    $set: { status: toStatus },
    $push: {
      statusHistory: { status: toStatus, by: actor._id, at, remark },
      ...(remark ? { remarks: { by: actor._id, at, remark } } : {}),
    },
  }
  const audit = auditValues(request, actor, application, fromStatus, toStatus, remark)
  if (action) audit.action = action
  // The status change and its audit entry commit together when transactions are enabled.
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

  if (!updated) {
    if (idempotent) {
      const current = await Application.findOne({ _id: application._id, ...filter })
      if (current?.status === toStatus) return { application: current, transitioned: false }
    }
    const error = new Error('The application has already been updated.')
    error.status = 409
    throw error
  }

  const events = createEventBuffer()
  await queueApplicationStatusChanged(events, updated, {
    fromStatus,
    automatic: String(action || '').startsWith('system.'),
    source: request,
    includeStudent: notifyStudent,
  })
  // State decisions stay in admin rooms until the ITDA releases the result to the student.
  events.flush(request)

  if (notifyStudent) {
    const [title, defaultMessage] = notificationCopy[toStatus]
    await sendNotificationToUser({
      userId: updated.studentId,
      title,
      message: remark ? `${defaultMessage} ${remark}` : defaultMessage,
      type: 'application_status',
      target: { applicationId: String(updated._id), status: toStatus },
      createdBy: actor._id,
      app: request?.app,
    })
  }
  emitApplicationChanged(request, updated)

  return { application: updated, transitioned: true }
}

export async function overrideStateDecision({
  application,
  toStatus,
  actor,
  request,
  remark,
  filter = {},
}) {
  assertCanOverrideStateDecision(actor.role, application.status, toStatus)
  const fromStatus = application.status
  const at = new Date()
  const audit = auditValues(request, actor, application, fromStatus, toStatus, remark)
  audit.action = 'super_admin.application.decision_override'
  const updated = await withOptionalTransaction(async (session) => {
    const result = await Application.findOneAndUpdate(
      { _id: application._id, status: fromStatus, ...filter },
      {
        $set: { status: toStatus },
        $push: {
          statusHistory: { status: toStatus, by: actor._id, at, remark },
          remarks: { by: actor._id, at, remark },
        },
      },
      sessionOptions(session, { new: true, runValidators: true }),
    )
    if (result) {
      if (session) await AuditLog.create([audit], { session })
      else await AuditLog.create(audit)
    }
    return result
  })

  if (!updated) {
    const error = new Error('The application has already been updated.')
    error.status = 409
    throw error
  }

  const events = createEventBuffer()
  await queueApplicationStatusChanged(events, updated, {
    fromStatus,
    source: request,
    includeStudent: false,
  })
  events.flush(request)
  emitApplicationChanged(request, updated)
  return updated
}

export async function recordApplicationSubmission({ application, actor, request }) {
  if (application.status !== 'submitted') {
    const error = new Error('A new application must start in submitted status.')
    error.status = 409
    throw error
  }

  await AuditLog.create({
    actorId: actor._id,
    role: actor.role,
    action: 'student.application.submit',
    entity: 'Application',
    entityId: String(application._id),
    before: null,
    after: { status: application.status, applicationNo: application.applicationNo },
    ip: request?.ip || '',
    userAgent: request?.get?.('user-agent') || '',
  })
  await sendNotificationToUser({
    userId: application.studentId,
    title: 'Application submitted',
    message: `Your application ${application.applicationNo} has been submitted.`,
    type: 'application_status',
    target: { applicationId: String(application._id), status: application.status },
    createdBy: actor._id,
    app: request?.app,
  })
  const events = createEventBuffer()
  queueApplicationCreated(events, application)
  events.flush(request)
  emitApplicationChanged(request, application)
}
