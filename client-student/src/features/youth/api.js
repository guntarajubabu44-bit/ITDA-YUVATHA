import api from '../../services/axios'
import { USE_MOCK_API } from '../../services/runtimeConfig'

export async function fetchYouthDashboard() {
  const { data } = await api.get('/youth/dashboard')
  return data
}

export async function fetchYouthProfile() {
  const { data } = await api.get('/youth/profile')
  return data
}

export async function updateYouthProfile(values) {
  const { data } = await api.patch('/youth/profile', values)
  return data
}

export async function requestAccountDeletion() {
  const { data } = await api.post('/youth/profile/deletion-request')
  return data
}

// The API serves a student's opportunity applications at /student/opportunity-applications;
// /applications exists only in the mock service worker.
function toApplicationView(item) {
  return {
    ...item,
    title: item.title || item.opportunity?.title || '',
    opportunityId: item.opportunityId || item.opportunity?.id,
    submittedAt: item.submittedAt || item.appliedAt,
    timeline:
      item.timeline ||
      (item.history || []).map((entry) => ({ status: entry.status, date: entry.at })),
  }
}

export async function fetchApplications() {
  if (USE_MOCK_API) {
    const { data } = await api.get('/applications')
    return data
  }
  const { data } = await api.get('/student/opportunity-applications')
  return { ...data, items: (data?.items || []).map(toApplicationView) }
}

export async function fetchApplication(id) {
  if (USE_MOCK_API) {
    const { data } = await api.get(`/applications/${encodeURIComponent(id)}`)
    return data
  }
  const { items } = await fetchApplications()
  const application = items.find((item) => item.id === id)
  if (!application) {
    const error = new Error('Application not found.')
    error.response = { status: 404 }
    throw error
  }
  return application
}

export async function withdrawApplication(id) {
  const { data } = await api.patch(`/applications/${encodeURIComponent(id)}/withdraw`)
  return data
}

export async function submitApplication(values) {
  const formData = new FormData()
  formData.append('opportunityId', values.opportunityId)
  formData.append('answers', JSON.stringify(values.answers || {}))
  values.documents.forEach((file) => formData.append('documents', file))
  const { data } = await api.post('/applications', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return data
}

export async function fetchSavedOpportunities() {
  const { data } = await api.get('/youth/saved')
  return data
}

export async function saveOpportunity(id) {
  const { data } = await api.post(`/youth/saved/${encodeURIComponent(id)}`)
  return data
}

export async function removeSavedOpportunity(id) {
  const { data } = await api.delete(`/youth/saved/${encodeURIComponent(id)}`)
  return data
}

export async function checkEligibility(values) {
  const { data } = await api.post('/ai/eligibility', values)
  return data
}

export async function signInAsDemoYouth() {
  const { data } = await api.post('/auth/demo-youth')
  return data
}
