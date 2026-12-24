import api from '../../services/axios'

export async function fetchEligibilityPolicy() {
  const { data } = await api.get('/eligibility/policy')
  return data
}

export async function fetchSchemes(params = {}) {
  const { data } = await api.get('/schemes', { params })
  return data.items
}

export async function fetchScheme(id) {
  const { data } = await api.get(`/schemes/${encodeURIComponent(id)}`)
  return data.scheme
}

export async function fetchStudentProfile() {
  const { data } = await api.get('/student/profile')
  return data.profile
}

export async function saveStudentProfile(values, photo) {
  const formData = new FormData()
  formData.append('profile', JSON.stringify(values))
  if (photo) formData.append('photo', photo)
  const { data } = await api.patch('/student/profile', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return data.profile
}

export async function fetchStudentPhoto() {
  const { data } = await api.get('/student/profile/photo', { responseType: 'blob' })
  return data
}

export async function fetchDistricts() {
  const { data } = await api.get('/student/locations/districts')
  return data.items
}

export async function fetchMandals(districtId) {
  const { data } = await api.get(
    `/student/locations/districts/${encodeURIComponent(districtId)}/mandals`,
  )
  return data.items
}

export async function fetchVillages(mandalId) {
  const { data } = await api.get(
    `/student/locations/mandals/${encodeURIComponent(mandalId)}/villages`,
  )
  return data.items
}

export async function fetchStudentApplications() {
  const { data } = await api.get('/student/applications')
  return data.items
}

export async function fetchCertificateEligibility() {
  const { data } = await api.get('/student/eligibility')
  return data
}

export async function uploadCertificate(values, file) {
  const body = new FormData()
  for (const [key, value] of Object.entries(values)) body.append(key, value || '')
  body.append('file', file)
  const { data } = await api.post('/student/certificates', body, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return data.certificate
}

export async function fetchCertificateFile(id) {
  const { data } = await api.get(`/student/certificates/${encodeURIComponent(id)}/file`)
  return data
}

export async function deleteCertificate(id) {
  const { data } = await api.delete(`/student/certificates/${encodeURIComponent(id)}`)
  return data
}

export async function fetchStudentApplication(id) {
  const { data } = await api.get(`/student/applications/${encodeURIComponent(id)}`)
  return data.application
}

// options: optional axios settings such as onUploadProgress or signal.
export async function submitSchemeApplication(schemeId, documents, options = {}) {
  const formData = new FormData()
  formData.append('documentTypes', JSON.stringify(documents.map(({ type }) => type)))
  formData.append('declaration', String(options.declaration === true))
  documents.forEach(({ file }) => formData.append('documents', file))
  const requestOptions = { ...options }
  delete requestOptions.declaration
  const { data } = await api.post(
    `/student/schemes/${encodeURIComponent(schemeId)}/applications`,
    formData,
    { ...requestOptions, headers: { 'Content-Type': 'multipart/form-data' } },
  )
  return data.application
}

export async function reuploadApplicationDocuments(applicationId, documents, options = {}) {
  const formData = new FormData()
  formData.append('documentTypes', JSON.stringify(documents.map(({ type }) => type)))
  documents.forEach(({ file }) => formData.append('documents', file))
  const { data } = await api.post(
    `/student/applications/${encodeURIComponent(applicationId)}/documents`,
    formData,
    { ...options, headers: { 'Content-Type': 'multipart/form-data' } },
  )
  return data.application
}

export async function fetchStudentApplicationDocument(applicationId, documentId) {
  const { data } = await api.get(
    `/student/applications/${encodeURIComponent(applicationId)}/documents/${encodeURIComponent(documentId)}/file`,
    { responseType: 'blob' },
  )
  return data
}
