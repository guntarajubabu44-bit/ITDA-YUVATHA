import mongoose from 'mongoose'
import { asyncHandler } from '../utils/asyncHandler.js'
import { sendSuccess } from '../utils/apiResponse.js'

export const healthController = asyncHandler((_request, response) => {
  const connected = mongoose.connection.readyState === 1
  const data = {
    status: connected ? 'ok' : 'degraded',
    database: connected ? 'connected' : 'disconnected',
  }

  if (!connected) {
    return response.status(503).json({
      success: false,
      message: 'Database connection is unavailable.',
      data,
    })
  }

  return sendSuccess(response, data, 'Service healthy.')
})
