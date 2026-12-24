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

  it('shows the server reason for rejected uploads instead of the generic message', () => {
    const rejected = getApiErrorDetails({
      response: { status: 400, data: { message: 'Only PDF and JPG documents are accepted.' } },
    })
    expect(rejected).toEqual({
      apiCode: API_ERROR_CODES.UNKNOWN,
      userMessage: 'Only PDF and JPG documents are accepted.',
    })
  })

  it('explains oversized files and rate limits in plain language', () => {
    expect(
      getApiErrorDetails({ response: { status: 413, data: { message: 'File too large' } } }),
    ).toEqual({
      apiCode: API_ERROR_CODES.FILE_TOO_LARGE,
      userMessage:
        'This file is too large. Choose a smaller file (see the size limit shown with the upload) and try again.',
    })
    expect(getApiErrorDetails({ response: { status: 429 } }).userMessage).toBe(
      'Too many attempts. Please wait a few minutes and try again.',
    )
  })

  it('never shows server error details for 5xx responses', () => {
    const failure = getApiErrorDetails({
      response: { status: 500, data: { message: 'stack trace details' } },
    })
    expect(failure.userMessage).toBe('Please refresh the page or try again shortly.')
  })
})
