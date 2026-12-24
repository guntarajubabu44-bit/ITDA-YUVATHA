// Plain-language status information and "what should I do next" logic for the student home,
// tracker and progress trail. Pure functions so they are easy to test.

// Statuses come from @yuvatha/shared/application. `stage` is the index of the trail step the
// student is on: 0 account, 1 profile, 2 apply, 3 ITDA check, 4 state decision, 5 all done.
export const TRAIL_STEPS = ['account', 'profile', 'apply', 'itda', 'state']
export const statusInfo = {
  submitted: { tone: 'pending', stage: 3 },
  under_itda_review: { tone: 'pending', stage: 3 },
  more_info_needed: { tone: 'action', stage: 3 },
  itda_verified: { tone: 'pending', stage: 4 },
  itda_rejected: { tone: 'rejected', stage: 3 },
  state_approved: { tone: 'approved', stage: 5 },
  state_rejected: { tone: 'rejected', stage: 4 },
  withdrawn: { tone: 'neutral', stage: 2 },
}

export function statusTone(status) {
  return statusInfo[status]?.tone || 'neutral'
}

export const pillVariant = {
  pending: 'pending',
  action: 'pending',
  approved: 'approved',
  rejected: 'rejected',
  neutral: 'neutral',
}

export const PROFILE_FIELDS = [
  'fullName',
  'dateOfBirth',
  'gender',
  'category',
  'education',
  'districtId',
  'mandalId',
  'villageId',
  'address',
]

export function profileIsComplete(profile) {
  return Boolean(profile) && PROFILE_FIELDS.every((field) => Boolean(profile[field]))
}

export function profilePercent(profile) {
  if (!profile) return 0
  if (typeof profile.profileCompletePercent === 'number') return profile.profileCompletePercent
  return Math.round(
    (PROFILE_FIELDS.filter((field) => Boolean(profile[field])).length / PROFILE_FIELDS.length) *
      100,
  )
}

// The trail: account → profile → applied → ITDA check → state decision.
// Returns the index of the step the student is on now (0-based) and whether it is blocked.
export function trailPosition({ profile, applications = [] }) {
  if (!profileIsComplete(profile)) return { current: 1, blocked: false }
  const active = latestActive(applications)
  if (!active) return { current: 2, blocked: false }
  const info = statusInfo[active.status] || statusInfo.submitted
  const blocked = info.tone === 'action' || info.tone === 'rejected'
  return { current: info.stage, blocked, application: active }
}

export function latestActive(applications = []) {
  return [...applications]
    .filter((application) => application.status !== 'withdrawn')
    .sort((first, second) => new Date(second.updatedAt || 0) - new Date(first.updatedAt || 0))[0]
}

// One clear next action, in priority order.
export function nextStep({ profile, applications = [], matches = [], drafts = [] }) {
  if (!profileIsComplete(profile)) {
    return { kind: 'profile', to: '/profile', percent: profilePercent(profile) }
  }
  const needsInfo = applications.find((application) => application.status === 'more_info_needed')
  if (needsInfo) {
    return { kind: 'moreInfo', to: `/applications/${needsInfo.id}`, application: needsInfo }
  }
  const draft = drafts[0]
  if (draft) return { kind: 'draft', to: `/schemes/${draft.schemeId}/apply`, draft }
  const appliedSchemeIds = new Set(
    applications
      .filter((application) => application.status !== 'withdrawn')
      .map((application) => application.scheme?.id),
  )
  const match = matches.find(
    ({ scheme, result }) => result.eligible && !appliedSchemeIds.has(scheme.id),
  )
  if (match) return { kind: 'apply', to: `/schemes/${match.scheme.id}/apply`, scheme: match.scheme }
  const active = latestActive(applications)
  if (active) return { kind: 'track', to: `/applications/${active.id}`, application: active }
  return { kind: 'explore', to: '/schemes' }
}

export function daysUntil(date, today = new Date()) {
  const end = new Date(date)
  if (Number.isNaN(end.getTime())) return null
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const startOfEnd = new Date(end.getFullYear(), end.getMonth(), end.getDate())
  return Math.round((startOfEnd - startOfToday) / 86_400_000)
}

// Required documents that ITDA rejected, or that were never uploaded.
export function documentsToFix(application) {
  if (!application) return []
  const byType = new Map((application.documents || []).map((document) => [document.type, document]))
  const required = application.requiredDocuments?.length
    ? application.requiredDocuments
    : [...byType.keys()]
  return required
    .map((type) => ({ type, document: byType.get(type) }))
    .filter(({ document }) => !document || document.verifiedStatus === 'rejected')
}
