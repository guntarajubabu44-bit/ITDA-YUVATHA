import api from '../../services/axios'

export async function fetchItdaOverview() {
  const { data } = await api.get('/itda/overview')
  return data
}

export async function fetchItdaYouth(params = {}) {
  const { data } = await api.get('/itda/youth', { params })
  return data
}

export async function fetchItdaMandals() {
  const { data } = await api.get('/itda/locations/mandals')
  return data.items
}

export async function fetchItdaVillages(mandalId) {
  const { data } = await api.get('/itda/locations/villages', { params: { mandalId } })
  return data.items
}

export async function fetchItdaApplications(params = {}) {
  const { data } = await api.get('/itda/applications', { params })
  return data
}

export async function fetchItdaCertificates(params = {}) {
  const { data } = await api.get('/itda/certificates', { params })
  return data
}

export async function fetchItdaCertificateFile(id) {
  const { data } = await api.get(`/itda/certificates/${encodeURIComponent(id)}/file`)
  return data
}

export async function reviewItdaCertificate(id, values) {
  const { data } = await api.patch(
    `/itda/certificates/${encodeURIComponent(id)}/verification`,
    values,
  )
  return data.certificate
}

export async function fetchItdaApplication(id) {
  const { data } = await api.get(`/itda/applications/${encodeURIComponent(id)}`)
  return data.application
}

export async function verifyItdaDocument(id, values) {
  const { data } = await api.patch(`/itda/documents/${encodeURIComponent(id)}/verify`, values)
  return data.document
}

export async function fetchItdaDocumentFile(id) {
  const { data } = await api.get(`/itda/documents/${encodeURIComponent(id)}/file`, {
    responseType: 'blob',
  })
  return data
}

export async function forwardItdaApplication(id, values) {
  const { data } = await api.patch(`/itda/applications/${encodeURIComponent(id)}/forward`, values)
  return data.application
}

export async function fetchItdaBeneficiaries(params = {}) {
  const { data } = await api.get('/itda/beneficiaries', { params })
  return data
}

export async function fetchItdaSchemes() {
  const { data } = await api.get('/itda/schemes')
  return data.items
}

export async function createItdaNotification(values) {
  const { data } = await api.post('/itda/notifications', values)
  return data
}
