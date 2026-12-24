import api from '../../services/axios'
import { fetchItdas } from '../itda/api'

export async function fetchHomeStats() {
  const { data } = await api.get('/stats')
  return data
}

export async function fetchLatestOpportunities() {
  const { data } = await api.get('/opportunities', { params: { page: 1, limit: 6, sort: 'newest' } })
  return data
}

export async function fetchHomeItdas() {
  return fetchItdas({ page: 1, limit: 8 })
}
