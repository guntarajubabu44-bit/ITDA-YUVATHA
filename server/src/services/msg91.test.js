import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { createMsg91Client } from './msg91.js'

const successResponse = () => ({ ok: true, json: async () => ({ type: 'success' }) })

describe('MSG91 OTP client', () => {
  it('sends an OTP with the configured template and auth header', async () => {
    let request
    const client = createMsg91Client({
      authKey: 'server-secret',
      templateId: 'template-123',
      fetchImpl: async (url, options) => {
        request = { url: new URL(url), options }
        return successResponse()
      },
    })

    await client.sendOtp('+919876543210')

    assert.equal(request.url.pathname, '/api/v5/otp')
    assert.equal(request.url.searchParams.get('template_id'), 'template-123')
    assert.equal(request.url.searchParams.get('mobile'), '919876543210')
    assert.equal(request.options.headers.authkey, 'server-secret')
  })

  it('checks a provider OTP and treats a rejected code as invalid', async () => {
    let payload = { type: 'success' }
    const client = createMsg91Client({
      authKey: 'server-secret',
      templateId: 'template-123',
      fetchImpl: async (url) => {
        const requestUrl = new URL(url)
        assert.equal(requestUrl.pathname, '/api/v5/otp/verify')
        assert.equal(requestUrl.searchParams.get('mobile'), '919876543210')
        assert.equal(requestUrl.searchParams.get('otp'), '123456')
        return { ok: true, json: async () => payload }
      },
    })

    assert.equal(await client.verifyOtp('+919876543210', '123456'), true)
    payload = { type: 'error', message: 'OTP does not match' }
    assert.equal(await client.verifyOtp('+919876543210', '123456'), false)
  })

  it('retries via the text channel and reports provider failures safely', async () => {
    let request
    const client = createMsg91Client({
      authKey: 'server-secret',
      templateId: 'template-123',
      fetchImpl: async (url, options) => {
        request = { url: new URL(url), options }
        return successResponse()
      },
    })

    await client.retryOtp('+919876543210')
    assert.equal(request.url.pathname, '/api/v5/otp/retry')
    assert.equal(request.url.searchParams.get('authkey'), 'server-secret')
    assert.equal(request.url.searchParams.get('retrytype'), 'text')
    assert.equal(request.url.searchParams.get('mobile'), '919876543210')

    const failingClient = createMsg91Client({
      authKey: 'server-secret',
      templateId: 'template-123',
      fetchImpl: async () => ({ ok: false, json: async () => ({ type: 'error' }) }),
    })
    await assert.rejects(failingClient.sendOtp('+919876543210'), (error) => {
      assert.equal(error.status, 502)
      assert.equal(error.message.includes('server-secret'), false)
      return true
    })
  })
})
