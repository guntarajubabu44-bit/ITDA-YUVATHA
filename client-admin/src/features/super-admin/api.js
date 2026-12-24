import api from '../../services/axios'

export async function fetchSuperAnalytics() {
  const { data } = await api.get('/super/analytics')
  return data
}

export async function fetchSuperAdmins(params = {}) {
  const { data } = await api.get('/super/admins', { params })
  return data
}

export async function createSuperAdmin(values) {
  const { data } = await api.post('/super/admins', values)
  return data
}

export async function updateSuperAdmin(id, values) {
  const { data } = await api.patch(`/super/admins/${encodeURIComponent(id)}`, values)
  return data
}

export async function setSuperAdminStatus(id, status) {
  const { data } = await api.patch(`/super/admins/${encodeURIComponent(id)}/status`, { status })
  return data
}

export async function resetSuperAdminPassword(id, password) {
  const { data } = await api.post(`/super/admins/${encodeURIComponent(id)}/reset-password`, {
    password,
  })
  return data
}

export async function deleteSuperAdmin(id) {
  const { data } = await api.delete(`/super/admins/${encodeURIComponent(id)}`)
  return data
}

export async function fetchSuperStates(params = {}) {
  const { data } = await api.get('/super/states', { params })
  return data
}

export async function createSuperState(values) {
  const { data } = await api.post('/super/states', values)
  return data
}

export async function updateSuperState(id, values) {
  const { data } = await api.patch(`/super/states/${encodeURIComponent(id)}`, values)
  return data
}

export async function deleteSuperState(id) {
  const { data } = await api.delete(`/super/states/${encodeURIComponent(id)}`)
  return data
}

export async function fetchSuperDistricts(params = {}) {
  const { data } = await api.get('/super/districts', { params })
  return data
}

export async function createSuperDistrict(values) {
  const { data } = await api.post('/super/districts', values)
  return data
}

export async function updateSuperDistrict(id, values) {
  const { data } = await api.patch(`/super/districts/${encodeURIComponent(id)}`, values)
  return data
}

export async function deleteSuperDistrict(id) {
  const { data } = await api.delete(`/super/districts/${encodeURIComponent(id)}`)
  return data
}

export async function fetchSuperItdas(params = {}) {
  const { data } = await api.get('/super/itdas', { params })
  return data
}

export async function createSuperItda(values) {
  const { data } = await api.post('/super/itdas', values)
  return data
}

export async function updateSuperItda(id, values) {
  const { data } = await api.patch(`/super/itdas/${encodeURIComponent(id)}`, values)
  return data
}

export async function deleteSuperItda(id) {
  const { data } = await api.delete(`/super/itdas/${encodeURIComponent(id)}`)
  return data
}

export async function fetchSuperMandals(params = {}) {
  const { data } = await api.get('/super/mandals', { params })
  return data
}

export async function createSuperMandal(values) {
  const { data } = await api.post('/super/mandals', values)
  return data
}

export async function updateSuperMandal(id, values) {
  const { data } = await api.patch(`/super/mandals/${encodeURIComponent(id)}`, values)
  return data
}

export async function deleteSuperMandal(id) {
  const { data } = await api.delete(`/super/mandals/${encodeURIComponent(id)}`)
  return data
}

export async function fetchSuperSchemes(params = {}) {
  const { data } = await api.get('/super/schemes', { params })
  return data
}

export async function createSuperScheme(values) {
  const { data } = await api.post('/super/schemes', values)
  return data
}

export async function updateSuperScheme(id, values) {
  const { data } = await api.patch(`/super/schemes/${encodeURIComponent(id)}`, values)
  return data
}

export async function publishSuperScheme(id) {
  const { data } = await api.post(`/super/schemes/${encodeURIComponent(id)}/publish`)
  return data
}

export async function deleteSuperScheme(id) {
  const { data } = await api.delete(`/super/schemes/${encodeURIComponent(id)}`)
  return data
}

export async function uploadSuperSchemeBanner(id, file) {
  const body = new FormData()
  body.append('banner', file)
  const { data } = await api.post(`/super/schemes/${encodeURIComponent(id)}/banner`, body)
  return data.scheme
}

export async function fetchSuperAuditLogs(params = {}) {
  const { data } = await api.get('/super/audit-logs', { params })
  return data
}

export async function downloadSuperAuditCsv(params = {}) {
  const { data } = await api.get('/super/audit-logs/export.csv', {
    params,
    responseType: 'blob',
  })
  return data
}
