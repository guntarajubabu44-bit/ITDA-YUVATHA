import api from '../../services/axios'

export async function fetchOpportunities(params) {
  const { data } = await api.get('/opportunities', { params })
  return data
}

export async function fetchOpportunity(id) {
  const { data } = await api.get(`/opportunities/${encodeURIComponent(id)}`)
  return data
}
