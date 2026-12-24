import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import Itda from './models/Itda.js'
import User from './models/User.js'
import { config } from './config/env.js'
import { realtimeRooms } from './realtime/index.js'
import { isAdminRole } from './utils/auth.js'

async function itdaRooms(user) {
  const rooms = new Set()
  let itda = null
  if (user.assignedItda && mongoose.isValidObjectId(user.assignedItda)) {
    itda = await Itda.findById(user.assignedItda).select('_id code').lean()
  }
  if (!itda && user.itdaId) {
    itda = await Itda.findOne({ code: user.itdaId }).select('_id code').lean()
  }
  // The canonical room uses the ITDA's id; the others are the deprecated rooms older clients used.
  if (itda?._id) rooms.add(realtimeRooms.itda(itda._id))
  for (const value of [user.assignedItda, user.itdaId]) {
    if (value) rooms.add(realtimeRooms.itda(value))
  }
  return [...rooms]
}

// Rooms come only from the account the verified token names. Nothing the client sends
// (handshake query, auth fields other than the token, or later messages) can add a room.
export async function roomsForUser(user) {
  const rooms = [realtimeRooms.user(user._id)]
  if (user.role === 'student' || user.role === 'youth') {
    rooms.push(realtimeRooms.student(user._id), realtimeRooms.students)
  }
  if (user.role === 'itda_admin') rooms.push(...(await itdaRooms(user)))
  if (user.role === 'state_admin') {
    if (user.assignedState) rooms.push(realtimeRooms.state(user.assignedState))
    rooms.push('state:admin')
  }
  if (user.role === 'super_admin') rooms.push(realtimeRooms.super, 'role:super_admin')
  return rooms
}

export function configureSockets(io) {
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token
      const claims = jwt.verify(token, config.accessSecret)
      if (
        claims.type !== 'access' ||
        claims.authType !== (isAdminRole(claims.role) ? 'admin' : 'student') ||
        claims.aud !== claims.authType
      ) {
        return next(new Error('Unauthorized'))
      }
      const user = await User.findById(claims.sub)
      if (
        !user ||
        !user.isActive ||
        user.status === 'blocked' ||
        !user.isVerified ||
        user.role !== claims.role ||
        claims.sessionVersion !== (user.tokenVersion || 0)
      ) {
        return next(new Error('Unauthorized'))
      }
      socket.data.user = user
      socket.data.rooms = await roomsForUser(user)
      socket.data.expiresAt = claims.exp * 1000
      return next()
    } catch {
      return next(new Error('Unauthorized'))
    }
  })

  io.on('connection', (socket) => {
    socket.join(socket.data.rooms)
    // A socket lives no longer than its access token. The client reconnects with a fresh one,
    // which also re-checks the account (blocked, signed out everywhere, role changed).
    const remaining = socket.data.expiresAt - Date.now()
    const timer = setTimeout(() => socket.disconnect(true), Math.max(0, remaining))
    timer.unref?.()
    socket.on('disconnect', () => clearTimeout(timer))
  })
}
