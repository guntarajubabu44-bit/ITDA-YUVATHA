import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import { sendResponse } from '../utils/apiResponse.js';

export const apiRateLimiter = rateLimit({
  windowMs: env.rateLimit.windowMs,
  max: env.rateLimit.max,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.isTest,
  handler: (_req, res) => {
    return sendResponse(res, {
      statusCode: 429,
      success: false,
      message: 'Too many requests, please try again later.',
      data: null,
      errors: null,
    });
  },
});
