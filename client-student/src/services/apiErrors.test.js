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
    expect(getApiErrorDetails({ response: { status: 401 } }).apiCode).toBe(
      API_ERROR_CODES.UNAUTHORIZED,
    )
    expect(getApiErrorDetails({ response: { status: 422 } }).apiCode).toBe(
      API_ERROR_CODES.VALIDATION,
    )
    expect(getApiErrorDetails({ response: { status: 418 } }).apiCode).toBe(API_ERROR_CODES.UNKNOWN)
  })
})
