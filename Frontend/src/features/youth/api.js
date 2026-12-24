import api from '../../services/axios'
import { toOpportunity } from '../opportunities/api'

export async function fetchYouthDashboard() {
  const { data } = await api.get('/youth/dashboard')
  return data
}

export async function fetchDashboardApplications() {
  const { data } = await api.get('/student/applications')
  const statusMap = {
    submitted: 'applied',
    under_itda_review: 'under_review',
    itda_verified: 'under_review',
    more_info_needed: 'under_review',
    state_approved: 'selected',
    itda_rejected: 'rejected',
    state_rejected: 'rejected',
  }
  return {
    ...data,
    items: data.items.map((application) => ({
      ...application,
      title: application.scheme?.title || application.title || application.opportunityTitle || '',
      status: statusMap[application.status] || application.status,
    })),
  }
}

export async function fetchYouthProfile() {
  const { data } = await api.get('/youth/profile')
  return data
}

export async function fetchYouthDocuments() {
  const { data } = await api.get('/youth/documents')
  return data
}

export async function uploadYouthDocument({ file, documentType }) {
  const { data } = await api.post('/youth/documents', file, {
    headers: {
      'Content-Type': file.type || 'application/octet-stream',
      'X-Document-Type': documentType,
      'X-File-Name': encodeURIComponent(file.name),
      'X-File-Type': file.type,
    },
  })
  return data
}

export async function fetchYouthDocumentDownload(id) {
  const { data } = await api.get(`/youth/documents/${encodeURIComponent(id)}/download`)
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

export async function fetchApplications() {
  const { data } = await api.get('/student/applications')
  return {
    ...data,
    items: data.items.map((application) => ({
      ...application,
      title: application.scheme?.title || application.title || application.opportunityTitle || '',
      itdaName: application.itdaName || '',
      documentsReceived: application.documents?.length || 0,
      createdAt: application.submittedAt,
      isDemo: false,
    })),
    isDemo: false,
  }
}

export async function fetchApplication(id) {
  const { data } = await api.get(`/student/applications/${encodeURIComponent(id)}`)
  const application = data.application
  return {
    ...application,
    title: application.scheme?.title || application.title || application.opportunityTitle || '',
    itdaName: application.itdaName || '',
    documentsReceived: application.documents?.length || 0,
    isDemo: false,
    timeline: (application.timeline || []).map((item) => ({ ...item, date: item.at || item.date })),
  }
}

export async function withdrawApplication(id) {
  const { data } = await api.patch(`/applications/${encodeURIComponent(id)}/withdraw`)
  return data
}

export async function submitApplication(values) {
  const formData = new FormData()
  const documentTypes = values.documents.map((document) => document.type)
  formData.append('documentTypes', JSON.stringify(documentTypes))
  values.documents.forEach(({ file }) => formData.append('documents', file))
  const { data } = await api.post(
    `/student/schemes/${encodeURIComponent(values.opportunityId)}/applications`,
    formData,
  )
  return data.application
}

export async function fetchSavedOpportunities() {
  const { data } = await api.get('/youth/saved')
  // The server returns saved schemes; show them the same way as the schemes list.
  return { ...data, items: (data.items || []).map(toOpportunity) }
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
