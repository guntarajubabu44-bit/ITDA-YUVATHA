import api from '../../services/axios'
import { normalizeOpportunity, unwrapResponse } from '../../services/backendApi'

export async function fetchItdas(params = {}) {
<<<<<<< Updated upstream
  const { data } = await api.get('/itdas', { params })
  return {
    ...data,
    items: (data.items || []).map((itda) => ({
      ...itda,
      slug: itda.slug || itda.id,
    })),
=======
  const { data: response } = await api.get('/itdas', { params })
  const data = response?.data ?? response
  if (!data || !Array.isArray(data.items)) {
    throw new Error('The ITDA list response did not contain an items array.')
  }
  return {
    ...data,
    items: data.items.map(withItdaIdentity),
>>>>>>> Stashed changes
  }
}

export async function fetchItda(slug) {
  const response = await api.get(`/itdas/${encodeURIComponent(slug)}`)
  const data = unwrapResponse(response)
  if (data?.isDemo) return withItdaIdentity(data)
  const id = data.id || data._id
  const [mandalsResult, opportunitiesResult] = await Promise.all([
    api.get(`/itdas/${encodeURIComponent(id)}/mandals`, { params: { limit: 100 } }).then(unwrapResponse),
    api.get('/opportunities', { params: { itda: id, type: 'training', limit: 6 } }).then(unwrapResponse),
  ])
  return withItdaIdentity({
    ...data,
    about: data.officeAddress || data.mappingNote || '',
    mandals: (mandalsResult.items || []).map((item) => ({ ...item, id: item.id || item._id })),
    activeTrainings: (opportunitiesResult.items || []).map(normalizeOpportunity),
    contactOfficer: data.projectOfficerName ? { name: data.projectOfficerName, role: data.projectOfficerDesignation, phone: data.officialPhone } : null,
  })
}

function withItdaIdentity(itda) {
  if (!itda || typeof itda !== 'object') return itda
  const id = itda.id || itda._id
  return {
    ...itda,
    ...(id ? { id } : {}),
    ...(itda.slug || id ? { slug: itda.slug || id } : {}),
  }
}

export async function fetchItdaMandals(itdaId) {
  const { data } = await api.get(`/itdas/${encodeURIComponent(itdaId)}/mandals`)
  return data
}

export async function fetchMandalPanchayats(mandalId) {
  const { data } = await api.get(`/mandals/${encodeURIComponent(mandalId)}/panchayats`)
  return data
}

export async function fetchPanchayatVillages(panchayatId) {
  const { data } = await api.get(`/panchayats/${encodeURIComponent(panchayatId)}/villages`)
  return data
}

export async function fetchItdaSchemes() {
  const { data } = await api.get('/itda/schemes')
  return data
}

export async function searchLocations(query) {
  const { data } = await api.get('/locations/search', { params: { q: query } })
  return data
}
