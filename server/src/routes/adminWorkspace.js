import { Router } from 'express'
import multer from 'multer'
import mongoose from 'mongoose'
import Application from '../models/Application.js'
import AuditLog from '../models/AuditLog.js'
import District from '../models/District.js'
import Document from '../models/Document.js'
import Itda from '../models/Itda.js'
import Mandal from '../models/Mandal.js'
import Notification from '../models/Notification.js'
import OpportunityApplication from '../models/OpportunityApplication.js'
import Scheme from '../models/Scheme.js'
import Training from '../models/Training.js'
import User from '../models/User.js'
import { itdas as staticItdas } from '../data/itdas.js'
import { authorizeRoles } from '../middleware/authenticate.js'
import { config } from '../config/env.js'
import { transitionApplication } from '../services/applicationWorkflow.js'
import { decisionClockStart } from '../services/itdaAutoDecision.js'
import { removePrivateFile, savePrivateFile } from '../services/privateFiles.js'
import { logger } from '../utils/logger.js'
import { createNotifications, normalizeAdminTarget } from './admin.js'

// Administrator workspace routes the web client calls under /api/admin: opportunities
// (trainings, jobs, exams and events posted to youth), a role-aware applications queue,
// and the ITDA / mandal master lists. Every query is limited to the caller's scope
// (request.adminScope, set by scopeGuard in app.js).
const router = Router()
const administrators = [authorizeRoles('itda_admin', 'state_admin', 'super_admin')]
const superAdminOnly = [authorizeRoles('super_admin')]
const opportunityTypes = ['training', 'job', 'exam', 'skill', 'apprenticeship', 'job_fair']
const editableStatuses = ['draft', 'published', 'closed']
const maxAttachmentBytes = 5 * 1024 * 1024
const attachmentUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxAttachmentBytes, files: 1, fields: 30 },
})

function httpError(status, message) {
  const error = new Error(message)
  error.status = status
  return error
}

function validObjectId(value, label) {
  if (!mongoose.isValidObjectId(value)) throw httpError(400, `Provide a valid ${label} identifier.`)
  return value
}

function pageParams(query, defaultLimit = 20) {
  const page = Math.max(1, Number(query.page) || 1)
  const limit = Math.min(100, Math.max(1, Number(query.limit) || defaultLimit))
  return { page, limit, skip: (page - 1) * limit }
}

function text(value, label, maximum, { required = false } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) throw httpError(400, `${label} is required.`)
    return ''
  }
  if (typeof value !== 'string' || value.trim().length > maximum) {
    throw httpError(400, `${label} must be at most ${maximum} characters.`)
  }
  const trimmed = value.trim()
  if (required && !trimmed) throw httpError(400, `${label} is required.`)
  return trimmed
}

function optionalDate(value, label) {
  if (value === undefined || value === null || value === '') return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) throw httpError(400, `Provide a valid ${label}.`)
  return date
}

function parseJsonField(value, fallback, label) {
  if (value === undefined || value === null || value === '') return fallback
  if (typeof value !== 'string') return value
  try {
    return JSON.parse(value)
  } catch {
    throw httpError(400, `The ${label} field is not valid JSON.`)
  }
}

function audit(request, action, entity, entityId, before, after) {
  return AuditLog.create({
    actorId: request.user._id,
    role: request.user.role,
    action,
    entity,
    entityId: String(entityId),
    before,
    after,
    ip: request.ip || '',
    userAgent: request.get('user-agent') || '',
  })
}

function itdaName(code) {
  return staticItdas.find((itda) => itda.id === code || itda.slug === code)?.name || code || ''
}

// ------------------------------------------------------------------ Opportunities

function opportunityScope(request) {
  const { role } = request.user
  if (role === 'itda_admin') {
    const code = request.adminScope.itdaCode
    return { $or: [{ 'target.itdaCode': code }, { 'target.itdaCodes': code }] }
  }
  if (role === 'state_admin') {
    const codes = request.adminScope.itdaCodes || []
    return { $or: [{ 'target.itdaCode': { $in: codes } }, { 'target.itdaCodes': { $in: codes } }] }
  }
  return {}
}

function publicOpportunity(training) {
  const firstItda = training.target?.itdaCodes?.[0] || training.target?.itdaCode || null
  return {
    id: String(training._id),
    title: training.title,
    summary: training.description,
    description: training.description,
    type: training.type || 'training',
    status: training.status || 'published',
    itdaId: firstItda,
    itdaName: firstItda ? itdaName(firstItda) : '',
    targeting: training.target || {},
    startDate: training.startsAt || null,
    endDate: training.endDate || null,
    deadline: training.deadline || null,
    seats: training.seats ?? null,
    channels: training.channels?.length ? training.channels : ['dashboard'],
    scheduledAt: training.scheduledAt || null,
    publishedAt: training.publishedAt || null,
    estimatedRecipients: training.recipientCount ?? 0,
    createdAt: training.createdAt,
    isDemo: false,
  }
}

// The form sends `targeting` with UI names; the shared target builder expects these keys.
function targetFromForm(targeting = {}) {
  return {
    itdaIds: targeting.itdaIds || [],
    mandalIds: targeting.mandalIds || [],
    panchayatIds: targeting.panchayatIds || [],
    gramPanchayatIds: targeting.gramPanchayatIds || [],
    villageIds: targeting.villageIds || [],
    ageMin: targeting.ageMin,
    ageMax: targeting.ageMax,
    qualifications: targeting.qualifications || [],
    interests: targeting.interests || targeting.categories || [],
    gender: targeting.gender || '',
  }
}

async function publishOpportunity(app, training, createdBy) {
  const recipientCount = await createNotifications({
    app,
    target: training.target,
    title: training.title,
    message: training.description || training.title,
    createdBy,
    trainingId: training._id,
    type: training.type || 'training',
  })
  training.status = 'published'
  training.publishedAt = new Date()
  training.recipientCount = recipientCount
  await training.save()
  return training
}

async function findScopedOpportunity(request) {
  validObjectId(request.params.id, 'opportunity')
  const training = await Training.findOne({ _id: request.params.id, ...opportunityScope(request) })
  if (!training) throw httpError(404, 'Opportunity not found.')
  return training
}

router.get('/admin/opportunities', ...administrators, async (request, response) => {
  const { page, limit, skip } = pageParams(request.query)
  const filter = { ...opportunityScope(request) }
  if (request.query.type && request.query.type !== 'all') {
    if (!opportunityTypes.includes(request.query.type))
      throw httpError(400, 'Unknown opportunity type.')
    filter.type = request.query.type
  }
  const [items, total] = await Promise.all([
    Training.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Training.countDocuments(filter),
  ])
  return response.json({
    items: items.map(publicOpportunity),
    pagination: { page, pageSize: limit, total, totalPages: Math.ceil(total / limit) },
    isDemo: false,
  })
})

router.post(
  '/admin/opportunities',
  ...administrators,
  attachmentUpload.single('document'),
  async (request, response) => {
    const body = request.body || {}
    const title = text(body.title, 'Title', 160, { required: true })
    const description = text(body.description, 'Description', 5000, { required: true })
    const type = body.type || 'training'
    if (!opportunityTypes.includes(type)) throw httpError(400, 'Choose a valid opportunity type.')
    const target = await normalizeAdminTarget(
      request,
      targetFromForm(parseJsonField(body.targeting, {}, 'targeting')),
    )
    const channels = parseJsonField(body.channels, ['dashboard'], 'channels')
    if (!Array.isArray(channels) || channels.some((value) => typeof value !== 'string')) {
      throw httpError(400, 'Channels must be a list.')
    }
    const scheduleLater = body.schedule === 'later'
    const scheduledAt = scheduleLater ? optionalDate(body.scheduledAt, 'schedule time') : null
    if (scheduleLater && (!scheduledAt || scheduledAt.getTime() <= Date.now())) {
      throw httpError(400, 'Choose a schedule time in the future.')
    }
    const seats = body.seats ? Number(body.seats) : null
    if (seats !== null && (!Number.isInteger(seats) || seats < 1 || seats > 100000)) {
      throw httpError(400, 'Seats must be a whole number between 1 and 100000.')
    }

    let attachment = null
    if (request.file) {
      const filename = await savePrivateFile(request.file, ['application/pdf'], {
        maxBytes: maxAttachmentBytes,
      })
      attachment = {
        filename,
        originalName: String(request.file.originalname || 'notice.pdf').slice(0, 200),
        contentType: 'application/pdf',
        size: request.file.size,
      }
    }

    let training
    try {
      training = await Training.create({
        title,
        description,
        type,
        status: scheduleLater ? 'scheduled' : 'draft',
        startsAt: optionalDate(body.startDate, 'start date'),
        endDate: optionalDate(body.endDate, 'end date'),
        deadline: optionalDate(body.deadline, 'deadline'),
        seats,
        channels: [...new Set(['dashboard', ...channels])].slice(0, 5),
        scheduledAt,
        createdBy: request.user._id,
        target,
        attachment,
      })
    } catch (error) {
      if (attachment) await removePrivateFile(attachment.filename)
      throw error
    }
    if (!scheduleLater) await publishOpportunity(request.app, training, request.user._id)
    await audit(request, 'admin.opportunity.create', 'Training', training._id, null, {
      title,
      type,
      status: training.status,
    })
    return response.status(201).json(publicOpportunity(training.toObject()))
  },
)

router.patch('/admin/opportunities/:id', ...administrators, async (request, response) => {
  const training = await findScopedOpportunity(request)
  const before = {
    title: training.title,
    description: training.description,
    status: training.status,
  }
  if (request.body.title !== undefined) {
    training.title = text(request.body.title, 'Title', 160, { required: true })
  }
  if (request.body.description !== undefined) {
    training.description = text(request.body.description, 'Description', 5000, { required: true })
  }
  let publishNow = false
  if (request.body.status !== undefined) {
    if (!editableStatuses.includes(request.body.status)) {
      throw httpError(400, 'Status must be draft, published, or closed.')
    }
    publishNow = request.body.status === 'published' && !training.publishedAt
    if (!publishNow) training.status = request.body.status
  }
  await training.save()
  if (publishNow) await publishOpportunity(request.app, training, request.user._id)
  await audit(request, 'admin.opportunity.update', 'Training', training._id, before, {
    title: training.title,
    description: training.description,
    status: training.status,
  })
  return response.json(publicOpportunity(training.toObject()))
})

router.post('/admin/opportunities/:id/duplicate', ...administrators, async (request, response) => {
  const original = await findScopedOpportunity(request)
  const copy = await Training.create({
    title: `Copy of ${original.title}`.slice(0, 160),
    description: original.description,
    type: original.type,
    status: 'draft',
    startsAt: original.startsAt,
    endDate: original.endDate,
    deadline: original.deadline,
    seats: original.seats,
    channels: original.channels,
    createdBy: request.user._id,
    target: original.target,
  })
  await audit(request, 'admin.opportunity.duplicate', 'Training', copy._id, null, {
    from: String(original._id),
  })
  return response.status(201).json(publicOpportunity(copy.toObject()))
})

router.delete('/admin/opportunities/:id', ...administrators, async (request, response) => {
  const training = await findScopedOpportunity(request)
  const stored = await Training.findById(training._id).select('+attachment').lean()
  await Notification.deleteMany({ trainingId: training._id, isRead: false })
  await Training.deleteOne({ _id: training._id })
  if (stored?.attachment?.filename) await removePrivateFile(stored.attachment.filename)
  await audit(
    request,
    'admin.opportunity.delete',
    'Training',
    training._id,
    {
      title: training.title,
    },
    null,
  )
  return response.json({ deleted: true })
})

router.get(
  '/admin/opportunities/:id/delivery-report',
  ...administrators,
  async (request, response) => {
    const training = await findScopedOpportunity(request)
    const [sent, read, applications] = await Promise.all([
      Notification.countDocuments({ trainingId: training._id }),
      Notification.countDocuments({ trainingId: training._id, isRead: true }),
      OpportunityApplication.countDocuments({
        trainingId: training._id,
        status: { $ne: 'withdrawn' },
      }),
    ])
    // Only in-app (dashboard) delivery is recorded today; other channels are not tracked yet.
    const channels = [{ channel: 'dashboard', sent, delivered: sent, failed: 0, read }]
    return response.json({
      sent,
      delivered: sent,
      failed: 0,
      read,
      applications,
      channels,
      isDemo: false,
    })
  },
)

// Students who applied to one of the caller's opportunities. Mobile numbers are left out.
router.get(
  '/admin/opportunities/:id/applications',
  ...administrators,
  async (request, response) => {
    const training = await findScopedOpportunity(request)
    const applications = await OpportunityApplication.find({ trainingId: training._id })
      .populate('studentId', 'fullName name mandal village qualification')
      .sort({ createdAt: -1 })
      .limit(500)
      .lean()
    return response.json({
      items: applications.map((application) => ({
        id: String(application._id),
        status: application.status,
        appliedAt: application.createdAt,
        student: {
          id: application.studentId ? String(application.studentId._id) : null,
          name: application.studentId?.fullName || application.studentId?.name || '',
          mandal: application.studentId?.mandal || '',
          village: application.studentId?.village || '',
          qualification: application.studentId?.qualification || '',
        },
      })),
      isDemo: false,
    })
  },
)

// Publishes opportunities whose scheduled time has passed. Run by a cron job in server.js.
export async function publishScheduledOpportunities(app) {
  const due = await Training.find({ status: 'scheduled', scheduledAt: { $lte: new Date() } }).limit(
    50,
  )
  let published = 0
  for (const training of due) {
    const claimed = await Training.findOneAndUpdate(
      { _id: training._id, status: 'scheduled' },
      { $set: { status: 'draft' } },
      { new: true },
    )
    if (!claimed) continue
    try {
      await publishOpportunity(app, claimed, claimed.createdBy)
      published += 1
    } catch (error) {
      await Training.updateOne({ _id: claimed._id }, { $set: { status: 'scheduled' } })
      logger.error('Failed to publish a scheduled opportunity.', {
        trainingId: String(claimed._id),
        error: error.message,
      })
    }
  }
  return published
}

// -------------------------------------------------------------- Applications queue

async function applicationScope(request) {
  const { role } = request.user
  if (role === 'itda_admin') {
    let itda = null
    if (mongoose.isValidObjectId(request.adminScope.itdaId)) {
      itda = await Itda.findById(request.adminScope.itdaId).select('_id').lean()
    }
    if (!itda && request.adminScope.itdaCode) {
      itda = await Itda.findOne({ code: request.adminScope.itdaCode }).select('_id').lean()
    }
    if (!itda) throw httpError(403, 'The assigned ITDA is unavailable.')
    return { itdaId: itda._id }
  }
  if (role === 'state_admin') {
    const districts = await District.find({ stateId: request.adminScope.stateId })
      .select('_id')
      .lean()
    return { districtId: { $in: districts.map((district) => district._id) } }
  }
  return {}
}

const pendingItdaStatuses = ['submitted', 'under_itda_review']

// When the ITDA auto-decision job will act on a pending application (null if it never will).
function decisionDueAt(application) {
  const hours = config.itdaAutoDecisionHours
  if (!(hours > 0) || !pendingItdaStatuses.includes(application.status)) return null
  return new Date(decisionClockStart(application).getTime() + hours * 3_600_000)
}

function applicationRecord(application) {
  const documents = application.documents || []
  return {
    id: String(application._id),
    applicationNo: application.applicationNo,
    youthName: application.studentId?.fullName || application.studentId?.name || '',
    opportunityId: application.schemeId?._id ? String(application.schemeId._id) : null,
    opportunityTitle: application.schemeId?.title || '',
    itdaId: application.itdaId?.code || null,
    itdaName: application.itdaId?.name || '',
    districtName: application.districtId?.name || '',
    status: application.status,
    submittedAt: application.createdAt,
    updatedAt: application.updatedAt,
    decisionDueAt: decisionDueAt(application),
    documentCount: documents.length,
    verifiedDocumentCount: documents.filter((document) => document.verifiedStatus === 'verified')
      .length,
    isDemo: false,
  }
}

function dateOnly(value, label, endOfDay = false) {
  if (value === undefined || value === null || value === '') return null
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw httpError(400, `Provide a valid ${label}.`)
  }
  const date = new Date(`${value}T00:00:00.000Z`)
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw httpError(400, `Provide a valid ${label}.`)
  }
  if (endOfDay) date.setUTCHours(23, 59, 59, 999)
  return date
}

export function applicationDateRange(query) {
  const from = dateOnly(query.from, 'start date')
  const to = dateOnly(query.to, 'end date', true)
  if (from && to && from > to) {
    throw httpError(400, 'The start date must be on or before the end date.')
  }
  if (!from && !to) return null
  return {
    ...(from ? { $gte: from } : {}),
    ...(to ? { $lte: to } : {}),
  }
}

export function applicationSearchFilter(value, studentIds = []) {
  if (value === undefined) return null
  if (typeof value !== 'string' || value.trim().length > 100) {
    throw httpError(400, 'Search must be a string of at most 100 characters.')
  }
  const search = value.trim()
  if (!search) return null
  const expression = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
  return {
    $or: [
      { applicationNo: expression },
      ...(studentIds.length ? [{ studentId: { $in: studentIds } }] : []),
    ],
  }
}

export function applicationSort(sort) {
  if (sort === 'oldest') return { createdAt: 1 }
  if (sort === 'updated') return { updatedAt: -1 }
  return { createdAt: -1 }
}

router.get('/admin/applications', ...administrators, async (request, response) => {
  const { page, limit, skip } = pageParams(request.query)
  const filter = await applicationScope(request)
  const schemeId = request.query.opportunityId || request.query.schemeId
  if (schemeId) filter.schemeId = validObjectId(schemeId, 'scheme')
  const scope = { ...filter }
  const submittedAt = applicationDateRange(request.query)
  if (submittedAt) filter.createdAt = submittedAt
  if (request.query.status) {
    // One status, or several separated by commas (for example "submitted,under_itda_review").
    const statuses = String(request.query.status)
      .split(',')
      .map((value) => value.trim())
    const known = Application.schema.path('status').enumValues
    if (!statuses.length || statuses.some((status) => !known.includes(status))) {
      throw httpError(400, 'The status filter is invalid.')
    }
    filter.status = statuses.length === 1 ? statuses[0] : { $in: statuses }
  }
  const searchValue = request.query.q ?? request.query.search
  const initialSearch = applicationSearchFilter(searchValue)
  if (initialSearch) {
    const expression = initialSearch.$or[0].applicationNo
    const studentIds = await User.distinct('_id', {
      role: { $in: ['student', 'youth'] },
      $or: [{ fullName: expression }, { name: expression }],
    })
    filter.$and = [...(filter.$and || []), applicationSearchFilter(searchValue, studentIds)]
  }
  const [items, total, statusCounts] = await Promise.all([
    Application.find(filter)
      .populate('studentId', 'fullName name')
      .populate('schemeId', 'title')
      .populate('itdaId', 'name code')
      .populate('districtId', 'name')
      .populate('documents', 'verifiedStatus')
      .sort(applicationSort(request.query.sort))
      .skip(skip)
      .limit(limit)
      .lean(),
    Application.countDocuments(filter),
    Application.aggregate([{ $match: scope }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
  ])
  const byStatus = Object.fromEntries(statusCounts.map((row) => [row._id, row.count]))
  return response.json({
    items: items.map(applicationRecord),
    pagination: { page, pageSize: limit, total, totalPages: Math.ceil(total / limit) },
    summary: {
      byStatus,
      needsAction: (byStatus.submitted || 0) + (byStatus.under_itda_review || 0),
      waitingForStudent: byStatus.more_info_needed || 0,
      forwarded: byStatus.itda_verified || 0,
      total: Object.values(byStatus).reduce((sum, count) => sum + count, 0),
    },
    slaHours: config.itdaAutoDecisionHours,
    isDemo: false,
  })
})

router.get('/admin/applications/schemes', ...administrators, async (request, response) => {
  const schemeIds = await Application.distinct('schemeId', await applicationScope(request))
  const schemes = await Scheme.find({ _id: { $in: schemeIds } })
    .select('_id title status')
    .sort({ title: 1 })
    .lean()
  return response.json({
    items: schemes.map((scheme) => ({
      id: String(scheme._id),
      title: scheme.title,
      status: scheme.status,
    })),
    isDemo: false,
  })
})

const bulkDecisions = {
  itda_admin: ['itda_verified', 'more_info_needed', 'itda_rejected'],
  state_admin: ['state_approved', 'state_rejected'],
}

async function decideOne(request, id, toStatus, remark, scope) {
  const application = await Application.findOne({ _id: id, ...scope }).select(
    'applicationNo studentId schemeId status itdaId districtId',
  )
  if (!application) throw httpError(404, 'Application not found in your scope.')
  const role = request.user.role
  if (role === 'itda_admin') {
    if (application.status === 'submitted') {
      // Acting on a new application starts the ITDA review, as verifying a document does.
      const started = await transitionApplication({
        application,
        toStatus: 'under_itda_review',
        actor: request.user,
        request,
        action: 'itda.application.review_started',
        filter: scope,
        idempotent: true,
      })
      application.status = started.application.status
    }
    if (application.status !== 'under_itda_review') {
      throw httpError(409, 'This application is no longer in ITDA review.')
    }
    if (toStatus === 'itda_verified') {
      const documents = await Document.find({ applicationId: application._id })
        .select('verifiedStatus')
        .lean()
      if (!documents.length)
        throw httpError(409, 'At least one document must be attached before forwarding.')
      if (documents.some((document) => document.verifiedStatus !== 'verified')) {
        throw httpError(409, 'Verify every submitted document before forwarding.')
      }
    }
  } else if (application.status !== 'itda_verified') {
    throw httpError(409, 'Only applications verified by the ITDA can receive a State decision.')
  }
  const { application: updated } = await transitionApplication({
    application,
    toStatus,
    actor: request.user,
    request,
    remark,
    action: `${role === 'itda_admin' ? 'itda' : 'state'}.application.bulk.${toStatus}`,
    filter: scope,
  })
  return updated
}

router.patch('/admin/applications/bulk-status', ...administrators, async (request, response) => {
  const allowed = bulkDecisions[request.user.role]
  if (!allowed) throw httpError(403, 'Super Admins do not make application decisions.')
  const toStatus = request.body.status
  if (!allowed.includes(toStatus)) {
    throw httpError(400, `Choose one of: ${allowed.join(', ')}.`)
  }
  const ids = Array.isArray(request.body.applicationIds)
    ? [...new Set(request.body.applicationIds)]
    : []
  if (!ids.length || ids.length > 100)
    throw httpError(400, 'Select between 1 and 100 applications.')
  ids.forEach((id) => validObjectId(id, 'application'))
  const remark = text(request.body.remarks, 'Remarks', 2000)
  const needsRemark = !['itda_verified', 'state_approved'].includes(toStatus)
  if (needsRemark && !remark) throw httpError(400, 'Add a remark explaining this decision.')

  const scope = await applicationScope(request)
  const failed = []
  let updated = 0
  for (const id of ids) {
    try {
      await decideOne(request, id, toStatus, remark, scope)
      updated += 1
    } catch (error) {
      if (!error.status) throw error
      failed.push({ id, message: error.message })
    }
  }
  return response.json({ updated, failed, notified: updated > 0 })
})

// ------------------------------------------------------------------ Master lists

function itdaScope(request) {
  if (request.user.role === 'itda_admin') return { code: request.adminScope.itdaCode }
  if (request.user.role === 'state_admin')
    return { code: { $in: request.adminScope.itdaCodes || [] } }
  return {}
}

function publicItda(itda) {
  return {
    id: itda.code,
    slug: itda.code,
    code: itda.code,
    locationId: String(itda._id),
    name: itda.name,
    nameTe: itda.nameTe || '',
    district: itda.district,
    hq: itda.hq,
    active: itda.isActive !== false,
    isDemo: false,
  }
}

router.get('/admin/master/itdas', ...administrators, async (request, response) => {
  const items = await Itda.find(itdaScope(request)).sort({ name: 1 }).lean()
  return response.json({ items: items.map(publicItda), isDemo: false })
})

router.post('/admin/master/itdas', ...superAdminOnly, async (request, response) => {
  const name = text(request.body.name, 'ITDA name', 160, { required: true })
  const code = text(request.body.slug || request.body.code, 'Short code', 60, {
    required: true,
  }).toLowerCase()
  if (!/^[a-z0-9][a-z0-9-]*$/.test(code)) {
    throw httpError(400, 'The short code may use lowercase letters, numbers and hyphens only.')
  }
  const hq = text(request.body.hq, 'Headquarters', 160, { required: true })
  const district = await District.findById(
    validObjectId(request.body.districtId, 'district'),
  ).lean()
  if (!district) throw httpError(400, 'Choose a valid district.')
  if (await Itda.exists({ code }))
    throw httpError(409, 'An ITDA with this short code already exists.')
  const itda = await Itda.create({
    code,
    name,
    hq,
    district: district.name,
    districtCode: district.code || null,
    districtId: district._id,
    stateId: district.stateId,
  })
  await audit(request, 'admin.master.itda.create', 'Itda', itda._id, null, { code, name })
  return response.status(201).json(publicItda(itda.toObject()))
})

router.patch('/admin/master/itdas/:id', ...superAdminOnly, async (request, response) => {
  const itda = await Itda.findOne(
    mongoose.isValidObjectId(request.params.id)
      ? { _id: request.params.id }
      : { code: request.params.id },
  )
  if (!itda) throw httpError(404, 'ITDA not found.')
  const before = { name: itda.name, isActive: itda.isActive }
  if (request.body.name !== undefined)
    itda.name = text(request.body.name, 'ITDA name', 160, { required: true })
  if (request.body.active !== undefined) {
    if (typeof request.body.active !== 'boolean')
      throw httpError(400, 'Active must be true or false.')
    itda.isActive = request.body.active
  }
  await itda.save()
  await audit(request, 'admin.master.itda.update', 'Itda', itda._id, before, {
    name: itda.name,
    isActive: itda.isActive,
  })
  return response.json(publicItda(itda.toObject()))
})

router.get('/admin/master/mandals', ...administrators, async (request, response) => {
  let requestedCodes = []
  if (request.query.itdaIds) {
    const parsed = parseJsonField(request.query.itdaIds, [], 'itdaIds')
    requestedCodes = (Array.isArray(parsed) ? parsed : [parsed]).map(String)
  }
  if (request.query.itdaId) requestedCodes.push(String(request.query.itdaId))
  const itdaFilter = { ...itdaScope(request) }
  if (requestedCodes.length) itdaFilter.$and = [{ code: { $in: requestedCodes } }]
  const itdas = await Itda.find(itdaFilter).select('_id code name').lean()
  const byId = new Map(itdas.map((itda) => [String(itda._id), itda]))
  const mandals = await Mandal.find({ itdaId: { $in: itdas.map((itda) => itda._id) } })
    .sort({ name: 1 })
    .limit(2000)
    .lean()
  return response.json({
    items: mandals.map((mandal) => {
      const itda = byId.get(String(mandal.itdaId))
      return {
        id: String(mandal._id),
        code: mandal.code || null,
        itdaId: itda?.code || null,
        itdaName: itda?.name || '',
        name: mandal.name,
        isDemo: false,
      }
    }),
    isDemo: false,
  })
})

router.post('/admin/master/mandals', ...administrators, async (request, response) => {
  const name = text(request.body.name, 'Mandal name', 160, { required: true })
  const itdaCode = text(request.body.itdaId, 'ITDA', 60, { required: true })
  const itda = await Itda.findOne({ ...itdaScope(request), code: itdaCode }).lean()
  if (!itda) throw httpError(400, 'Choose an ITDA within your scope.')
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  if (await Mandal.exists({ itdaId: itda._id, name: new RegExp(`^${escaped}$`, 'i') })) {
    throw httpError(409, 'This mandal already exists in the ITDA.')
  }
  const mandal = await Mandal.create({
    name,
    itdaId: itda._id,
    districtId: itda.districtId,
    stateId: itda.stateId,
  })
  await audit(request, 'admin.master.mandal.create', 'Mandal', mandal._id, null, {
    name,
    itda: itda.code,
  })
  return response.status(201).json({
    id: String(mandal._id),
    name: mandal.name,
    itdaId: itda.code,
    itdaName: itda.name,
    isDemo: false,
  })
})

// -------------------------------------------------------------- Youth detail

router.get('/admin/youth/:id', ...administrators, async (request, response) => {
  validObjectId(request.params.id, 'youth')
  const filter = { _id: request.params.id, role: { $in: ['student', 'youth'] } }
  if (request.adminScope.filter) filter.$and = [request.adminScope.filter]
  const youth = await User.findOne(filter).lean()
  if (!youth) throw httpError(404, 'Youth record not found.')
  const applications = await Application.find({ studentId: youth._id })
    .populate('schemeId', 'title')
    .sort({ createdAt: -1 })
    .limit(20)
    .lean()
  return response.json({
    id: String(youth._id),
    fullName: youth.fullName || youth.name,
    age: youth.age ?? null,
    gender: youth.gender || '',
    qualification: youth.qualification || '',
    specialization: youth.specialization || '',
    skills: youth.skills || [],
    experience: youth.experience || '',
    interests: youth.interests || [],
    itdaId: youth.itdaId || null,
    itdaName: youth.itdaName || itdaName(youth.itdaId),
    mandalId: youth.mandalId || null,
    mandalName: youth.mandal || '',
    village: youth.village || '',
    email: youth.email || '',
    createdAt: youth.createdAt,
    applications: applications.map((application) => ({
      id: String(application._id),
      applicationNo: application.applicationNo,
      title: application.schemeId?.title || '',
      status: application.status,
      submittedAt: application.createdAt,
    })),
    isDemo: false,
  })
})

export default router
