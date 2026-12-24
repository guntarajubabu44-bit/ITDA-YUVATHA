import { Router } from 'express'
import mongoose from 'mongoose'
import AuditLog from '../models/AuditLog.js'
import OpportunityApplication from '../models/OpportunityApplication.js'
import Training from '../models/Training.js'
import User from '../models/User.js'
import { itdas as staticItdas } from '../data/itdas.js'
import { authenticateStudent, authorizeRoles } from '../middleware/authenticate.js'
import { buildYouthTargetFilter } from '../services/locations.js'
import { sendNotificationToUser } from '../services/notificationService.js'
import { privateFileContentType, readPrivateFile } from '../services/privateFiles.js'

// Opportunities admins post (jobs, trainings, exams, events) as a signed-in student sees them.
// A student only sees, opens, downloads from and applies to opportunities whose targeting
// (ITDA, mandal, village, age, qualification, interests, gender) matches their account,
// using the same rules that decide who is notified when the opportunity is published.
const router = Router()
const studentOnly = [authenticateStudent, authorizeRoles('student', 'youth')]
export const postedOpportunityTypes = [
  'training',
  'job',
  'exam',
  'skill',
  'apprenticeship',
  'job_fair',
]
const maxCandidates = 500
const closingSoonMs = 7 * 86_400_000

function httpError(status, message) {
  const error = new Error(message)
  error.status = status
  return error
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function itdaName(code) {
  return staticItdas.find((itda) => itda.id === code || itda.slug === code)?.name || code
}

function isOpen(training, now = Date.now()) {
  return (
    training.status === 'published' &&
    (!training.deadline || new Date(training.deadline).getTime() >= now)
  )
}

// Published, not past the deadline, and aimed at the student's ITDA (or at every ITDA).
function candidateFilter(student, now = new Date()) {
  const itda = student.itdaId || ''
  return {
    status: 'published',
    $and: [
      { $or: [{ deadline: null }, { deadline: { $gte: now } }] },
      {
        $or: [
          ...(itda ? [{ 'target.itdaCodes': itda }, { 'target.itdaCode': itda }] : []),
          {
            $and: [
              {
                $or: [
                  { 'target.itdaCodes': { $exists: false } },
                  { 'target.itdaCodes': { $size: 0 } },
                ],
              },
              {
                $or: [
                  { 'target.itdaCode': { $exists: false } },
                  { 'target.itdaCode': { $in: ['', null] } },
                ],
              },
            ],
          },
        ],
      },
    ],
  }
}

// The exact audience check used for notifications, applied to one student.
export async function studentMatchesTarget(studentId, target) {
  return Boolean(await User.exists({ ...buildYouthTargetFilter(target || {}), _id: studentId }))
}

export function eligibilityRequirements(target = {}) {
  const itdaCodes = target.itdaCodes?.length
    ? target.itdaCodes
    : target.itdaCode
      ? [target.itdaCode]
      : []
  const locationCount = ['mandalIds', 'panchayatIds', 'gramPanchayatIds', 'villageIds'].reduce(
    (sum, key) => sum + (target[key]?.length || 0),
    0,
  )
  return {
    ageMin: target.ageMin ?? null,
    ageMax: target.ageMax ?? null,
    qualifications: target.qualifications?.length
      ? target.qualifications
      : target.qualification
        ? [target.qualification]
        : [],
    interests: target.interests || [],
    gender: target.gender || '',
    itdas: itdaCodes.map((code) => ({ id: code, name: itdaName(code) })),
    limitedToSelectedAreas: locationCount > 0,
  }
}

function publicApplication(application) {
  if (!application) return null
  return {
    id: String(application._id),
    status: application.status,
    appliedAt: application.createdAt,
    updatedAt: application.updatedAt,
  }
}

function publicOpportunity(training, application, { detail = false } = {}) {
  const deadline = training.deadline ? new Date(training.deadline) : null
  const firstItda = training.target?.itdaCodes?.[0] || training.target?.itdaCode || ''
  const open = isOpen(training)
  const record = {
    id: String(training._id),
    source: 'itda',
    title: training.title,
    summary: training.description,
    type: training.type || 'training',
    status: !open
      ? 'closed'
      : deadline && deadline.getTime() - Date.now() <= closingSoonMs
        ? 'closing'
        : 'open',
    deadline: training.deadline || null,
    startDate: training.startsAt || null,
    endDate: training.endDate || null,
    seats: training.seats ?? null,
    itdaId: firstItda,
    itdaName: firstItda ? itdaName(firstItda) : '',
    publishedAt: training.publishedAt || training.createdAt,
    canApply: open,
    application: publicApplication(application),
    isDemo: false,
  }
  if (!detail) return record
  return {
    ...record,
    description: training.description,
    eligibility: eligibilityRequirements(training.target),
    attachment: training.attachment?.filename
      ? {
          name: training.attachment.originalName || 'notice.pdf',
          size: training.attachment.size || null,
          contentType: training.attachment.contentType || 'application/pdf',
        }
      : null,
  }
}

async function loadVisibleOpportunity(request, { withAttachment = false } = {}) {
  if (!mongoose.isValidObjectId(request.params.id))
    throw httpError(400, 'Provide a valid opportunity identifier.')
  const query = Training.findOne({
    _id: request.params.id,
    status: { $in: ['published', 'closed'] },
  })
  const training = await (withAttachment ? query.select('+attachment') : query).lean()
  // Same 404 for "does not exist" and "not for you", so other ITDAs' listings stay private.
  if (!training || !(await studentMatchesTarget(request.user._id, training.target))) {
    throw httpError(404, 'Opportunity not found.')
  }
  return training
}

router.get('/student/opportunities', ...studentOnly, async (request, response) => {
  const page = Math.max(1, Number(request.query.page) || 1)
  const limit = Math.min(50, Math.max(1, Number(request.query.limit) || 12))
  const filter = candidateFilter(request.user)
  if (request.query.type && request.query.type !== 'all') {
    if (!postedOpportunityTypes.includes(request.query.type))
      throw httpError(400, 'Unknown opportunity type.')
    // Opportunities posted before the type field existed are trainings.
    filter.$and.push(
      request.query.type === 'training'
        ? { $or: [{ type: 'training' }, { type: { $exists: false } }] }
        : { type: request.query.type },
    )
  }
  const search = typeof request.query.q === 'string' ? request.query.q.trim() : ''
  if (search) {
    if (search.length > 100) throw httpError(400, 'Search must be at most 100 characters.')
    const expression = new RegExp(escapeRegex(search), 'i')
    filter.$and.push({ $or: [{ title: expression }, { description: expression }] })
  }
  if (typeof request.query.category === 'string' && request.query.category) {
    filter.$and.push({
      $or: [{ 'target.interests': request.query.category }, { 'target.interests': { $size: 0 } }],
    })
  }
  if (
    typeof request.query.lastDate === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(request.query.lastDate)
  ) {
    filter.$and.push({ deadline: { $lte: new Date(`${request.query.lastDate}T23:59:59.999Z`) } })
  }
  const sort =
    request.query.sort === 'deadline'
      ? { deadline: 1, createdAt: -1 }
      : { publishedAt: -1, createdAt: -1 }
  const candidates = await Training.find(filter).sort(sort).limit(maxCandidates).lean()
  const matches = await Promise.all(
    candidates.map((training) => studentMatchesTarget(request.user._id, training.target)),
  )
  let visible = candidates.filter((_, index) => matches[index])
  if (request.query.status === 'closing') {
    visible = visible.filter(
      (training) =>
        training.deadline && new Date(training.deadline).getTime() - Date.now() <= closingSoonMs,
    )
  }
  const pageItems = visible.slice((page - 1) * limit, page * limit)
  const applications = await OpportunityApplication.find({
    studentId: request.user._id,
    trainingId: { $in: pageItems.map((training) => training._id) },
  }).lean()
  const byTraining = new Map(
    applications.map((application) => [String(application.trainingId), application]),
  )
  return response.json({
    items: pageItems.map((training) =>
      publicOpportunity(training, byTraining.get(String(training._id))),
    ),
    pagination: {
      page,
      pageSize: limit,
      total: visible.length,
      totalPages: Math.ceil(visible.length / limit),
    },
    isDemo: false,
  })
})

router.get('/student/opportunities/:id', ...studentOnly, async (request, response) => {
  const training = await loadVisibleOpportunity(request, { withAttachment: true })
  const application = await OpportunityApplication.findOne({
    studentId: request.user._id,
    trainingId: training._id,
  }).lean()
  return response.json({ opportunity: publicOpportunity(training, application, { detail: true }) })
})

router.get('/student/opportunities/:id/attachment', ...studentOnly, async (request, response) => {
  const training = await loadVisibleOpportunity(request, { withAttachment: true })
  const filename = training.attachment?.filename
  const file = filename ? await readPrivateFile(filename) : null
  if (!file) throw httpError(404, 'This opportunity has no attachment.')
  const downloadName = String(training.attachment.originalName || 'notice.pdf').replace(
    /[^\w.\- ]+/g,
    '_',
  )
  response.set({
    'Content-Type': privateFileContentType(filename),
    'Content-Disposition': `attachment; filename="${downloadName}"`,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'private, no-store',
  })
  return response.send(file)
})

router.post(
  '/student/opportunities/:id/applications',
  ...studentOnly,
  async (request, response) => {
    const training = await loadVisibleOpportunity(request)
    if (!isOpen(training)) throw httpError(409, 'Applications for this opportunity are closed.')
    const existing = await OpportunityApplication.findOne({
      studentId: request.user._id,
      trainingId: training._id,
    })
    if (existing && existing.status !== 'withdrawn')
      throw httpError(409, 'You have already applied to this opportunity.')

    const now = new Date()
    let application
    if (existing) {
      existing.status = 'applied'
      existing.statusHistory.push({ status: 'applied', by: request.user._id, at: now })
      application = await existing.save()
    } else {
      try {
        application = await OpportunityApplication.create({
          studentId: request.user._id,
          trainingId: training._id,
          itdaCode: request.user.itdaId || '',
          status: 'applied',
          statusHistory: [{ status: 'applied', by: request.user._id, at: now }],
        })
      } catch (error) {
        // Two taps at once: the unique index rejects the second one.
        if (error?.code === 11000)
          throw httpError(409, 'You have already applied to this opportunity.')
        throw error
      }
    }
    await AuditLog.create({
      actorId: request.user._id,
      role: request.user.role,
      action: 'student.opportunity.apply',
      entity: 'OpportunityApplication',
      entityId: String(application._id),
      before: null,
      after: { trainingId: String(training._id), status: 'applied' },
      ip: request.ip || '',
      userAgent: request.get('user-agent') || '',
    })
    await sendNotificationToUser({
      userId: request.user._id,
      title: 'Application received',
      message: `Your application for "${training.title}" has been received.`,
      type: training.type || 'training',
      target: {
        trainingId: String(training._id),
        opportunityApplicationId: String(application._id),
      },
      createdBy: request.user._id,
      app: request.app,
    })
    return response.status(201).json({ application: publicApplication(application) })
  },
)

router.get('/student/opportunity-applications', ...studentOnly, async (request, response) => {
  const applications = await OpportunityApplication.find({ studentId: request.user._id })
    .populate('trainingId', 'title type deadline status target')
    .sort({ createdAt: -1 })
    .limit(200)
    .lean()
  return response.json({
    items: applications
      .filter((application) => application.trainingId)
      .map((application) => ({
        ...publicApplication(application),
        opportunity: {
          id: String(application.trainingId._id),
          title: application.trainingId.title,
          type: application.trainingId.type || 'training',
          deadline: application.trainingId.deadline || null,
        },
        history: (application.statusHistory || []).map((entry) => ({
          status: entry.status,
          at: entry.at,
          remark: entry.remark || '',
        })),
      })),
    isDemo: false,
  })
})

export default router
