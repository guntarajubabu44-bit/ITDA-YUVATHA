import { http, HttpResponse } from 'msw'
import { localize, mockItdas, mockOpportunities, mockStats } from './data'
import { getEligibility, rankOpportunities } from '../features/youth/matching'
import {
  initialDemoApplications,
  initialDemoSavedOpportunityIds,
  initialDemoYouthProfile,
} from './youthData'
import {
  demoAdminApplications,
  demoAdminUsers,
  demoAdminYouth,
  demoAuditLogs,
} from './adminData'

const languageFrom = (request) => /^en(?:[-,;]|$)/i.test(request.headers.get('accept-language')?.trim() || '') ? 'en' : 'te'
let demoYouthProfile = { ...initialDemoYouthProfile, notificationPreferences: { ...initialDemoYouthProfile.notificationPreferences } }
let demoYouthDocuments = []
let demoApplications = initialDemoApplications.map((application) => ({ ...application, timeline: [...application.timeline] }))
let demoSavedOpportunityIds = [...initialDemoSavedOpportunityIds]
let demoReminders = { threeDay: true, oneDay: true }
let demoPushTokens = new Set()
let demoAdminOpportunities = mockOpportunities.map((item, index) => ({
  ...item,
  status: item.status === 'closed' ? 'closed' : 'published',
  channels: ['dashboard', ...(index % 2 ? ['email'] : [])],
  estimatedRecipients: 12 + index * 3,
  deliveryReport: null,
  isDemo: true,
}))
let demoItdas = mockItdas.map((item) => ({ ...item, active: true }))
let demoOpportunityApplications = []
let demoAdminUsersState = demoAdminUsers.map((item) => ({ ...item }))
const demoSuperAdminStates = [{ _id: 'demo-andhra-pradesh', code: 'AP', name: 'Andhra Pradesh', active: true }]
let demoAdminApplicationsState = demoAdminApplications.map((item, index) => ({
  ...item,
  // Spread demo deadlines so the queue shows every countdown colour.
  decisionClockAt: new Date(Date.now() - ((index * 47) % 330) * 60_000).toISOString(),
}))
const DEMO_SLA_HOURS = 5
const demoReviewedStatuses = ['itda_verified', 'state_approved', 'state_rejected']
const demoApplicationDocuments = new Map(demoAdminApplications.map((item, index) => [item.id, [
  { id: `${item.id}-aadhaar`, type: 'Aadhaar card', verifiedStatus: demoReviewedStatuses.includes(item.status) || index % 3 === 0 ? 'verified' : 'pending', remark: '' },
  { id: `${item.id}-caste`, type: 'Caste certificate', verifiedStatus: demoReviewedStatuses.includes(item.status) ? 'verified' : 'pending', remark: '' },
]]))

function demoQueueRecord(item, language) {
  const documents = demoApplicationDocuments.get(item.id) || []
  const pending = ['submitted', 'under_itda_review'].includes(item.status)
  return {
    ...item,
    itdaName: localize(item.itdaName, language),
    mandalName: localize(item.mandalName, language),
    opportunityTitle: localize(demoAdminOpportunities.find((opportunity) => opportunity.id === item.opportunityId)?.title || item.opportunityTitle, language),
    decisionDueAt: pending ? new Date(new Date(item.decisionClockAt).getTime() + DEMO_SLA_HOURS * 3_600_000).toISOString() : null,
    documentCount: documents.length,
    verifiedDocumentCount: documents.filter((document) => document.verifiedStatus === 'verified').length,
  }
}

// A small picture standing in for an uploaded document in demo mode.
function demoDocumentSvg(document) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400"><rect width="600" height="400" rx="24" fill="#eef7f1"/><rect x="24" y="24" width="552" height="352" rx="16" fill="#fff" stroke="#b9dfc6" stroke-width="2"/><text x="300" y="170" font-family="sans-serif" font-size="30" font-weight="700" text-anchor="middle" fill="#125738">${document.type}</text><text x="300" y="220" font-family="sans-serif" font-size="18" text-anchor="middle" fill="#66736b">Sample document (demo data)</text></svg>`
}
let demoAuditLogsState = [...demoAuditLogs]
const demoOtpChallenges = new Map()
const demoRegisteredAccounts = new Map()
const demoRegisteredProfiles = new Map()
const demoSuperAdminAccounts = []
let demoInitialSuperAdminSetupComplete = false
let activeDemoUser = null
let demoOtpCounter = 0
const createDemoOtpChallenge = (user, purpose = 'login') => {
  const challengeId = `demo-otp-${++demoOtpCounter}`
  demoOtpChallenges.set(challengeId, { user, purpose })
  return { challengeId, expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(), testOtp: '123456' }
}
function getDemoStudentAccount(identifier) {
  const value = String(identifier || '').trim()
  const digits = value.replace(/\D/g, '')
  const nationalNumber = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits
  const isMobile = /^[6-9]\d{9}$/.test(nationalNumber)
  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
  if (!isMobile && !isEmail) return null
  const registeredAccount = demoRegisteredAccounts.get(
    isMobile ? `mobile:${nationalNumber}` : `email:${value.toLowerCase()}`,
  )
  if (registeredAccount) return { ...registeredAccount }
  return {
    id: demoYouthProfile.id,
    name: demoYouthProfile.fullName,
    role: 'youth',
    email: isEmail ? value : demoYouthProfile.email,
    mobile: isMobile ? nationalNumber : demoYouthProfile.mobile,
    profileComplete: true,
    isDemo: true,
  }
}
function getActiveDemoProfile() {
  return activeDemoUser?.isRegistered
    ? demoRegisteredProfiles.get(activeDemoUser.id)
    : demoYouthProfile
}
let demoNotifications = mockOpportunities.slice(0, 7).map((opportunity, index) => {
  const itda = mockItdas.find((entry) => entry.id === opportunity.itdaId)
  return {
    id: `demo-notification-${opportunity.id}`,
    title: opportunity.title,
    body: opportunity.summary,
    type: opportunity.type === 'exam' ? 'exam' : ['training', 'skill'].includes(opportunity.type) ? 'training' : ['job', 'apprenticeship', 'job_fair'].includes(opportunity.type) ? 'job' : 'alert',
    category: opportunity.category,
    itdaId: opportunity.itdaId,
    itdaName: itda?.name,
    ageRange: { min: opportunity.ageMin, max: opportunity.ageMax },
    qualification: opportunity.qualification,
    deadline: opportunity.deadline?.slice(0, 10),
    opportunityId: opportunity.id,
    createdAt: new Date(Date.now() - index * 86_400_000).toISOString(),
    isRead: index > 3,
    isDemo: true,
  }
})
demoNotifications.push({
  id: 'demo-notification-account-update',
  title: { en: 'Your profile is ready for new opportunities', te: 'మీ ప్రొఫైల్ కొత్త అవకాశాలకు సిద్ధంగా ఉంది' },
  body: { en: 'Keep your interests and qualification up to date to receive relevant updates.', te: 'సంబంధిత అప్‌డేట్‌ల కోసం మీ ఆసక్తులు, విద్యార్హతను తాజాగ ఉంచండి.' },
  type: 'alert',
  createdAt: new Date(Date.now() - 8 * 86_400_000).toISOString(),
  isRead: false,
  isDemo: true,
})

function demoNotificationPreferences() {
  const saved = demoYouthProfile.notificationPreferences || {}
  return {
    channels: {
      dashboard: saved.dashboard ?? true,
      sms: saved.sms ?? false,
      whatsapp: saved.whatsapp ?? false,
      email: saved.email ?? false,
      push: saved.push ?? false,
    },
    categories: saved.categories || demoYouthProfile.interests || [],
    isDemo: true,
  }
}

function paginateAdmin(items, url) {
  const page = Math.max(1, Number(url.searchParams.get('page')) || 1)
  const pageSize = Math.min(1000, Math.max(1, Number(url.searchParams.get('limit')) || 20))
  const totalPages = Math.ceil(items.length / pageSize)
  const start = (page - 1) * pageSize
  return {
    items: items.slice(start, start + pageSize),
    pagination: { page, pageSize, total: items.length, totalPages },
  }
}

function adminScopeFilter(items, url) {
  const itdaId = url.searchParams.get('itdaId')
  return itdaId ? items.filter((item) => item.itdaId === itdaId) : items
}

function adminItdaName(itdaId, language) {
  return localize(demoItdas.find((item) => item.id === itdaId)?.name, language) || null
}

function localizeAdminYouth(youth, language) {
  const itda = demoItdas.find((item) => item.id === youth.itdaId)
  const mandal = itda?.mandals?.find((item) => item.id === youth.mandalId)
  return {
    ...youth,
    itdaName: localize(itda?.name || youth.itdaName, language),
    mandalName: localize(mandal?.name || youth.mandalName, language),
    isDemo: true,
  }
}

function youthMatchesTargeting(youth, targeting = {}, itdaScope = '') {
  const itdaIds = targeting.itdaIds || []
  const mandalIds = targeting.mandalIds || []
  const panchayatIds = targeting.panchayatIds || []
  const villageIds = targeting.villageIds || []
  const categories = targeting.categories || targeting.interests || []
  if (itdaScope && youth.itdaId !== itdaScope) return false
  if (itdaIds.length && !itdaIds.includes(youth.itdaId)) return false
  if (mandalIds.length && !mandalIds.includes(youth.mandalId || youth.censusLocation?.mandalCode)) return false
  if (panchayatIds.length && !panchayatIds.includes(youth.panchayatId || youth.location?.panchayatId)) return false
  if (villageIds.length && !villageIds.includes(youth.villageId || youth.location?.villageId || youth.censusLocation?.villageRecordId)) return false
  if (youth.age < (Number(targeting.ageMin) || 18) || youth.age > (Number(targeting.ageMax) || 30)) return false
  if (targeting.qualifications?.length && !targeting.qualifications.includes(youth.qualification)) return false
  if (categories.length && !categories.some((category) => youth.interests?.includes(category))) return false
  if (targeting.gender && youth.gender !== targeting.gender) return false
  return true
}

function matchingYouth(targeting = {}, itdaScope = '') {
  return demoAdminYouth.filter((youth) => youthMatchesTargeting(youth, targeting, itdaScope))
}

function auditAdminAction(action, target, itdaId = null) {
  demoAuditLogsState = [{
    id: `audit-${Date.now()}`,
    action,
    actor: 'Sample Administrator',
    itdaId,
    itdaName: itdaId ? demoItdas.find((item) => item.id === itdaId)?.name : null,
    target,
    createdAt: new Date().toISOString(),
    isDemo: true,
  }, ...demoAuditLogsState]
}

function demoVisibleOpportunities() {
  return demoAdminOpportunities.filter((item) => ['training', 'job', 'exam', 'skill', 'apprenticeship', 'job_fair'].includes(item.type)
    && ['published', 'closed'].includes(item.status)
    && getEligibility(getActiveDemoProfile(), { ...item, status: 'open' }).eligible)
}

function demoStudentOpportunity(item, language, { detail = false } = {}) {
  const application = demoOpportunityApplications.find((entry) => entry.opportunityId === item.id && entry.status !== 'withdrawn')
  const deadline = item.deadline ? new Date(item.deadline) : null
  const open = item.status !== 'closed' && (!deadline || deadline.getTime() >= Date.now())
  const record = {
    id: item.id,
    source: 'itda',
    title: localize(item.title, language),
    summary: localize(item.summary || item.description, language),
    type: item.type,
    status: !open ? 'closed' : deadline && deadline.getTime() - Date.now() <= 7 * 86_400_000 ? 'closing' : 'open',
    deadline: item.deadline || null,
    startDate: item.startDate || null,
    endDate: item.endDate || null,
    seats: item.seats ?? null,
    itdaId: item.itdaId || '',
    itdaName: item.itdaId ? adminItdaName(item.itdaId, language) : '',
    publishedAt: item.createdAt || item.startDate || null,
    canApply: open,
    application: application ? { id: application.id, status: application.status, appliedAt: application.appliedAt, updatedAt: application.appliedAt } : null,
    isDemo: true,
  }
  if (!detail) return record
  return {
    ...record,
    description: localize(item.description, language),
    eligibility: {
      ageMin: item.ageMin ?? null,
      ageMax: item.ageMax ?? null,
      qualifications: item.qualification && item.qualification !== 'any' ? [item.qualification] : [],
      interests: [],
      gender: '',
      itdas: item.itdaId ? [{ id: item.itdaId, name: adminItdaName(item.itdaId, language) }] : [],
      limitedToSelectedAreas: false,
    },
    attachment: { name: 'notice.txt', size: 64, contentType: 'text/plain' },
  }
}

function localizeAdminOpportunity(opportunity, language) {
  return {
    ...opportunity,
    title: localize(opportunity.title, language),
    description: localize(opportunity.description, language),
    summary: localize(opportunity.summary, language),
    itdaName: opportunity.itdaId ? adminItdaName(opportunity.itdaId, language) : null,
    isDemo: true,
  }
}

function localizeItda(itda, language) {
  return {
    id: itda.id,
    locationId: itda.id,
    code: itda.code || itda.id,
    slug: itda.slug,
    name: localize(itda.name, language),
    hq: itda.hq || '',
    hqTown: itda.hqTown || itda.hq || '',
    district: itda.district || '',
    dataYear: itda.dataYear || null,
    hasGramPanchayatHierarchy: Boolean(itda.supportsGramPanchayats),
    districtCode: itda.districtCode || null,
    isActive: itda.isActive ?? true,
    isDemo: itda.isDemo,
  }
}

// Shape a mock opportunity like the real /api/schemes response, with plain-text (not {en, te}) fields.
function toDemoScheme(opportunity, language) {
  const itdaName = opportunity.itdaName || demoItdas.find((item) => item.id === opportunity.itdaId)?.name
  return {
    id: opportunity.id,
    title: localize(opportunity.title, language),
    description: localize(opportunity.description || opportunity.summary || '', language),
    startDate: opportunity.startDate || opportunity.createdAt,
    endDate: opportunity.endDate || opportunity.deadline,
    eligibility: {
      ageRange: { min: opportunity.ageMin, max: opportunity.ageMax },
      education: opportunity.qualification && opportunity.qualification !== 'any' ? [opportunity.qualification] : [],
      districts: [],
      itdas: itdaName ? [{ id: opportunity.itdaId, code: opportunity.itdaId, name: localize(itdaName, language) }] : [],
    },
    requiredDocuments: opportunity.requiredDocuments || [],
    isDemo: true,
  }
}

function localizeOpportunity(opportunity, language) {
  const itda = mockItdas.find((entry) => entry.id === opportunity.itdaId)
  return {
    ...opportunity,
    title: localize(opportunity.title, language),
    summary: localize(opportunity.summary, language),
    description: localize(opportunity.description, language),
    locationName: localize({ en: 'Sample learning venue', te: 'నమూనా అభ్యాస వేదిక' }, language),
    itdaName: itda ? localize(itda.name, language) : null,
    createdAt: opportunity.createdAt,
    isDemo: true,
  }
}

function paginate(items, url) {
  const page = Math.max(1, Number(url.searchParams.get('page')) || 1)
  const pageSize = Math.min(50, Math.max(1, Number(url.searchParams.get('limit')) || 12))
  const totalPages = Math.ceil(items.length / pageSize)
  const start = (page - 1) * pageSize
  return {
    items: items.slice(start, start + pageSize),
    pagination: { page, pageSize, total: items.length, totalPages },
  }
}

function filterOpportunities(url, language) {
  const query = (url.searchParams.get('q') || '').trim().toLocaleLowerCase()
  const type = url.searchParams.get('type')
  const category = url.searchParams.get('category')
  const itdaId = url.searchParams.get('itda')
  const qualification = url.searchParams.get('qualification')
  const mode = url.searchParams.get('mode')
  const status = url.searchParams.get('status')
  const lastDate = url.searchParams.get('lastDate')
  const sort = url.searchParams.get('sort')

  const matches = mockOpportunities.filter((item) => {
    const localized = localizeOpportunity(item, language)
    if (type && type !== 'all' && item.type !== type) return false
    if (category && item.category !== category) return false
    if (itdaId && item.itdaId !== itdaId) return false
    if (qualification && item.qualification !== 'any' && item.qualification !== qualification) return false
    if (mode && item.mode !== mode) return false
    if (status && item.status !== status) return false
    if (lastDate && new Date(item.deadline) > new Date(`${lastDate}T23:59:59`)) return false
    if (query && !`${localized.title} ${localized.summary}`.toLocaleLowerCase().includes(query)) return false
    return true
  })

  return matches.sort((first, second) => sort === 'deadline'
    ? new Date(first.deadline) - new Date(second.deadline)
    : new Date(second.createdAt) - new Date(first.createdAt))
}

export const handlers = [
  http.get('*/api/security/csrf-token', () => HttpResponse.json({ csrfToken: 'mock-csrf-token' })),
  http.get('*/api/stats', () => HttpResponse.json(mockStats)),
  http.get('*/api/admin/overview', ({ request }) => {
    const url = new URL(request.url)
    const youth = adminScopeFilter(demoAdminYouth, url)
    const applications = adminScopeFilter(demoAdminApplicationsState, url)
    const ageDistribution = [
      { range: '18–20', count: youth.filter((item) => item.age <= 20).length },
      { range: '21–24', count: youth.filter((item) => item.age >= 21 && item.age <= 24).length },
      { range: '25–30', count: youth.filter((item) => item.age >= 25).length },
    ]
    const itdaCounts = demoItdas
      .filter((itda) => !url.searchParams.get('itdaId') || itda.id === url.searchParams.get('itdaId'))
      .map((itda) => ({
        itdaId: itda.id,
        itdaName: localize(itda.name, languageFrom(request)),
        count: youth.filter((item) => item.itdaId === itda.id).length,
      }))
    const qualificationSplit = ['intermediate', 'diploma', 'degree', 'postgraduate'].map((qualification) => ({
      qualification,
      count: youth.filter((item) => item.qualification === qualification).length,
    }))
    const applicationFunnel = ['applied', 'under_review', 'shortlisted', 'selected', 'rejected'].map((status) => ({
      status,
      count: applications.filter((item) => item.status === status).length,
    }))
    const monthlyTrend = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map((month, index) => ({
      month,
      registrations: Math.max(12, youth.length * (index + 2)),
      applications: Math.max(8, applications.length * (index + 1)),
    }))
    return HttpResponse.json({
      kpis: {
        registeredYouth: youth.length,
        activeTrainings: demoAdminOpportunities.filter((item) => item.type === 'training' && item.status === 'published').length,
        applications: applications.length,
        notificationsSent: demoAdminOpportunities.reduce((total, item) => total + (item.estimatedRecipients || 0), 0),
      },
      itdaCounts,
      ageDistribution,
      qualificationSplit,
      applicationFunnel,
      monthlyTrend,
      isDemo: true,
    })
  }),
  http.get('*/api/admin/youth', ({ request }) => {
    const url = new URL(request.url)
    const language = languageFrom(request)
    const query = (url.searchParams.get('q') || '').toLocaleLowerCase()
    const filtered = adminScopeFilter(demoAdminYouth, url).filter((youth) => {
      if (query && !`${youth.fullName} ${youth.email}`.toLocaleLowerCase().includes(query)) return false
      if (url.searchParams.get('mandalId') && youth.mandalId !== url.searchParams.get('mandalId')) return false
      if (url.searchParams.get('qualification') && youth.qualification !== url.searchParams.get('qualification')) return false
      if (url.searchParams.get('gender') && youth.gender !== url.searchParams.get('gender')) return false
      if (url.searchParams.get('ageMin') && youth.age < Number(url.searchParams.get('ageMin'))) return false
      if (url.searchParams.get('ageMax') && youth.age > Number(url.searchParams.get('ageMax'))) return false
      return true
    }).map((youth) => localizeAdminYouth(youth, language))
    return HttpResponse.json({ ...paginateAdmin(filtered, url), isDemo: true })
  }),
  http.get('*/api/admin/youth/:id', ({ params, request }) => {
    const url = new URL(request.url)
    const youth = adminScopeFilter(demoAdminYouth, url).find((item) => item.id === params.id)
    if (!youth) return HttpResponse.json({ message: 'Not found' }, { status: 404 })
    return HttpResponse.json(localizeAdminYouth(youth, languageFrom(request)))
  }),
  http.get('*/api/admin/opportunities', ({ request }) => {
    const url = new URL(request.url)
    const type = url.searchParams.get('type')
    const filtered = adminScopeFilter(demoAdminOpportunities, url)
      .filter((item) => !type || type === 'all' || item.type === type)
      .sort((first, second) => new Date(second.createdAt || 0) - new Date(first.createdAt || 0))
      .map((item) => localizeAdminOpportunity(item, languageFrom(request)))
    return HttpResponse.json({ ...paginateAdmin(filtered, url), isDemo: true })
  }),
  http.post('*/api/admin/trainings', async ({ request }) => {
    const url = new URL(request.url)
    const values = await request.json()
    if (!values.title?.trim() || !values.description?.trim()) {
      return HttpResponse.json({ message: 'A title and description are required' }, { status: 400 })
    }
    const scope = url.searchParams.get('itdaId') || ''
    const target = { ...(values.target || {}), ...(scope ? { itdaIds: [scope] } : {}) }
    const notificationCount = matchingYouth(target, scope).length
    const training = {
      id: `demo-training-${Date.now()}`,
      title: values.title.trim(),
      description: values.description.trim(),
      startsAt: values.startsAt || null,
      target,
      createdAt: new Date().toISOString(),
      isDemo: true,
    }
    demoAdminOpportunities = [{
      ...training,
      summary: training.description,
      type: 'training',
      itdaId: scope || target.itdaIds?.[0] || null,
      targeting: target,
      status: 'published',
      channels: ['dashboard'],
      estimatedRecipients: notificationCount,
    }, ...demoAdminOpportunities]
    if (youthMatchesTargeting(demoYouthProfile, target, scope)) {
      demoNotifications.unshift({
        id: `demo-notification-${training.id}`,
        title: { en: training.title, te: training.title },
        body: { en: training.description, te: training.description },
        type: 'training',
        itdaId: scope || target.itdaIds?.[0] || null,
        createdAt: training.createdAt,
        isRead: false,
        isDemo: true,
      })
    }
    return HttpResponse.json({ ...training, notificationCount }, { status: 201 })
  }),
  http.post('*/api/admin/notifications', async ({ request }) => {
    const url = new URL(request.url)
    const values = await request.json()
    if (!values.title?.trim() || !values.message?.trim()) {
      return HttpResponse.json({ message: 'A title and message are required' }, { status: 400 })
    }
    const scope = url.searchParams.get('itdaId') || ''
    const target = { ...(values.target || {}), ...(scope ? { itdaIds: [scope] } : {}) }
    const recipientCount = matchingYouth(target, scope).length
    const createdAt = new Date().toISOString()
    if (youthMatchesTargeting(demoYouthProfile, target, scope)) {
      demoNotifications.unshift({
        id: `demo-notification-${Date.now()}`,
        title: { en: values.title.trim(), te: values.title.trim() },
        body: { en: values.message.trim(), te: values.message.trim() },
        type: 'alert',
        itdaId: scope || target.itdaIds?.[0] || null,
        createdAt,
        isRead: false,
        isDemo: true,
      })
    }
    return HttpResponse.json({ title: values.title.trim(), recipientCount, target, isDemo: true }, { status: 201 })
  }),
  http.post('*/api/admin/opportunities', async ({ request }) => {
    const url = new URL(request.url)
    const formData = await request.formData()
    const title = formData.get('title')
    const description = formData.get('description')
    if (typeof title !== 'string' || !title.trim() || typeof description !== 'string' || !description.trim()) {
      return HttpResponse.json({ message: 'A title and description are required' }, { status: 400 })
    }
    const parseJson = (value, fallback) => {
      if (typeof value !== 'string') return fallback
      try { return JSON.parse(value) } catch { return fallback }
    }
    const targeting = parseJson(formData.get('targeting'), {})
    const channels = parseJson(formData.get('channels'), ['dashboard'])
    const scope = url.searchParams.get('itdaId')
    const targetedItdas = scope ? [scope] : (targeting.itdaIds || [])
    const opportunity = {
      id: `admin-opportunity-${Date.now()}`,
      title,
      summary: description,
      description,
      type: formData.get('type') || 'training',
      category: targeting.interests?.[0] || 'skill-development',
      itdaId: targetedItdas[0] || null,
      targeting: { ...targeting, itdaIds: targetedItdas },
      qualification: targeting.qualifications?.[0] || 'any',
      ageMin: Number(targeting.ageMin) || 18,
      ageMax: Number(targeting.ageMax) || 30,
      startDate: formData.get('startDate') || null,
      endDate: formData.get('endDate') || null,
      deadline: formData.get('deadline') || null,
      seats: Number(formData.get('seats')) || null,
      channels,
      estimatedRecipients: matchingYouth(targeting, scope).length,
      status: formData.get('schedule') === 'later' ? 'scheduled' : 'published',
      scheduledAt: formData.get('scheduledAt') || null,
      createdAt: new Date().toISOString(),
      deliveryReport: null,
      isDemo: true,
    }
    demoAdminOpportunities = [opportunity, ...demoAdminOpportunities]
    if (opportunity.status === 'published' && opportunity.type !== 'notification') mockOpportunities.unshift({ ...opportunity, status: 'open' })
    if (opportunity.status === 'published' && youthMatchesTargeting(demoYouthProfile, targeting, scope)) {
      demoNotifications.unshift({
        id: `admin-notification-${opportunity.id}`,
        title: { en: title, te: title },
        body: { en: description, te: description },
        type: 'alert',
        itdaId: opportunity.itdaId,
        itdaName: opportunity.itdaId ? demoItdas.find((itda) => itda.id === opportunity.itdaId)?.name : null,
        createdAt: opportunity.createdAt,
        isRead: false,
        isDemo: true,
      })
    }
    auditAdminAction('opportunity.created', opportunity.id, opportunity.itdaId)
    return HttpResponse.json(localizeAdminOpportunity(opportunity, languageFrom(request)), { status: 201 })
  }),
  http.patch('*/api/admin/opportunities/:id', async ({ params, request }) => {
    const url = new URL(request.url)
    const item = adminScopeFilter(demoAdminOpportunities, url).find((entry) => entry.id === params.id)
    if (!item) return HttpResponse.json({ message: 'Not found' }, { status: 404 })
    const values = await request.json()
    Object.assign(item, values)
    const publicItem = mockOpportunities.find((entry) => entry.id === item.id)
    if (publicItem) {
      Object.assign(publicItem, values)
      if (values.status) publicItem.status = values.status === 'closed' ? 'closed' : 'open'
    }
    auditAdminAction('opportunity.created', item.id, item.itdaId)
    return HttpResponse.json(localizeAdminOpportunity(item, languageFrom(request)))
  }),
  http.post('*/api/admin/opportunities/:id/duplicate', ({ params, request }) => {
    const url = new URL(request.url)
    const original = adminScopeFilter(demoAdminOpportunities, url).find((entry) => entry.id === params.id)
    if (!original) return HttpResponse.json({ message: 'Not found' }, { status: 404 })
    const copy = {
      ...original,
      id: `admin-opportunity-${Date.now()}`,
      title: typeof original.title === 'string' ? `Copy of ${original.title}` : original.title,
      status: 'draft',
      createdAt: new Date().toISOString(),
      isDemo: true,
    }
    demoAdminOpportunities = [copy, ...demoAdminOpportunities]
    return HttpResponse.json(localizeAdminOpportunity(copy, languageFrom(request)), { status: 201 })
  }),
  http.delete('*/api/admin/opportunities/:id', ({ params, request }) => {
    const url = new URL(request.url)
    const original = adminScopeFilter(demoAdminOpportunities, url).find((entry) => entry.id === params.id)
    if (!original) return HttpResponse.json({ message: 'Not found' }, { status: 404 })
    demoAdminOpportunities = demoAdminOpportunities.filter((entry) => entry.id !== params.id)
    const publicIndex = mockOpportunities.findIndex((entry) => entry.id === params.id)
    if (publicIndex >= 0) mockOpportunities.splice(publicIndex, 1)
    demoNotifications = demoNotifications.filter((entry) => entry.id !== `admin-notification-${params.id}`)
    return HttpResponse.json({ deleted: true })
  }),
  http.get('*/api/admin/opportunities/:id/delivery-report', ({ params, request }) => {
    const url = new URL(request.url)
    const item = adminScopeFilter(demoAdminOpportunities, url).find((entry) => entry.id === params.id)
    if (!item) return HttpResponse.json({ message: 'Not found' }, { status: 404 })
    const total = item.estimatedRecipients || 0
    const channels = (item.channels || ['dashboard']).map((channel, index) => ({
      channel,
      sent: total,
      delivered: Math.max(0, total - index),
      failed: Math.min(total, index),
    }))
    return HttpResponse.json({
      sent: channels.reduce((sum, channel) => sum + channel.sent, 0),
      delivered: channels.reduce((sum, channel) => sum + channel.delivered, 0),
      failed: channels.reduce((sum, channel) => sum + channel.failed, 0),
      channels,
      isDemo: true,
    })
  }),
  http.post('*/api/admin/recipient-estimate', async ({ request }) => {
    const url = new URL(request.url)
    const targeting = await request.json()
    return HttpResponse.json({ count: matchingYouth(targeting, url.searchParams.get('itdaId') || '').length, isDemo: true })
  }),
  http.get('*/api/admin/applications', ({ request }) => {
    const url = new URL(request.url)
    const scoped = adminScopeFilter(demoAdminApplicationsState, url)
      .filter((item) => !url.searchParams.get('opportunityId') || item.opportunityId === url.searchParams.get('opportunityId'))
    const statuses = (url.searchParams.get('status') || '').split(',').filter(Boolean)
    const filtered = scoped
      .filter((item) => !statuses.length || statuses.includes(item.status))
      .sort((first, second) => url.searchParams.get('sort') === 'oldest'
        ? new Date(first.decisionClockAt) - new Date(second.decisionClockAt)
        : new Date(second.submittedAt) - new Date(first.submittedAt))
      .map((item) => demoQueueRecord(item, languageFrom(request)))
    const byStatus = scoped.reduce((counts, item) => ({ ...counts, [item.status]: (counts[item.status] || 0) + 1 }), {})
    return HttpResponse.json({
      ...paginateAdmin(filtered, url),
      summary: {
        byStatus,
        needsAction: (byStatus.submitted || 0) + (byStatus.under_itda_review || 0),
        waitingForStudent: byStatus.more_info_needed || 0,
        forwarded: byStatus.itda_verified || 0,
        total: scoped.length,
      },
      slaHours: DEMO_SLA_HOURS,
      isDemo: true,
    })
  }),
  http.get('*/api/itda/applications/:id', ({ params, request }) => {
    const item = demoAdminApplicationsState.find((entry) => entry.id === params.id)
    if (!item) return HttpResponse.json({ message: 'Application not found.' }, { status: 404 })
    const language = languageFrom(request)
    const record = demoQueueRecord(item, language)
    const youth = demoAdminYouth.find((entry) => entry.id === item.youthId) || {}
    return HttpResponse.json({
      application: {
        _id: item.id,
        applicationNo: item.id,
        status: item.status,
        createdAt: item.submittedAt,
        schemeId: { title: record.opportunityTitle, requiredDocuments: ['Aadhaar card', 'Caste certificate'] },
        studentId: { fullName: item.youthName, mobile: youth.mobile || '98XXXXXX21', gender: youth.gender || '', age: youth.age ?? null, mandal: record.mandalName, village: localize(youth.villageName, language) || '' },
        documents: (demoApplicationDocuments.get(item.id) || []).map((document) => ({ ...document, _id: document.id })),
        statusHistory: [
          { status: 'submitted', at: item.submittedAt, by: { fullName: item.youthName, role: 'student' } },
          ...(item.status !== 'submitted' ? [{ status: item.status, at: item.statusUpdatedAt || item.submittedAt, remark: item.remarks || '', by: { fullName: 'ITDA Admin', role: 'itda_admin' } }] : []),
        ],
        isDemo: true,
      },
    })
  }),
  http.get('*/api/itda/documents/:docId/file', ({ params }) => {
    const document = [...demoApplicationDocuments.values()].flat().find((entry) => entry.id === params.docId)
    if (!document) return HttpResponse.json({ message: 'Document not found.' }, { status: 404 })
    return new HttpResponse(demoDocumentSvg(document), { headers: { 'Content-Type': 'image/svg+xml' } })
  }),
  http.patch('*/api/itda/documents/:docId/verify', async ({ params, request }) => {
    const values = await request.json()
    if (!['verified', 'rejected'].includes(values.status)) return HttpResponse.json({ message: 'Document status must be verified or rejected.' }, { status: 400 })
    if (values.status === 'rejected' && !values.remark?.trim()) return HttpResponse.json({ message: 'A remark is required for this decision.' }, { status: 400 })
    const entry = [...demoApplicationDocuments.entries()].find(([, documents]) => documents.some((document) => document.id === params.docId))
    if (!entry) return HttpResponse.json({ message: 'Document not found.' }, { status: 404 })
    const [applicationId, documents] = entry
    const application = demoAdminApplicationsState.find((item) => item.id === applicationId)
    if (!['submitted', 'under_itda_review'].includes(application?.status)) return HttpResponse.json({ message: 'Document not found.' }, { status: 404 })
    const document = documents.find((item) => item.id === params.docId)
    if (document.verifiedStatus === 'verified') return HttpResponse.json({ message: 'This document has already been verified.' }, { status: 409 })
    document.verifiedStatus = values.status
    document.remark = values.remark || ''
    if (application.status === 'submitted') application.status = 'under_itda_review'
    return HttpResponse.json({ document: { id: document.id, applicationId, type: document.type, verifiedStatus: document.verifiedStatus, remark: document.remark } })
  }),
  http.get('*/api/admin/applications/schemes', ({ request }) => {
    const url = new URL(request.url)
    const ids = new Set(adminScopeFilter(demoAdminApplicationsState, url).map((item) => item.opportunityId))
    const items = mockOpportunities
      .filter((item) => ids.has(item.id))
      .map((item) => ({ id: item.id, title: localize(item.title, languageFrom(request)), status: 'active' }))
    return HttpResponse.json({ items, isDemo: true })
  }),
  http.patch('*/api/admin/applications/bulk-status', async ({ request }) => {
    // Mirrors the server: ITDA decisions need the application in ITDA review, State decisions
    // need it verified by the ITDA, and every decision except approval needs a remark.
    const url = new URL(request.url)
    const values = await request.json()
    const itdaDecisions = ['itda_verified', 'more_info_needed', 'itda_rejected']
    const stateDecisions = ['state_approved', 'state_rejected']
    if (![...itdaDecisions, ...stateDecisions].includes(values.status)) {
      return HttpResponse.json({ message: `Choose one of: ${itdaDecisions.join(', ')}.` }, { status: 400 })
    }
    const remarks = typeof values.remarks === 'string' ? values.remarks.trim() : ''
    if (!['itda_verified', 'state_approved'].includes(values.status) && !remarks) {
      return HttpResponse.json({ message: 'Add a remark explaining this decision.' }, { status: 400 })
    }
    const ids = [...new Set(values.applicationIds || [])]
    if (!ids.length || ids.length > 100) return HttpResponse.json({ message: 'Select between 1 and 100 applications.' }, { status: 400 })
    const scoped = new Map(adminScopeFilter(demoAdminApplicationsState, url).map((item) => [item.id, item]))
    const failed = []
    const updatedIds = new Set()
    for (const id of ids) {
      const item = scoped.get(id)
      if (!item) failed.push({ id, message: 'Application not found in your scope.' })
      else if (itdaDecisions.includes(values.status) && !['submitted', 'under_itda_review'].includes(item.status)) failed.push({ id, message: 'This application is no longer in ITDA review.' })
      else if (values.status === 'itda_verified' && (demoApplicationDocuments.get(id) || []).some((document) => document.verifiedStatus !== 'verified')) failed.push({ id, message: 'Verify every submitted document before forwarding.' })
      else if (stateDecisions.includes(values.status) && item.status !== 'itda_verified') failed.push({ id, message: 'Only applications verified by the ITDA can receive a State decision.' })
      else updatedIds.add(id)
    }
    demoAdminApplicationsState = demoAdminApplicationsState.map((item) => updatedIds.has(item.id)
      ? { ...item, status: values.status, remarks, statusUpdatedAt: new Date().toISOString() }
      : item)
    if (updatedIds.size) auditAdminAction('application.status_changed', [...updatedIds].join(','))
    return HttpResponse.json({ updated: updatedIds.size, failed, notified: updatedIds.size > 0 })
  }),
  http.get('*/api/reports', ({ request }) => {
    const url = new URL(request.url)
    const youth = adminScopeFilter(demoAdminYouth, url)
    const applications = adminScopeFilter(demoAdminApplicationsState, url)
    const stats = demoItdas
      .filter((itda) => !url.searchParams.get('itdaId') || itda.id === url.searchParams.get('itdaId'))
      .map((itda) => ({
        itdaId: itda.id,
        itdaName: localize(itda.name, languageFrom(request)),
        trainingCompletions: Math.round(youth.filter((item) => item.itdaId === itda.id).length * 0.28),
        employed: Math.round(youth.filter((item) => item.itdaId === itda.id).length * 0.17),
        applications: applications.filter((item) => item.itdaId === itda.id).length,
      }))
    const districtCounts = new Map()
    applications.forEach((application) => {
      const itda = demoItdas.find((item) => item.id === application.itdaId)
      const districtName = itda?.district || 'Unassigned district'
      districtCounts.set(districtName, (districtCounts.get(districtName) || 0) + 1)
    })
    const districtStats = [...districtCounts.entries()]
      .map(([districtName, applications]) => ({ districtName, applications }))
      .sort((left, right) => left.districtName.localeCompare(right.districtName))
    return HttpResponse.json({
      itdaStats: stats,
      districtStats,
      period: url.searchParams.get('period') || 'year',
      isDemo: true,
    })
  }),
  http.get('*/api/admin/master/itdas', ({ request }) => HttpResponse.json({
    items: demoItdas.map((itda) => ({ ...itda, name: localize(itda.name, languageFrom(request)), isDemo: true })),
    isDemo: true,
  })),
  http.get('*/api/itda/schemes', () => HttpResponse.json({ items: [], isDemo: true })),
  http.post('*/api/admin/master/itdas', async ({ request }) => {
    const values = await request.json()
    if (!values.name?.trim() || !values.slug?.trim()) return HttpResponse.json({ message: 'ITDA name is required.' }, { status: 400 })
    if (!values.districtId) return HttpResponse.json({ message: 'Provide a valid district identifier.' }, { status: 400 })
    if (!values.hq?.trim()) return HttpResponse.json({ message: 'Headquarters is required.' }, { status: 400 })
    if (demoItdas.some((itda) => itda.id === values.slug || itda.slug === values.slug)) return HttpResponse.json({ message: 'This ITDA already exists' }, { status: 409 })
    const itda = {
      id: values.slug,
      slug: values.slug,
      name: { en: values.name, te: values.name },
      about: { en: '', te: '' },
      contactOfficer: {
        name: { en: 'Not assigned', te: 'ఇంకా కేటాయించలేదు' },
        role: { en: 'ITDA contact', te: 'ఐటిడిఏ సంప్రదింపు' },
      },
      active: true,
      mandals: [],
      isDemo: true,
    }
    demoItdas.push(itda)
    mockItdas.push(itda)
    return HttpResponse.json({ ...itda, name: values.name }, { status: 201 })
  }),
  http.patch('*/api/admin/master/itdas/:id', async ({ params, request }) => {
    const itda = demoItdas.find((item) => item.id === params.id)
    if (!itda) return HttpResponse.json({ message: 'Not found' }, { status: 404 })
    Object.assign(itda, await request.json())
    return HttpResponse.json({ ...itda, name: localize(itda.name, languageFrom(request)) })
  }),
  http.get('*/api/admin/master/mandals', ({ request }) => {
    const url = new URL(request.url)
    let itdaIds = []
    const encodedIds = url.searchParams.get('itdaIds')
    if (encodedIds) {
      try { itdaIds = JSON.parse(encodedIds) } catch { itdaIds = [encodedIds] }
    }
    const itdaId = url.searchParams.get('itdaId')
    const items = demoItdas
      .filter((itda) => !itdaId || itda.id === itdaId)
      .filter((itda) => !itdaIds.length || itdaIds.includes(itda.id))
      .flatMap((itda) => itda.mandals.map((mandal) => ({
        id: mandal.id,
        itdaId: itda.id,
        itdaName: localize(itda.name, languageFrom(request)),
        name: localize(mandal.name, languageFrom(request)),
        isDemo: true,
      })))
    return HttpResponse.json({ items, isDemo: true })
  }),
  http.post('*/api/admin/master/mandals', async ({ request }) => {
    const values = await request.json()
    const itda = demoItdas.find((item) => item.id === values.itdaId)
    if (!itda || !values.name?.trim()) return HttpResponse.json({ message: 'Choose an ITDA and enter a mandal name' }, { status: 400 })
    const mandal = {
      id: `${itda.id}-${values.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      name: { en: values.name.trim(), te: values.name.trim() },
    }
    itda.mandals.push(mandal)
    return HttpResponse.json({ id: mandal.id, name: values.name, itdaId: itda.id }, { status: 201 })
  }),
  http.get('*/api/super/states', () => HttpResponse.json({ items: demoSuperAdminStates, isDemo: true })),
  http.get('*/api/super/districts', () => HttpResponse.json({
    items: [...new Set(mockItdas.map((itda) => itda.district).filter(Boolean))].map((name) => ({
      _id: `demo-district-${String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      name,
      stateId: demoSuperAdminStates[0]._id,
      isActive: true,
    })),
    isDemo: true,
  })),
  http.get('*/api/super/itdas', ({ request }) => {
    const url = new URL(request.url)
    const onlyActive = url.searchParams.get('isActive') === 'true'
    return HttpResponse.json({
      items: demoItdas
        .filter((itda) => !onlyActive || itda.active)
        .map((itda) => ({ ...itda, code: itda.id.toUpperCase(), stateId: demoSuperAdminStates[0]._id, isDemo: true })),
      isDemo: true,
    })
  }),
  http.get('*/api/super/admins', ({ request }) => HttpResponse.json({
    items: demoAdminUsersState.map((admin) => {
      const state = demoSuperAdminStates.find((item) => item._id === admin.stateId)
      const itda = demoItdas.find((item) => item.id === admin.itdaId)
      return {
        ...admin,
        role: admin.role || 'itda_admin',
        status: admin.status || (admin.active === false ? 'blocked' : 'active'),
        assignedStateName: state?.name || admin.assignedStateName || '',
        assignedItdaName: localize(itda?.name, languageFrom(request)) || admin.itdaName || '',
      }
    }),
    isDemo: true,
  })),
  http.post('*/api/super/admins', async ({ request }) => {
    const values = await request.json()
    const digits = String(values.mobile || '').replace(/\D/g, '')
    const mobile = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits
    const state = demoSuperAdminStates.find((item) => item._id === values.stateId)
    const itda = demoItdas.find((item) => item.id === values.itdaId)
    const validAssignment = values.role === 'state_admin' ? state : values.role === 'itda_admin' ? itda : null
    if (
      String(values.name || '').trim().length < 2 ||
      !/^[6-9]\d{9}$/.test(mobile) ||
      (values.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(values.email).trim())) ||
      String(values.password || '').length < 12 ||
      new TextEncoder().encode(String(values.password || '')).length > 72 ||
      !validAssignment
    ) {
      return HttpResponse.json({ message: 'Enter valid administrator details, password, and assignment.' }, { status: 400 })
    }
    if (demoAdminUsersState.some((admin) => admin.mobile === mobile || (values.email && admin.email === values.email))) {
      return HttpResponse.json({ message: 'A demo account already uses this mobile number or email.' }, { status: 409 })
    }
    const admin = {
      id: `sample-admin-${Date.now()}`,
      name: String(values.name).trim(),
      email: String(values.email || '').trim().toLowerCase(),
      mobile,
      role: values.role,
      status: 'active',
      active: true,
      ...(values.role === 'state_admin'
        ? { stateId: state._id, assignedStateName: state.name }
        : { itdaId: itda.id, itdaName: localize(itda.name, languageFrom(request)) }),
      isDemo: true,
    }
    demoAdminUsersState = [admin, ...demoAdminUsersState]
    auditAdminAction('admin.updated', admin.id, admin.itdaId)
    return HttpResponse.json({ user: admin, isDemo: true }, { status: 201 })
  }),
  http.patch('*/api/super/admins/:id/status', async ({ params, request }) => {
    const admin = demoAdminUsersState.find((item) => item.id === params.id)
    if (!admin) return HttpResponse.json({ message: 'Not found' }, { status: 404 })
    const { status } = await request.json()
    if (!['active', 'blocked'].includes(status)) return HttpResponse.json({ message: 'Invalid status' }, { status: 400 })
    admin.status = status
    admin.active = status === 'active'
    return HttpResponse.json({ user: admin, isDemo: true })
  }),
  http.get('*/api/admin/users', ({ request }) => HttpResponse.json({
    items: demoAdminUsersState.map((admin) => ({ ...admin, itdaName: localize(demoItdas.find((itda) => itda.id === admin.itdaId)?.name, languageFrom(request)) })),
    isDemo: true,
  })),
  http.post('*/api/admin/users', async ({ request }) => {
    const values = await request.json()
    const itda = demoItdas.find((item) => item.id === values.itdaId)
    const digits = String(values.mobile || '').replace(/\D/g, '')
    const nationalNumber = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits
    if (!values.name?.trim() || !values.email?.trim() || !/^[6-9]\d{9}$/.test(nationalNumber) || !itda) {
      return HttpResponse.json({ message: 'Name, email, a valid mobile number, and ITDA are required' }, { status: 400 })
    }
    const admin = { id: `sample-admin-${Date.now()}`, ...values, active: false, isDemo: true }
    demoAdminUsersState = [admin, ...demoAdminUsersState]
    auditAdminAction('admin.updated', admin.id, admin.itdaId)
    const activation = createDemoOtpChallenge({
      id: admin.id,
      name: admin.name,
      role: 'itda_admin',
      email: admin.email,
      mobile: admin.mobile,
      itdaId: admin.itdaId,
      itdaName: localize(itda.name, languageFrom(request)),
      isDemo: true,
    })
    return HttpResponse.json({
      ...admin,
      itdaName: localize(itda.name, languageFrom(request)),
      activation,
    }, { status: 201 })
  }),
  http.patch('*/api/admin/users/:id', async ({ params, request }) => {
    const admin = demoAdminUsersState.find((item) => item.id === params.id)
    if (!admin) return HttpResponse.json({ message: 'Not found' }, { status: 404 })
    Object.assign(admin, await request.json())
    return HttpResponse.json(admin)
  }),
  http.get('*/api/super/audit-logs', ({ request }) => {
    const url = new URL(request.url)
    const items = adminScopeFilter(demoAuditLogsState, url).map((item) => ({
      ...item,
      itdaName: item.itdaId ? localize(demoItdas.find((itda) => itda.id === item.itdaId)?.name, languageFrom(request)) : null,
    }))
    return HttpResponse.json({ ...paginateAdmin(items, url), isDemo: true })
  }),
  http.post('*/api/admin/locations/import', () => HttpResponse.json({
    message: 'Location CSV import is unavailable in demo mode. Use the backend API with a configured database.',
  }, { status: 501 })),
  http.get('*/api/locations/search', ({ request }) => {
    const url = new URL(request.url)
    const query = (url.searchParams.get('q') || '').trim().toLocaleLowerCase()
    if (!query) return HttpResponse.json({ items: [], isDemo: true })
    const items = []
    for (const itda of mockItdas) {
      for (const mandal of itda.mandals) {
        const mandalName = localize(mandal.name, languageFrom(request))
        if (mandalName.toLocaleLowerCase().includes(query)) {
          items.push({
            id: mandal.id,
            type: 'mandal',
            name: mandalName,
            itdaId: itda.id,
            ...(itda.villageData?.year === 2011 ? { censusCode: mandal.id, year: 2011 } : {}),
          })
        }
        for (const village of mandal.villages || []) {
          const villageName = localize(village.name, languageFrom(request))
          if (villageName.toLocaleLowerCase().includes(query)) {
            items.push({
              id: village.id,
              type: 'village',
              name: villageName,
              itdaId: itda.id,
              mandalId: mandal.id,
              ...(village.censusCode ? { censusCode: village.censusCode, year: 2011 } : {}),
            })
          }
        }
      }
    }
    return HttpResponse.json({ items: items.slice(0, 50), isDemo: true })
  }),
  http.get('*/api/itdas/:itdaId/mandals', ({ params, request }) => {
    const itda = mockItdas.find((entry) => entry.id === params.itdaId || entry.slug === params.itdaId)
    if (!itda) return HttpResponse.json({ message: 'Not found' }, { status: 404 })
    const language = languageFrom(request)
    return HttpResponse.json({
      items: itda.mandals.map((mandal) => ({
        id: mandal.id,
        name: localize(mandal.name, language),
        lgdCode: null,
        itdaId: itda.id,
        ...(mandal.gpCount !== undefined ? { gpCount: mandal.gpCount } : {}),
        ...(mandal.villageCount !== undefined ? { villageCount: mandal.villageCount } : {}),
        hasGramPanchayatHierarchy: Boolean(itda.supportsGramPanchayats),
      })),
      isDemo: true,
    })
  }),
  http.get('*/api/mandals/:mandalId/panchayats', ({ params }) => {
    const mandalExists = mockItdas.some((itda) => itda.mandals.some((mandal) => mandal.id === params.mandalId))
    if (!mandalExists) return HttpResponse.json({ message: 'Not found' }, { status: 404 })
    return HttpResponse.json({ items: [], isDemo: true })
  }),
  http.get('*/api/panchayats/:panchayatId/villages', () => HttpResponse.json({ items: [], isDemo: true })),
  http.get('*/api/itdas', ({ request }) => {
    const url = new URL(request.url)
    const language = languageFrom(request)
    const query = (url.searchParams.get('q') || '').trim().toLocaleLowerCase()
    const filtered = mockItdas.filter((itda) => localize(itda.name, language).toLocaleLowerCase().includes(query))
      .map((itda) => localizeItda(itda, language))
    return HttpResponse.json({ ...paginate(filtered, url), isDemo: true })
  }),
  http.get('*/api/locations/itdas', ({ request }) => HttpResponse.json({
    items: mockItdas.map((itda) => ({
      id: itda.id,
      name: localize(itda.name, languageFrom(request)),
      district: localize(itda.district, languageFrom(request)),
      hqTown: localize(itda.hqTown || itda.hq || '', languageFrom(request)),
      isDemo: true,
    })),
    isDemo: true,
  })),
  http.get('*/api/itdas/:slug', ({ params, request }) => {
    const language = languageFrom(request)
    const itda = mockItdas.find((entry) => entry.slug === params.slug)
    if (!itda) return HttpResponse.json({ message: 'Not found' }, { status: 404 })
    const activeTrainings = mockOpportunities
      .filter((item) => item.itdaId === itda.id && ['training', 'skill', 'exam'].includes(item.type) && item.status !== 'closed')
      .map((item) => localizeOpportunity(item, language))
    return HttpResponse.json({
      ...localizeItda(itda, language),
      about: localize(itda.about, language),
      villageData: itda.villageData || null,
      mandals: itda.mandals.map((mandal) => ({
        id: mandal.id,
        name: localize(mandal.name, language),
        ...(mandal.gpCount !== undefined ? { gpCount: mandal.gpCount } : {}),
        ...(mandal.villageCount !== undefined ? { villageCount: mandal.villageCount } : {}),
        ...(mandal.villages
          ? {
            villages: mandal.villages.map((village) => ({
              id: village.id,
              name: localize(village.name, language),
              ...(village.censusCode ? { censusCode: village.censusCode } : {}),
            })),
          }
          : {}),
      })),
      contactOfficer: {
        name: localize(itda.contactOfficer.name, language),
        role: localize(itda.contactOfficer.role, language),
        phone: null,
      },
      activeTrainings,
      isDemo: true,
    })
  }),
  http.get('*/api/opportunities', ({ request }) => {
    const url = new URL(request.url)
    const language = languageFrom(request)
    const filtered = filterOpportunities(url, language).map((item) => localizeOpportunity(item, language))
    return HttpResponse.json({ ...paginate(filtered, url), isDemo: true })
  }),
  http.get('*/api/opportunities/:id', ({ params, request }) => {
    const language = languageFrom(request)
    const opportunity = mockOpportunities.find((item) => item.id === params.id)
    if (!opportunity) return HttpResponse.json({ message: 'Not found' }, { status: 404 })
    return HttpResponse.json({ ...localizeOpportunity(opportunity, language), isDemo: true })
  }),
<<<<<<< Updated upstream
  http.get('*/api/schemes', ({ request }) => HttpResponse.json({
    items: mockOpportunities.map((opportunity) => toDemoScheme(opportunity, languageFrom(request))),
=======
  http.post('*/api/support', () => HttpResponse.json({ received: true }, { status: 202 })),
  http.post('*/api/support/contact', () => HttpResponse.json({ received: true, isDemo: true }, { status: 201 })),
  http.post('*/api/auth/demo-youth', () => HttpResponse.json({
    accessToken: 'demo-youth-session-token',
    user: {
      id: demoYouthProfile.id,
      name: demoYouthProfile.fullName,
      role: 'youth',
      email: demoYouthProfile.email,
      isDemo: true,
    },
>>>>>>> Stashed changes
  })),
  http.get('*/api/schemes/:id', ({ params, request }) => {
    const opportunity = mockOpportunities.find((item) => item.id === params.id)
    if (!opportunity) return HttpResponse.json({ message: 'Scheme not found.' }, { status: 404 })
    return HttpResponse.json({ scheme: toDemoScheme(opportunity, languageFrom(request)) })
  }),
  http.post('*/api/support', () => HttpResponse.json({ received: true }, { status: 202 })),
  http.post('*/api/auth/login', async ({ request }) => {
    const values = await request.json()
    const user = getDemoStudentAccount(values.identifier ?? values.mobile)
    if (!user || !String(values.password || '').trim()) {
      return HttpResponse.json({ message: 'Enter a valid mobile number or email and a password.' }, { status: 400 })
    }
    return HttpResponse.json(createDemoOtpChallenge(user))
  }),
  http.post('*/api/auth/otp/login', async ({ request }) => {
    const values = await request.json()
    const user = getDemoStudentAccount(values.identifier ?? values.mobile)
    if (!user) return HttpResponse.json({ message: 'Enter a valid mobile number or email.' }, { status: 400 })
    return HttpResponse.json(createDemoOtpChallenge(user))
  }),
  http.post('*/api/auth/forgot-password', async ({ request }) => {
    const values = await request.json()
    const digits = String(values.mobile || '').replace(/\D/g, '')
    const nationalNumber = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits
    if (!/^[6-9]\d{9}$/.test(nationalNumber)) {
      return HttpResponse.json({ message: 'Enter a valid mobile number.' }, { status: 400 })
    }
    return HttpResponse.json({
      message: 'Demo mode: use test code 123456. No SMS was sent.',
      testOtp: '123456',
    }, { status: 202 })
  }),
  http.post('*/api/auth/reset-password', async ({ request }) => {
    const values = await request.json()
    if (values.code !== '123456' || String(values.newPassword || '').length < 10) {
      return HttpResponse.json({ message: 'Enter test code 123456 and a password with at least 10 characters.' }, { status: 400 })
    }
    return HttpResponse.json({ message: 'Demo password updated. Changes are not saved to production.' })
  }),
  http.post('*/api/auth/register', async ({ request }) => {
    const values = await request.json()
    const digits = String(values.mobile || '').replace(/\D/g, '')
    const nationalNumber = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits
    const email = String(values.email || '').trim().toLowerCase()
    if (
      !values.fullName?.trim() ||
      !/^[6-9]\d{9}$/.test(nationalNumber) ||
      (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) ||
      String(values.password || '').length < 10
    ) {
      return HttpResponse.json({ message: 'Enter valid account details and a password of at least 10 characters.' }, { status: 400 })
    }
    if (
      demoRegisteredAccounts.has(`mobile:${nationalNumber}`) ||
      (email && demoRegisteredAccounts.has(`email:${email}`))
    ) {
      return HttpResponse.json({ message: 'An account already uses this mobile number or email address.' }, { status: 409 })
    }
    return HttpResponse.json(createDemoOtpChallenge({
      id: `demo-registered-${++demoOtpCounter}`,
      name: values.fullName.trim(),
      role: 'youth',
      email,
      mobile: nationalNumber,
      isRegistered: true,
      profileComplete: false,
      isDemo: true,
    }, 'register'), { status: 201 })
  }),
  http.post('*/api/auth/otp/verify', async ({ request }) => {
    const { challengeId, code } = await request.json()
    const challenge = demoOtpChallenges.get(challengeId)
    if (!challenge || code !== '123456') return HttpResponse.json({ message: 'The verification code is incorrect or expired.' }, { status: 400 })
    demoOtpChallenges.delete(challengeId)
    const { user, purpose } = challenge
    if (purpose === 'register') {
      demoRegisteredAccounts.set(`mobile:${user.mobile}`, user)
      if (user.email) demoRegisteredAccounts.set(`email:${user.email}`, user)
      demoRegisteredProfiles.set(user.id, {
        id: user.id,
        fullName: user.name,
        mobile: user.mobile,
        email: user.email,
        dateOfBirth: '',
        gender: '',
        district: '',
        itdaId: '',
        itdaSlug: '',
        mandalId: '',
        gramPanchayatId: '',
        panchayatId: '',
        villageId: '',
        village: '',
        category: '',
        address: '',
        qualification: '',
        specialization: '',
        experience: '',
        skills: [],
        interests: [],
        notificationPreferences: { dashboard: true, sms: false, whatsapp: false, email: false, push: false },
        profileComplete: false,
        isDemo: true,
      })
      return HttpResponse.json({ registered: true })
    }
    if (user.role === 'itda_admin') {
      const invitedAdmin = demoAdminUsersState.find((admin) => admin.id === user.id)
      if (invitedAdmin) invitedAdmin.active = true
    }
    if (user.isRegistered) activeDemoUser = user
    return HttpResponse.json({
      accessToken: `demo-${user.role}-session-token`,
      user,
    })
  }),
  http.post('*/api/auth/otp/retry', async ({ request }) => {
    const { challengeId } = await request.json()
    if (!demoOtpChallenges.has(challengeId)) {
      return HttpResponse.json({ message: 'This verification request has expired.' }, { status: 400 })
    }
    return HttpResponse.json({
      challengeId,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
      testOtp: '123456',
    })
  }),
  http.post('*/api/auth/logout', () => HttpResponse.json({ message: 'Signed out' })),
  http.post('*/api/auth/refresh', () => HttpResponse.json({
    message: 'A demo session cannot be restored after the page is reloaded',
  }, { status: 401 })),
  http.post('*/api/auth/demo-admin', async ({ request }) => {
    const values = await request.json()
    const role = ['itda_admin', 'state_admin', 'super_admin'].includes(values.role)
      ? values.role
      : 'state_admin'
    if (role === 'itda_admin') {
      return HttpResponse.json(createDemoOtpChallenge({
        id: 'demo-itda-admin-paderu',
        name: 'Sample Paderu ITDA Officer',
        role,
        email: 'officer.paderu@example.org',
        itdaId: 'paderu',
        itdaName: 'Paderu',
        isDemo: true,
      }))
    }
    if (role === 'super_admin') {
      return HttpResponse.json(createDemoOtpChallenge({
        id: 'demo-super-admin',
        name: 'Sample Super Administrator',
        role,
        email: 'super.admin@example.org',
        mobile: '9000000000',
        isDemo: true,
      }))
    }
    return HttpResponse.json(createDemoOtpChallenge({
      id: 'demo-state-admin',
      name: 'Sample State Administrator',
      role,
      email: 'state.admin@example.org',
      isDemo: true,
    }))
  }),
  http.get('*/api/admin-auth/super-admin-setup-status', () =>
    HttpResponse.json({
      available: !demoInitialSuperAdminSetupComplete,
      isDemo: true,
    }),
  ),
  http.post('*/api/admin-auth/super-admin-setup', async ({ request }) => {
    const values = await request.json()
    const digits = String(values.mobile || '').replace(/\D/g, '')
    const mobile = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits
    const email = String(values.email || '').trim().toLowerCase()
    if (
      values.setupToken !== 'demo-super-admin-setup-token' ||
      String(values.name || '').trim().length < 2 ||
      !/^[6-9]\d{9}$/.test(mobile) ||
      (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) ||
      String(values.password || '').length < 12 ||
      new TextEncoder().encode(String(values.password || '')).length > 72
    ) {
      return HttpResponse.json({ message: 'Enter valid setup details, the demo setup token, and a password of 12 to 72 bytes.' }, { status: 400 })
    }
    if (demoInitialSuperAdminSetupComplete) {
      return HttpResponse.json({ message: 'Initial Super Admin setup has already been claimed.' }, { status: 409 })
    }
    demoInitialSuperAdminSetupComplete = true
    demoSuperAdminAccounts.push({
      id: 'demo-initial-super-admin',
      name: String(values.name).trim(),
      email,
      mobile: `+91${mobile.slice(-10, -4)}****`,
      active: true,
      twoFactorEnabled: false,
      isDemo: true,
    })
    return HttpResponse.json({ user: { role: 'super_admin', isDemo: true } }, { status: 201 })
  }),
  http.get('*/api/admin-auth/super-admins', () =>
    HttpResponse.json({ items: demoSuperAdminAccounts, isDemo: true }),
  ),
  http.post('*/api/admin-auth/super-admins', async ({ request }) => {
    const values = await request.json()
    const digits = String(values.mobile || '').replace(/\D/g, '')
    const mobile = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits
    const email = String(values.email || '').trim().toLowerCase()
    if (
      String(values.name || '').trim().length < 2 ||
      !/^[6-9]\d{9}$/.test(mobile) ||
      (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) ||
      String(values.password || '').length < 12 ||
      new TextEncoder().encode(String(values.password || '')).length > 72
    ) {
      return HttpResponse.json({ message: 'Enter valid Super Admin details and a password of 12 to 72 bytes.' }, { status: 400 })
    }
    if (demoSuperAdminAccounts.some((account) => account.mobile.endsWith(mobile.slice(-4)))) {
      return HttpResponse.json({ message: 'A demo account already uses this mobile number.' }, { status: 409 })
    }
    const user = {
      id: `demo-super-admin-${demoSuperAdminAccounts.length + 1}`,
      name: String(values.name).trim(),
      email,
      mobile: `+91${mobile.slice(-10, -4)}****`,
      active: true,
      twoFactorEnabled: false,
      isDemo: true,
    }
    demoSuperAdminAccounts.push(user)
    return HttpResponse.json({ user }, { status: 201 })
  }),
  http.get('*/api/youth/profile', () => HttpResponse.json(getActiveDemoProfile())),
  http.get('*/api/youth/documents', () => HttpResponse.json({ items: demoYouthDocuments })),
  http.post('*/api/youth/documents', async ({ request }) => {
    const documentType = request.headers.get('x-document-type')
    if (!['aadhaar', 'identity', 'caste', 'education', 'other'].includes(documentType)) {
      return HttpResponse.json({ message: 'Choose a valid document type.' }, { status: 400 })
    }
    const originalName = decodeURIComponent(request.headers.get('x-file-name') || '').split(/[\\/]/).pop()
    const documentItem = {
      id: `demo-document-${Date.now()}`,
      documentType,
      originalName,
      contentType: request.headers.get('x-file-type') || 'application/octet-stream',
      size: (await request.arrayBuffer()).byteLength,
      uploadedAt: new Date().toISOString(),
    }
    demoYouthDocuments = [documentItem, ...demoYouthDocuments]
    return HttpResponse.json(documentItem, { status: 201 })
  }),
  http.get('*/api/youth/documents/:documentId/download', ({ params }) => {
    if (!demoYouthDocuments.some(({ id }) => id === params.documentId)) {
      return HttpResponse.json({ message: 'Document not found.' }, { status: 404 })
    }
    return HttpResponse.json({ url: 'data:application/octet-stream;base64,RGVtbyBkb2N1bWVudCBmaWxlLg==' })
  }),
  http.patch('*/api/youth/profile', async ({ request }) => {
    const values = await request.json()
    const { notificationPreferences, ...profileValues } = values
    if (activeDemoUser?.isRegistered) {
      const profile = {
        ...getActiveDemoProfile(),
        ...profileValues,
        notificationPreferences: notificationPreferences
          ? { ...getActiveDemoProfile().notificationPreferences, ...notificationPreferences }
          : getActiveDemoProfile().notificationPreferences,
        profileComplete: true,
      }
      demoRegisteredProfiles.set(activeDemoUser.id, profile)
      activeDemoUser = {
        ...activeDemoUser,
        name: profile.fullName,
        email: profile.email,
        profileComplete: true,
      }
      for (const [key, account] of demoRegisteredAccounts) {
        if (account.id === activeDemoUser.id) demoRegisteredAccounts.set(key, activeDemoUser)
      }
      return HttpResponse.json(profile)
    }
    demoYouthProfile = {
      ...demoYouthProfile,
      ...profileValues,
      notificationPreferences: notificationPreferences
        ? { ...demoYouthProfile.notificationPreferences, ...notificationPreferences }
        : demoYouthProfile.notificationPreferences,
    }
    return HttpResponse.json(demoYouthProfile)
  }),
  http.post('*/api/youth/profile/deletion-request', () => HttpResponse.json({ requested: true }, { status: 202 })),
  http.get('*/api/youth/dashboard', ({ request }) => {
    const language = languageFrom(request)
    const opportunities = mockOpportunities.map((item) => localizeOpportunity(item, language))
    const ranked = rankOpportunities(getActiveDemoProfile(), opportunities)
    const recommended = ranked.filter((item) => item.eligibility.eligible).slice(0, 3).map((item) => item.opportunity)
    const upcomingDeadlines = ranked
      .filter((item) => item.eligibility.eligible && new Date(item.opportunity.deadline) >= new Date())
      .sort((first, second) => new Date(first.opportunity.deadline) - new Date(second.opportunity.deadline))
      .slice(0, 3)
      .map((item) => item.opportunity)
    const applicationSummary = demoApplications.reduce((summary, application) => {
      summary[application.status] = (summary[application.status] || 0) + 1
      summary.total += 1
      return summary
    }, { total: 0 })
    const activeProfile = getActiveDemoProfile()
    const completenessFields = activeDemoUser?.isRegistered
      ? [
          activeProfile.fullName,
          activeProfile.mobile,
          activeProfile.dateOfBirth,
          activeProfile.gender,
          activeProfile.category,
          activeProfile.qualification,
          activeProfile.district,
          activeProfile.itdaId,
          activeProfile.mandalId,
          activeProfile.village,
          activeProfile.address,
          activeProfile.interests?.length,
        ]
      : [
          activeProfile.fullName,
          activeProfile.dateOfBirth,
          activeProfile.itdaId,
          activeProfile.mandalId,
          activeProfile.qualification,
          activeProfile.interests?.length,
          activeProfile.skills?.length,
        ]
    const completedFields = completenessFields.filter(Boolean).length
    return HttpResponse.json({
      profileCompleteness: Math.round((completedFields / completenessFields.length) * 100),
      recommendedOpportunities: recommended,
      upcomingDeadlines,
      applicationSummary,
      unreadNotifications: demoNotifications.filter((item) => !item.isRead).length,
      isDemo: true,
    })
  }),
  http.get('*/api/notifications', ({ request }) => {
    const url = new URL(request.url)
    const language = languageFrom(request)
    const type = url.searchParams.get('type')
    const itdaId = url.searchParams.get('itda')
    const filtered = demoNotifications
      .filter((item) => (!type || type === 'all' || item.type === type) && (!itdaId || item.itdaId === itdaId))
      .sort((first, second) => new Date(second.createdAt) - new Date(first.createdAt))
      .map((item) => ({
        ...item,
        title: localize(item.title, language),
        body: localize(item.body, language),
        itdaName: item.itdaName ? localize(item.itdaName, language) : null,
      }))
    const result = paginate(filtered, url)
    return HttpResponse.json({
      ...result,
      unreadCount: demoNotifications.filter((item) => !item.isRead).length,
      isDemo: true,
    })
  }),
  http.patch('*/api/notifications/read-all', () => {
    demoNotifications = demoNotifications.map((item) => ({ ...item, isRead: true }))
    return HttpResponse.json({ updated: true, unreadCount: 0 })
  }),
  http.delete('*/api/notifications/push-token', async ({ request }) => {
    const { token } = await request.json()
    if (token) demoPushTokens.delete(token)
    return HttpResponse.json({ removed: true })
  }),
  http.patch('*/api/notifications/:id/read', ({ params }) => {
    const notification = demoNotifications.find((item) => item.id === params.id)
    if (!notification) return HttpResponse.json({ message: 'Not found' }, { status: 404 })
    notification.isRead = true
    return HttpResponse.json({ updated: true })
  }),
  http.patch('*/api/notifications/:id/unread', ({ params }) => {
    const notification = demoNotifications.find((item) => item.id === params.id)
    if (!notification) return HttpResponse.json({ message: 'Not found' }, { status: 404 })
    notification.isRead = false
    return HttpResponse.json({ updated: true })
  }),
  http.delete('*/api/notifications/:id', ({ params }) => {
    const initialLength = demoNotifications.length
    demoNotifications = demoNotifications.filter((item) => item.id !== params.id)
    if (initialLength === demoNotifications.length) return HttpResponse.json({ message: 'Not found' }, { status: 404 })
    return HttpResponse.json({ deleted: true })
  }),
  http.get('*/api/youth/notification-preferences', () => HttpResponse.json(demoNotificationPreferences())),
  http.patch('*/api/youth/notification-preferences', async ({ request }) => {
    const values = await request.json()
    const current = demoNotificationPreferences()
    const updated = {
      channels: { ...current.channels, ...(values.channels || {}) },
      categories: values.categories || current.categories,
    }
    demoYouthProfile = {
      ...demoYouthProfile,
      interests: updated.categories,
      notificationPreferences: {
        ...demoYouthProfile.notificationPreferences,
        ...updated.channels,
        categories: updated.categories,
      },
    }
    return HttpResponse.json({ ...updated, isDemo: true })
  }),
  http.post('*/api/notifications/push-token', async ({ request }) => {
    const { token } = await request.json()
    if (typeof token !== 'string' || !token) return HttpResponse.json({ message: 'A push token is required' }, { status: 400 })
    demoPushTokens.add(token)
    return HttpResponse.json({ registered: true }, { status: 201 })
  }),
  http.get('*/api/applications', ({ request }) => {
    const language = languageFrom(request)
    const items = demoApplications.map((application) => {
      const opportunity = mockOpportunities.find((item) => item.id === application.opportunityId)
      return {
        ...application,
        title: opportunity ? localize(opportunity.title, language) : localize({ en: 'Opportunity', te: 'అవకాశం' }, language),
        itdaName: opportunity ? localize(mockItdas.find((itda) => itda.id === opportunity.itdaId)?.name, language) : null,
        isDemo: true,
      }
    })
    return HttpResponse.json({ items, isDemo: true })
  }),
  http.get('*/api/student/applications', () => HttpResponse.json({ items: demoApplications })),
  http.get('*/api/student/applications/:id', ({ params }) => {
    const application = demoApplications.find((item) => item.id === params.id)
    if (!application) return HttpResponse.json({ message: 'Application not found.' }, { status: 404 })
    return HttpResponse.json({ application })
  }),
  http.post('*/api/student/schemes/:schemeId/applications', async ({ params, request }) => {
    const opportunity = mockOpportunities.find((item) => item.id === params.schemeId)
    if (!opportunity) return HttpResponse.json({ message: 'Scheme not found.' }, { status: 404 })
    const formData = await request.formData()
    const documentTypes = JSON.parse(formData.get('documentTypes') || '[]')
    const application = {
      id: `demo-application-${Date.now()}`,
      applicationNo: `DEMO-${Date.now()}`,
      title: opportunity.title,
      scheme: { title: opportunity.title },
      status: 'applied',
      submittedAt: new Date().toISOString(),
      documentsReceived: documentTypes.length,
      timeline: [{ status: 'applied', date: new Date().toISOString() }],
      isDemo: true,
    }
    demoApplications.unshift(application)
    return HttpResponse.json({ application }, { status: 201 })
  }),
  http.get('*/api/applications/:id', ({ params, request }) => {
    const application = demoApplications.find((item) => item.id === params.id)
    if (!application) return HttpResponse.json({ message: 'Not found' }, { status: 404 })
    const language = languageFrom(request)
    const opportunity = mockOpportunities.find((item) => item.id === application.opportunityId)
    return HttpResponse.json({
      ...application,
      title: opportunity ? localize(opportunity.title, language) : null,
      itdaName: opportunity ? localize(mockItdas.find((itda) => itda.id === opportunity.itdaId)?.name, language) : null,
      isDemo: true,
    })
  }),
  http.post('*/api/applications', async ({ request }) => {
    const formData = await request.formData()
    const opportunityId = formData.get('opportunityId')
    if (!mockOpportunities.some((item) => item.id === opportunityId)) {
      return HttpResponse.json({ message: 'Opportunity not found' }, { status: 404 })
    }
    if (demoApplications.some((item) => item.opportunityId === opportunityId && item.status !== 'withdrawn')) {
      return HttpResponse.json({ message: 'An application already exists' }, { status: 409 })
    }
    const submittedAt = new Date().toISOString()
    const application = {
      id: `YAP-${Date.now()}`,
      opportunityId,
      status: 'applied',
      submittedAt,
      documentsReceived: formData.getAll('documents').length,
      timeline: [{ status: 'applied', date: submittedAt }],
    }
    demoApplications = [application, ...demoApplications]
    return HttpResponse.json(application, { status: 201 })
  }),
  http.patch('*/api/applications/:id/withdraw', ({ params }) => {
    const application = demoApplications.find((item) => item.id === params.id)
    if (!application) return HttpResponse.json({ message: 'Not found' }, { status: 404 })
    if (!['applied', 'submitted', 'more_info_needed'].includes(application.status)) {
      return HttpResponse.json({ message: 'This application is already being reviewed and can no longer be withdrawn.' }, { status: 409 })
    }
    const withdrawnAt = new Date().toISOString()
    application.status = 'withdrawn'
    application.timeline = [...application.timeline, { status: 'withdrawn', date: withdrawnAt }]
    return HttpResponse.json(application)
  }),
  // Demo-mode mirror of the student opportunity routes: the same eligibility check the rest
  // of demo mode uses (matching.js) decides what the demo student sees.
  http.get('*/api/student/opportunities', ({ request }) => {
    const url = new URL(request.url)
    const language = languageFrom(request)
    const type = url.searchParams.get('type')
    if (type && type !== 'all' && !['training', 'job', 'exam', 'skill', 'apprenticeship', 'job_fair'].includes(type)) return HttpResponse.json({ message: 'Unknown opportunity type.' }, { status: 400 })
    const query = (url.searchParams.get('q') || '').trim().toLocaleLowerCase()
    const items = demoVisibleOpportunities()
      .filter((item) => !type || type === 'all' || item.type === type)
      .map((item) => demoStudentOpportunity(item, language))
      .filter((item) => !query || `${item.title} ${item.summary}`.toLocaleLowerCase().includes(query))
      .sort((first, second) => url.searchParams.get('sort') === 'deadline'
        ? new Date(first.deadline || '9999-12-31') - new Date(second.deadline || '9999-12-31')
        : new Date(second.publishedAt || 0) - new Date(first.publishedAt || 0))
    return HttpResponse.json({ ...paginate(items, url), isDemo: true })
  }),
  http.get('*/api/student/opportunity-applications', ({ request }) => {
    const language = languageFrom(request)
    const items = demoOpportunityApplications.map((application) => {
      const opportunity = demoAdminOpportunities.find((item) => item.id === application.opportunityId)
      return {
        id: application.id,
        status: application.status,
        appliedAt: application.appliedAt,
        updatedAt: application.appliedAt,
        opportunity: { id: application.opportunityId, title: localize(opportunity?.title, language) || '', type: opportunity?.type || 'training', deadline: opportunity?.deadline || null },
        history: [{ status: application.status, at: application.appliedAt, remark: '' }],
      }
    })
    return HttpResponse.json({ items, isDemo: true })
  }),
  http.get('*/api/student/opportunities/:id/attachment', ({ params }) => {
    const opportunity = demoVisibleOpportunities().find((item) => item.id === params.id)
    if (!opportunity) return HttpResponse.json({ message: 'Opportunity not found.' }, { status: 404 })
    return new HttpResponse(`Sample notice for ${localize(opportunity.title, 'en')} (demo data)`, {
      headers: { 'Content-Type': 'text/plain', 'Content-Disposition': 'attachment; filename="notice.txt"' },
    })
  }),
  http.get('*/api/student/opportunities/:id', ({ params, request }) => {
    const opportunity = demoVisibleOpportunities().find((item) => item.id === params.id)
    if (!opportunity) return HttpResponse.json({ message: 'Opportunity not found.' }, { status: 404 })
    return HttpResponse.json({ opportunity: demoStudentOpportunity(opportunity, languageFrom(request), { detail: true }) })
  }),
  http.post('*/api/student/opportunities/:id/applications', ({ params }) => {
    const opportunity = demoVisibleOpportunities().find((item) => item.id === params.id)
    if (!opportunity) return HttpResponse.json({ message: 'Opportunity not found.' }, { status: 404 })
    if (opportunity.status === 'closed') return HttpResponse.json({ message: 'Applications for this opportunity are closed.' }, { status: 409 })
    if (demoOpportunityApplications.some((item) => item.opportunityId === params.id && item.status !== 'withdrawn')) {
      return HttpResponse.json({ message: 'You have already applied to this opportunity.' }, { status: 409 })
    }
    const application = { id: `demo-opportunity-application-${Date.now()}`, opportunityId: params.id, status: 'applied', appliedAt: new Date().toISOString() }
    demoOpportunityApplications = [application, ...demoOpportunityApplications]
    return HttpResponse.json({ application: { id: application.id, status: application.status, appliedAt: application.appliedAt, updatedAt: application.appliedAt } }, { status: 201 })
  }),
  http.get('*/api/youth/saved', ({ request }) => {
    const language = languageFrom(request)
    const items = demoSavedOpportunityIds
      .map((id) => mockOpportunities.find((item) => item.id === id))
      .filter(Boolean)
      .map((item) => toDemoScheme(item, language))
    return HttpResponse.json({ items, isDemo: true })
  }),
  http.post('*/api/youth/saved/:id', ({ params }) => {
    if (!mockOpportunities.some((item) => item.id === params.id)) {
      return HttpResponse.json({ message: 'Opportunity not found' }, { status: 404 })
    }
    if (!demoSavedOpportunityIds.includes(params.id)) demoSavedOpportunityIds = [...demoSavedOpportunityIds, params.id]
    return HttpResponse.json({ saved: true })
  }),
  http.delete('*/api/youth/saved/:id', ({ params }) => {
    demoSavedOpportunityIds = demoSavedOpportunityIds.filter((id) => id !== params.id)
    return HttpResponse.json({ saved: false })
  }),
  http.get('*/api/me/saved', ({ request }) => {
    const language = languageFrom(request)
    const items = demoSavedOpportunityIds.map((id) => mockOpportunities.find((item) => item.id === id)).filter(Boolean).map((item) => localizeOpportunity(item, language))
    return HttpResponse.json({ success: true, data: { items, isDemo: true } })
  }),
  http.post('*/api/me/saved', async ({ request }) => {
    const { opportunityId } = await request.json()
    if (!mockOpportunities.some((item) => item.id === opportunityId)) return HttpResponse.json({ message: 'Opportunity not found' }, { status: 404 })
    if (!demoSavedOpportunityIds.includes(opportunityId)) demoSavedOpportunityIds = [...demoSavedOpportunityIds, opportunityId]
    return HttpResponse.json({ success: true, data: { saved: true, opportunityId } }, { status: 201 })
  }),
  http.delete('*/api/me/saved/:id', ({ params }) => {
    demoSavedOpportunityIds = demoSavedOpportunityIds.filter((id) => id !== params.id)
    return HttpResponse.json({ success: true, data: { saved: false, opportunityId: params.id } })
  }),
  http.post('*/api/support/callbacks', () => HttpResponse.json({ success: true, data: { received: true } }, { status: 201 })),
  http.get('*/api/me/reminder-preferences', () => HttpResponse.json({ success: true, data: demoReminders })),
  http.patch('*/api/me/reminder-preferences', async ({ request }) => {
    demoReminders = { ...demoReminders, ...(await request.json()) }
    return HttpResponse.json({ success: true, data: demoReminders })
  }),
  http.post('*/api/ai/eligibility', async ({ request }) => {
    const language = languageFrom(request)
    const { question = '' } = await request.json()
    const opportunity = mockOpportunities.find((item) =>
      item.id === question || question.toLocaleLowerCase().includes(String(localize(item.title, language)).toLocaleLowerCase()))
    if (!opportunity) {
      return HttpResponse.json({
        eligible: null,
        message: localize({
          en: 'I could not match that to a listed opportunity. Try its exact title from the opportunities page.',
          te: 'ఆ జాబితాలోని అవకాశాన్ని గుర్తించలేకపోయాను. అవకాశాల పేజీలోని ఖచ్చితమైన శీర్షికను ప్రయత్నించండి.',
        }, language),
        isDemo: true,
      })
    }
    const result = getEligibility(demoYouthProfile, opportunity)
    return HttpResponse.json({
      eligible: result.eligible,
      reasons: result.reasons,
      opportunity: localize(opportunity.title, language),
      message: localize({
        en: result.eligible
          ? 'Your saved profile appears to meet the listed criteria. Confirm details in the official notice before applying.'
          : 'Your saved profile does not meet every listed requirement. Review the reasons and the official notice.',
        te: result.eligible
          ? 'మీ ప్రొఫైల్‌లోని వివరాలు జాబితా చేసిన అర్హతలకు సరిపోతున్నట్లు కనిపిస్తున్నాయి. దరఖాస్తు ముందు అధికారిక ప్రకటనను నిర్ధారించండి.'
          : 'మీ ప్రొఫైల్‌లోని వివరాలు అన్ని అర్హతలకు సరిపోవడం లేదు. కారణాలు మరియు అధికారిక ప్రకటనను పరిశీలించండి.',
      }, language),
      isDemo: true,
    })
  }),
]
