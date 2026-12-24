import { Router } from 'express'
import mongoose from 'mongoose'
import { config } from '../config/env.js'
import Application from '../models/Application.js'
import Grievance, { grievanceStatuses } from '../models/Grievance.js'
import { authenticateStudent, authorizeRoles } from '../middleware/authenticate.js'
import {
  assertCanAppeal,
  assertCanWithdraw,
  paymentActions,
  transitionApplicationExtended,
} from '../services/applicationWorkflowExtended.js'
import {
  assertStudentMayEscalate,
  closeGrievance,
  createGrievance,
  escalateGrievance,
  publicGrievance,
  respondToGrievance,
} from '../services/grievances.js'

// Routes added by the workflow extension (docs/audit/04-workflow-extension.md). None of them
// replaces an existing route, and while WORKFLOW_EXTENSIONS_ENABLED is not "true" every one of
// them answers 404 exactly as an unknown route would.

function httpError(status, message) {
  const error = new Error(message)
  error.status = status
  return error
}

function validId(value, label) {
  if (!mongoose.isValidObjectId(value)) throw httpError(400, `Choose a valid ${label}.`)
  return new mongoose.Types.ObjectId(value)
}

function text(value, label, max, { required }) {
  if (value === undefined || value === null || value === '') {
    if (required) throw httpError(400, `${label} is required.`)
    return ''
  }
  if (typeof value !== 'string' || value.trim().length > max || (required && !value.trim())) {
    throw httpError(400, `${label} must be text of at most ${max} characters.`)
  }
  return value.trim()
}

function amountFrom(value, label, { required }) {
  if (value === undefined || value === null || value === '') {
    if (required) throw httpError(400, `${label} is required.`)
    return undefined
  }
  const amount = Number(value)
  if (!Number.isFinite(amount) || amount <= 0 || amount > 100_000_000) {
    throw httpError(400, `${label} must be a positive amount in rupees.`)
  }
  return Math.round(amount * 100) / 100
}

function requireObjectBody(request) {
  if (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)) {
    throw httpError(400, 'Provide a JSON object in the request body.')
  }
}

export function workflowExtensionGate(_request, response, next) {
  if (!config.workflowExtensionsEnabled) return response.status(404).json({ message: 'Not found.' })
  return next()
}

const applicationFields =
  'applicationNo studentId schemeId itdaId districtId status statusHistory updatedAt appeal payment sanction'

function applicationSummary(application) {
  return {
    id: String(application._id),
    applicationNo: application.applicationNo,
    status: application.status,
    ...(application.withdrawal ? { withdrawal: application.withdrawal } : {}),
    ...(application.appeal ? { appeal: application.appeal } : {}),
    ...(application.sanction ? { sanction: application.sanction } : {}),
    ...(application.payment ? { payment: application.payment } : {}),
  }
}

function listQuery(query) {
  const filter = {}
  if (query.status) {
    if (!grievanceStatuses.includes(query.status))
      throw httpError(400, 'Choose a valid grievance status.')
    filter.status = query.status
  }
  if (query.overdue === 'true') {
    filter.status = filter.status || { $in: ['open', 'in_progress', 'escalated'] }
    filter.slaDueAt = { $lt: new Date() }
  }
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1)
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 20))
  return { filter, page, limit, skip: (page - 1) * limit }
}

async function listGrievances(filter, query) {
  const { filter: extra, page, limit, skip } = listQuery(query)
  const where = { ...filter, ...extra }
  const [items, total] = await Promise.all([
    Grievance.find(where)
      .populate('applicationId', 'applicationNo')
      .sort({ slaDueAt: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Grievance.countDocuments(where),
  ])
  return { grievances: items.map((item) => publicGrievance(item)), page, limit, total }
}

// ------------------------------------------------------------------------------- Student

export const studentWorkflowRoutes = Router()
const studentOnly = [workflowExtensionGate, authenticateStudent, authorizeRoles('student', 'youth')]

studentWorkflowRoutes.post(
  '/student/applications/:id/withdraw',
  ...studentOnly,
  async (request, response) => {
    requireObjectBody(request)
    const id = validId(request.params.id, 'application')
    const reason = text(request.body.reason, 'Reason', 1000, { required: false })
    const filter = { studentId: request.user._id }
    const current = await Application.findOne({ _id: id, ...filter }).select(applicationFields)
    if (!current) throw httpError(404, 'Application not found.')
    assertCanWithdraw(current)
    const { application } = await transitionApplicationExtended({
      application: current,
      toStatus: 'withdrawn',
      actor: request.user,
      request,
      remark: reason,
      action: 'student.application.withdraw',
      filter,
      set: { withdrawal: { at: new Date(), reason } },
    })
    return response.json({ application: applicationSummary(application) })
  },
)

studentWorkflowRoutes.post(
  '/student/applications/:id/appeal',
  ...studentOnly,
  async (request, response) => {
    requireObjectBody(request)
    const id = validId(request.params.id, 'application')
    const reason = text(request.body.reason, 'Reason for the appeal', 3000, { required: true })
    const filter = { studentId: request.user._id }
    const current = await Application.findOne({ _id: id, ...filter }).select(applicationFields)
    if (!current) throw httpError(404, 'Application not found.')
    assertCanAppeal(current, { windowDays: config.appealWindowDays })
    const { application } = await transitionApplicationExtended({
      application: current,
      toStatus: 'appealed',
      actor: request.user,
      request,
      remark: reason,
      action: 'student.application.appeal',
      // Never a second appeal, even if two are filed at the same moment.
      filter: { ...filter, 'appeal.filedAt': { $exists: false } },
      set: { appeal: { filedAt: new Date(), fromStatus: current.status, reason } },
      auditAfter: { appealedFrom: current.status },
    })
    return response.status(201).json({ application: applicationSummary(application) })
  },
)

studentWorkflowRoutes.post('/student/grievances', ...studentOnly, async (request, response) => {
  requireObjectBody(request)
  const grievance = await createGrievance({ student: request.user, body: request.body, request })
  return response.status(201).json({ grievance: publicGrievance(grievance) })
})

studentWorkflowRoutes.get('/student/grievances', ...studentOnly, async (request, response) =>
  response.json(await listGrievances({ studentId: request.user._id }, request.query)),
)

async function studentGrievance(request) {
  const grievance = await Grievance.findOne({
    _id: validId(request.params.id, 'grievance'),
    studentId: request.user._id,
  })
  if (!grievance) throw httpError(404, 'Grievance not found.')
  return grievance
}

studentWorkflowRoutes.get('/student/grievances/:id', ...studentOnly, async (request, response) => {
  const grievance = await studentGrievance(request)
  await grievance.populate('applicationId', 'applicationNo')
  return response.json({ grievance: publicGrievance(grievance) })
})

studentWorkflowRoutes.post(
  '/student/grievances/:id/escalate',
  ...studentOnly,
  async (request, response) => {
    const grievance = await studentGrievance(request)
    assertStudentMayEscalate(grievance)
    const updated = await escalateGrievance({
      grievance,
      reason: 'student_request',
      actor: request.user,
      request,
    })
    return response.json({ grievance: publicGrievance(updated) })
  },
)

studentWorkflowRoutes.post(
  '/student/grievances/:id/close',
  ...studentOnly,
  async (request, response) => {
    const grievance = await studentGrievance(request)
    const updated = await closeGrievance({ grievance, student: request.user, request })
    return response.json({ grievance: publicGrievance(updated) })
  },
)

// --------------------------------------------------------------------------------- State

// Mounted inside routes/state.js, after its own guards, with that file's stateContext().
export function stateWorkflowRoutes(stateContext) {
  const router = Router()
  router.use(
    [
      '/applications/:id/return',
      '/applications/:id/sanction',
      '/applications/:id/payment',
      '/applications/:id/appeal-decision',
      '/grievances',
    ],
    workflowExtensionGate,
  )

  async function load(request, context) {
    const current = await Application.findOne({
      _id: validId(request.params.id, 'application'),
      districtId: { $in: context.districtIds },
    }).select(applicationFields)
    if (!current) throw httpError(404, 'Application not found.')
    return current
  }

  router.patch('/applications/:id/return', async (request, response) => {
    const context = await stateContext(request)
    const remark = text(request.body.remark, 'A remark for the ITDA', 1000, { required: true })
    const current = await load(request, context)
    if (!['itda_verified', 'appealed'].includes(current.status)) {
      throw httpError(
        409,
        'Only an application awaiting a State decision or an appeal can be returned to the ITDA.',
      )
    }
    const { application } = await transitionApplicationExtended({
      application: current,
      toStatus: 'returned_to_itda',
      actor: request.user,
      request,
      remark,
      action: 'state.application.return',
      filter: { districtId: { $in: context.districtIds } },
      set:
        current.status === 'appealed'
          ? { 'appeal.decidedAt': new Date(), 'appeal.outcome': 'returned_to_itda' }
          : {},
    })
    return response.json({ application: applicationSummary(application) })
  })

  router.patch('/applications/:id/appeal-decision', async (request, response) => {
    const context = await stateContext(request)
    const decision = request.body.decision
    if (!['uphold', 'dismiss'].includes(decision)) {
      throw httpError(400, 'Decision must be uphold (approve the application) or dismiss.')
    }
    const remark = text(request.body.remark, 'Remark', 1000, { required: decision === 'dismiss' })
    const current = await load(request, context)
    if (current.status !== 'appealed')
      throw httpError(409, 'This application has no appeal waiting for a decision.')
    const { application } = await transitionApplicationExtended({
      application: current,
      toStatus: decision === 'uphold' ? 'state_approved' : 'state_rejected',
      actor: request.user,
      request,
      remark,
      action: `state.application.appeal.${decision}`,
      filter: { districtId: { $in: context.districtIds } },
      set: {
        'appeal.decidedAt': new Date(),
        'appeal.outcome': decision === 'uphold' ? 'upheld' : 'dismissed',
      },
      notification:
        decision === 'uphold'
          ? ['Appeal upheld', 'Your appeal was upheld and the application is approved.']
          : ['Appeal dismissed', 'Your appeal was reviewed and the rejection stands.'],
    })
    return response.json({ application: applicationSummary(application) })
  })

  router.patch('/applications/:id/sanction', async (request, response) => {
    const context = await stateContext(request)
    const amount = amountFrom(request.body.amount, 'Sanctioned amount', { required: true })
    const orderNo = text(request.body.orderNo, 'Sanction order number', 80, { required: false })
    const remark = text(request.body.remark, 'Remark', 1000, { required: false })
    const current = await load(request, context)
    if (current.status !== 'state_approved')
      throw httpError(409, 'Only an approved application can be sanctioned.')
    const { application } = await transitionApplicationExtended({
      application: current,
      toStatus: 'sanctioned',
      actor: request.user,
      request,
      remark,
      action: 'state.application.sanction',
      filter: { districtId: { $in: context.districtIds } },
      set: {
        sanction: { amount, orderNo, sanctionedAt: new Date(), sanctionedBy: request.user._id },
      },
      auditAfter: { amount, orderNo },
    })
    return response.json({ application: applicationSummary(application) })
  })

  router.patch('/applications/:id/payment', async (request, response) => {
    const context = await stateContext(request)
    const action = request.body.status
    const rule = paymentActions[action]
    if (!rule) throw httpError(400, 'Status must be initiate, paid or failed.')
    const reference = text(request.body.reference, 'Payment reference', 120, {
      required: action !== 'initiate',
    })
    const failureReason = text(request.body.reason, 'Failure reason', 1000, {
      required: action === 'failed',
    })
    const current = await load(request, context)
    if (!rule.from.includes(current.status)) {
      throw httpError(
        409,
        `Payment cannot be marked ${action} while the application is ${current.status.replaceAll('_', ' ')}.`,
      )
    }
    const now = new Date()
    const set =
      action === 'initiate'
        ? {
            'payment.status': 'initiated',
            'payment.initiatedAt': now,
            'payment.amount': current.sanction?.amount,
            'payment.attempts': (current.payment?.attempts || 0) + 1,
            ...(reference ? { 'payment.reference': reference } : {}),
          }
        : action === 'paid'
          ? { 'payment.status': 'paid', 'payment.paidAt': now, 'payment.reference': reference }
          : {
              'payment.status': 'failed',
              'payment.failedAt': now,
              'payment.reference': reference,
              'payment.failureReason': failureReason,
            }
    const { application } = await transitionApplicationExtended({
      application: current,
      toStatus: rule.to,
      actor: request.user,
      request,
      remark: failureReason,
      action: `state.application.payment.${action}`,
      filter: { districtId: { $in: context.districtIds } },
      set,
      auditAfter: { reference },
    })
    return response.json({ application: applicationSummary(application) })
  })

  // Grievances of this State: those escalated to it, and (read-only) those still with its ITDAs.
  router.get('/grievances', async (request, response) => {
    const context = await stateContext(request)
    const scope =
      request.query.level === 'itda'
        ? { level: 'itda', itdaId: { $in: context.itdaIds } }
        : {
            level: 'state',
            $or: [{ stateId: context.state._id }, { itdaId: { $in: context.itdaIds } }],
          }
    return response.json(await listGrievances(scope, request.query))
  })

  router.patch('/grievances/:id', async (request, response) => {
    const context = await stateContext(request)
    const grievance = await Grievance.findOne({
      _id: validId(request.params.id, 'grievance'),
      level: 'state',
      $or: [{ stateId: context.state._id }, { itdaId: { $in: context.itdaIds } }],
    })
    if (!grievance) throw httpError(404, 'Grievance not found.')
    const updated = await respondToGrievance({
      grievance,
      actor: request.user,
      body: request.body,
      request,
    })
    return response.json({ grievance: publicGrievance(updated) })
  })

  return router
}

// ---------------------------------------------------------------------------------- ITDA

// Mounted inside routes/itda.js with that file's itdaContext().
export function itdaWorkflowRoutes(itdaContext) {
  const router = Router()
  router.use(['/applications/:id/reopen', '/grievances'], workflowExtensionGate)

  // A returned application goes back into ITDA review; the ITDA then uses the existing
  // forward route, which is unchanged.
  router.patch('/applications/:id/reopen', async (request, response) => {
    const context = await itdaContext(request)
    const remark = text(request.body.remark, 'Remark', 1000, { required: false })
    const current = await Application.findOne({
      _id: validId(request.params.id, 'application'),
      itdaId: context.id,
    }).select(applicationFields)
    if (!current) throw httpError(404, 'Application not found.')
    if (current.status !== 'returned_to_itda') {
      throw httpError(409, 'Only an application returned by the State can be reopened.')
    }
    const { application } = await transitionApplicationExtended({
      application: current,
      toStatus: 'under_itda_review',
      actor: request.user,
      request,
      remark,
      action: 'itda.application.reopen',
      filter: { itdaId: context.id },
    })
    return response.json({ application: applicationSummary(application) })
  })

  router.get('/grievances', async (request, response) => {
    const context = await itdaContext(request)
    return response.json(await listGrievances({ itdaId: context.id, level: 'itda' }, request.query))
  })

  router.patch('/grievances/:id', async (request, response) => {
    const context = await itdaContext(request)
    const grievance = await Grievance.findOne({
      _id: validId(request.params.id, 'grievance'),
      itdaId: context.id,
      level: 'itda',
    })
    if (!grievance) throw httpError(404, 'Grievance not found.')
    const updated = await respondToGrievance({
      grievance,
      actor: request.user,
      body: request.body,
      request,
    })
    return response.json({ grievance: publicGrievance(updated) })
  })

  return router
}

// --------------------------------------------------------------------------------- Super

export const superWorkflowRoutes = Router()
superWorkflowRoutes.use('/grievances', workflowExtensionGate)

superWorkflowRoutes.get('/grievances', async (request, response) => {
  const scope = request.query.level ? { level: request.query.level } : { level: 'super' }
  if (!['itda', 'state', 'super'].includes(scope.level))
    throw httpError(400, 'Choose a valid level.')
  return response.json(await listGrievances(scope, request.query))
})

superWorkflowRoutes.patch('/grievances/:id', async (request, response) => {
  requireObjectBody(request)
  const grievance = await Grievance.findOne({
    _id: validId(request.params.id, 'grievance'),
    level: 'super',
  })
  if (!grievance) throw httpError(404, 'Grievance not found.')
  const updated = await respondToGrievance({
    grievance,
    actor: request.user,
    body: request.body,
    request,
  })
  return response.json({ grievance: publicGrievance(updated) })
})
