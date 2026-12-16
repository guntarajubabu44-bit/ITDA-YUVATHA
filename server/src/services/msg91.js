const apiRoot = 'https://control.msg91.com/api/v5/otp'

function providerError(status = 502) {
  const error = new Error('MSG91 OTP service is unavailable. Please try again later.')
  error.status = status
  return error
}

function isOtpRejection(payload) {
  const message = `${payload?.message || ''} ${payload?.error || ''}`.toLowerCase()
  return /(invalid|incorrect|expired|mismatch|not match|does not match).{0,30}otp|otp.{0,30}(invalid|incorrect|expired|mismatch|not match|does not match)/.test(
    message,
  )
}

export function createMsg91Client({ authKey, templateId, fetchImpl = globalThis.fetch }) {
  function requireCredentials() {
    if (!authKey || !templateId) throw providerError(503)
  }

  async function request(endpoint, params, operation, { keyInQuery = false } = {}) {
    requireCredentials()
    const query = new URLSearchParams(params)
    if (keyInQuery) query.set('authkey', authKey)
    let response
    try {
      const path = endpoint ? `${apiRoot}/${endpoint}` : apiRoot
      response = await fetchImpl(`${path}?${query}`, {
        method: 'GET',
        headers: { authkey: authKey, accept: 'application/json' },
        signal: AbortSignal.timeout(10000),
      })
    } catch {
      throw providerError()
    }

    let payload
    try {
      payload = await response.json()
    } catch {
      throw providerError()
    }

    if (operation === 'verify' && isOtpRejection(payload)) return false
    if (!response.ok || String(payload?.type || '').toLowerCase() !== 'success') {
      throw providerError()
    }
    return payload
  }

  return {
    sendOtp(mobile) {
      return request('', { template_id: templateId, mobile: mobile.replace(/^\+/, '') }, 'send')
    },
    async verifyOtp(mobile, otp) {
      const result = await request('verify', { otp, mobile: mobile.replace(/^\+/, '') }, 'verify')
      return result !== false
    },
    retryOtp(mobile, retryType = 'text') {
      return request(
        'retry',
        { retrytype: retryType, mobile: mobile.replace(/^\+/, '') },
        'retry',
        { keyInQuery: true },
      )
    },
  }
}
