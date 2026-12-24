// Real-time contract shared by the API (Socket.IO server) and every client.
// Payloads carry identifiers and statuses only: never names, mobile numbers, Aadhaar or remarks.

export const REALTIME_EVENTS = Object.freeze({
  applicationCreated: 'application.created',
  applicationStatusChanged: 'application.status_changed',
  documentVerified: 'document.verified',
  notificationCreated: 'notification.created',
  reportReady: 'report.ready',
  schemeChanged: 'scheme.changed',
  studentRegistered: 'student.registered',
})

// Deprecated: emitted alongside the events above so older clients keep working.
export const LEGACY_REALTIME_EVENTS = Object.freeze({
  applicationChanged: 'application:changed',
  notificationNew: 'notification:new',
  adminAccountsChanged: 'admin:accounts:changed',
})

export const realtimeRooms = Object.freeze({
  student: (id) => `student:${id}`,
  students: 'students',
  itda: (id) => `itda:${id}`,
  state: (id) => `state:${id}`,
  super: 'super',
  // Private room every authenticated socket joins (also the legacy notification room).
  user: (id) => `user:${id}`,
})

// The State Admin only sees an application once the ITDA has forwarded it.
export const STATE_VISIBLE_STATUSES = Object.freeze([
  'itda_verified',
  'state_approved',
  'state_rejected',
  // Workflow extension: states the State Admin acts on or follows.
  'returned_to_itda',
  'appealed',
  'sanctioned',
  'payment_initiated',
  'paid',
  'payment_failed',
])

// Exponential backoff with full jitter, for reconnecting sockets.
export function reconnectDelay(attempt, { base = 1000, max = 30_000, random = Math.random } = {}) {
  const ceiling = Math.min(max, base * 2 ** Math.max(0, attempt))
  return Math.round(base / 2 + random() * (ceiling - base / 2))
}
