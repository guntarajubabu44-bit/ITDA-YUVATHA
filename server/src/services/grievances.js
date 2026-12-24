import cron from 'node-cron'
import mongoose from 'mongoose'
import { config } from '../config/env.js'
import Application from '../models/Application.js'
import AuditLog from '../models/AuditLog.js'
import Grievance, { grievanceCategories, grievanceLevels } from '../models/Grievance.js'
import Itda from '../models/Itda.js'
import User from '../models/User.js'
import { logger } from '../utils/logger.js'
import { notifyUsers, sendNotificationToUser } from './notificationService.js'

const dayMs = 86_400_000
const nextLevel = { itda: 'state', state: 'super', super: null }
export const openGrievanceStatuses = ['open', 'in_progress', 'escalated']

function httpError(status, message) {
  const error = new Error(message)
  error.status = status
  return error
}

function text(value, label, max, { required = true } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) throw httpError(400, `${label} is required.`)
    return ''
  }
  if (typeof value !== 'string' || value.trim().length > max || (required && !value.trim())) {
    throw httpError(400, `${label} must be text of at most ${max} characters.`)
  }
  return value.trim()
}

export function slaDueAt(level, from = new Date(), slaDays = config.grievanceSlaDays) {
  return new Date(from.getTime() + slaDays[level] * dayMs)
}

export function isOverdue(grievance, now = new Date()) {
  return (
    openGrievanceStatuses.includes(grievance.status) &&
    new Date(grievance.slaDueAt).getTime() < now.getTime()
  )
}

export function publicGrievance(grievance, now = new Date()) {
  return {
    id: String(grievance._id),
    grievanceNo: grievance.grievanceNo,
    applicationId: grievance.applicationId
      ? String(grievance.applicationId._id || grievance.applicationId)
      : null,
    applicationNo: grievance.applicationId?.applicationNo || null,
    category: grievance.category,
    subject: grievance.subject,
    description: grievance.description,
    status: grievance.status,
    level: grievance.level,
    slaDueAt: grievance.slaDueAt,
    overdue: isOverdue(grievance, now),
    responses: (grievance.responses || []).map((entry) => ({
      role: entry.role,
      at: entry.at,
      message: entry.message,
    })),
    escalations: (grievance.escalations || []).map((entry) => ({
      fromLevel: entry.fromLevel,
      toLevel: entry.toLevel,
      at: entry.at,
      reason: entry.reason,
    })),
    resolution: grievance.resolution || '',
    resolvedAt: grievance.resolvedAt,
    createdAt: grievance.createdAt,
    updatedAt: grievance.updatedAt,
  }
}

async function audit(request, actor, action, grievance, before, after) {
  await AuditLog.create({
    actorId: actor._id,
    role: actor.role,
    action,
    entity: 'Grievance',
    entityId: String(grievance._id),
    before,
    after,
    ip: request?.ip || '',
    userAgent: request?.get?.('user-agent') || '',
  })
}

async function notifyStudent(grievance, title, message, createdBy, app) {
  await sendNotificationToUser({
    userId: grievance.studentId,
    title,
    message,
    type: 'grievance',
    target: { grievanceId: String(grievance._id), status: grievance.status },
    createdBy,
    app,
  })
}

// The administrators who own a level: the grievance's ITDA, its State, or every Super Admin.
async function levelAdmins(grievance) {
  const base = { isActive: true, status: { $ne: 'blocked' } }
  if (grievance.level === 'itda' && grievance.itdaId) {
    return User.find({ ...base, role: 'itda_admin', assignedItda: grievance.itdaId })
      .select('_id email mobile notificationPreferences')
      .lean()
  }
  if (grievance.level === 'state' && grievance.stateId) {
    return User.find({ ...base, role: 'state_admin', assignedState: grievance.stateId })
      .select('_id email mobile notificationPreferences')
      .lean()
  }
  if (grievance.level === 'super') {
    return User.find({ ...base, role: 'super_admin' })
      .select('_id email mobile notificationPreferences')
      .lean()
  }
  return []
}

async function notifyLevel(grievance, createdBy, app) {
  const users = await levelAdmins(grievance)
  if (!users.length) return
  await notifyUsers({
    users,
    title: `Grievance ${grievance.grievanceNo} needs attention`,
    message: `${grievance.subject} — due by ${new Date(grievance.slaDueAt).toLocaleDateString('en-IN')}.`,
    type: 'grievance',
    target: { grievanceId: String(grievance._id), level: grievance.level },
    createdBy,
    app,
  })
}

export async function createGrievance({ student, body, request }) {
  const category = body.category
  if (!grievanceCategories.includes(category)) {
    throw httpError(400, `Category must be one of ${grievanceCategories.join(', ')}.`)
  }
  const subject = text(body.subject, 'Subject', 160)
  const description = text(body.description, 'Description', 3000)
  let application = null
  if (
    body.applicationId !== undefined &&
    body.applicationId !== null &&
    body.applicationId !== ''
  ) {
    if (!mongoose.isValidObjectId(body.applicationId))
      throw httpError(400, 'Choose a valid application.')
    application = await Application.findOne({ _id: body.applicationId, studentId: student._id })
      .select('_id itdaId')
      .lean()
    if (!application) throw httpError(404, 'Application not found.')
  }
  const itdaId = application?.itdaId || student.assignedItda || null
  const itda = itdaId ? await Itda.findById(itdaId).select('_id stateId').lean() : null
  // Without an ITDA to own it, the grievance starts with the State.
  const level = itda ? 'itda' : 'state'
  const now = new Date()
  const grievance = await Grievance.create({
    studentId: student._id,
    applicationId: application?._id || null,
    itdaId: itda?._id || null,
    stateId: itda?.stateId || student.assignedState || null,
    category,
    subject,
    description,
    level,
    slaDueAt: slaDueAt(level, now),
  })
  await audit(request, student, 'student.grievance.create', grievance, null, {
    status: grievance.status,
    level,
    slaDueAt: grievance.slaDueAt,
  })
  await notifyStudent(
    grievance,
    'Grievance registered',
    `Your grievance ${grievance.grievanceNo} was registered. A response is due by ${grievance.slaDueAt.toLocaleDateString('en-IN')}.`,
    student._id,
    request?.app,
  )
  await notifyLevel(grievance, student._id, request?.app)
  return grievance
}

// Moves an open grievance up one level with a fresh SLA. Conditional on the level and status
// that were read, so two escalations racing each other cannot both apply (HTTP 409).
export async function escalateGrievance({ grievance, reason, actor, request, now = new Date() }) {
  const toLevel = nextLevel[grievance.level]
  if (!toLevel) throw httpError(409, 'This grievance is already with the Super Admin.')
  if (!openGrievanceStatuses.includes(grievance.status)) {
    throw httpError(409, 'Only an open grievance can be escalated.')
  }
  const updated = await Grievance.findOneAndUpdate(
    { _id: grievance._id, level: grievance.level, status: grievance.status },
    {
      $set: { level: toLevel, status: 'escalated', slaDueAt: slaDueAt(toLevel, now) },
      $push: {
        escalations: {
          fromLevel: grievance.level,
          toLevel,
          at: now,
          reason,
          by: actor?._id || null,
        },
      },
    },
    { new: true, runValidators: true },
  )
  if (!updated) throw httpError(409, 'The grievance has already been updated.')
  // An automatic escalation has no administrator behind it; it is recorded against the
  // student who raised the grievance, with a system.* action.
  const auditActor = actor || { _id: updated.studentId, role: 'student' }
  await audit(
    request,
    auditActor,
    reason === 'sla_breached' ? 'system.grievance.escalate' : 'student.grievance.escalate',
    updated,
    { level: grievance.level, status: grievance.status },
    { level: toLevel, status: 'escalated', slaDueAt: updated.slaDueAt, reason },
  )
  await notifyStudent(
    updated,
    'Grievance escalated',
    `Your grievance ${updated.grievanceNo} was escalated to the ${toLevel === 'super' ? 'Super Admin' : 'State'}.`,
    auditActor._id,
    request?.app,
  )
  await notifyLevel(updated, auditActor._id, request?.app)
  return updated
}

export function assertStudentMayEscalate(grievance, now = new Date()) {
  if (!isOverdue(grievance, now)) {
    throw httpError(409, 'A grievance can be escalated once its response is overdue.')
  }
}

const respondActions = {
  in_progress: { from: ['open', 'escalated'], label: 'is being worked on' },
  resolved: { from: ['open', 'in_progress', 'escalated'], label: 'was resolved' },
}

// An administrator at the grievance's current level replies, starts work on it or resolves it.
export async function respondToGrievance({ grievance, actor, body, request }) {
  const status = body.status || null
  if (status && !respondActions[status])
    throw httpError(400, 'Status must be in_progress or resolved.')
  const message = text(body.message, 'Message', 3000, {
    required: status === 'resolved' || !status,
  })
  if (!openGrievanceStatuses.includes(grievance.status)) {
    throw httpError(409, 'This grievance is already closed.')
  }
  if (status && !respondActions[status].from.includes(grievance.status)) {
    throw httpError(
      409,
      `A ${grievance.status.replaceAll('_', ' ')} grievance cannot move to ${status.replaceAll('_', ' ')}.`,
    )
  }
  const now = new Date()
  const set = {}
  if (status) set.status = status
  if (status === 'resolved') {
    set.resolvedAt = now
    set.resolution = message
  }
  const updated = await Grievance.findOneAndUpdate(
    { _id: grievance._id, status: grievance.status, level: grievance.level },
    {
      ...(Object.keys(set).length ? { $set: set } : {}),
      ...(message
        ? { $push: { responses: { by: actor._id, role: actor.role, at: now, message } } }
        : {}),
    },
    { new: true, runValidators: true },
  )
  if (!updated) throw httpError(409, 'The grievance has already been updated.')
  await audit(
    request,
    actor,
    `${actor.role.replace('_admin', '')}.grievance.${status || 'respond'}`,
    updated,
    { status: grievance.status },
    { status: updated.status, message },
  )
  await notifyStudent(
    updated,
    status ? `Grievance ${respondActions[status].label}` : 'New reply to your grievance',
    message || `Your grievance ${updated.grievanceNo} ${respondActions[status].label}.`,
    actor._id,
    request?.app,
  )
  return updated
}

export async function closeGrievance({ grievance, student, request }) {
  if (grievance.status !== 'resolved')
    throw httpError(409, 'Only a resolved grievance can be closed.')
  const updated = await Grievance.findOneAndUpdate(
    { _id: grievance._id, status: 'resolved' },
    { $set: { status: 'closed' } },
    { new: true },
  )
  if (!updated) throw httpError(409, 'The grievance has already been updated.')
  await audit(
    request,
    student,
    'student.grievance.close',
    updated,
    { status: 'resolved' },
    { status: 'closed' },
  )
  await notifyStudent(
    updated,
    'Grievance closed',
    `You closed grievance ${updated.grievanceNo}.`,
    student._id,
    request?.app,
  )
  return updated
}

// Escalates every grievance whose SLA has passed. Safe to run on several API instances at once:
// each escalation is conditional, so a grievance another instance moved is skipped.
export async function runGrievanceEscalations({ app, now = new Date(), limit = 200 } = {}) {
  const overdue = await Grievance.find({
    status: { $in: openGrievanceStatuses },
    level: { $in: grievanceLevels.filter((level) => nextLevel[level]) },
    slaDueAt: { $lt: now },
  })
    .sort({ slaDueAt: 1 })
    .limit(limit)
  const result = { escalated: 0, skipped: 0 }
  for (const grievance of overdue) {
    try {
      await escalateGrievance({
        grievance,
        reason: 'sla_breached',
        actor: null,
        request: { app },
        now,
      })
      result.escalated += 1
    } catch (error) {
      if (error.status !== 409) throw error
      result.skipped += 1
    }
  }
  return result
}

let scheduledTask
export function startGrievanceEscalationJobs(app) {
  if (scheduledTask || !config.workflowExtensionsEnabled) return scheduledTask
  scheduledTask = cron.schedule('*/15 * * * *', () => {
    runGrievanceEscalations({ app }).catch((error) => {
      logger.error('Grievance escalation job failed.', {
        message: error.message,
        stack: error.stack,
      })
    })
  })
  return scheduledTask
}

export function stopGrievanceEscalationJobs() {
  scheduledTask?.stop()
  scheduledTask = undefined
}
