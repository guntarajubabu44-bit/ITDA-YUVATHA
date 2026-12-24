import { config } from '../config/env.js'

function normalizeIp(value) {
  return typeof value === 'string' && value.startsWith('::ffff:') ? value.slice(7) : value
}

export function adminIpAllowlist(request, response, next) {
  if (!config.adminIpAllowlist.length) return next()

  const address = normalizeIp(request.ip || request.socket?.remoteAddress)
  if (!address || !config.adminIpAllowlist.includes(address)) {
    return response
      .status(403)
      .json({ message: 'Administrator access is not allowed from this IP.' })
  }

  return next()
}
