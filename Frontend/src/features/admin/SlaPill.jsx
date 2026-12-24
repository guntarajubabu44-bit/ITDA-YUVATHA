import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AlarmClock } from 'lucide-react'
import { slaState } from './sla'

const tones = {
  ok: 'bg-forest-100 text-forest-800',
  soon: 'bg-saffron-100 text-saffron-800',
  urgent: 'bg-red-100 text-red-800',
  overdue: 'bg-red-700 text-white',
}

// Re-renders every 30 seconds so the countdown stays current.
export function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(timer)
  }, [intervalMs])
  return now
}

export default function SlaPill({ dueAt, inverted = false }) {
  const { t } = useTranslation()
  const now = useNow()
  const state = slaState(dueAt, now)
  if (!state) return null
  const time = state.hours ? t('admin.queue.hoursMinutes', { hours: state.hours, minutes: state.minutes }) : t('admin.queue.minutes', { minutes: state.minutes })
  const label = state.level === 'overdue' ? t('admin.queue.overdue') : t('admin.queue.timeLeft', { time })
  return (
    <span
      className={`inline-flex min-h-7 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold ${inverted && state.level === 'ok' ? 'bg-white/15 text-white' : tones[state.level]}`}
      title={t('admin.queue.autoDecisionHint')}
    >
      <AlarmClock className="h-3.5 w-3.5" aria-hidden="true" />
      {label}
    </span>
  )
}
