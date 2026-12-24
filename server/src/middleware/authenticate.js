import mongoose from 'mongoose'
import jwt from 'jsonwebtoken'
import Itda from '../models/Itda.js'
import State from '../models/State.js'
import User from '../models/User.js'
import { config } from '../config/env.js'
import { isAdminRole } from '../utils/auth.js'

function authError(response, message = 'Authentication is required.') {
  return response.status(401).json({ message })
}

function roleMatchesAuthType(role, authType) {
  return authType === 'admin'
    ? isAdminRole(role)
    : authType === 'student' && ['student', 'youth'].includes(role)
}

function authenticateAs(expectedType) {
  return async function authenticateRequest(request, response, next) {
    const token = request.get('authorization')?.replace(/^Bearer\s+/i, '')
    if (!token) return authError(response)

    try {
      const claims = jwt.verify(token, config.accessSecret)
      if (
        claims.type !== 'access' ||
        claims.authType !== expectedType ||
        claims.aud !== expectedType
      ) {
        return response.status(403).json({ message: 'This token cannot access this application.' })
      }

      const user = await User.findById(claims.sub)
      if (
        !user ||
        !user.isActive ||
        user.status === 'blocked' ||
        !user.isVerified ||
        claims.role !== user.role ||
        claims.sessionVersion !== (user.tokenVersion || 0) ||
        !roleMatchesAuthType(user.role, expectedType)
      ) {
        return authError(response, 'This account is unavailable.')
      }
      if (
        expectedType === 'admin' &&
        ['super_admin', 'state_admin'].includes(user.role) &&
        !config.adminMfaDisabled &&
        (!user.totpEnabled || claims.mfa !== true)
      ) {
        return response.status(403).json({ message: 'Two-factor verification is required.' })
      }
      if (expectedType === 'admin') {
        const lastActivity = user.adminSessionLastActivityAt
          ? new Date(user.adminSessionLastActivityAt).getTime()
          : null
        if (lastActivity && Date.now() - lastActivity > config.adminSessionTimeoutMs) {
          if (typeof user.save === 'function') {
            user.refreshTokenHash = null
            user.tokenVersion = (user.tokenVersion || 0) + 1
            await user.save()
          }
          return authError(response, 'The administrator session expired due to inactivity.')
        }
        if (typeof user.save === 'function') {
          user.adminSessionLastActivityAt = new Date()
          await user.save()
        }
      }
      request.user = user
      request.authType = expectedType
      return next()
    } catch (error) {
      if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
        return authError(response, 'The access token is invalid or expired.')
      }
      return next(error)
    }
  }
}

export const authenticateStudent = authenticateAs('student')
export const authenticateAdmin = authenticateAs('admin')
export const authenticate = authenticateStudent

// Accepts either a student or an administrator access token, then runs the matching
// authenticator so every account check (status, session version, MFA, idle timeout) still applies.
export function authenticateAnyUser(request, response, next) {
  const token = request.get('authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) return authError(response)
  let claims
  try {
    claims = jwt.verify(token, config.accessSecret)
  } catch {
    return authError(response, 'The access token is invalid or expired.')
  }
  if (claims.authType === 'admin') return authenticateAdmin(request, response, next)
  if (claims.authType === 'student') return authenticateStudent(request, response, next)
  return response.status(403).json({ message: 'This token cannot access this application.' })
}

export function authorizeRoles(...roles) {
  return (request, response, next) => {
    if (!roles.includes(request.user?.role)) {
      return response
        .status(403)
        .json({ message: 'You do not have permission to perform this action.' })
    }
    return next()
  }
}

export const requireRoles = authorizeRoles

function stringsFrom(value) {
  if (Array.isArray(value)) return value.flatMap(stringsFrom)
  if (value && typeof value === 'object') {
    return Object.values(value).flatMap(stringsFrom)
  }
  return typeof value === 'string' || typeof value === 'number' ? [String(value)] : []
}

function requestedScopeValues(request) {
  const keys = new Set([
    'itdaid',
    'itdaids',
    'assigneditda',
    'itdacode',
    'itdacodes',
    'stateid',
    'assignedstate',
    'statecode',
    'statecodes',
  ])
  const values = { itda: [], state: [] }
  const visit = (value) => {
    if (!value || typeof value !== 'object') return
    for (const [key, nested] of Object.entries(value)) {
      const normalizedKey = key.toLowerCase()
      if (['itdaid', 'itdaids', 'assigneditda', 'itdacode', 'itdacodes'].includes(normalizedKey)) {
        values.itda.push(...stringsFrom(nested))
      } else if (['stateid', 'assignedstate', 'statecode', 'statecodes'].includes(normalizedKey)) {
        values.state.push(...stringsFrom(nested))
      }
      if (!keys.has(normalizedKey) && nested && typeof nested === 'object') visit(nested)
    }
  }

  visit(request.params)
  visit(request.query)
  visit(request.body)
  return values
}

function rejectScope(response) {
  return response
    .status(403)
    .json({ message: 'You cannot access data outside your assigned scope.' })
}

export async function scopeGuard(request, response, next) {
  try {
    const { user } = request
    if (!user || !isAdminRole(user.role)) return rejectScope(response)
    if (user.role === 'super_admin') {
      request.adminScope = { role: user.role }
      return next()
    }

    const requested = requestedScopeValues(request)
    if (user.role === 'itda_admin') {
      let itda = user.assignedItda
        ? await Itda.findById(user.assignedItda).select('_id code stateId').lean()
        : null
      if (!itda && user.itdaId) {
        itda = await Itda.findOne({ code: user.itdaId }).select('_id code stateId').lean()
      }
      const code = itda?.code || user.itdaId
      const id = itda?._id ? String(itda._id) : user.assignedItda ? String(user.assignedItda) : ''
      if (!code && !id) return rejectScope(response)

      const allowedItda = new Set([code, id].filter(Boolean))
      if (requested.itda.some((value) => !allowedItda.has(value))) return rejectScope(response)

      let state = null
      if (itda?.stateId) {
        state = await State.findById(itda.stateId).select('_id code').lean()
      }
      const allowedState = new Set([state?._id, state?.code].filter(Boolean).map(String))
      if (requested.state.some((value) => !allowedState.has(value))) return rejectScope(response)

      request.adminScope = {
        role: user.role,
        itdaId: id || null,
        itdaCode: code || null,
        stateId: state?._id ? String(state._id) : null,
        stateCode: state?.code || null,
        filter: {
          $or: [
            ...(code ? [{ itdaId: code }] : []),
            ...(id ? [{ assignedItda: new mongoose.Types.ObjectId(id) }] : []),
          ],
        },
      }
      return next()
    }

    if (!user.assignedState || !mongoose.isValidObjectId(user.assignedState)) {
      return rejectScope(response)
    }
    const state = await State.findById(user.assignedState).select('_id code').lean()
    if (!state) return rejectScope(response)

    const itdas = await Itda.find({ stateId: state._id }).select('_id code').lean()
    const allowedState = new Set([String(state._id), state.code])
    const allowedItda = new Set(
      itdas.flatMap((itda) => [String(itda._id), itda.code]).filter(Boolean),
    )
    if (
      requested.state.some((value) => !allowedState.has(value)) ||
      requested.itda.some((value) => !allowedItda.has(value))
    ) {
      return rejectScope(response)
    }

    request.adminScope = {
      role: user.role,
      stateId: String(state._id),
      stateCode: state.code,
      itdaIds: itdas.map((itda) => String(itda._id)),
      itdaCodes: itdas.map((itda) => itda.code),
      filter: {
        $or: [
          { assignedState: state._id },
          ...(itdas.length ? [{ assignedItda: { $in: itdas.map((itda) => itda._id) } }] : []),
          ...(itdas.length ? [{ itdaId: { $in: itdas.map((itda) => itda.code) } }] : []),
        ],
      },
    }
    return next()
  } catch (error) {
    return next(error)
  }
}
