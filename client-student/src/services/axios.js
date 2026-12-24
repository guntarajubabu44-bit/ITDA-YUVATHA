import axios from 'axios'
import i18n from '../i18n'
import { useAuthStore } from '../app/store'
import { API_ERROR_CODES, getApiErrorDetails } from './apiErrors'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
})

let refreshRequest = null
let csrfToken = ''
let csrfRequest = null

async function getCsrfToken() {
  if (csrfToken) return csrfToken
  if (!csrfRequest) {
    const url = `${api.defaults.baseURL.replace(/\/$/, '')}/security/csrf-token`
    csrfRequest = axios
      .get(url, { withCredentials: true })
      .then((response) => {
        const payload = response.data?.data || response.data
        if (typeof payload?.csrfToken !== 'string') {
          throw new Error('The CSRF response did not contain a token.')
        }
        csrfToken = payload.csrfToken
        return csrfToken
      })
      .finally(() => {
        csrfRequest = null
      })
  }
  return csrfRequest
}

// Exchanges the refresh cookie for a new access token. Concurrent callers share one request.
export function refreshAccessToken() {
  if (!refreshRequest) {
    refreshRequest = getCsrfToken()
      .then((csrfTokenValue) =>
        axios.post(
          `${api.defaults.baseURL}/auth/refresh`,
          {},
          { withCredentials: true, headers: { 'X-CSRF-Token': csrfTokenValue } },
        ),
      )
      .then((response) => {
        const payload = response.data?.data || response.data
        const accessToken = payload?.accessToken
        if (typeof accessToken !== 'string' || !accessToken) {
          throw new Error('The refresh response did not contain an access token.')
        }
        const currentUser = useAuthStore.getState().user
        useAuthStore.getState().setSession({ accessToken, user: payload.user || currentUser })
        return accessToken
      })
      .finally(() => {
        refreshRequest = null
      })
  }
  return refreshRequest
}

api.interceptors.request.use(async (config) => {
  const token = useAuthStore.getState().accessToken
  config.headers = config.headers || {}
  config.headers['Accept-Language'] = i18n.language
  if (!['get', 'head', 'options'].includes(String(config.method || 'get').toLowerCase())) {
    config.headers['X-CSRF-Token'] = await getCsrfToken()
  }
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => {
    if (response.data?.success === true && Object.hasOwn(response.data, 'data')) {
      response.data = response.data.data
    }
    return response
  },
  async (error) => {
    const request = error.config
    const isUnauthorized = error.response?.status === 401
    const isRefreshRequest = request?.url?.includes('/auth/refresh')

    if (isUnauthorized && request && !request._retry && !isRefreshRequest) {
      request._retry = true
      try {
        const accessToken = await refreshAccessToken()
        request.headers = request.headers || {}
        request.headers.Authorization = `Bearer ${accessToken}`
        return api(request)
      } catch (refreshError) {
        useAuthStore.getState().clearSession()
        Object.assign(refreshError, {
          apiCode: API_ERROR_CODES.UNAUTHORIZED,
          userMessage: i18n.t('errors.sessionExpired'),
        })
        return Promise.reject(refreshError)
      }
    }

    Object.assign(error, getApiErrorDetails(error))
    return Promise.reject(error)
  },
)

export default api
