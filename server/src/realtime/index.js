import {
  LEGACY_REALTIME_EVENTS,
  REALTIME_EVENTS,
  STATE_VISIBLE_STATUSES,
  realtimeRooms,
} from '@yuvatha/shared/realtime'
import Itda from '../models/Itda.js'
import { logger } from '../utils/logger.js'
import { publicNotification } from '../utils/publicNotification.js'

export { REALTIME_EVENTS, realtimeRooms }

let registeredIo = null

// server.js registers the Socket.IO server once, so jobs without a request can publish too.
export function setRealtimeServer(io) {
  registeredIo = io || null
}

// `source` may be an Express request, `{ app }`, an Express app, or a Socket.IO server.
export function resolveRealtimeServer(source) {
  if (source && typeof source.to === 'function' && typeof source.emit === 'function') return source
  const app = source?.app || (typeof source?.set === 'function' ? source : null)
  const fromApp = typeof app?.get === 'function' ? app.get('io') : null
  return fromApp || registeredIo
}

function ids(values) {
  return [...new Set(values.filter(Boolean).map(String))]
}

// Emit one event to a set of rooms. A socket in several of those rooms receives it once.
export function publish(source, event, payload, rooms) {
  const io = resolveRealtimeServer(source)
  const targets = ids(rooms)
  if (!io || !targets.length) return false
  try {
    io.to(targets).emit(event, payload)
    return true
  } catch (error) {
    logger.warn('Unable to publish a real-time event.', { event, message: error.message })
    return false
  }
}

// Events are queued while a write is in progress and sent only after it has committed,
// so no client ever hears about a change that was rolled back.
export function createEventBuffer() {
  const queued = []
  return {
    add(event, payload, rooms) {
      queued.push({ event, payload, rooms })
    },
    get size() {
      return queued.length
    },
    discard() {
      queued.length = 0
    },
    flush(source) {
      for (const { event, payload, rooms } of queued.splice(0))
        publish(source, event, payload, rooms)
    },
  }
}

const stateCache = new Map()
const stateCacheMs = 10 * 60 * 1000

export function clearRealtimeCaches() {
  stateCache.clear()
}

async function stateIdForItda(itdaId) {
  if (!itdaId) return null
  const key = String(itdaId)
  const cached = stateCache.get(key)
  if (cached && cached.expiresAt > Date.now()) return cached.stateId
  try {
    const itda = await Itda.findById(key).select('stateId').lean()
    const stateId = itda?.stateId ? String(itda.stateId) : null
    stateCache.set(key, { stateId, expiresAt: Date.now() + stateCacheMs })
    return stateId
  } catch (error) {
    logger.warn('Unable to resolve the State for a real-time event.', { message: error.message })
    return null
  }
}

function refId(value) {
  return value?._id || value || null
}

function applicationPayload(application) {
  return {
    applicationId: String(application._id),
    applicationNo: application.applicationNo || null,
    status: application.status,
    itdaId: refId(application.itdaId) ? String(refId(application.itdaId)) : null,
    schemeId: refId(application.schemeId) ? String(refId(application.schemeId)) : null,
    updatedAt: application.updatedAt || null,
  }
}

export function queueApplicationCreated(buffer, application) {
  buffer.add(REALTIME_EVENTS.applicationCreated, applicationPayload(application), [
    realtimeRooms.student(refId(application.studentId)),
    realtimeRooms.itda(refId(application.itdaId)),
    realtimeRooms.super,
  ])
}

export async function queueApplicationStatusChanged(
  buffer,
  application,
  { fromStatus, automatic = false, source, includeStudent = true } = {},
) {
  const rooms = [
    realtimeRooms.itda(refId(application.itdaId)),
    realtimeRooms.super,
  ]
  if (includeStudent) rooms.push(realtimeRooms.student(refId(application.studentId)))
  const stateCares = [fromStatus, application.status].some((status) =>
    STATE_VISIBLE_STATUSES.includes(status),
  )
  // Skip the lookup when nobody could be listening (tests, scripts).
  if (stateCares && resolveRealtimeServer(source)) {
    const stateId = await stateIdForItda(refId(application.itdaId))
    if (stateId) rooms.push(realtimeRooms.state(stateId))
  }
  buffer.add(
    REALTIME_EVENTS.applicationStatusChanged,
    { ...applicationPayload(application), fromStatus: fromStatus || null, automatic },
    rooms,
  )
}

export function publishDocumentVerified(source, { document, application }) {
  return publish(
    source,
    REALTIME_EVENTS.documentVerified,
    {
      documentId: String(document._id),
      applicationId: String(application._id),
      applicationNo: application.applicationNo || null,
      type: document.type,
      verifiedStatus: document.verifiedStatus,
      updatedAt: document.updatedAt || null,
    },
    [
      realtimeRooms.student(refId(application.studentId)),
      realtimeRooms.itda(refId(application.itdaId)),
      realtimeRooms.super,
    ],
  )
}

// Sent only to the recipient. Also emits the deprecated `notification:new` for older clients.
export function publishNotificationCreated(source, notification) {
  const recipientId = String(notification.recipientId || notification.userId)
  const payload = publicNotification(notification)
  publish(source, LEGACY_REALTIME_EVENTS.notificationNew, payload, [
    realtimeRooms.user(recipientId),
  ])
  return publish(source, REALTIME_EVENTS.notificationCreated, payload, [
    realtimeRooms.student(recipientId),
    realtimeRooms.user(recipientId),
  ])
}

export function publishSchemeChanged(source, scheme) {
  const payload = {
    schemeId: String(scheme._id),
    status: scheme.status,
    title: scheme.title,
    startDate: scheme.startDate || null,
    endDate: scheme.endDate || null,
    updatedAt: scheme.updatedAt || new Date(),
  }
  const rooms = [realtimeRooms.students, realtimeRooms.super]
  if (scheme.ownerItdaId || scheme.targetItdaId) {
    rooms.push(realtimeRooms.itda(refId(scheme.ownerItdaId || scheme.targetItdaId)))
  }
  return publish(source, REALTIME_EVENTS.schemeChanged, payload, rooms)
}

// A student finished registering (mobile verified). Tells the student's ITDA, its State and
// the Super Admin so their student lists and counts refresh. Identifiers only, no personal data.
export async function publishStudentRegistered(source, user) {
  if (!resolveRealtimeServer(source)) return false
  let itda = null
  try {
    const locationItdaId = user.location?.itdaId ? String(user.location.itdaId) : ''
    itda =
      (locationItdaId && (await Itda.findById(locationItdaId).select('_id code stateId').lean())) ||
      (user.itdaId
        ? await Itda.findOne({ code: user.itdaId }).select('_id code stateId').lean()
        : null)
  } catch (error) {
    logger.warn('Unable to resolve the ITDA for a registration event.', { message: error.message })
  }
  const rooms = [
    realtimeRooms.super,
    user.itdaId && realtimeRooms.itda(user.itdaId),
    itda?._id && realtimeRooms.itda(itda._id),
    itda?.stateId && realtimeRooms.state(itda.stateId),
  ]
  return publish(
    source,
    REALTIME_EVENTS.studentRegistered,
    {
      studentId: String(user._id),
      itdaId: itda?._id ? String(itda._id) : null,
      itdaCode: user.itdaId || null,
      registeredAt: new Date().toISOString(),
    },
    rooms,
  )
}

// Sent only to the admin who asked for the report.
export function publishReportReady(source, { userId, report, format }) {
  return publish(
    source,
    REALTIME_EVENTS.reportReady,
    { report, format, generatedAt: new Date().toISOString() },
    [realtimeRooms.user(userId)],
  )
}
