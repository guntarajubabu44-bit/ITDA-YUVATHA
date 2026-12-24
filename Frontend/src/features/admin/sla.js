// Time left before the ITDA auto-decision acts on an application.
// Levels drive the colour of the countdown: plenty of time, getting close, urgent, overdue.
export const SLA_SOON_MINUTES = 120
export const SLA_URGENT_MINUTES = 30

export function slaState(dueAt, now = Date.now()) {
  if (!dueAt) return null
  const due = new Date(dueAt).getTime()
  if (Number.isNaN(due)) return null
  const minutesLeft = Math.floor((due - now) / 60_000)
  const level =
    minutesLeft < 0
      ? 'overdue'
      : minutesLeft < SLA_URGENT_MINUTES
        ? 'urgent'
        : minutesLeft < SLA_SOON_MINUTES
          ? 'soon'
          : 'ok'
  const absolute = Math.abs(minutesLeft)
  return { level, minutesLeft, hours: Math.floor(absolute / 60), minutes: absolute % 60 }
}

// Applications in the queue that are close to (or past) their auto-decision time.
export function countSlaLevels(items = [], now = Date.now()) {
  const counts = { ok: 0, soon: 0, urgent: 0, overdue: 0 }
  for (const item of items) {
    const state = slaState(item.decisionDueAt, now)
    if (state) counts[state.level] += 1
  }
  return counts
}
