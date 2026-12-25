import api from '../../services/axios'
import { normalizeOpportunity, unwrapResponse } from '../../services/backendApi'
import { useAuthStore } from '../../app/store'

const typeAliases = { job_fair: 'jobfair', skill: 'skill_course', apprenticeship: 'apprenticeship' }
const qualificationAliases = { any: undefined, intermediate: '12th_inter', degree: 'graduate', postgraduate: 'post_graduate' }
const categoryAliases = {
  group1: 'Group1-4', group2: 'Group1-4', group3: 'Group1-4', group4: 'Group1-4',
  'upsc-appsc': 'UPSC', 'skill-development': 'Computer', jobs: 'Computer',
  apprenticeships: 'Computer', 'job-fairs': 'Computer', 'sports-leadership': 'Sports',
}

function backendParams(params = {}) {
  const { q, ...rest } = params
  const mapped = { ...rest, ...(q ? { search: q } : {}) }
  if (mapped.type) mapped.type = typeAliases[mapped.type] || mapped.type
  if (mapped.qualification) mapped.qualification = qualificationAliases[mapped.qualification] || mapped.qualification
  if (mapped.category) mapped.category = categoryAliases[mapped.category] || mapped.category
  if (mapped.status === 'open') mapped.status = 'open'
  if (mapped.sort === 'newest') mapped.sort = '-publishedAt'
  return mapped
}

export function toOpportunity(scheme) {
  const firstItda = scheme.eligibility?.itdas?.[0]
  const deadline = scheme.endDate
  const daysUntilDeadline = deadline
    ? (new Date(deadline).getTime() - Date.now()) / (24 * 60 * 60 * 1000)
    : Infinity
  return {
    id: scheme.id,
    title: scheme.title,
    summary: scheme.description,
    description: scheme.description,
    type: 'scheme',
    status: daysUntilDeadline <= 7 ? 'closing' : 'open',
    deadline,
    startDate: scheme.startDate,
    endDate: scheme.endDate,
    itdaName: firstItda?.name || '',
    itdaId: firstItda?.code || '',
    itdaIds: (scheme.eligibility?.itdas || []).map((itda) => itda.code || itda.id),
    category: scheme.eligibility?.categories?.[0]?.toLowerCase() || '',
    ageMin: scheme.eligibility?.ageRange?.min,
    ageMax: scheme.eligibility?.ageRange?.max,
    qualification: scheme.eligibility?.education?.[0] || 'any',
    qualifications: scheme.eligibility?.education || [],
    requiredDocuments: scheme.requiredDocuments || [],
    isDemo: scheme.isDemo === true,
  }
}

export async function fetchOpportunities(params) {
<<<<<<< Updated upstream
  const { data } = await api.get('/schemes', { params: params.q ? { q: params.q } : {} })
  const filtered = (data.items || [])
    .map(toOpportunity)
    .filter((opportunity) => {
      if (params.type && !['all', 'scheme'].includes(params.type)) return false
      if (params.category && opportunity.category !== params.category.toLowerCase()) return false
      if (params.itda && opportunity.itdaIds.length && !opportunity.itdaIds.includes(params.itda)) return false
      if (params.qualification && params.qualification !== 'any') {
        const qualifications = opportunity.qualifications.map((value) => String(value).trim().toLowerCase())
        if (qualifications.length && !qualifications.includes(params.qualification.toLowerCase())) return false
      }
      if (params.mode) return false
      if (params.status && opportunity.status !== params.status) return false
      if (params.lastDate && new Date(opportunity.deadline) > new Date(`${params.lastDate}T23:59:59`)) return false
      return true
    })
    .sort((first, second) => {
      if (params.sort === 'deadline') return new Date(first.deadline) - new Date(second.deadline)
      return new Date(second.startDate) - new Date(first.startDate)
    })
  const page = Math.max(1, Number(params.page) || 1)
  const limit = Math.max(1, Number(params.limit) || 6)
  const total = filtered.length
  return {
    items: filtered.slice((page - 1) * limit, page * limit),
    pagination: { page, pageSize: limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    isDemo: data.isDemo === true || filtered.some((opportunity) => opportunity.isDemo),
  }
}

export async function fetchOpportunity(id) {
  const { data } = await api.get(`/schemes/${encodeURIComponent(id)}`)
  return toOpportunity(data.scheme)
}

export async function fetchOpportunityItdas() {
  const { data } = await api.get('/locations/itdas')
  return {
    ...data,
    items: (data.items || []).map((itda) => ({
      ...itda,
      id: itda.locationId || itda.id,
    })),
  }
}

// ---- Opportunities admins post (jobs, trainings, exams, events), for signed-in students ----

export const POSTED_OPPORTUNITY_TYPES = ['training', 'job', 'exam', 'skill', 'apprenticeship', 'job_fair']

export async function fetchStudentOpportunities(params = {}) {
  const query = Object.fromEntries(
    ['type', 'q', 'sort', 'page', 'limit', 'category', 'lastDate', 'status']
      .filter((key) => params[key] !== undefined && params[key] !== '')
      .map((key) => [key, params[key]]),
  )
  const { data } = await api.get('/student/opportunities', { params: query })
  return data
=======
  const personalized = params?.sort === 'relevance' && Boolean(useAuthStore.getState().user)
  const requestParams = params?.sort === 'relevance'
    ? { ...params, sort: personalized ? 'relevance' : 'newest' }
    : params
  const response = await api.get(personalized ? '/me/feed' : '/opportunities', { params: backendParams(requestParams) })
  const data = unwrapResponse(response)
  return { ...data, items: (data.items || []).map(normalizeOpportunity) }
}

export async function fetchOpportunityEligibility(id) {
  return unwrapResponse(await api.get(`/opportunities/${encodeURIComponent(id)}/eligibility`))
}

export async function fetchQuizOpportunityCount(params) {
  return unwrapResponse(await api.get('/opportunities/eligibility-count', { params }))
}

export async function reportOpportunityNotice(id, payload) {
  return unwrapResponse(await api.post(`/opportunities/${encodeURIComponent(id)}/report`, payload))
}

export async function fetchOpportunity(id) {
  const response = await api.get(`/opportunities/${encodeURIComponent(id)}`)
  return normalizeOpportunity(unwrapResponse(response))
>>>>>>> Stashed changes
}

export async function fetchStudentOpportunity(id) {
  const { data } = await api.get(`/student/opportunities/${encodeURIComponent(id)}`)
  return data.opportunity
}

export async function applyToOpportunity(id) {
  const { data } = await api.post(`/student/opportunities/${encodeURIComponent(id)}/applications`)
  return data.application
}

export async function fetchOpportunityApplications() {
  const { data } = await api.get('/student/opportunity-applications')
  return data
}

// Downloads through the signed-in API (the file is never public) and saves it locally.
export async function downloadOpportunityAttachment(id, filename = 'notice.pdf') {
  const { data } = await api.get(`/student/opportunities/${encodeURIComponent(id)}/attachment`, { responseType: 'blob' })
  const url = URL.createObjectURL(data)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
