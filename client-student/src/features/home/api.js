import api from '../../services/axios'

export async function fetchHomeStats() {
  const { data } = await api.get('/stats')
  return data
}

export async function fetchLatestOpportunities() {
  const { data } = await api.get('/opportunities', {
    params: { page: 1, limit: 6, sort: 'newest' },
  })
  return data
}

export async function fetchHomeItdas() {
  const { data } = await api.get('/itdas', { params: { page: 1, limit: 8 } })
  return data
}
