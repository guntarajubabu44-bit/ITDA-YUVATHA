import i18n from '../i18n'

export const API_ERROR_CODES = Object.freeze({
  NETWORK: 'NETWORK_ERROR',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  VALIDATION: 'VALIDATION_ERROR',
  NOT_FOUND: 'NOT_FOUND',
  FILE_TOO_LARGE: 'FILE_TOO_LARGE',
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
  [API_ERROR_CODES.FILE_TOO_LARGE]: 'errors.fileTooLarge',
  [API_ERROR_CODES.RATE_LIMITED]: 'errors.tooManyRequests',
  [API_ERROR_CODES.SERVER]: 'errors.genericBody',
  [API_ERROR_CODES.UNKNOWN]: 'errors.genericBody',
}

const knownCodes = new Set(Object.values(API_ERROR_CODES))

// Client errors (400, 409, 415, 422...) carry a reason the person can act on,
// such as "Only PDF and JPG documents are accepted." Show it instead of the
// generic "Please refresh the page" text. Server (5xx) messages are never shown.
function serverReason(error) {
  const message = error?.response?.data?.message
  return typeof message === 'string' && message.trim() ? message.trim() : ''
}

export function getApiErrorDetails(error) {
  const status = error?.response?.status
  const responseCode = error?.response?.data?.code
  let code = knownCodes.has(responseCode) ? responseCode : API_ERROR_CODES.UNKNOWN

  if (!error?.response) code = API_ERROR_CODES.NETWORK
  else if (status === 401) code = API_ERROR_CODES.UNAUTHORIZED
  else if (status === 403) code = API_ERROR_CODES.FORBIDDEN
  else if (status === 404) code = API_ERROR_CODES.NOT_FOUND
  else if (status === 413) code = API_ERROR_CODES.FILE_TOO_LARGE
  else if (status === 422) code = API_ERROR_CODES.VALIDATION
  else if (status === 429) code = API_ERROR_CODES.RATE_LIMITED
  else if (status >= 500) code = API_ERROR_CODES.SERVER

  const showServerReason =
    status >= 400 && status < 500 && ![401, 403, 404, 413, 429].includes(status)
  return {
    apiCode: code,
    userMessage: (showServerReason && serverReason(error)) || i18n.t(messageKeys[code]),
  }
}
