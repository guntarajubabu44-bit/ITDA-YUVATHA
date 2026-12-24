import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { ApiError } from '../utils/ApiError.js';
import { sendResponse } from '../utils/apiResponse.js';

function normalizeError(err) {
  if (err instanceof ApiError) {
    return {
      statusCode: err.statusCode,
      message: err.message,
      errors: err.errors,
    };
  }

  if (err instanceof ZodError) {
    return {
      statusCode: 400,
      message: 'Validation failed',
      errors: err.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      })),
    };
  }

  if (err?.name === 'ValidationError' && err.errors) {
    return {
      statusCode: 400,
      message: 'Database validation failed',
      errors: Object.values(err.errors).map((e) => ({
        field: e.path,
        message: e.message,
      })),
    };
  }

  if (err?.name === 'CastError') {
    return {
      statusCode: 400,
      message: `Invalid ${err.path || 'identifier'} format`,
      errors: [{ field: err.path, message: err.message }],
    };
  }

  if (err?.code === 11000) {
    const fields = Object.keys(err.keyPattern || {});
    return {
      statusCode: 409,
      message: 'Duplicate value already exists',
      errors: fields.map((field) => ({
        field,
        message: `${field} must be unique`,
      })),
    };
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return {
      statusCode: 400,
      message: 'Malformed JSON request body',
      errors: null,
    };
  }

  return {
    statusCode: err?.statusCode || 500,
    message:
      env.isProduction && !err?.statusCode
        ? 'Internal server error'
        : err?.message || 'Internal server error',
    errors: null,
  };
}

/**
 * Centralized Express error handler outputting { success, message, data, errors }.
 */
export function errorHandler(err, req, res, _next) {
  const { statusCode, message, errors } = normalizeError(err);
  const code =
    statusCode === 401
      ? 'UNAUTHORIZED'
      : statusCode === 403
        ? 'FORBIDDEN'
        : statusCode === 404
          ? 'NOT_FOUND'
          : statusCode === 409
            ? 'CONFLICT'
            : statusCode === 429
              ? 'RATE_LIMITED'
              : statusCode >= 500
                ? 'SERVER_ERROR'
                : 'VALIDATION_ERROR';

  if (statusCode >= 500) {
    logger.error(err.message || 'Unhandled server error', {
      statusCode,
      path: req.originalUrl,
      method: req.method,
      stack: err.stack,
    });
  } else {
    logger.warn(message, {
      statusCode,
      path: req.originalUrl,
      method: req.method,
    });
  }

  return sendResponse(res, {
    statusCode,
    success: false,
    message,
    data: null,
    errors: env.isProduction ? errors : errors || (statusCode >= 500 ? { stack: err.stack } : null),
    code,
  });
}
