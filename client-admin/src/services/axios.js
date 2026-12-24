import axios from 'axios'
import i18n from '../i18n'
import { useAuthStore } from '../app/store'
import { API_ERROR_CODES, getApiErrorDetails } from './apiErrors'
import {
  adminAuthenticationErrorMessage,
  isAdminAuthenticationRequest,
  shouldRefreshAdminSession,
  withAdminSessionRefreshLock,
} from './sessionRefresh'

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
    const url = `${api.defaults.baseURL.replace(/\/$/, '')}/admin-auth/csrf-token`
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

export function refreshAdminSession() {
  if (!refreshRequest) {
    refreshRequest = withAdminSessionRefreshLock(async () => {
      const csrfTokenValue = await getCsrfToken()
      const { data: responseData } = await axios.post(
        `${api.defaults.baseURL}/admin-auth/refresh`,
        {},
        { withCredentials: true, headers: { 'X-CSRF-Token': csrfTokenValue } },
      )
      const payload = responseData?.data || responseData
      const accessToken = payload?.accessToken
      if (typeof accessToken !== 'string' || !accessToken) {
        throw new Error('The refresh response did not contain an access token.')
      }
      const user = payload.user || useAuthStore.getState().user
      if (user) useAuthStore.getState().setSession({ accessToken, user })
      return { accessToken, user }
    }).finally(() => {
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

    if (shouldRefreshAdminSession(error)) {
      request._retry = true
      try {
        const { accessToken } = await refreshAdminSession()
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

    const errorDetails = getApiErrorDetails(error)
    if (error.response?.status === 401 && isAdminAuthenticationRequest(request?.url)) {
      errorDetails.userMessage =
        adminAuthenticationErrorMessage(error) || i18n.t('errors.genericBody')
    }
    Object.assign(error, errorDetails)
    return Promise.reject(error)
  },
)

export default api
