import i18n from '../i18n'

export const API_ERROR_CODES = Object.freeze({
  NETWORK: 'NETWORK_ERROR',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  VALIDATION: 'VALIDATION_ERROR',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  RATE_LIMITED: 'RATE_LIMITED',
  SERVER: 'SERVER_ERROR',
  UNKNOWN: 'UNKNOWN',
})

const messageKeys = {
  [API_ERROR_CODES.NETWORK]: 'errors.network',
  [API_ERROR_CODES.UNAUTHORIZED]: 'errors.sessionExpired',
  [API_ERROR_CODES.FORBIDDEN]: 'errors.accessDenied',
  [API_ERROR_CODES.VALIDATION]: 'errors.genericBody',
  [API_ERROR_CODES.NOT_FOUND]: 'errors.notFoundBody',
  [API_ERROR_CODES.CONFLICT]: 'errors.genericBody',
  [API_ERROR_CODES.RATE_LIMITED]: 'errors.genericBody',
  [API_ERROR_CODES.SERVER]: 'errors.genericBody',
  [API_ERROR_CODES.UNKNOWN]: 'errors.genericBody',
}

const knownCodes = new Set(Object.values(API_ERROR_CODES))

export function getApiErrorDetails(error) {
  const status = error?.response?.status
  const responseCode = error?.response?.data?.code
  const responseMessage = error?.response?.data?.message
  let code = knownCodes.has(responseCode) ? responseCode : API_ERROR_CODES.UNKNOWN

  if (!error?.response) code = API_ERROR_CODES.NETWORK
  else if (status === 401) code = API_ERROR_CODES.UNAUTHORIZED
  else if (status === 403) code = API_ERROR_CODES.FORBIDDEN
  else if (status === 404) code = API_ERROR_CODES.NOT_FOUND
  else if (status === 409) code = API_ERROR_CODES.CONFLICT
  else if (status === 422) code = API_ERROR_CODES.VALIDATION
  else if (status === 429) code = API_ERROR_CODES.RATE_LIMITED
  else if (status >= 500) code = API_ERROR_CODES.SERVER

  return {
    apiCode: code,
    userMessage:
      [API_ERROR_CODES.UNAUTHORIZED, API_ERROR_CODES.RATE_LIMITED].includes(code)
        && typeof responseMessage === 'string'
        && responseMessage.trim()
        ? responseMessage
        : i18n.t(messageKeys[code]),
  }
}
