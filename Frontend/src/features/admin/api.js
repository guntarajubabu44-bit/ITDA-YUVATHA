import api from '../../services/axios'

function scopedParams(user, params = {}) {
  if (user?.role !== 'itda_admin') return params
  const itdaId = user.itdaId || user.itda?.id || user.itdaSlug
  if (!itdaId) throw new Error('Your administrator account is not assigned to an ITDA.')
  return { ...params, itdaId }
}

export async function fetchAdminOverview(user) {
  const { data } = await api.get('/admin/overview', { params: scopedParams(user) })
  return data
}

export async function fetchAdminYouth(user, params = {}) {
  const { data } = await api.get('/admin/youth', { params: scopedParams(user, params) })
  return data
}

export async function fetchAdminYouthMember(user, id) {
  const { data } = await api.get(`/admin/youth/${encodeURIComponent(id)}`, { params: scopedParams(user) })
  return data
}

export async function fetchAdminOpportunities(user, params = {}) {
  const { data } = await api.get('/admin/opportunities', { params: scopedParams(user, params) })
  return data
}

export async function createAdminOpportunity(user, values) {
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

  const formData = new FormData()
  Object.entries(values).forEach(([key, value]) => {
    if (key === 'document') {
      if (value) formData.append('document', value)
    } else if (value && typeof value === 'object') {
      formData.append(key, JSON.stringify(value))
    } else if (value !== undefined && value !== null) {
      formData.append(key, String(value))
    }
  })
  const { data } = await api.post('/admin/opportunities', formData, {
    params: scopedParams(user),
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return data
}

export async function updateAdminOpportunity(user, id, values) {
  const { data } = await api.patch(`/admin/opportunities/${encodeURIComponent(id)}`, values, { params: scopedParams(user) })
  return data
}

export async function duplicateAdminOpportunity(user, id) {
  const { data } = await api.post(`/admin/opportunities/${encodeURIComponent(id)}/duplicate`, {}, { params: scopedParams(user) })
  return data
}

export async function deleteAdminOpportunity(user, id) {
  const { data } = await api.delete(`/admin/opportunities/${encodeURIComponent(id)}`, { params: scopedParams(user) })
  return data
}

export async function fetchAdminDeliveryReport(user, id) {
  const { data } = await api.get(`/admin/opportunities/${encodeURIComponent(id)}/delivery-report`, { params: scopedParams(user) })
  return data
}

export async function estimateAdminRecipients(user, targeting) {
  const { data } = await api.post('/admin/recipient-estimate', targeting, { params: scopedParams(user) })
  return data
}

export async function fetchAdminApplications(user, params = {}) {
  const { data } = await api.get('/admin/applications', { params: scopedParams(user, params) })
  return data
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
  const { data } = await api.patch('/admin/applications/bulk-status', values, { params: scopedParams(user) })
  return data
}

export async function fetchAdminReports(user, params = {}) {
  const { data } = await api.get('/reports', { params: scopedParams(user, params) })
  return data
}

export async function fetchAdminItdas(user) {
  const { data } = await api.get('/admin/master/itdas', { params: scopedParams(user) })
  return data
}

export async function createAdminItda(values) {
  const { data } = await api.post('/admin/master/itdas', values)
  return data
}

export async function updateAdminItda(id, values) {
  const { data } = await api.patch(`/admin/master/itdas/${encodeURIComponent(id)}`, values)
  return data
}

export async function fetchAdminMandals(user, params = {}) {
  const search = {
    ...params,
    ...(Array.isArray(params.itdaIds) ? { itdaIds: JSON.stringify(params.itdaIds) } : {}),
  }
  const { data } = await api.get('/admin/master/mandals', { params: scopedParams(user, search) })
  return data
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
  const { data } = await api.post('/admin/master/mandals', values)
  return data
}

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
