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
  const { data } = await api.get(`/admin/youth/${encodeURIComponent(id)}`, {
    params: scopedParams(user),
  })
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
    const { data } = await api.post(
      '/admin/trainings',
      {
        title: values.title,
        description: values.description,
        startsAt: values.startDate || null,
        target,
      },
      { params: scopedParams(user) },
    )
    return data
  }
  if (values.type === 'notification') {
    const { data } = await api.post(
      '/admin/notifications',
      {
        title: values.title,
        message: values.description,
        target,
      },
      { params: scopedParams(user) },
    )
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
  const { data } = await api.patch(`/admin/opportunities/${encodeURIComponent(id)}`, values, {
    params: scopedParams(user),
  })
  return data
}

export async function duplicateAdminOpportunity(user, id) {
  const { data } = await api.post(
    `/admin/opportunities/${encodeURIComponent(id)}/duplicate`,
    {},
    { params: scopedParams(user) },
  )
  return data
}

export async function deleteAdminOpportunity(user, id) {
  const { data } = await api.delete(`/admin/opportunities/${encodeURIComponent(id)}`, {
    params: scopedParams(user),
  })
  return data
}

export async function fetchAdminDeliveryReport(user, id) {
  const { data } = await api.get(`/admin/opportunities/${encodeURIComponent(id)}/delivery-report`, {
    params: scopedParams(user),
  })
  return data
}

export async function estimateAdminRecipients(user, targeting) {
  const { data } = await api.post('/admin/recipient-estimate', targeting, {
    params: scopedParams(user),
  })
  return data
}

export async function fetchAdminApplications(user, params = {}) {
  const { data } = await api.get('/admin/applications', { params: scopedParams(user, params) })
  return data
}

export async function updateAdminApplications(user, values) {
  const { data } = await api.patch('/admin/applications/bulk-status', values, {
    params: scopedParams(user),
  })
  return data
}

export async function fetchAdminReports(user, params = {}) {
  const { data } = await api.get('/admin/reports', { params: scopedParams(user, params) })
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

export async function fetchAdminUsers(user) {
  const { data } = await api.get('/admin/users', { params: scopedParams(user) })
  return data
}

export async function createAdminUser(values) {
  const { data } = await api.post('/admin/users', values)
  return data
}

export async function updateAdminUser(id, values) {
  const { data } = await api.patch(`/admin/users/${encodeURIComponent(id)}`, values)
  return data
}

export async function fetchAdminAuditLogs(user, params = {}) {
  const { data } = await api.get('/admin/audit-logs', { params: scopedParams(user, params) })
  return data
}
