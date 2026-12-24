import { Router } from 'express'
import { config } from '../config/env.js'
import { resolveIncomingCall, sameSecret, updateExotelCallStatus } from '../services/exotelVoice.js'

const router = Router()

function voiceConfigured() {
  return Boolean(
    config.exotelApiKey &&
    config.exotelApiToken &&
    config.exotelAccountSid &&
    config.exotelCallerId &&
    config.exotelBackupPhone &&
    config.exotelWebhookToken,
  )
}

function checkWebhookToken(request, response) {
  if (!config.exotelWebhookToken || !sameSecret(request.query.token, config.exotelWebhookToken)) {
    response.status(config.exotelWebhookToken ? 401 : 503).json({
      message: config.exotelWebhookToken
        ? 'Invalid Exotel webhook token.'
        : 'Exotel voice integration is not configured.',
    })
    return false
  }
  return true
}

router.get('/connect', async (request, response) => {
  if (!voiceConfigured()) {
    return response.status(503).json({ message: 'Exotel voice integration is not configured.' })
  }
  if (!checkWebhookToken(request, response)) return
  const result = await resolveIncomingCall({ params: request.query })
  response.set('Cache-Control', 'no-store')
  return response.type('application/json').json(result)
})

router.post('/callback', async (request, response) => {
  if (!config.exotelWebhookToken) {
    return response.status(503).json({ message: 'Exotel voice integration is not configured.' })
  }
  const token = request.query.token
  const body = { ...(request.body || {}), token }
  await updateExotelCallStatus({ body })
  return response.status(204).end()
})

router.get('/callback', async (request, response) => {
  if (!config.exotelWebhookToken) {
    return response.status(503).json({ message: 'Exotel voice integration is not configured.' })
  }
  await updateExotelCallStatus({
    body: {
      ...request.query,
      Status: request.query.Status || request.query.DialCallStatus,
      token: request.query.token,
    },
  })
  return response.status(204).end()
})

export default router
