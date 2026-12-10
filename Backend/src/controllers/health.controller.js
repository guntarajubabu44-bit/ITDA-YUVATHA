import { getHealthStatus } from '../services/health.service.js';
import { sendResponse } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/**
 * Handles GET /api/v1/health.
 */
export const getHealth = asyncHandler(async (_req, res) => {
  const health = getHealthStatus();

  return sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Service health check passed',
    data: health,
    errors: null,
  });
});
