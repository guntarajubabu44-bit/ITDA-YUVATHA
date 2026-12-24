import jwt from 'jsonwebtoken'
import User from '../models/User.js'
import { config } from '../config/env.js'

export async function authenticate(request, response, next) {
  const token = request.get('authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) return response.status(401).json({ message: 'Authentication is required.' })

  try {
    const claims = jwt.verify(token, config.accessSecret)
    if (claims.type !== 'access') return response.status(401).json({ message: 'The access token is invalid.' })
    const user = await User.findById(claims.sub)
    if (!user || !user.isActive || !user.isVerified) {
      return response.status(401).json({ message: 'This account is unavailable.' })
    }
    request.user = user
    return next()
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return response.status(401).json({ message: 'The access token is invalid or expired.' })
    }
    return next(error)
  }
}

export function requireRoles(...roles) {
  return (request, response, next) => {
    if (!roles.includes(request.user?.role)) {
      return response.status(403).json({ message: 'You do not have permission to perform this action.' })
    }
    return next()
  }
}
