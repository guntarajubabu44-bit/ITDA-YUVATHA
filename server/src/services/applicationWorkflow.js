import Application from '../models/Application.js'
import AuditLog from '../models/AuditLog.js'
import { sendNotificationToUser } from './notificationService.js'

export const applicationTransitions = Object.freeze({
  submitted: ['under_itda_review'],
  under_itda_review: ['itda_verified', 'itda_rejected', 'more_info_needed'],
  itda_verified: ['state_approved', 'state_rejected'],
  more_info_needed: ['submitted'],
})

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
}

export function isValidApplicationTransition(fromStatus, toStatus) {
  return applicationTransitions[fromStatus]?.includes(toStatus) || false
}

export function assertValidApplicationTransition(fromStatus, toStatus) {
  if (!isValidApplicationTransition(fromStatus, toStatus)) {
    const error = new Error(`Application status cannot change from ${fromStatus} to ${toStatus}.`)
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

export async function transitionApplication({
  application,
  toStatus,
  actor,
  request,
  remark = '',
  action,
  filter = {},
  idempotent = false,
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
  const updated = await Application.findOneAndUpdate(
    { _id: application._id, status: fromStatus, ...filter },
    update,
    { new: true, runValidators: true },
  )

  if (!updated) {
    if (idempotent) {
      const current = await Application.findOne({ _id: application._id, ...filter })
      if (current?.status === toStatus) return { application: current, transitioned: false }
    }
    const error = new Error('The application has already been updated.')
    error.status = 409
    throw error
  }

  const audit = auditValues(request, actor, application, fromStatus, toStatus, remark)
  if (action) audit.action = action
  await AuditLog.create(audit)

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

  return { application: updated, transitioned: true }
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
}
