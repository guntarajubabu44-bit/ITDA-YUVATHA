import api from '../../services/axios'
<<<<<<< Updated upstream
import { toOpportunity } from '../opportunities/api'

export async function fetchYouthDashboard() {
  const { data } = await api.get('/youth/dashboard')
  return data
}
=======
import { normalizeApplication, normalizeOpportunity, unwrapResponse } from '../../services/backendApi'
>>>>>>> Stashed changes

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
  return toFrontendProfile(unwrapResponse(await api.get('/users/me')))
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
  return toFrontendProfile(unwrapResponse(await api.patch('/users/me', toBackendProfile(values))))
}

export async function fetchYouthDashboard() {
  const [profile, applications, recommendations, notificationCount] = await Promise.all([
    fetchYouthProfile(),
    fetchApplications(),
    api.get('/opportunities/recommended', { params: { limit: 6 } }).then(unwrapResponse),
    api.get('/notifications/unread-count').then(unwrapResponse),
  ])
  const items = applications.items || []
  const applicationSummary = { total: items.length }
  for (const status of ['applied', 'under_review', 'shortlisted', 'selected', 'rejected']) {
    applicationSummary[status] = items.filter((item) => item.status === status).length
  }
  const recommendedOpportunities = (recommendations.items || []).map(normalizeOpportunity)
  const completenessFields = ['fullName', 'dateOfBirth', 'gender', 'mobile', 'district', 'itdaId', 'qualification', 'email']
  const profileCompleteness = Math.round(completenessFields.filter((field) => Boolean(profile[field])).length / completenessFields.length * 100)
  return {
    profileCompleteness,
    applicationSummary,
    unreadNotifications: notificationCount.count ?? notificationCount.unreadCount ?? 0,
    recommendedOpportunities,
    upcomingDeadlines: recommendedOpportunities.filter((item) => item.deadline).sort((a, b) => new Date(a.deadline) - new Date(b.deadline)).slice(0, 5),
  }
}

export async function requestAccountDeletion() {
  throw new Error('Account deletion requests must be submitted through the support team.')
}

export async function getDigiLockerStatus() {
  return unwrapResponse(await api.get('/me/integrations/digilocker'))
}

export async function beginDigiLockerImport(documentTypes = []) {
  return unwrapResponse(await api.post('/me/integrations/digilocker/import', { consent: true, documentTypes }))
}

export async function fetchApplications() {
<<<<<<< Updated upstream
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
=======
  const data = unwrapResponse(await api.get('/applications/me'))
  return { ...data, items: (data.items || []).map(normalizeApplication) }
}

export async function fetchApplication(id) {
  return normalizeApplication(unwrapResponse(await api.get(`/applications/me/${encodeURIComponent(id)}`)))
}

export async function downloadApplicationAcknowledgement(id) {
  const response = await api.get(`/applications/me/${encodeURIComponent(id)}/acknowledgement.pdf`, { responseType: 'blob' })
  return response.data
>>>>>>> Stashed changes
}

export async function withdrawApplication(id) {
  return normalizeApplication(unwrapResponse(await api.patch(`/applications/me/${encodeURIComponent(id)}/withdraw`, {})))
}

export async function submitApplication(values) {
<<<<<<< Updated upstream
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
=======
  if (values.documents?.length) {
    throw new Error('The backend does not accept private application document uploads yet. Do not attach identity documents here.')
  }
  const data = unwrapResponse(await api.post(`/applications/opportunities/${encodeURIComponent(values.opportunityId)}`, {
    remarks: values.remarks || '',
  }))
  return normalizeApplication(data)
}

export async function fetchSavedOpportunities() {
  const data = unwrapResponse(await api.get('/me/saved'))
  return { ...data, items: (data.items || []).map(normalizeOpportunity) }
>>>>>>> Stashed changes
}

export async function saveOpportunity(opportunityId) {
  return unwrapResponse(await api.post('/me/saved', { opportunityId }))
}

export async function removeSavedOpportunity(opportunityId) {
  return unwrapResponse(await api.delete(`/me/saved/${encodeURIComponent(opportunityId)}`))
}

export async function fetchYouthCv() {
  return unwrapResponse(await api.get('/me/cv'))
}

export async function downloadYouthCv() {
  const response = await api.get('/me/cv.pdf', { responseType: 'blob' })
  return response.data
}

export async function createCvShare(expiresInDays = 7) {
  return unwrapResponse(await api.post('/me/cv/share', { expiresInDays }))
}

export async function fetchCvShares() {
  return unwrapResponse(await api.get('/me/cv/shares'))
}

export async function revokeCvShare(publicId) {
  return unwrapResponse(await api.delete(`/me/cv/share/${encodeURIComponent(publicId)}`))
}

export async function requestCounsellorCallback(values) {
  return unwrapResponse(await api.post('/support/callbacks', values))
}

export async function fetchReminderPreferences() {
  return unwrapResponse(await api.get('/me/reminder-preferences'))
}

export async function updateReminderPreferences(values) {
  return unwrapResponse(await api.patch('/me/reminder-preferences', values))
}

export async function checkEligibility(values) {
  const opportunities = unwrapResponse(await api.get('/opportunities', { params: { search: values.question || '', limit: 100 } }))
  const match = (opportunities.items || []).find((opportunity) => {
    const title = typeof opportunity.title === 'string' ? opportunity.title : opportunity.title?.en
    return title && values.question?.toLowerCase().includes(title.toLowerCase())
  })
  return match
    ? { eligible: null, message: 'Review the opportunity eligibility details in its official notice.', opportunity: normalizeOpportunity(match).title }
    : { eligible: null, message: 'No matching opportunity was found. Search the opportunities list by its title.' }
}
<<<<<<< Updated upstream
=======

function toFrontendProfile(profile) {
  if (!profile) return profile
  const preference = profile.notificationPreferences || {}
  const itdaId = profile.itda?._id || profile.itda || ''
  return {
    ...profile,
    id: profile.id || profile._id,
    dateOfBirth: profile.dateOfBirth || (profile.dob ? new Date(profile.dob).toISOString().slice(0, 10) : ''),
    district: profile.district?.name || profile.district || '',
    districtId: profile.district?._id || profile.district || '',
    itdaId,
    itdaSlug: itdaId,
    itdaName: profile.itda?.name || profile.itdaName || '',
    mandalId: profile.mandal?._id || profile.mandal || '',
    village: profile.village?.name || profile.village || '',
    qualification: profile.qualification || profile.educationQualification || '',
    interests: profile.interests || [...(profile.interestedTrainings || []), ...(profile.interestedJobs || []), ...(profile.interestedExams || [])],
    notificationPreferences: { ...preference, dashboard: preference.dashboard ?? preference.web ?? true },
  }
}

function toBackendProfile(values) {
  const qualificationMap = { intermediate: '12th_inter', degree: 'graduate', postgraduate: 'post_graduate', any: 'other' }
  const { dateOfBirth, itdaSlug, itdaId, itdaName, mandalId, village, qualification, interests, notificationPreferences, skillsInput, age, mobile, district, specialization, ...rest } = values
  const itda = itdaId || itdaSlug
  const profile = {
    ...rest,
    ...(dateOfBirth ? { dob: dateOfBirth } : {}),
    ...(itda ? { itda } : {}),
    ...(mandalId ? { mandal: mandalId } : {}),
    ...(typeof village === 'string' && /^[\da-f]{24}$/i.test(village) ? { village } : {}),
    ...(qualification ? { educationQualification: qualificationMap[qualification] || qualification } : {}),
    ...(Array.isArray(interests) ? { interestedTrainings: interests, interestedJobs: interests, interestedExams: interests } : {}),
    ...(skillsInput ? { skills: skillsInput.split(',').map((skill) => skill.trim()).filter(Boolean) } : {}),
    ...(notificationPreferences ? { notificationPreferences: {
      web: notificationPreferences.dashboard,
      sms: notificationPreferences.sms,
      whatsapp: notificationPreferences.whatsapp,
      email: notificationPreferences.email,
      push: notificationPreferences.push,
    } } : {}),
  }
  delete profile._id
  delete profile.id
  return profile
}
>>>>>>> Stashed changes
