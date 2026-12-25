import axios from 'axios'
import i18n from '../i18n'
import { useAuthStore } from '../app/store'
import { API_ERROR_CODES, getApiErrorDetails } from './apiErrors'
<<<<<<< Updated upstream
import { withAdminSessionRefreshLock, withStudentSessionRefreshLock } from './sessionRefresh'
=======
import { API_BASE_URL } from './runtimeConfig'
>>>>>>> Stashed changes

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
})

let refreshRequest = null
let adminRefreshRequest = null
let csrfTokenRequest = null
const adminRoles = new Set(['itda_admin', 'state_admin', 'super_admin'])

export function refreshStudentSession() {
  if (!refreshRequest) {
    refreshRequest = withStudentSessionRefreshLock(async () => {
      const { data } = await api.post('/auth/refresh', {})
      const accessToken = data?.accessToken
      if (typeof accessToken !== 'string' || !accessToken) {
        throw new Error('The refresh response did not contain an access token.')
      }
      const user = data.user || useAuthStore.getState().user
      if (user) useAuthStore.getState().setSession({ accessToken, user })
      return { accessToken, user }
    }).finally(() => { refreshRequest = null })
  }
  return refreshRequest
}

export function refreshAdminSession() {
  if (!adminRefreshRequest) {
    adminRefreshRequest = withAdminSessionRefreshLock(async () => {
      const { data } = await api.post('/admin-auth/refresh', {})
      const accessToken = data?.accessToken
      if (typeof accessToken !== 'string' || !accessToken) {
        throw new Error('The admin refresh response did not contain an access token.')
      }
      const user = data.user || useAuthStore.getState().user
      if (user) useAuthStore.getState().setSession({ accessToken, user })
      return { accessToken, user }
    }).finally(() => { adminRefreshRequest = null })
  }
  return adminRefreshRequest
}

export function refreshSessionForPath(pathname) {
  return /^\/(?:admin|super-admin|state-admin|itda-admin)(?:\/|$)/.test(pathname)
    ? refreshAdminSession()
    : refreshStudentSession()
}

function csrfTokenFromCookie() {
  const cookie = document.cookie.split('; ').find((value) => value.startsWith('yuvatha_csrf_student='))
  return cookie ? decodeURIComponent(cookie.split('=').slice(1).join('=')) : ''
}

async function fetchCsrfToken() {
  if (!csrfTokenRequest) {
    csrfTokenRequest = axios.get(`${api.defaults.baseURL}/security/csrf-token`, { withCredentials: true })
      .then((response) => {
        const payload = response.data?.data || response.data
        if (typeof payload?.csrfToken !== 'string' || !payload.csrfToken) {
          throw new Error('The server did not provide a CSRF token.')
        }
        return payload.csrfToken
      })
      .finally(() => { csrfTokenRequest = null })
  }
  return csrfTokenRequest
}

api.interceptors.request.use(async (config) => {
  const token = useAuthStore.getState().accessToken
  config.headers = config.headers || {}
  config.headers['Accept-Language'] = i18n.language
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  if (!['get', 'head', 'options'].includes(String(config.method || 'get').toLowerCase())
    && !config.url?.includes('/security/csrf-token')) {
    config.headers['X-CSRF-Token'] = csrfTokenFromCookie() || await fetchCsrfToken()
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
<<<<<<< Updated upstream
    const requestUrl = request?.url || ''
    const isRefreshRequest = requestUrl.includes('/auth/refresh')
      || requestUrl.includes('/admin-auth/refresh')
    const isLoginRequest = /\/(?:auth\/(?:login|register|otp(?:\/|$)|forgot-password|reset-password|demo-admin)|admin-auth\/(?:login|2fa(?:\/|$)))/.test(requestUrl)
=======
    const isRefreshRequest = request?.url?.includes('/auth/refresh-token')
>>>>>>> Stashed changes

    if (isUnauthorized && request && !request._retry && !isRefreshRequest && !isLoginRequest) {
      request._retry = true
      try {
<<<<<<< Updated upstream
        const role = useAuthStore.getState().user?.role
        const { accessToken } = adminRoles.has(role)
          ? await refreshAdminSession()
          : await refreshStudentSession()
=======
        const currentRefreshToken = useAuthStore.getState().refreshToken
        if (!currentRefreshToken) throw error
        if (!refreshRequest) {
          refreshRequest = axios.post(`${api.defaults.baseURL}/auth/refresh-token`, { refreshToken: currentRefreshToken }, { withCredentials: true })
            .then((response) => {
              const payload = response.data?.data || response.data
              const accessToken = payload?.accessToken
              if (typeof accessToken !== 'string' || !accessToken) {
                throw new Error('The refresh response did not contain an access token.')
              }
              const currentUser = useAuthStore.getState().user
              useAuthStore.getState().setSession({ accessToken, refreshToken: payload.refreshToken, user: payload.user || currentUser })
              return accessToken
            })
            .finally(() => { refreshRequest = null })
        }
        const accessToken = await refreshRequest
>>>>>>> Stashed changes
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
