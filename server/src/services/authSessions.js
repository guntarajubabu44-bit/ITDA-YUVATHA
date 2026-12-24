import jwt from 'jsonwebtoken'
import User from '../models/User.js'
import { config } from '../config/env.js'
import {
  hashRefreshToken,
  isAdminRole,
  issueAccessToken,
  issueRefreshToken,
  publicUser,
  secureEquals,
} from '../utils/auth.js'

const refreshCookies = {
  student: { name: 'yuvatha_refresh', path: '/api/auth' },
  admin: { name: 'yuvatha_admin_refresh', path: '/api/admin-auth' },
}

function cookieOptions(authType, rememberMe = false) {
  const secure = ['production', 'staging'].includes(config.nodeEnv)
  return {
    httpOnly: true,
    secure,
    sameSite: secure ? 'none' : 'lax',
    path: refreshCookies[authType].path,
    maxAge: (rememberMe ? 30 : 7) * 24 * 60 * 60 * 1000,
  }
}

function roleMatchesAuthType(role, authType) {
  return authType === 'admin'
    ? isAdminRole(role)
    : authType === 'student' && ['student', 'youth'].includes(role)
}

export function setRefreshCookie(response, token, authType, rememberMe = false) {
  const { name } = refreshCookies[authType]
  response.cookie(name, token, cookieOptions(authType, rememberMe))
}

export function clearRefreshCookie(response, authType) {
  const { name } = refreshCookies[authType]
  response.clearCookie(name, cookieOptions(authType))
}

export async function issueSession(
  user,
  response,
  authType,
  { mfa = false, rememberMe = false } = {},
) {
  const refreshToken = issueRefreshToken(user, authType, { mfa, rememberMe })
  user.refreshTokenHash = hashRefreshToken(refreshToken)
  user.failedLoginAttempts = 0
  user.lockUntil = null
  user.lastLogin = new Date()
  if (authType === 'admin') user.adminSessionLastActivityAt = new Date()
  await user.save()
  setRefreshCookie(response, refreshToken, authType, rememberMe)
  return { accessToken: issueAccessToken(user, authType, { mfa }), user: publicUser(user) }
}

export async function rotateSession(request, response, authType) {
  const { name } = refreshCookies[authType]
  const token = request.cookies[name]
  if (!token) return null

  let claims
  try {
    claims = jwt.verify(token, config.refreshSecret, { audience: authType })
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') return null
    throw error
  }

  if (claims.type !== 'refresh' || claims.authType !== authType || claims.aud !== authType) {
    return null
  }
  const user = await User.findById(claims.sub).select('+refreshTokenHash')
  if (
    !user ||
    !user.isActive ||
    user.status === 'blocked' ||
    !user.isVerified ||
    claims.role !== user.role ||
    claims.sessionVersion !== (user.tokenVersion || 0) ||
    !roleMatchesAuthType(user.role, authType) ||
    !user.refreshTokenHash ||
    !secureEquals(user.refreshTokenHash, hashRefreshToken(token))
  ) {
    return null
  }

  const requiresMfa = ['super_admin', 'state_admin'].includes(user.role) && !config.adminMfaDisabled
  if (requiresMfa && (!user.totpEnabled || claims.mfa !== true)) return null
  const sessionIdleTimeoutMs =
    authType === 'admin' && claims.rememberMe === true
      ? 7 * 24 * 60 * 60 * 1000
      : config.adminSessionTimeoutMs
  if (
    authType === 'admin' &&
    user.adminSessionLastActivityAt &&
    Date.now() - new Date(user.adminSessionLastActivityAt).getTime() > sessionIdleTimeoutMs
  ) {
    await User.updateOne(
      { _id: user._id, refreshTokenHash: hashRefreshToken(token) },
      { $set: { refreshTokenHash: null }, $inc: { tokenVersion: 1 } },
    )
    clearRefreshCookie(response, authType)
    return null
  }

  return issueSession(user, response, authType, {
    mfa: claims.mfa === true,
    rememberMe: claims.rememberMe === true,
  })
}

export async function revokeSession(request, response, authType) {
  const { name } = refreshCookies[authType]
  const token = request.cookies[name]
  if (token) {
    try {
      const claims = jwt.verify(token, config.refreshSecret, { audience: authType })
      if (claims.type === 'refresh' && claims.authType === authType && claims.aud === authType) {
        await User.updateOne(
          { _id: claims.sub, refreshTokenHash: hashRefreshToken(token) },
          { $set: { refreshTokenHash: null }, $inc: { tokenVersion: 1 } },
        )
      }
    } catch (error) {
      if (error.name !== 'JsonWebTokenError' && error.name !== 'TokenExpiredError') throw error
    }
  }
  clearRefreshCookie(response, authType)
}
