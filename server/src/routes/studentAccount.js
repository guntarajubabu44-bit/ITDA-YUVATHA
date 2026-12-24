import { Router } from 'express'
import mongoose from 'mongoose'
import { rateLimit } from 'express-rate-limit'
import Application from '../models/Application.js'
import AuditLog from '../models/AuditLog.js'
import Notification from '../models/Notification.js'
import Scheme from '../models/Scheme.js'
import StudentProfile from '../models/StudentProfile.js'
import SupportRequest from '../models/SupportRequest.js'
import User from '../models/User.js'
import {
  authenticateAnyUser,
  authenticateStudent,
  authorizeRoles,
} from '../middleware/authenticate.js'
import { transitionApplication } from '../services/applicationWorkflow.js'
import { publicNotification } from '../utils/publicNotification.js'
import { configuredNotificationChannels } from '../services/notificationService.js'
import {
  activeSchemeFilter,
  getSchemeEligibility,
  loadProfile,
  publicScheme,
} from './studentPortal.js'

// Student account features the web client calls: the notification inbox, notification
// preferences, saved schemes, withdrawing an application, account deletion requests,
// the Help page form, and the eligibility checker.
const router = Router()
const studentOnly = [authenticateStudent, authorizeRoles('student', 'youth')]
const maxSavedSchemes = 200
const maxPushTokens = 10

function httpError(status, message) {
  const error = new Error(message)
  error.status = status
  return error
}

function validObjectId(value, label) {
  if (!mongoose.isValidObjectId(value)) throw httpError(400, `Provide a valid ${label} identifier.`)
  return value
}

function wantsTelugu(request) {
  return String(request.get('accept-language') || '')
    .toLowerCase()
    .startsWith('te')
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function auditEntry(request, action, entityId, after = null) {
  return {
    actorId: request.user._id,
    role: request.user.role,
    action,
    entity: 'User',
    entityId: String(entityId),
    before: null,
    after,
    ip: request.ip || '',
    userAgent: request.get('user-agent') || '',
  }
}

// ---------------------------------------------------------------- Notifications

router.get('/notifications', authenticateAnyUser, async (request, response) => {
  const page = Math.max(1, Number(request.query.page) || 1)
  const limit = Math.min(100, Math.max(1, Number(request.query.limit) || 30))
  const filter = { recipientId: request.user._id }
  if (
    typeof request.query.type === 'string' &&
    request.query.type &&
    request.query.type !== 'all'
  ) {
    filter.type = request.query.type.slice(0, 80)
  }
  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ recipientId: request.user._id, isRead: false }),
  ])
  return response.json({
    items: items.map(publicNotification),
    pagination: { page, pageSize: limit, total, totalPages: Math.ceil(total / limit) },
    unreadCount,
    isDemo: false,
  })
})

router.patch('/notifications/read-all', authenticateAnyUser, async (request, response) => {
  await Notification.updateMany(
    { recipientId: request.user._id, isRead: false },
    { $set: { isRead: true, readAt: new Date() } },
  )
  return response.json({ updated: true, unreadCount: 0 })
})

async function setReadState(request, response, isRead) {
  validObjectId(request.params.id, 'notification')
  const notification = await Notification.findOneAndUpdate(
    { _id: request.params.id, recipientId: request.user._id },
    { $set: { isRead } },
    { new: true },
  )
  if (!notification) throw httpError(404, 'Notification not found.')
  return response.json(publicNotification(notification))
}

router.patch('/notifications/:id/read', authenticateAnyUser, (request, response) =>
  setReadState(request, response, true),
)
router.patch('/notifications/:id/unread', authenticateAnyUser, (request, response) =>
  setReadState(request, response, false),
)

function pushToken(request) {
  const token = request.body?.token
  if (typeof token !== 'string' || !token.trim() || token.length > 4096) {
    throw httpError(400, 'A push token is required.')
  }
  return token.trim()
}

router.post('/notifications/push-token', authenticateAnyUser, async (request, response) => {
  const token = pushToken(request)
  const user = await User.findById(request.user._id).select('+pushTokens')
  const tokens = (user.pushTokens || []).filter((value) => value !== token)
  user.pushTokens = [...tokens, token].slice(-maxPushTokens)
  await user.save()
  return response.status(201).json({ registered: true })
})

// Registered before '/notifications/:id' so "push-token" is never read as an id.
router.delete('/notifications/push-token', authenticateAnyUser, async (request, response) => {
  const token = pushToken(request)
  await User.updateOne({ _id: request.user._id }, { $pull: { pushTokens: token } })
  return response.json({ removed: true })
})

router.delete('/notifications/:id', authenticateAnyUser, async (request, response) => {
  validObjectId(request.params.id, 'notification')
  const result = await Notification.deleteOne({
    _id: request.params.id,
    recipientId: request.user._id,
  })
  if (!result.deletedCount) throw httpError(404, 'Notification not found.')
  return response.json({ deleted: true })
})

// ---------------------------------------------------------- Notification preferences

const externalNotificationChannels = ['email', 'sms', 'whatsapp', 'voice']

function notificationPreferenceResponse(user) {
  const saved = user.notificationPreferences || {}
  return {
    preferences: Object.fromEntries(
      externalNotificationChannels.map((channel) => [channel, saved[channel] === true]),
    ),
    configuredChannels: configuredNotificationChannels(),
  }
}

router.get('/notification-preferences', ...studentOnly, (request, response) => {
  return response.json(notificationPreferenceResponse(request.user))
})

router.patch('/notification-preferences', ...studentOnly, async (request, response) => {
  const preferences = request.body?.preferences
  if (!preferences || typeof preferences !== 'object' || Array.isArray(preferences)) {
    throw httpError(400, 'Provide notification preferences as an object.')
  }
  const updates = Object.entries(preferences)
  if (
    !updates.length ||
    updates.some(
      ([channel, enabled]) =>
        !externalNotificationChannels.includes(channel) || typeof enabled !== 'boolean',
    )
  ) {
    throw httpError(
      400,
      'Only email, SMS, WhatsApp, and voice preferences with true or false values are supported.',
    )
  }

  request.user.notificationPreferences = {
    ...(request.user.notificationPreferences || {}),
    ...preferences,
  }
  await request.user.save()
  await StudentProfile.updateOne(
    { userId: request.user._id },
    {
      $set: Object.fromEntries(
        updates.map(([channel, enabled]) => [
          `profileData.notificationPreferences.${channel}`,
          enabled,
        ]),
      ),
    },
  )
  return response.json(notificationPreferenceResponse(request.user))
})

// ------------------------------------------------------------- Account deletion

router.post('/youth/profile/deletion-request', ...studentOnly, async (request, response) => {
  if (!request.user.deletionRequestedAt) {
    request.user.deletionRequestedAt = new Date()
    await request.user.save()
    await AuditLog.create(
      auditEntry(request, 'student.account.deletion_requested', request.user._id, {
        deletionRequestedAt: request.user.deletionRequestedAt,
      }),
    )
  }
  return response
    .status(202)
    .json({ requested: true, requestedAt: request.user.deletionRequestedAt })
})

// ------------------------------------------------------------------ Saved schemes

router.get('/youth/saved', ...studentOnly, async (request, response) => {
  const ids = (request.user.savedOpportunityIds || []).filter((id) => mongoose.isValidObjectId(id))
  const schemes = await Scheme.find({ _id: { $in: ids } })
    .populate('eligibility.districts', 'name')
    .populate('eligibility.itdas', 'name code')
    .lean()
  const byId = new Map(schemes.map((scheme) => [String(scheme._id), scheme]))
  return response.json({
    items: ids
      .map((id) => byId.get(String(id)))
      .filter(Boolean)
      .map(publicScheme),
    isDemo: false,
  })
})

router.post('/youth/saved/:id', ...studentOnly, async (request, response) => {
  const id = validObjectId(request.params.id, 'scheme')
  if (!(await Scheme.exists({ _id: id }))) throw httpError(404, 'Scheme not found.')
  const saved = request.user.savedOpportunityIds || []
  if (!saved.includes(id)) {
    if (saved.length >= maxSavedSchemes) {
      throw httpError(409, `You can save up to ${maxSavedSchemes} schemes.`)
    }
    await User.updateOne({ _id: request.user._id }, { $addToSet: { savedOpportunityIds: id } })
  }
  return response.json({ saved: true })
})

router.delete('/youth/saved/:id', ...studentOnly, async (request, response) => {
  await User.updateOne(
    { _id: request.user._id },
    { $pull: { savedOpportunityIds: String(request.params.id) } },
  )
  return response.json({ saved: false })
})

// ----------------------------------------------------------- Withdraw application

router.patch('/applications/:id/withdraw', ...studentOnly, async (request, response) => {
  validObjectId(request.params.id, 'application')
  const filter = { studentId: request.user._id }
  const current = await Application.findOne({ _id: request.params.id, ...filter }).select(
    'applicationNo studentId status',
  )
  if (!current) throw httpError(404, 'Application not found.')
  if (!['submitted', 'more_info_needed'].includes(current.status)) {
    throw httpError(
      409,
      'This application is already being reviewed and can no longer be withdrawn.',
    )
  }
  const { application } = await transitionApplication({
    application: current,
    toStatus: 'withdrawn',
    actor: request.user,
    request,
    action: 'student.application.withdraw',
    filter,
  })
  return response.json({
    id: String(application._id),
    applicationNo: application.applicationNo,
    status: application.status,
  })
})

// ------------------------------------------------------------------- Help page

const supportLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many messages. Please try again in an hour.' },
})

function supportText(value, label, maximum, required) {
  if (value === undefined || value === null || value === '') {
    if (required) throw httpError(400, `${label} is required.`)
    return ''
  }
  if (typeof value !== 'string' || value.trim().length > maximum) {
    throw httpError(400, `${label} must be at most ${maximum} characters.`)
  }
  if (required && !value.trim()) throw httpError(400, `${label} is required.`)
  return value.trim()
}

router.post('/support', supportLimiter, async (request, response) => {
  const name = supportText(request.body?.name, 'Name', 120, true)
  const email = supportText(request.body?.email, 'Email', 254, false)
  const mobile = supportText(request.body?.mobile, 'Mobile number', 15, false)
  const message = supportText(request.body?.message, 'Message', 3000, true)
  if (message.length < 10) throw httpError(400, 'Message must be at least 10 characters.')
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw httpError(400, 'Enter a valid email address.')
  }
  if (mobile && !/^[6-9]\d{9}$/.test(mobile)) throw httpError(400, 'Enter a valid mobile number.')
  if (!email && !mobile) {
    throw httpError(400, 'Give an email address or mobile number so we can reply.')
  }
  const ticket = await SupportRequest.create({ name, email, mobile, message, ip: request.ip || '' })
  return response
    .status(202)
    .json({ received: true, reference: String(ticket._id).slice(-8).toUpperCase() })
})

// ------------------------------------------------------------ Eligibility checker

router.post('/ai/eligibility', ...studentOnly, async (request, response) => {
  const telugu = wantsTelugu(request)
  const question = typeof request.body?.question === 'string' ? request.body.question.trim() : ''
  if (question.length < 3 || question.length > 300) {
    throw httpError(400, 'Type the scheme name (3 to 300 characters).')
  }
  const match = mongoose.isValidObjectId(question)
    ? { _id: question }
    : { title: new RegExp(escapeRegex(question.slice(0, 120)), 'i') }
  let scheme = await Scheme.findOne({ ...activeSchemeFilter(), ...match })
    .populate('eligibility.districts', 'name')
    .populate('eligibility.itdas', 'name code')
    .lean()
  if (!scheme && !mongoose.isValidObjectId(question)) {
    // Fall back to any active scheme whose title appears inside the question.
    const candidates = await Scheme.find(activeSchemeFilter())
      .populate('eligibility.districts', 'name')
      .populate('eligibility.itdas', 'name code')
      .limit(200)
      .lean()
    const lowered = question.toLocaleLowerCase()
    scheme = candidates.find((item) => lowered.includes(String(item.title).toLocaleLowerCase()))
  }
  if (!scheme) {
    return response.json({
      eligible: null,
      reasons: [],
      message: telugu
        ? 'ఆ పేరుతో ప్రస్తుతం తెరిచి ఉన్న పథకం కనిపించలేదు. పథకాల పేజీలోని ఖచ్చితమైన పేరును ప్రయత్నించండి.'
        : 'No open scheme matched that name. Try the exact title from the schemes page.',
      isDemo: false,
    })
  }
  const profile = await loadProfile(request.user._id)
  const result = getSchemeEligibility(profile, scheme)
  return response.json({
    eligible: result.eligible,
    reasons: result.reasons,
    opportunity: scheme.title,
    opportunityId: String(scheme._id),
    message: result.eligible
      ? telugu
        ? 'మీ ప్రొఫైల్ ఈ పథకం అర్హతలకు సరిపోతున్నట్లు కనిపిస్తోంది. దరఖాస్తు ముందు అధికారిక ప్రకటనను నిర్ధారించండి.'
        : 'Your profile appears to meet the listed criteria. Confirm the details in the official notice before applying.'
      : telugu
        ? 'మీ ప్రొఫైల్ అన్ని అర్హతలకు సరిపోవడం లేదు. కారణాలను పరిశీలించండి.'
        : 'Your profile does not meet every listed requirement. Review the reasons below.',
    isDemo: false,
  })
})

export default router
