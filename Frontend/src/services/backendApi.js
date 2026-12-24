import i18n from '../i18n'

/** @typedef {import('./generated/api').paths} BackendPaths */

export function unwrapResponse(response) {
  return response?.data?.data ?? response?.data ?? response
}

export function localizeValue(value) {
  if (!value || typeof value !== 'object') return value ?? ''
  return value[i18n.language] || value.en || value.te || ''
}

export function normalizeOpportunity(item) {
  if (!item) return item
  const itdaId = item.itda?._id || item.itda || null
  const typeMap = { jobfair: 'job_fair', skill_course: 'skill', coaching: 'training', internship: 'apprenticeship' }
  return {
    ...item,
    id: item.id || item._id,
    title: localizeValue(item.title),
    summary: localizeValue(item.summary || item.description),
    description: localizeValue(item.description),
    type: typeMap[item.type] || item.type,
    deadline: item.deadline || item.lastDate,
    ageMin: item.ageMin ?? item.eligibility?.minAge,
    ageMax: item.ageMax ?? item.eligibility?.maxAge,
    qualification: item.qualification || item.eligibility?.qualifications?.[0] || '',
    itdaId,
    itdaName: item.itdaName || item.itda?.name || '',
    status: item.status === 'published' ? 'open' : item.status,
    documents: item.documents || item.attachments || [],
  }
}

export function normalizeApplication(item) {
  if (!item) return item
  const opportunity = item.opportunity || {}
  return {
    ...item,
    id: item.id || item._id,
    opportunityId: item.opportunityId || opportunity._id || opportunity.id,
    title: item.title || localizeValue(opportunity.title),
    opportunityTitle: item.opportunityTitle || localizeValue(opportunity.title),
    submittedAt: item.submittedAt || item.appliedAt || item.createdAt,
    timeline: item.timeline || (item.statusHistory || []).map((entry) => ({ status: entry.status, date: entry.changedAt, remarks: entry.remarks })),
    itdaName: item.itdaName || item.itda?.name || '',
  }
}
