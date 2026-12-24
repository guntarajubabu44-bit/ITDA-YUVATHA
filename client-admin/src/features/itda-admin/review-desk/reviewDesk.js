// Pure helpers for the ITDA Review Desk. They only read the shapes GET /itda/applications and
// GET /itda/applications/:id already return, so the desk needs no new API.

// The server lets an ITDA verify documents while an application is submitted or under review,
// and forward it only once it is under review with every document verified.
export const actionableStatuses = ['submitted', 'under_itda_review']

export const builtInViews = [
  { id: 'action', label: 'Needs action', statuses: actionableStatuses },
  { id: 'new', label: 'New submissions', status: 'submitted' },
  { id: 'review', label: 'Under review', status: 'under_itda_review' },
  { id: 'ready', label: 'Ready to forward', status: 'under_itda_review', readyOnly: true },
  { id: 'waiting', label: 'Waiting on student', status: 'more_info_needed' },
  { id: 'forwarded', label: 'Forwarded to State', status: 'itda_verified' },
]

export function isFullyVerified(item) {
  return item.documentCount > 0 && item.verifiedDocumentCount === item.documentCount
}

export function canForward(item) {
  return item?.status === 'under_itda_review' && isFullyVerified(item)
}

export function queueParams(view, filters) {
  return {
    page: 1,
    limit: 100,
    ...(view.status ? { status: view.status } : {}),
    ...(filters.q ? { q: filters.q } : {}),
  }
}

export function filterQueue(items = [], view, filters = {}) {
  return items.filter(
    (item) =>
      (!view.statuses || view.statuses.includes(item.status)) &&
      (!view.readyOnly || canForward(item)) &&
      (!filters.mandal || item.mandal === filters.mandal) &&
      (!filters.scheme || item.scheme?.id === filters.scheme),
  )
}

export function uniqueOptions(items, read) {
  const options = new Map()
  for (const item of items) {
    const option = read(item)
    if (option?.value && !options.has(option.value)) options.set(option.value, option)
  }
  return [...options.values()].sort((first, second) => first.label.localeCompare(second.label))
}

// Required documents come from the scheme; anything the student uploaded beyond those is listed
// too, so nothing submitted is left out of the checklist.
export function documentChecklist(application) {
  const documents = application?.documents || []
  const required = application?.schemeId?.requiredDocuments || []
  const used = new Set()
  const rows = required.map((type) => {
    const document = documents.find(
      (candidate) =>
        !used.has(String(candidate._id)) &&
        String(candidate.type).toLocaleLowerCase() === String(type).toLocaleLowerCase(),
    )
    if (document) used.add(String(document._id))
    return { key: `required-${type}`, type, required: true, document: document || null }
  })
  for (const document of documents) {
    if (!used.has(String(document._id))) {
      rows.push({ key: String(document._id), type: document.type, required: false, document })
    }
  }
  return rows
}

export function nextPendingDocument(application, afterId) {
  const documents = application?.documents || []
  const start = Math.max(
    0,
    documents.findIndex((document) => String(document._id) === String(afterId)),
  )
  const ordered = [...documents.slice(start + 1), ...documents.slice(0, start + 1)]
  return ordered.find((document) => document.verifiedStatus !== 'verified') || null
}

export const remarkTemplates = [
  {
    id: 'blurry',
    purpose: 'reject',
    label: 'Document unreadable',
    text: 'The uploaded document is blurred or cut off. Upload a clear photo or scan showing all four corners.',
  },
  {
    id: 'name-mismatch',
    purpose: 'reject',
    label: 'Name does not match',
    text: 'The name on this document does not match the applicant profile. Upload a document in the applicant’s name or correct the profile.',
  },
  {
    id: 'expired',
    purpose: 'reject',
    label: 'Document expired',
    text: 'This certificate has expired. Upload a currently valid certificate.',
  },
  {
    id: 'wrong-document',
    purpose: 'reject',
    label: 'Wrong document',
    text: 'The file uploaded is not the requested document. Upload the correct document.',
  },
  {
    id: 'more-info',
    purpose: 'application',
    label: 'Ask for missing details',
    text: 'Some details needed for this scheme are missing. Update your profile and resubmit the listed documents.',
  },
  {
    id: 'verified-note',
    purpose: 'forward',
    label: 'All documents checked',
    text: 'All documents were checked against the originals and found in order.',
  },
]

const storageKey = 'yuvatha-itda-review-views'

export function loadSavedViews() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(storageKey) || '[]')
    return Array.isArray(parsed)
      ? parsed.filter(
          (view) => view && typeof view.id === 'string' && typeof view.label === 'string',
        )
      : []
  } catch {
    return []
  }
}

export function storeSavedViews(views) {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(views))
  } catch {
    // Saved views stay for this visit only.
  }
}

// A single-key shortcut must never fire while the person is typing or a dialog is open.
export function shortcutFor(event) {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return null
  const target = event.target
  if (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  ) {
    return null
  }
  if (document.querySelector('[role="dialog"]')) return null
  const key = event.key.length === 1 ? event.key.toLocaleLowerCase() : event.key
  return (
    { j: 'next', k: 'previous', v: 'verify', r: 'reject', f: 'forward', '?': 'help' }[key] || null
  )
}

export function statusLabel(status = '') {
  return status.replaceAll('_', ' ')
}

export function statusVariant(status) {
  if (['itda_verified', 'state_approved', 'verified'].includes(status)) return 'approved'
  if (['itda_rejected', 'state_rejected', 'rejected'].includes(status)) return 'rejected'
  if (['submitted', 'under_itda_review', 'more_info_needed', 'pending'].includes(status))
    return 'pending'
  return 'neutral'
}
