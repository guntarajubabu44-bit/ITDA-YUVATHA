import api from '../../services/axios'

export async function fetchItdas(params = {}) {
  const { data } = await api.get('/itdas', { params })
  return data
}

export async function fetchItda(slug) {
  const { data } = await api.get(`/itdas/${encodeURIComponent(slug)}`)
  return data
}
