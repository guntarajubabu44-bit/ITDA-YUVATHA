import api from '../../services/axios'
import { USE_MOCK_API } from '../../services/runtimeConfig'

function normalizeSession(response) {
  const session = response?.data?.data ?? response?.data
  if (!session?.accessToken || !session?.user) {
    throw new Error('The authentication response was incomplete.')
  }
  const user = session.user
  return {
    accessToken: session.accessToken,
    refreshToken: session.refreshToken,
    user: {
      ...user,
      id: user.id || user._id,
      itdaId: user.itdaId || user.itda?._id || user.itda || null,
    },
  }
}

export async function signIn(values) {
  const response = await api.post('/auth/login', values)
  return normalizeSession(response)
}

export async function requestRegistrationOtp(mobile) {
  const { data } = await api.post('/auth/otp/send', { mobile, purpose: 'register' })
  return data?.data ?? data
}

export async function verifyOtp(mobile, otp, purpose = 'register') {
  const { data } = await api.post('/auth/otp/verify', { mobile, otp, purpose })
  return data?.data ?? data
}

export async function signInWithOtp(mobile, otp) {
  return normalizeSession(await api.post('/auth/login/otp', { mobile, otp }))
}

export async function requestPasswordReset(mobile) {
  const { data } = await api.post('/auth/forgot-password', { mobile })
  return data?.data ?? data
}

export async function resetPassword(values) {
  const { data } = await api.post('/auth/reset-password', values)
  return data?.data ?? data
}

export async function registerYouth(values) {
  const response = await api.post('/auth/register', values)
  return normalizeSession(response)
}

export async function signInAsDemoYouth() {
  if (!USE_MOCK_API) throw new Error('Demo sign-in is available only with the mock API.')
  const response = await api.post('/auth/demo-youth')
  return normalizeSession(response)
}

export async function signOut(refreshToken) {
  if (refreshToken) {
    await api.post('/auth/logout', { refreshToken })
  }
}
