import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { PageHeader } from '@yuvatha/ui'
import { AdminRoster, AuditStream, LiveKpis, SystemHealth } from './panels'
import { SchemeBuilder } from './SchemeBuilder'

const sections = [
  ['live-kpis', 'Live figures'],
  ['audit-stream', 'Audit stream'],
  ['admin-roster', 'Administrators'],
  ['scheme-builder', 'Scheme builder'],
  ['system-health', 'System health'],
]

export default function CommandCenterPage() {
  const { hash } = useLocation()

  // The command palette links straight to a panel (#scheme-builder, #audit-stream).
  useEffect(() => {
    if (!hash) return
    const target = document.getElementById(hash.slice(1))
    if (!target) return
    target.scrollIntoView?.({ block: 'start' })
    ;(target.querySelector('input, select, textarea') || target.querySelector('button'))?.focus({
      preventScroll: true,
    })
  }, [hash])

  return (
    <div className="grid gap-5 text-text-primary">
      <PageHeader
        eyebrow="Super Admin"
        title="Command center"
        description="Statewide figures, every administrative action as it happens, administrator accounts, new schemes and the health of the platform."
      />
      <nav aria-label="Command center sections">
        <ul className="flex flex-wrap gap-2 text-sm">
          {sections.map(([id, label]) => (
            <li key={id}>
              <a
                href={`#${id}`}
                className="inline-flex min-h-9 items-center rounded-full border border-border px-3 font-semibold hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <LiveKpis />
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <AuditStream />
        <div className="grid gap-5">
          <SystemHealth />
          <AdminRoster />
        </div>
      </div>
      <SchemeBuilder />
    </div>
  )
}
