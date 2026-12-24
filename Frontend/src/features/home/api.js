import api from '../../services/axios'
<<<<<<< Updated upstream
import { fetchItdas } from '../itda/api'
=======
import { normalizeOpportunity, unwrapResponse } from '../../services/backendApi'
>>>>>>> Stashed changes

export async function fetchHomeStats() {
  const response = await api.get('/stats')
  return unwrapResponse(response)
}

export async function fetchLatestOpportunities() {
  const response = await api.get('/opportunities', { params: { page: 1, limit: 6, sort: '-publishedAt', verifiedOnly: true } })
  const data = unwrapResponse(response)
  return { ...data, items: (data.items || []).map(normalizeOpportunity) }
}

export async function fetchHomeItdas() {
<<<<<<< Updated upstream
  return fetchItdas({ page: 1, limit: 8 })
=======
  const response = await api.get('/itdas', { params: { page: 1, limit: 8 } })
  return unwrapResponse(response)
}

export async function fetchPersonalizedHomeFeed(params = {}) {
  const data = unwrapResponse(await api.get('/me/feed', { params: { page: 1, limit: 6, ...params } }))
  return { ...data, items: (data.items || []).map(normalizeOpportunity) }
>>>>>>> Stashed changes
}
