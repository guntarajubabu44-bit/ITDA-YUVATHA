import { http, HttpResponse } from 'msw'
import { localize, mockItdas, mockOpportunities, mockStats } from './data'
import { getEligibility, rankOpportunities } from '../features/youth/matching'
import {
  initialDemoApplications,
  initialDemoSavedOpportunityIds,
  initialDemoYouthProfile,
} from './youthData'
import { demoAdminApplications, demoAdminUsers, demoAdminYouth, demoAuditLogs } from './adminData'

const languageFrom = (request) =>
  /^en(?:[-,;]|$)/i.test(request.headers.get('accept-language')?.trim() || '') ? 'en' : 'te'

function ageAtDate(value) {
  const birthDate = new Date(`${String(value).slice(0, 10)}T00:00:00`)
  if (!value || Number.isNaN(birthDate.getTime()) || birthDate > new Date()) return null
  const today = new Date()
  return (
    today.getFullYear() -
    birthDate.getFullYear() -
    (today < new Date(today.getFullYear(), birthDate.getMonth(), birthDate.getDate()) ? 1 : 0)
  )
}

let demoYouthProfile = {
  ...initialDemoYouthProfile,
  notificationPreferences: { ...initialDemoYouthProfile.notificationPreferences },
}
let demoApplications = initialDemoApplications.map((application) => ({
  ...application,
  timeline: [...application.timeline],
}))
let demoCertificates = []
const demoCertificateFiles = new Map()
let demoSavedOpportunityIds = [...initialDemoSavedOpportunityIds]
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
let demoAdminUsersState = demoAdminUsers.map((item) => ({ ...item }))
let demoAdminApplicationsState = demoAdminApplications.map((item) => ({ ...item }))
let demoAuditLogsState = [...demoAuditLogs]
const demoOtpChallenges = new Map()
const demoPasswordResetCodes = new Map()
let demoOtpCounter = 0
const createDemoOtpChallenge = (user) => {
  const challengeId = `demo-otp-${++demoOtpCounter}`
  demoOtpChallenges.set(challengeId, user)
  return {
    challengeId,
    expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
    testOtp: '123456',
  }
}
let demoNotifications = mockOpportunities.slice(0, 7).map((opportunity, index) => {
  const itda = mockItdas.find((entry) => entry.id === opportunity.itdaId)
  return {
    id: `demo-notification-${opportunity.id}`,
    title: opportunity.title,
    body: opportunity.summary,
    type:
      opportunity.type === 'exam'
        ? 'exam'
        : ['training', 'skill'].includes(opportunity.type)
          ? 'training'
          : ['job', 'apprenticeship', 'job_fair'].includes(opportunity.type)
            ? 'job'
            : 'alert',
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
  body: {
    en: 'Keep your interests and qualification up to date to receive relevant updates.',
    te: 'సంబంధిత అప్‌డేట్‌ల కోసం మీ ఆసక్తులు, విద్యార్హతను తాజాగ ఉంచండి.',
  },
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
  if (mandalIds.length && !mandalIds.includes(youth.mandalId || youth.censusLocation?.mandalCode))
    return false
  if (
    panchayatIds.length &&
    !panchayatIds.includes(youth.panchayatId || youth.location?.panchayatId)
  )
    return false
  if (
    villageIds.length &&
    !villageIds.includes(
      youth.villageId || youth.location?.villageId || youth.censusLocation?.villageRecordId,
    )
  )
    return false
  if (youth.age < (Number(targeting.ageMin) || 18) || youth.age > (Number(targeting.ageMax) || 30))
    return false
  if (targeting.qualifications?.length && !targeting.qualifications.includes(youth.qualification))
    return false
  if (categories.length && !categories.some((category) => youth.interests?.includes(category)))
    return false
  if (targeting.gender && youth.gender !== targeting.gender) return false
  return true
}

function matchingYouth(targeting = {}, itdaScope = '') {
  return demoAdminYouth.filter((youth) => youthMatchesTargeting(youth, targeting, itdaScope))
}

function auditAdminAction(action, target, itdaId = null) {
  demoAuditLogsState = [
    {
      id: `audit-${Date.now()}`,
      action,
      actor: 'Sample Administrator',
      itdaId,
      itdaName: itdaId ? demoItdas.find((item) => item.id === itdaId)?.name : null,
      target,
      createdAt: new Date().toISOString(),
      isDemo: true,
    },
    ...demoAuditLogsState,
  ]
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
    if (qualification && item.qualification !== 'any' && item.qualification !== qualification)
      return false
    if (mode && item.mode !== mode) return false
    if (status && item.status !== status) return false
    if (lastDate && new Date(item.deadline) > new Date(`${lastDate}T23:59:59`)) return false
    if (query && !`${localized.title} ${localized.summary}`.toLocaleLowerCase().includes(query))
      return false
    return true
  })

  return matches.sort((first, second) =>
    sort === 'deadline'
      ? new Date(first.deadline) - new Date(second.deadline)
      : new Date(second.createdAt) - new Date(first.createdAt),
  )
}

export const handlers = [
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
      .filter(
        (itda) => !url.searchParams.get('itdaId') || itda.id === url.searchParams.get('itdaId'),
      )
      .map((itda) => ({
        itdaId: itda.id,
        itdaName: localize(itda.name, languageFrom(request)),
        count: youth.filter((item) => item.itdaId === itda.id).length,
      }))
    const qualificationSplit = ['intermediate', 'diploma', 'degree', 'postgraduate'].map(
      (qualification) => ({
        qualification,
        count: youth.filter((item) => item.qualification === qualification).length,
      }),
    )
    const applicationFunnel = [
      'applied',
      'under_review',
      'shortlisted',
      'selected',
      'rejected',
    ].map((status) => ({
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
        activeTrainings: demoAdminOpportunities.filter(
          (item) => item.type === 'training' && item.status === 'published',
        ).length,
        applications: applications.length,
        notificationsSent: demoAdminOpportunities.reduce(
          (total, item) => total + (item.estimatedRecipients || 0),
          0,
        ),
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
    const filtered = adminScopeFilter(demoAdminYouth, url)
      .filter((youth) => {
        if (query && !`${youth.fullName} ${youth.email}`.toLocaleLowerCase().includes(query))
          return false
        if (url.searchParams.get('mandalId') && youth.mandalId !== url.searchParams.get('mandalId'))
          return false
        if (
          url.searchParams.get('qualification') &&
          youth.qualification !== url.searchParams.get('qualification')
        )
          return false
        if (url.searchParams.get('gender') && youth.gender !== url.searchParams.get('gender'))
          return false
        if (url.searchParams.get('ageMin') && youth.age < Number(url.searchParams.get('ageMin')))
          return false
        if (url.searchParams.get('ageMax') && youth.age > Number(url.searchParams.get('ageMax')))
          return false
        return true
      })
      .map((youth) => localizeAdminYouth(youth, language))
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
    demoAdminOpportunities = [
      {
        ...training,
        summary: training.description,
        type: 'training',
        itdaId: scope || target.itdaIds?.[0] || null,
        targeting: target,
        status: 'published',
        channels: ['dashboard'],
        estimatedRecipients: notificationCount,
      },
      ...demoAdminOpportunities,
    ]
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
    return HttpResponse.json(
      { title: values.title.trim(), recipientCount, target, isDemo: true },
      { status: 201 },
    )
  }),
  http.post('*/api/admin/opportunities', async ({ request }) => {
    const url = new URL(request.url)
    const formData = await request.formData()
    const title = formData.get('title')
    const description = formData.get('description')
    if (
      typeof title !== 'string' ||
      !title.trim() ||
      typeof description !== 'string' ||
      !description.trim()
    ) {
      return HttpResponse.json({ message: 'A title and description are required' }, { status: 400 })
    }
    const parseJson = (value, fallback) => {
      if (typeof value !== 'string') return fallback
      try {
        return JSON.parse(value)
      } catch {
        return fallback
      }
    }
    const targeting = parseJson(formData.get('targeting'), {})
    const channels = parseJson(formData.get('channels'), ['dashboard'])
    const scope = url.searchParams.get('itdaId')
    const targetedItdas = scope ? [scope] : targeting.itdaIds || []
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
    if (opportunity.status === 'published' && opportunity.type !== 'notification')
      mockOpportunities.unshift({ ...opportunity, status: 'open' })
    if (
      opportunity.status === 'published' &&
      youthMatchesTargeting(demoYouthProfile, targeting, scope)
    ) {
      demoNotifications.unshift({
        id: `admin-notification-${opportunity.id}`,
        title: { en: title, te: title },
        body: { en: description, te: description },
        type: 'alert',
        itdaId: opportunity.itdaId,
        itdaName: opportunity.itdaId
          ? demoItdas.find((itda) => itda.id === opportunity.itdaId)?.name
          : null,
        createdAt: opportunity.createdAt,
        isRead: false,
        isDemo: true,
      })
    }
    auditAdminAction('opportunity.created', opportunity.id, opportunity.itdaId)
    return HttpResponse.json(localizeAdminOpportunity(opportunity, languageFrom(request)), {
      status: 201,
    })
  }),
  http.patch('*/api/admin/opportunities/:id', async ({ params, request }) => {
    const url = new URL(request.url)
    const item = adminScopeFilter(demoAdminOpportunities, url).find(
      (entry) => entry.id === params.id,
    )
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
    const original = adminScopeFilter(demoAdminOpportunities, url).find(
      (entry) => entry.id === params.id,
    )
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
    const original = adminScopeFilter(demoAdminOpportunities, url).find(
      (entry) => entry.id === params.id,
    )
    if (!original) return HttpResponse.json({ message: 'Not found' }, { status: 404 })
    demoAdminOpportunities = demoAdminOpportunities.filter((entry) => entry.id !== params.id)
    const publicIndex = mockOpportunities.findIndex((entry) => entry.id === params.id)
    if (publicIndex >= 0) mockOpportunities.splice(publicIndex, 1)
    demoNotifications = demoNotifications.filter(
      (entry) => entry.id !== `admin-notification-${params.id}`,
    )
    return HttpResponse.json({ deleted: true })
  }),
  http.get('*/api/admin/opportunities/:id/delivery-report', ({ params, request }) => {
    const url = new URL(request.url)
    const item = adminScopeFilter(demoAdminOpportunities, url).find(
      (entry) => entry.id === params.id,
    )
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
    return HttpResponse.json({
      count: matchingYouth(targeting, url.searchParams.get('itdaId') || '').length,
      isDemo: true,
    })
  }),
  http.get('*/api/admin/applications', ({ request }) => {
    const url = new URL(request.url)
    const filtered = adminScopeFilter(demoAdminApplicationsState, url)
      .filter(
        (item) =>
          !url.searchParams.get('opportunityId') ||
          item.opportunityId === url.searchParams.get('opportunityId'),
      )
      .map((item) => ({
        ...item,
        opportunityTitle: localize(
          demoAdminOpportunities.find((opportunity) => opportunity.id === item.opportunityId)
            ?.title || item.opportunityTitle,
          languageFrom(request),
        ),
      }))
    return HttpResponse.json({ ...paginateAdmin(filtered, url), isDemo: true })
  }),
  http.patch('*/api/admin/applications/bulk-status', async ({ request }) => {
    const url = new URL(request.url)
    const values = await request.json()
    const allowed = new Set(
      adminScopeFilter(demoAdminApplicationsState, url).map((item) => item.id),
    )
    const selected = new Set((values.applicationIds || []).filter((id) => allowed.has(id)))
    if (!selected.size)
      return HttpResponse.json(
        { message: 'Select at least one application in your ITDA scope' },
        { status: 400 },
      )
    demoAdminApplicationsState = demoAdminApplicationsState.map((item) =>
      selected.has(item.id)
        ? {
            ...item,
            status: values.status,
            remarks: values.remarks || '',
            statusUpdatedAt: new Date().toISOString(),
          }
        : item,
    )
    auditAdminAction('application.status_changed', [...selected].join(','))
    return HttpResponse.json({ updated: selected.size, notified: Boolean(values.notifyApplicants) })
  }),
  http.get('*/api/admin/reports', ({ request }) => {
    const url = new URL(request.url)
    const youth = adminScopeFilter(demoAdminYouth, url)
    const applications = adminScopeFilter(demoAdminApplicationsState, url)
    const stats = demoItdas
      .filter(
        (itda) => !url.searchParams.get('itdaId') || itda.id === url.searchParams.get('itdaId'),
      )
      .map((itda) => ({
        itdaId: itda.id,
        itdaName: localize(itda.name, languageFrom(request)),
        trainingCompletions: Math.round(
          youth.filter((item) => item.itdaId === itda.id).length * 0.28,
        ),
        employed: Math.round(youth.filter((item) => item.itdaId === itda.id).length * 0.17),
        applications: applications.filter((item) => item.itdaId === itda.id).length,
      }))
    return HttpResponse.json({
      itdaStats: stats,
      period: url.searchParams.get('period') || 'year',
      isDemo: true,
    })
  }),
  http.get('*/api/admin/master/itdas', ({ request }) =>
    HttpResponse.json({
      items: demoItdas.map((itda) => ({
        ...itda,
        name: localize(itda.name, languageFrom(request)),
        isDemo: true,
      })),
      isDemo: true,
    }),
  ),
  http.post('*/api/admin/master/itdas', async ({ request }) => {
    const values = await request.json()
    if (!values.name?.trim() || !values.slug?.trim())
      return HttpResponse.json({ message: 'Name and slug are required' }, { status: 400 })
    if (demoItdas.some((itda) => itda.id === values.slug || itda.slug === values.slug))
      return HttpResponse.json({ message: 'This ITDA already exists' }, { status: 409 })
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
      try {
        itdaIds = JSON.parse(encodedIds)
      } catch {
        itdaIds = [encodedIds]
      }
    }
    const itdaId = url.searchParams.get('itdaId')
    const items = demoItdas
      .filter((itda) => !itdaId || itda.id === itdaId)
      .filter((itda) => !itdaIds.length || itdaIds.includes(itda.id))
      .flatMap((itda) =>
        itda.mandals.map((mandal) => ({
          id: mandal.id,
          itdaId: itda.id,
          itdaName: localize(itda.name, languageFrom(request)),
          name: localize(mandal.name, languageFrom(request)),
          isDemo: true,
        })),
      )
    return HttpResponse.json({ items, isDemo: true })
  }),
  http.post('*/api/admin/master/mandals', async ({ request }) => {
    const values = await request.json()
    const itda = demoItdas.find((item) => item.id === values.itdaId)
    if (!itda || !values.name?.trim())
      return HttpResponse.json(
        { message: 'Choose an ITDA and enter a mandal name' },
        { status: 400 },
      )
    const mandal = {
      id: `${itda.id}-${values.name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')}`,
      name: { en: values.name.trim(), te: values.name.trim() },
    }
    itda.mandals.push(mandal)
    return HttpResponse.json({ id: mandal.id, name: values.name, itdaId: itda.id }, { status: 201 })
  }),
  http.get('*/api/admin/users', ({ request }) =>
    HttpResponse.json({
      items: demoAdminUsersState.map((admin) => ({
        ...admin,
        itdaName: localize(
          demoItdas.find((itda) => itda.id === admin.itdaId)?.name,
          languageFrom(request),
        ),
      })),
      isDemo: true,
    }),
  ),
  http.post('*/api/admin/users', async ({ request }) => {
    const values = await request.json()
    const itda = demoItdas.find((item) => item.id === values.itdaId)
    const digits = String(values.mobile || '').replace(/\D/g, '')
    const nationalNumber =
      digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits
    if (
      !values.name?.trim() ||
      !values.email?.trim() ||
      !/^[6-9]\d{9}$/.test(nationalNumber) ||
      !itda
    ) {
      return HttpResponse.json(
        { message: 'Name, email, a valid mobile number, and ITDA are required' },
        { status: 400 },
      )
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
    return HttpResponse.json(
      {
        ...admin,
        itdaName: localize(itda.name, languageFrom(request)),
        activation,
      },
      { status: 201 },
    )
  }),
  http.patch('*/api/admin/users/:id', async ({ params, request }) => {
    const admin = demoAdminUsersState.find((item) => item.id === params.id)
    if (!admin) return HttpResponse.json({ message: 'Not found' }, { status: 404 })
    Object.assign(admin, await request.json())
    return HttpResponse.json(admin)
  }),
  http.get('*/api/admin/audit-logs', ({ request }) => {
    const url = new URL(request.url)
    const items = adminScopeFilter(demoAuditLogsState, url).map((item) => ({
      ...item,
      itdaName: item.itdaId
        ? localize(demoItdas.find((itda) => itda.id === item.itdaId)?.name, languageFrom(request))
        : null,
    }))
    return HttpResponse.json({ ...paginateAdmin(items, url), isDemo: true })
  }),
  http.post('*/api/admin/locations/import', () =>
    HttpResponse.json(
      {
        message:
          'Location CSV import is unavailable in demo mode. Use the backend API with a configured database.',
      },
      { status: 501 },
    ),
  ),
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
    const itda = mockItdas.find(
      (entry) => entry.id === params.itdaId || entry.slug === params.itdaId,
    )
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
    const mandalExists = mockItdas.some((itda) =>
      itda.mandals.some((mandal) => mandal.id === params.mandalId),
    )
    if (!mandalExists) return HttpResponse.json({ message: 'Not found' }, { status: 404 })
    return HttpResponse.json({ items: [], isDemo: true })
  }),
  http.get('*/api/panchayats/:panchayatId/villages', () =>
    HttpResponse.json({ items: [], isDemo: true }),
  ),
  http.get('*/api/itdas', ({ request }) => {
    const url = new URL(request.url)
    const language = languageFrom(request)
    const query = (url.searchParams.get('q') || '').trim().toLocaleLowerCase()
    const filtered = mockItdas
      .filter((itda) => localize(itda.name, language).toLocaleLowerCase().includes(query))
      .map((itda) => localizeItda(itda, language))
    return HttpResponse.json({ ...paginate(filtered, url), isDemo: true })
  }),
  http.get('*/api/itdas/:slug', ({ params, request }) => {
    const language = languageFrom(request)
    const itda = mockItdas.find((entry) => entry.slug === params.slug)
    if (!itda) return HttpResponse.json({ message: 'Not found' }, { status: 404 })
    const activeTrainings = mockOpportunities
      .filter(
        (item) =>
          item.itdaId === itda.id &&
          ['training', 'skill', 'exam'].includes(item.type) &&
          item.status !== 'closed',
      )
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
    const filtered = filterOpportunities(url, language).map((item) =>
      localizeOpportunity(item, language),
    )
    return HttpResponse.json({ ...paginate(filtered, url), isDemo: true })
  }),
  http.get('*/api/opportunities/:id', ({ params, request }) => {
    const language = languageFrom(request)
    const opportunity = mockOpportunities.find((item) => item.id === params.id)
    if (!opportunity) return HttpResponse.json({ message: 'Not found' }, { status: 404 })
    return HttpResponse.json({ ...localizeOpportunity(opportunity, language), isDemo: true })
  }),
  http.post('*/api/support', () => HttpResponse.json({ received: true }, { status: 202 })),
  http.post('*/api/auth/demo-youth', () =>
    HttpResponse.json({
      accessToken: 'demo-youth-session-token',
      user: {
        id: demoYouthProfile.id,
        name: demoYouthProfile.fullName,
        role: 'youth',
        email: demoYouthProfile.email,
        isDemo: true,
      },
    }),
  ),
  http.post('*/api/auth/login', async ({ request }) => {
    const values = await request.json()
    const identifier = String(values.identifier || values.mobile || '').trim()
    const digits = identifier.replace(/\D/g, '')
    const nationalNumber =
      digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits
    const isMobile = /^[6-9]\d{9}$/.test(nationalNumber)
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier)
    if ((!isMobile && !isEmail) || String(values.password || '').length < 10) {
      return HttpResponse.json(
        { message: 'Enter a valid mobile number or email and password.' },
        { status: 400 },
      )
    }
    return HttpResponse.json(
      createDemoOtpChallenge({
        id: demoYouthProfile.id,
        name: demoYouthProfile.fullName,
        role: 'youth',
        email: demoYouthProfile.email,
        mobile: demoYouthProfile.mobile,
        isDemo: true,
      }),
    )
  }),
  http.post('*/api/auth/otp/login', async ({ request }) => {
    const values = await request.json()
    const identifier = String(values.identifier || '').trim()
    const digits = identifier.replace(/\D/g, '')
    const nationalNumber =
      digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits
    const isMobile = /^[6-9]\d{9}$/.test(nationalNumber)
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier)
    if (!isMobile && !isEmail) {
      return HttpResponse.json(
        { message: 'Enter a valid mobile number or email.' },
        { status: 400 },
      )
    }
    return HttpResponse.json({
      message:
        'If an active student account matches, a code has been sent to its registered mobile.',
      ...createDemoOtpChallenge({
        id: demoYouthProfile.id,
        name: demoYouthProfile.fullName,
        role: 'youth',
        email: demoYouthProfile.email,
        mobile: demoYouthProfile.mobile,
        isDemo: true,
      }),
    })
  }),
  http.post('*/api/auth/forgot-password', async ({ request }) => {
    const values = await request.json()
    demoPasswordResetCodes.set(String(values.mobile || '').replace(/\D/g, ''), '123456')
    return HttpResponse.json(
      {
        message:
          'If an active student account uses this mobile number, a reset code has been sent.',
        testOtp: '123456',
      },
      { status: 202 },
    )
  }),
  http.post('*/api/auth/reset-password', async ({ request }) => {
    const values = await request.json()
    const mobile = String(values.mobile || '').replace(/\D/g, '')
    if (
      demoPasswordResetCodes.get(mobile) !== String(values.code || '') ||
      String(values.newPassword || '').length < 10
    ) {
      return HttpResponse.json(
        { message: 'This password reset code is invalid or expired.' },
        { status: 400 },
      )
    }
    demoPasswordResetCodes.delete(mobile)
    return HttpResponse.json({
      message: 'Password reset successfully. Sign in with your new password.',
    })
  }),
  http.post('*/api/auth/register', async ({ request }) => {
    const values = await request.json()
    const digits = String(values.mobile || '').replace(/\D/g, '')
    const nationalNumber =
      digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits
    const itda = demoItdas.find((item) => item.id === values.itdaId)
    const mandal = itda?.mandals.find((item) => item.id === values.mandalId)
    if (
      !values.fullName?.trim() ||
      !/^[6-9]\d{9}$/.test(nationalNumber) ||
      !values.dateOfBirth ||
      !itda ||
      !mandal ||
      !values.qualification ||
      String(values.password || '').length < 10
    ) {
      return HttpResponse.json(
        { message: 'Required registration fields are missing' },
        { status: 400 },
      )
    }
    const birthDate = new Date(`${values.dateOfBirth}T00:00:00`)
    const today = new Date()
    const age =
      today.getFullYear() -
      birthDate.getFullYear() -
      (today < new Date(today.getFullYear(), birthDate.getMonth(), birthDate.getDate()) ? 1 : 0)
    if (Number.isNaN(birthDate.getTime()) || birthDate > today || age < 18 || age > 30) {
      return HttpResponse.json(
        { message: 'Registration is limited to youth aged 18–30' },
        { status: 400 },
      )
    }
    demoYouthProfile = {
      ...demoYouthProfile,
      fullName: values.fullName.trim(),
      dateOfBirth: values.dateOfBirth || demoYouthProfile.dateOfBirth,
      age,
      mobile: values.mobile.trim(),
      email: values.email?.trim() || '',
      itdaId: values.itdaId,
      itdaSlug: itda?.slug || values.itdaId,
      mandalId: values.mandalId || '',
      mandal: values.mandalName || '',
      panchayatId: values.location?.panchayatId || '',
      villageId: values.location?.villageId || '',
      censusLocation: values.censusLocation || null,
      location: {
        itdaId: values.location?.itdaId || '',
        mandalId: values.location?.mandalId || '',
        panchayatId: values.location?.panchayatId || '',
        villageId: values.location?.villageId || '',
      },
      village: values.village?.trim() || '',
      qualification: values.qualification,
    }
    return HttpResponse.json(
      createDemoOtpChallenge({
        id: demoYouthProfile.id,
        name: demoYouthProfile.fullName,
        role: 'youth',
        email: demoYouthProfile.email,
        mobile: demoYouthProfile.mobile,
        isDemo: true,
      }),
      { status: 201 },
    )
  }),
  http.post('*/api/auth/otp/verify', async ({ request }) => {
    const { challengeId, code } = await request.json()
    const user = demoOtpChallenges.get(challengeId)
    if (!user || code !== '123456')
      return HttpResponse.json(
        { message: 'The verification code is incorrect or expired.' },
        { status: 400 },
      )
    demoOtpChallenges.delete(challengeId)
    if (user.role === 'itda_admin') {
      const invitedAdmin = demoAdminUsersState.find((admin) => admin.id === user.id)
      if (invitedAdmin) invitedAdmin.active = true
    }
    return HttpResponse.json({
      accessToken: `demo-${user.role}-session-token`,
      user,
    })
  }),
  http.post('*/api/auth/otp/retry', async ({ request }) => {
    const { challengeId } = await request.json()
    if (!demoOtpChallenges.has(challengeId)) {
      return HttpResponse.json(
        { message: 'This verification request has expired.' },
        { status: 400 },
      )
    }
    return HttpResponse.json({
      challengeId,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
      testOtp: '123456',
    })
  }),
  http.post('*/api/auth/refresh', () =>
    HttpResponse.json(
      {
        message: 'A demo session cannot be restored after the page is reloaded',
      },
      { status: 401 },
    ),
  ),
  http.post('*/api/auth/demo-admin', async ({ request }) => {
    const values = await request.json()
    const role = values.role === 'itda_admin' ? 'itda_admin' : 'state_admin'
    if (role === 'itda_admin') {
      return HttpResponse.json(
        createDemoOtpChallenge({
          id: 'demo-itda-admin-paderu',
          name: 'Sample Paderu ITDA Officer',
          role,
          email: 'officer.paderu@example.org',
          itdaId: 'paderu',
          itdaName: 'Paderu',
          isDemo: true,
        }),
      )
    }
    return HttpResponse.json(
      createDemoOtpChallenge({
        id: 'demo-state-admin',
        name: 'Sample State Administrator',
        role,
        email: 'state.admin@example.org',
        isDemo: true,
      }),
    )
  }),
  http.get('*/api/youth/profile', () => HttpResponse.json(demoYouthProfile)),
  http.get('*/api/eligibility/policy', () =>
    HttpResponse.json({
      minimumAge: 18,
      maximumAge: 30,
      requiredCertificateTypes: ['type_1'],
      isDemo: true,
    }),
  ),
  http.get('*/api/student/eligibility', () => {
    const age = demoYouthProfile.dateOfBirth ? ageAtDate(demoYouthProfile.dateOfBirth) : null
    const required = ['type_1']
    const missing = required.filter((type) => {
      const latest = demoCertificates.find((certificate) => certificate.type === type)
      return !latest || latest.verificationStatus === 'rejected'
    })
    const status =
      age === null
        ? 'verification_required'
        : age < 18 || age > 30
          ? 'not_eligible'
          : demoCertificates.some(
                (certificate) =>
                  certificate.type === 'type_1' && certificate.verificationStatus === 'pending',
              )
            ? 'pending_verification'
            : missing.length
              ? demoCertificates.some(
                  (certificate) =>
                    certificate.type === 'type_1' && certificate.verificationStatus === 'rejected',
                )
                ? 'certificate_rejected'
                : 'certificate_required'
              : 'eligible'
    return HttpResponse.json({
      eligibility: {
        age,
        minimumAge: 18,
        maximumAge: 30,
        requiredCertificateTypes: required,
        missingCertificateTypes: missing,
        status,
      },
      certificates: demoCertificates,
      isDemo: true,
    })
  }),
  http.get('*/api/student/certificates', () =>
    HttpResponse.json({ items: demoCertificates, isDemo: true }),
  ),
  http.post('*/api/student/certificates', async ({ request }) => {
    const body = await request.formData()
    const file = body.get('file')
    if (
      !file ||
      typeof file.arrayBuffer !== 'function' ||
      !['application/pdf', 'image/jpeg', 'image/png'].includes(file.type) ||
      file.size > 5 * 1024 * 1024
    ) {
      return HttpResponse.json(
        { message: 'Choose a PDF, JPG, or PNG no larger than 5 MB.' },
        { status: 400 },
      )
    }
    const id = `demo-certificate-${Date.now()}`
    demoCertificateFiles.set(id, file)
    const certificate = {
      id,
      type: String(body.get('type') || 'type_1'),
      name: String(body.get('name') || ''),
      certificateNumber: String(body.get('certificateNumber') || ''),
      issuedAt: String(body.get('issuedAt') || ''),
      expiresAt: String(body.get('expiresAt') || '') || null,
      mimeType: file.type,
      bytes: file.size,
      verificationStatus: 'pending',
      rejectionReason: '',
      createdAt: new Date().toISOString(),
      isDemo: true,
    }
    demoCertificates = [certificate, ...demoCertificates]
    return HttpResponse.json({ certificate, isDemo: true }, { status: 201 })
  }),
  http.get('*/api/student/certificates/:id/file', ({ params }) => {
    const file = demoCertificateFiles.get(params.id)
    if (!file) return HttpResponse.json({ message: 'Certificate not found' }, { status: 404 })
    return HttpResponse.json({
      url: URL.createObjectURL(file),
      expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
    })
  }),
  http.delete('*/api/student/certificates/:id', ({ params }) => {
    demoCertificates = demoCertificates.filter((certificate) => certificate.id !== params.id)
    demoCertificateFiles.delete(params.id)
    return HttpResponse.json({ deleted: true, isDemo: true })
  }),
  http.patch('*/api/youth/profile', async ({ request }) => {
    const values = await request.json()
    const { notificationPreferences, ...profileValues } = values
    demoYouthProfile = {
      ...demoYouthProfile,
      ...profileValues,
      notificationPreferences: notificationPreferences
        ? { ...demoYouthProfile.notificationPreferences, ...notificationPreferences }
        : demoYouthProfile.notificationPreferences,
    }
    return HttpResponse.json(demoYouthProfile)
  }),
  http.post('*/api/youth/profile/deletion-request', () =>
    HttpResponse.json({ requested: true }, { status: 202 }),
  ),
  http.get('*/api/youth/dashboard', ({ request }) => {
    const language = languageFrom(request)
    const opportunities = mockOpportunities.map((item) => localizeOpportunity(item, language))
    const ranked = rankOpportunities(demoYouthProfile, opportunities)
    const recommended = ranked
      .filter((item) => item.eligibility.eligible)
      .slice(0, 3)
      .map((item) => item.opportunity)
    const upcomingDeadlines = ranked
      .filter(
        (item) => item.eligibility.eligible && new Date(item.opportunity.deadline) >= new Date(),
      )
      .sort(
        (first, second) =>
          new Date(first.opportunity.deadline) - new Date(second.opportunity.deadline),
      )
      .slice(0, 3)
      .map((item) => item.opportunity)
    const applicationSummary = demoApplications.reduce(
      (summary, application) => {
        summary[application.status] = (summary[application.status] || 0) + 1
        summary.total += 1
        return summary
      },
      { total: 0 },
    )
    const completedFields = [
      demoYouthProfile.fullName,
      demoYouthProfile.dateOfBirth,
      demoYouthProfile.itdaId,
      demoYouthProfile.mandalId,
      demoYouthProfile.qualification,
      demoYouthProfile.interests?.length,
      demoYouthProfile.skills?.length,
    ].filter(Boolean).length
    return HttpResponse.json({
      profileCompleteness: Math.round((completedFields / 7) * 100),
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
      .filter(
        (item) =>
          (!type || type === 'all' || item.type === type) && (!itdaId || item.itdaId === itdaId),
      )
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
    if (initialLength === demoNotifications.length)
      return HttpResponse.json({ message: 'Not found' }, { status: 404 })
    return HttpResponse.json({ deleted: true })
  }),
  http.get('*/api/youth/notification-preferences', () =>
    HttpResponse.json(demoNotificationPreferences()),
  ),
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
    if (typeof token !== 'string' || !token)
      return HttpResponse.json({ message: 'A push token is required' }, { status: 400 })
    demoPushTokens.add(token)
    return HttpResponse.json({ registered: true }, { status: 201 })
  }),
  http.get('*/api/applications', ({ request }) => {
    const language = languageFrom(request)
    const items = demoApplications.map((application) => {
      const opportunity = mockOpportunities.find((item) => item.id === application.opportunityId)
      return {
        ...application,
        title: opportunity
          ? localize(opportunity.title, language)
          : localize({ en: 'Opportunity', te: 'అవకాశం' }, language),
        itdaName: opportunity
          ? localize(mockItdas.find((itda) => itda.id === opportunity.itdaId)?.name, language)
          : null,
        isDemo: true,
      }
    })
    return HttpResponse.json({ items, isDemo: true })
  }),
  http.get('*/api/applications/:id', ({ params, request }) => {
    const application = demoApplications.find((item) => item.id === params.id)
    if (!application) return HttpResponse.json({ message: 'Not found' }, { status: 404 })
    const language = languageFrom(request)
    const opportunity = mockOpportunities.find((item) => item.id === application.opportunityId)
    return HttpResponse.json({
      ...application,
      title: opportunity ? localize(opportunity.title, language) : null,
      itdaName: opportunity
        ? localize(mockItdas.find((itda) => itda.id === opportunity.itdaId)?.name, language)
        : null,
      isDemo: true,
    })
  }),
  http.post('*/api/applications', async ({ request }) => {
    const formData = await request.formData()
    const opportunityId = formData.get('opportunityId')
    if (!mockOpportunities.some((item) => item.id === opportunityId)) {
      return HttpResponse.json({ message: 'Opportunity not found' }, { status: 404 })
    }
    if (
      demoApplications.some(
        (item) => item.opportunityId === opportunityId && item.status !== 'withdrawn',
      )
    ) {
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
    if (application.status !== 'applied') {
      return HttpResponse.json(
        { message: 'This application can no longer be withdrawn' },
        { status: 409 },
      )
    }
    const withdrawnAt = new Date().toISOString()
    application.status = 'withdrawn'
    application.timeline = [...application.timeline, { status: 'withdrawn', date: withdrawnAt }]
    return HttpResponse.json(application)
  }),
  http.get('*/api/youth/saved', ({ request }) => {
    const language = languageFrom(request)
    const items = demoSavedOpportunityIds
      .map((id) => mockOpportunities.find((item) => item.id === id))
      .filter(Boolean)
      .map((item) => localizeOpportunity(item, language))
    return HttpResponse.json({ items, isDemo: true })
  }),
  http.post('*/api/youth/saved/:id', ({ params }) => {
    if (!mockOpportunities.some((item) => item.id === params.id)) {
      return HttpResponse.json({ message: 'Opportunity not found' }, { status: 404 })
    }
    if (!demoSavedOpportunityIds.includes(params.id))
      demoSavedOpportunityIds = [...demoSavedOpportunityIds, params.id]
    return HttpResponse.json({ saved: true })
  }),
  http.delete('*/api/youth/saved/:id', ({ params }) => {
    demoSavedOpportunityIds = demoSavedOpportunityIds.filter((id) => id !== params.id)
    return HttpResponse.json({ saved: false })
  }),
  http.post('*/api/ai/eligibility', async ({ request }) => {
    const language = languageFrom(request)
    const { question = '' } = await request.json()
    const opportunity = mockOpportunities.find(
      (item) =>
        item.id === question ||
        question
          .toLocaleLowerCase()
          .includes(String(localize(item.title, language)).toLocaleLowerCase()),
    )
    if (!opportunity) {
      return HttpResponse.json({
        eligible: null,
        message: localize(
          {
            en: 'I could not match that to a listed opportunity. Try its exact title from the opportunities page.',
            te: 'ఆ జాబితాలోని అవకాశాన్ని గుర్తించలేకపోయాను. అవకాశాల పేజీలోని ఖచ్చితమైన శీర్షికను ప్రయత్నించండి.',
          },
          language,
        ),
        isDemo: true,
      })
    }
    const result = getEligibility(demoYouthProfile, opportunity)
    return HttpResponse.json({
      eligible: result.eligible,
      reasons: result.reasons,
      opportunity: localize(opportunity.title, language),
      message: localize(
        {
          en: result.eligible
            ? 'Your saved profile appears to meet the listed criteria. Confirm details in the official notice before applying.'
            : 'Your saved profile does not meet every listed requirement. Review the reasons and the official notice.',
          te: result.eligible
            ? 'మీ ప్రొఫైల్‌లోని వివరాలు జాబితా చేసిన అర్హతలకు సరిపోతున్నట్లు కనిపిస్తున్నాయి. దరఖాస్తు ముందు అధికారిక ప్రకటనను నిర్ధారించండి.'
            : 'మీ ప్రొఫైల్‌లోని వివరాలు అన్ని అర్హతలకు సరిపోవడం లేదు. కారణాలు మరియు అధికారిక ప్రకటనను పరిశీలించండి.',
        },
        language,
      ),
      isDemo: true,
    })
  }),
]
