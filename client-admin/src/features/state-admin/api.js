import api from '../../services/axios'

export async function fetchStateOverview() {
  const { data } = await api.get('/state/overview')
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

export async function fetchStateDocumentFile(id) {
  const { data } = await api.get(`/state/documents/${encodeURIComponent(id)}/file`, {
    responseType: 'blob',
  })
  return data
}

export async function decideStateApplication(id, values) {
  const { data } = await api.patch(`/state/applications/${encodeURIComponent(id)}/decision`, values)
  return data.application
}

export async function overrideStateApplicationDecision(id, values) {
  const { data } = await api.patch(
    `/state/applications/${encodeURIComponent(id)}/decision-override`,
    values,
  )
  return data.application
}

export async function fetchStateDistrictReport() {
  const { data } = await api.get('/state/reports/district-wise')
  return data
}

export async function fetchStateItdaReport() {
  const { data } = await api.get('/state/reports/itda-wise')
  return data
}

export async function downloadStateDistrictReport(format) {
  const { data } = await api.get(`/state/reports/district-wise.${format}`, {
    responseType: 'blob',
  })
  return data
}

export async function fetchStateSchemes() {
  const { data } = await api.get('/state/schemes')
  return data.items
}

export async function fetchSchemeApprovalQueue() {
  const { data } = await api.get('/state/schemes/approval-queue')
  return data.items
}

export async function decideSchemeApproval(id, values) {
  const { data } = await api.patch(`/state/schemes/${encodeURIComponent(id)}/decision`, values)
  return data.scheme
}

export async function createStateNotification(values) {
  const { data } = await api.post('/state/notifications', values)
  return data
}
