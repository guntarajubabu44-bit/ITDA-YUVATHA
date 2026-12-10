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

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken
  config.headers = config.headers || {}
  config.headers['Accept-Language'] = i18n.language
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const request = error.config
    const isUnauthorized = error.response?.status === 401
    const isRefreshRequest = request?.url?.includes('/auth/refresh')

    if (isUnauthorized && request && !request._retry && !isRefreshRequest) {
      request._retry = true
      try {
        if (!refreshRequest) {
          refreshRequest = axios.post(`${api.defaults.baseURL}/auth/refresh`, {}, { withCredentials: true })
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
            .finally(() => { refreshRequest = null })
        }
        const accessToken = await refreshRequest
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
