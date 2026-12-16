import api from '../../services/axios'

export async function fetchItdas(params = {}) {
  const { data } = await api.get('/itdas', { params })
  return {
    ...data,
    items: (data.items || []).map((itda) => ({
      ...itda,
      slug: itda.slug || itda.id,
    })),
  }
}

export async function fetchItda(slug) {
  const { data } = await api.get(`/itdas/${encodeURIComponent(slug)}`)
  return data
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
