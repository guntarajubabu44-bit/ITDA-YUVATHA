import api from '../../services/axios'
import { normalizeApplication, normalizeOpportunity, unwrapResponse } from '../../services/backendApi'

function scopedParams(user, params = {}) {
  if (user?.role !== 'itda_admin') return params
  const itdaId = user.itdaId || user.itda?.id || user.itdaSlug
  if (!itdaId) throw new Error('Your administrator account is not assigned to an ITDA.')
  const { itdaId: _ignored, ...rest } = params
  return { ...rest, itda: itdaId }
}

export async function fetchAdminOverview(user) {
  const data = unwrapResponse(await api.get('/analytics/dashboard', { params: scopedParams(user) }))
  const demographics = data.demographics || {}
  const funnel = data.applicationsFunnel || {}
  return {
    kpis: {
      registeredYouth: demographics.totalRegisteredYouth || 0,
      activeTrainings: data.opportunities?.activeOpportunities || 0,
      applications: funnel.totalApplications || 0,
      notificationsSent: data.notificationRates?.totalLogs || 0,
    },
    itdaCounts: demographics.youthByItda || [],
    ageDistribution: (demographics.ageDistribution || []).map((item) => ({ range: item.ageGroup, count: item.count })),
    qualificationSplit: demographics.qualificationDistribution || [],
    applicationFunnel: ['applied', 'shortlisted', 'selected', 'rejected', 'withdrawn'].map((status) => ({ status, count: funnel[status] || 0 })),
    monthlyTrend: [],
  }
}

export async function fetchAdminYouth(user, params = {}) {
  const { q, ...rest } = params
  const data = unwrapResponse(await api.get('/admin/youth', { params: scopedParams(user, { ...rest, search: q || params.search }) }))
  return { ...data, items: (data.items || []).map((item) => ({ ...item, id: item.id || item._id, name: item.name || item.fullName })) }
}

export async function fetchAdminYouthMember(user, id) {
  const data = unwrapResponse(await api.get(`/admin/youth/${encodeURIComponent(id)}`, { params: scopedParams(user) }))
  return { ...data, id: data.id || data._id, name: data.name || data.fullName }
}

export async function fetchAdminOpportunities(user, params = {}) {
  const { type, ...rest } = params
  const data = unwrapResponse(await api.get('/opportunities/admin', { params: scopedParams(user, { ...rest, ...(type && type !== 'all' ? { type: type === 'skill' ? 'skill_course' : type } : {}) }) }))
  return { ...data, items: (data.items || []).map(normalizeOpportunity) }
}

export async function createAdminOpportunity(user, values) {
<<<<<<< Updated upstream
  const targeting = values.targeting || {}
  const target = {
    itdaIds: targeting.itdaIds || [],
    mandalIds: targeting.mandalIds || [],
    panchayatIds: targeting.panchayatIds || [],
    gramPanchayatIds: targeting.gramPanchayatIds || [],
    villageIds: targeting.villageIds || [],
    ageMin: targeting.ageMin,
    ageMax: targeting.ageMax,
    qualifications: targeting.qualifications || [],
    interests: targeting.interests || [],
    gender: targeting.gender || '',
  }
  if (values.type === 'training') {
    const { data } = await api.post('/admin/trainings', {
      title: values.title,
      description: values.description,
      startsAt: values.startDate || null,
      target,
    }, { params: scopedParams(user) })
    return data
  }
  if (values.type === 'notification') {
    const { data } = await api.post('/admin/notifications', {
      title: values.title,
      message: values.description,
      target,
    }, { params: scopedParams(user) })
    return data
  }

=======
  if (values.targeting?.itdaIds?.length > 1) throw new Error('The backend currently accepts one ITDA per opportunity. Select one ITDA and publish separate notices for additional areas.')
  const targetItda = values.targeting?.itdaIds?.[0] || (user?.role === 'itda_admin' ? user.itdaId : 'all')
>>>>>>> Stashed changes
  const formData = new FormData()
  const typeMap = { skill: 'skill_course', notification: 'training', job_fair: 'jobfair' }
  const payload = {
    type: typeMap[values.type] || values.type,
    title: { en: values.title, te: '' },
    description: { en: values.description, te: '' },
    category: ({ 'upsc-appsc': 'UPSC', banking: 'Banking', sports: 'Sports', 'sports-leadership': 'Sports', 'group1': 'Group1-4', 'group2': 'Group1-4', 'group3': 'Group1-4', 'group4': 'Group1-4' }[values.targeting?.interests?.[0]]) || (values.type === 'exam' ? 'APPSC' : 'Computer'),
    itda: targetItda,
    eligibility: {
      minAge: values.targeting?.ageMin || 18,
      maxAge: values.targeting?.ageMax || 30,
      qualifications: (values.targeting?.qualifications || []).map((value) => ({ intermediate: '12th_inter', degree: 'graduate', postgraduate: 'post_graduate' }[value] || value)).filter((value) => ['below_10th', '10th', '12th_inter', 'iti', 'diploma', 'graduate', 'post_graduate', 'other'].includes(value)),
      interests: values.targeting?.interests || [],
    },
    startDate: values.startDate || null,
    lastDate: values.deadline || values.endDate,
    status: values.schedule === 'now' ? 'published' : 'draft',
  }
  for (const [key, value] of Object.entries(payload)) {
    formData.append(key, ['title', 'description', 'eligibility'].includes(key) ? JSON.stringify(value) : String(value ?? ''))
  }
  if (values.document) formData.append('attachments', values.document)
  return unwrapResponse(await api.post('/opportunities', formData, { headers: { 'Content-Type': 'multipart/form-data' } }))
}

export async function updateAdminOpportunity(user, id, values) {
  return unwrapResponse(await api.patch(`/opportunities/${encodeURIComponent(id)}`, values, { params: scopedParams(user) }))
}

export async function duplicateAdminOpportunity(user, id) {
  throw new Error('Opportunity duplication is not supported by the backend yet.')
}

export async function deleteAdminOpportunity(user, id) {
  return unwrapResponse(await api.delete(`/opportunities/${encodeURIComponent(id)}`, { params: scopedParams(user) }))
}

export async function fetchAdminDeliveryReport(user, id) {
  return unwrapResponse(await api.get(`/notifications/admin/opportunities/${encodeURIComponent(id)}/report`, { params: scopedParams(user) }))
}

export async function estimateAdminRecipients(user, targeting) {
  const eligibilityMap = (targeting.qualifications || []).map((value) => ({ intermediate: '12th_inter', degree: 'graduate', postgraduate: 'post_graduate' }[value] || value)).filter((value) => ['below_10th', '10th', '12th_inter', 'iti', 'diploma', 'graduate', 'post_graduate', 'other'].includes(value))
  return unwrapResponse(await api.post('/opportunities/preview-eligibility', {
    itda: targeting.itdaIds?.[0] || (user?.role === 'itda_admin' ? user.itdaId : 'all'),
    eligibility: { minAge: targeting.ageMin, maxAge: targeting.ageMax, qualifications: eligibilityMap, interests: targeting.interests || [], gender: targeting.gender || 'all' },
  }))
}

export async function fetchAdminApplications(user, params = {}) {
  if (!params.opportunityId) return { items: [], pagination: { total: 0, page: 1, limit: 100, totalPages: 0 } }
  const data = unwrapResponse(await api.get(`/applications/opportunities/${encodeURIComponent(params.opportunityId)}`, { params: scopedParams(user, params) }))
  return { ...data, items: (data.items || []).map((item) => ({ ...normalizeApplication(item), youthName: item.user?.fullName || item.youthName, opportunityTitle: item.opportunityTitle || item.opportunity?.title?.en || item.opportunity?.title, itdaName: item.itda?.name || item.itdaName })) }
}

export async function fetchStateApplications(params = {}) {
  const { data } = await api.get('/state/applications', { params })
  return data
}

export async function fetchStateReviewFilters() {
  const { data } = await api.get('/state/review-filters')
  return data
}

export async function fetchStateReviewSummary(params = {}) {
  const { data } = await api.get('/state/review-summary', { params })
  return data
}

export async function fetchStateApplication(id) {
  const { data } = await api.get(`/state/applications/${encodeURIComponent(id)}`)
  return data.application
}

export async function fetchStateDocumentFile(documentId) {
  const { data } = await api.get(`/state/documents/${encodeURIComponent(documentId)}/file`, {
    responseType: 'blob',
  })
  return data
}

export async function decideStateApplication(id, values) {
  const { data } = await api.patch(`/state/applications/${encodeURIComponent(id)}/decision`, values)
  return data.application
}

export async function fetchAdminApplicationSchemes(user) {
  const { data } = await api.get('/admin/applications/schemes', { params: scopedParams(user) })
  return data
}

export async function updateAdminApplications(user, values) {
  if (!values.opportunityId) throw new Error('Choose an opportunity before updating applications.')
  return unwrapResponse(await api.patch(`/applications/opportunities/${encodeURIComponent(values.opportunityId)}/bulk-status`, values, { params: scopedParams(user) }))
}

export async function fetchAdminReports(user, params = {}) {
<<<<<<< Updated upstream
  const { data } = await api.get('/reports', { params: scopedParams(user, params) })
  return data
=======
  const { data: _unused, period, ...rest } = params
  const from = period === 'month' ? new Date(Date.now() - 30 * 86400000) : period === 'quarter' ? new Date(Date.now() - 90 * 86400000) : new Date(Date.now() - 365 * 86400000)
  const data = unwrapResponse(await api.get('/analytics/placements', { params: scopedParams(user, { ...rest, from: from.toISOString(), to: new Date().toISOString() }) }))
  return { itdaStats: (data.items || []).map((item) => ({ itdaId: item.itdaId, itdaName: item.itdaName, trainingCompletions: item.trainingSelections, employed: item.jobPlacements, applications: item.totalApplications })) }
>>>>>>> Stashed changes
}

export async function fetchAdminItdas(user) {
  const data = unwrapResponse(await api.get('/itdas', { params: { ...scopedParams(user), limit: 100 } }))
  return { ...data, items: (data.items || []).map((itda) => ({ ...itda, id: itda.id || itda._id, slug: itda.slug || itda._id, active: itda.isActive })) }
}

export async function createAdminItda(values) {
  throw new Error('Use the ITDA master form, which collects the required district and verification data.')
}

export async function updateAdminItda(id, values) {
  const mapped = { ...values }
  if ('active' in mapped) { mapped.isActive = mapped.active; delete mapped.active }
  return unwrapResponse(await api.patch(`/itdas/${encodeURIComponent(id)}`, mapped))
}

export async function fetchAdminMandals(user, params = {}) {
  const search = { ...params, ...(params.itdaId ? { itda: params.itdaId } : {}) }
  delete search.itdaIds
  const data = unwrapResponse(await api.get('/mandals', { params: scopedParams(user, search) }))
  return { ...data, items: (data.items || []).map((item) => ({ ...item, id: item.id || item._id, itdaId: item.itda?._id || item.itda, itdaName: item.itda?.name || '' })) }
}

export async function uploadAdminLocations(user, file, type, itdaId) {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('type', type)
  const { data } = await api.post('/admin/locations/import', formData, {
    params: scopedParams(user, { itdaId }),
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return data
}

export async function createAdminMandal(values) {
  return unwrapResponse(await api.post('/mandals', { name: values.name, itda: values.itda || values.itdaId }))
}

<<<<<<< Updated upstream
export async function fetchAdminUsers(params = {}) {
  const { data } = await api.get('/super/admins', { params })
  return data
}

export async function fetchSuperAdminStates() {
  const { data } = await api.get('/super/states')
  return data
}

export async function fetchSuperAdminDistricts(params = {}) {
  const { data } = await api.get('/super/districts', {
    params: { ...params, isActive: true },
  })
  return data
}

export async function fetchSuperAdminItdas(params = {}) {
  const { data } = await api.get('/super/itdas', {
    params: { ...params, isActive: true },
  })
  return data
}

export async function fetchSuperAdminSetupStatus() {
  const { data } = await api.get('/admin-auth/super-admin-setup-status')
  return data
}

export async function registerInitialSuperAdmin(values) {
  const { data } = await api.post('/admin-auth/super-admin-setup', values)
  return data
}

export async function fetchSuperAdmins() {
  const { data } = await api.get('/admin-auth/super-admins')
  return data
}

export async function createSuperAdmin(values) {
  const { data } = await api.post('/admin-auth/super-admins', values)
  return data
}

export async function createAdminUser(values) {
  const { data } = await api.post('/super/admins', values)
  return data
}

export async function updateAdminUser(id, values) {
  const { data } = await api.patch(`/super/admins/${encodeURIComponent(id)}`, values)
  return data
}

export async function updateAdminUserStatus(id, status) {
  const { data } = await api.patch(`/super/admins/${encodeURIComponent(id)}/status`, { status })
  return data
}

export async function resetAdminUserPassword(id, password) {
  const { data } = await api.post(`/super/admins/${encodeURIComponent(id)}/reset-password`, {
    password,
  })
  return data
}

export async function deleteAdminUser(id) {
  const { data } = await api.delete(`/super/admins/${encodeURIComponent(id)}`)
  return data
}

export async function fetchStateItdaAdmins() {
  const { data } = await api.get('/admin/users')
  return data
=======
export async function fetchAdminUsers(user) {
  const data = unwrapResponse(await api.get('/admin/staff', { params: scopedParams(user, { limit: 100 }) }))
  return { ...data, items: (data.items || []).map((item) => ({ ...item, id: item.id || item._id, name: item.name || item.fullName, email: item.email || '', itdaName: item.itda?.name || '', active: item.isActive })) }
}

export async function createAdminUser(values) {
  return unwrapResponse(await api.post('/admin/staff', {
    fullName: values.name || values.fullName,
    mobile: values.mobile,
    email: values.email,
    password: values.password,
    role: values.role || 'itda_admin',
    itda: values.itdaId || values.itda,
  }))
}

export async function updateAdminUser(id, values) {
  return unwrapResponse(await api.patch(`/admin/staff/${encodeURIComponent(id)}/status`, { isActive: values.active ?? values.isActive }))
>>>>>>> Stashed changes
}

export async function fetchAdminAuditLogs(user, params = {}) {
  const { data } = await api.get('/super/audit-logs', { params })
  return data
}

// ---- ITDA review (one application at a time) --------------------------------------

export async function fetchItdaApplication(id) {
  const { data } = await api.get(`/itda/applications/${encodeURIComponent(id)}`)
  const application = data.application || data
  const student = application.studentId || application.student || {}
  return {
    id: String(application._id || application.id),
    applicationNo: application.applicationNo,
    status: application.status,
    submittedAt: application.createdAt || application.submittedAt,
    scheme: {
      title: application.schemeId?.title || application.scheme?.title || '',
      requiredDocuments: application.schemeId?.requiredDocuments || application.scheme?.requiredDocuments || [],
    },
    student: {
      name: student.fullName || student.name || '',
      mobile: student.mobile || '',
      email: student.email || '',
      gender: student.gender || '',
      age: student.age ?? null,
      mandal: application.studentProfile?.mandal?.name || student.mandal || '',
      village: application.studentProfile?.village?.name || student.village || '',
    },
    documents: (application.documents || []).map((document) => ({
      id: String(document._id || document.id),
      type: document.type,
      verifiedStatus: document.verifiedStatus || 'pending',
      remark: document.remark || '',
    })),
    history: (application.statusHistory || []).map((entry) => ({
      status: entry.status,
      at: entry.at,
      remark: entry.remark || '',
      byName: entry.by?.fullName || entry.by?.name || '',
      byRole: entry.by?.role || '',
    })),
    isDemo: application.isDemo === true,
  }
}

export async function fetchItdaDocumentFile(documentId) {
  const { data } = await api.get(`/itda/documents/${encodeURIComponent(documentId)}/file`, { responseType: 'blob' })
  return data
}

export async function verifyItdaDocument(documentId, { status, remark }) {
  const { data } = await api.patch(`/itda/documents/${encodeURIComponent(documentId)}/verify`, {
    status,
    ...(remark ? { remark } : {}),
  })
  return data
}

export async function fetchItdaMaster(params = {}) {
  const { data } = await api.get('/itdas', { params })
  return data.data
}

export async function fetchItdaMasterRecord(id) {
  const { data } = await api.get(`/itdas/${encodeURIComponent(id)}`)
  return data.data
}

export async function createItdaMaster(values) {
  const { data } = await api.post('/itdas', values)
  return data.data
}

export async function updateItdaMaster(id, values) {
  const { data } = await api.put(`/itdas/${encodeURIComponent(id)}`, values)
  return data.data
}

export async function deleteItdaMaster(id) {
  const { data } = await api.delete(`/itdas/${encodeURIComponent(id)}`)
  return data.data
}

export async function fetchDistrictOptions() {
  const { data } = await api.get('/districts', { params: { limit: 100 } })
  return data.data?.items || []
}
