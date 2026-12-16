import { body, validationResult } from 'express-validator'

export const validateLogin = [
  body().custom((_, { req }) => {
    const identifier = req.body.identifier ?? req.body.mobile
    return (
      typeof identifier === 'string' && identifier.trim().length > 0 && identifier.length <= 254
    )
  }),
  body('password').isString().isLength({ min: 10, max: 128 }),
  (request, response, next) => {
    const result = validationResult(request)
    if (!result.isEmpty()) {
      return response
        .status(400)
        .json({ message: 'Enter a valid mobile number or email and password.' })
    }
    return next()
  },
]
