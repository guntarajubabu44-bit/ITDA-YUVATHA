import { describe, expect, it } from 'vitest'
import { API_ERROR_CODES, getApiErrorDetails } from './apiErrors'

describe('getApiErrorDetails', () => {
  it('maps network failures to the localized network message', () => {
    expect(getApiErrorDetails({ request: {} })).toEqual({
      apiCode: API_ERROR_CODES.NETWORK,
      userMessage: "We couldn't reach the service. Check your connection and try again.",
    })
  })

  it('maps authentication and validation responses to centralized codes', () => {
    expect(getApiErrorDetails({ response: { status: 401 } }).apiCode).toBe(API_ERROR_CODES.UNAUTHORIZED)
    expect(getApiErrorDetails({ response: { status: 422 } }).apiCode).toBe(API_ERROR_CODES.VALIDATION)
    expect(getApiErrorDetails({ response: { status: 418 } }).apiCode).toBe(API_ERROR_CODES.UNKNOWN)
  })

  it('uses the server message for unauthorized responses when available', () => {
    expect(getApiErrorDetails({
      response: {
        status: 401,
        data: { message: 'The administrator credentials are incorrect.' },
      },
    })).toEqual({
      apiCode: API_ERROR_CODES.UNAUTHORIZED,
      userMessage: 'The administrator credentials are incorrect.',
    })
  })

  it('shows the server retry message for rate-limited requests', () => {
    expect(getApiErrorDetails({
      response: {
        status: 429,
        data: { message: 'Too many administrator login attempts. Try again in 15 minutes.' },
      },
    })).toEqual({
      apiCode: API_ERROR_CODES.RATE_LIMITED,
      userMessage: 'Too many administrator login attempts. Try again in 15 minutes.',
    })
  })

  it('keeps the session-expired fallback when an unauthorized response has no message', () => {
    expect(getApiErrorDetails({ response: { status: 401, data: {} } }).userMessage)
      .toBe('Your session has expired. Please sign in again.')
  })
})
