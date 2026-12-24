function getCalendarDay(value, timeZone) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const values = Object.fromEntries(parts.map(({ type, value: partValue }) => [type, partValue]))
  return Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day))
}

export function daysUntilDeadline(deadline, now = new Date(), timeZone = 'Asia/Kolkata') {
  const deadlineDay = getCalendarDay(deadline, timeZone)
  const currentDay = getCalendarDay(now, timeZone)
  if (deadlineDay === null || currentDay === null) return null
  return Math.round((deadlineDay - currentDay) / 86400000)
}
