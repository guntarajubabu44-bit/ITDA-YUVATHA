import { Router } from 'express'
import CallLog from '../models/CallLog.js'
import User from '../models/User.js'
import { config } from '../config/env.js'
import { providerReady } from '../services/exotelVoice.js'

const router = Router()
const logStatuses = new Set([
  'routing',
  'queued',
  'in-progress',
  'completed',
  'failed',
  'busy',
  'no-answer',
])

function httpError(status, message) {
  const error = new Error(message)
  error.status = status
  return error
}

function maskedPhone(value) {
  const digits = String(value || '').replace(/\D/g, '')
  return digits.length > 4 ? `${'*'.repeat(Math.min(8, digits.length - 4))}${digits.slice(-4)}` : ''
}

function staffScope(scope) {
  return {
    role: 'itda_admin',
    status: 'active',
    $or: [{ itdaId: scope.itdaCode }, ...(scope.itdaId ? [{ assignedItda: scope.itdaId }] : [])],
  }
}

async function expireCallReservations(scope) {
  const now = new Date()
  const expired = await User.find({
    ...staffScope(scope),
    callActiveCallId: { $ne: null },
    callReservedUntil: { $lte: now },
  })
    .select('_id callActiveCallId')
    .lean()
  for (const admin of expired) {
    const released = await User.updateOne(
      {
        _id: admin._id,
        callActiveCallId: admin.callActiveCallId,
        callReservedUntil: { $lte: now },
      },
      { $set: { callActiveCallId: null, callReservedUntil: null } },
    )
    if (released.modifiedCount) {
      await CallLog.updateOne(
        { _id: admin.callActiveCallId, status: { $in: ['routing', 'queued', 'in-progress'] } },
        { $set: { status: 'no-answer', lastCallbackAt: now } },
      )
    }
  }
}

router.get('/availability', async (request, response) => {
  const scope = request.adminScope
  if (!scope?.itdaCode) throw httpError(403, 'An ITDA assignment is required.')
  await expireCallReservations(scope)
  const staff = await User.find(staffScope(scope))
    .select('_id fullName name callAvailability callActiveCallId callReservedUntil')
    .sort({ fullName: 1, name: 1 })
    .lean()
  return response.json({
    available: request.user.callAvailability === 'available',
    voiceConfigured: providerReady(config) && Boolean(config.exotelBackupPhone),
    staff: staff.map((admin) => ({
      id: String(admin._id),
      name: admin.fullName || admin.name,
      available:
        admin.callAvailability === 'available' &&
        (!admin.callActiveCallId || new Date(admin.callReservedUntil) <= new Date()),
      onCall: Boolean(admin.callActiveCallId) && new Date(admin.callReservedUntil) > new Date(),
    })),
  })
})

router.patch('/availability', async (request, response) => {
  if (typeof request.body?.available !== 'boolean') {
    throw httpError(400, 'Set available to true or false.')
  }
  request.user.callAvailability = request.body.available ? 'available' : 'unavailable'
  await request.user.save()
  return response.json({ available: request.user.callAvailability === 'available' })
})

router.get('/logs', async (request, response) => {
  const scope = request.adminScope
  if (!scope?.itdaCode) throw httpError(403, 'An ITDA assignment is required.')
  await expireCallReservations(scope)
  const page = Math.max(1, Number(request.query.page) || 1)
  const limit = Math.min(50, Math.max(1, Number(request.query.limit) || 20))
  const filter = { itdaId: scope.itdaCode }
  if (request.query.status) {
    if (!logStatuses.has(request.query.status)) throw httpError(400, 'Call status is invalid.')
    filter.status = request.query.status
  }
  const [items, total] = await Promise.all([
    CallLog.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('staffUserId', 'fullName name')
      .lean(),
    CallLog.countDocuments(filter),
  ])
  return response.json({
    items: items.map((call) => ({
      id: String(call._id),
      direction: call.direction,
      status: call.status,
      route: call.route,
      caller: maskedPhone(call.callerPhone),
      destination: maskedPhone(call.destinationPhone),
      studentId: call.studentId ? String(call.studentId) : null,
      staffName: call.staffUserId?.fullName || call.staffUserId?.name || '',
      createdAt: call.createdAt,
      updatedAt: call.updatedAt,
    })),
    pagination: { page, pageSize: limit, total, totalPages: Math.ceil(total / limit) },
  })
})

export default router
