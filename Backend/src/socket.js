import jwt from 'jsonwebtoken'
import User from './models/User.js'
import { config } from './config/env.js'

export function configureSockets(io) {
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token
      const claims = jwt.verify(token, config.accessSecret)
      if (claims.type !== 'access') return next(new Error('Unauthorized'))
      const user = await User.findById(claims.sub)
      if (!user || !user.isActive || !user.isVerified) return next(new Error('Unauthorized'))
      socket.data.user = user
      return next()
    } catch {
      return next(new Error('Unauthorized'))
    }
  })

  io.on('connection', (socket) => {
    const user = socket.data.user
    socket.join(`user:${user.id}`)
    if (user.role === 'itda_admin' && user.itdaId) socket.join(`itda:${user.itdaId}`)
    if (user.role === 'state_admin') socket.join('state:admin')
  })
}
