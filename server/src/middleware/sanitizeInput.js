import mongoSanitize from 'mongo-sanitize'
import xssClean from 'xss-clean'

const cleanXss = xssClean()

export function sanitizeInput(request, response, next) {
  if (!Object.hasOwn(request, 'query')) {
    Object.defineProperty(request, 'query', {
      configurable: true,
      enumerable: true,
      writable: true,
      value: request.query,
    })
  }

  request.body = mongoSanitize(request.body)
  request.query = mongoSanitize(request.query)
  request.params = mongoSanitize(request.params)

  return cleanXss(request, response, (error) => {
    if (error) return next(error)
    request.body = mongoSanitize(request.body)
    request.query = mongoSanitize(request.query)
    request.params = mongoSanitize(request.params)
    return next()
  })
}
