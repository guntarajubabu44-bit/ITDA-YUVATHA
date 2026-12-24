import { ApiError } from '../utils/ApiError.js';

/**
 * Passes a 404 ApiError to the global error handler when no route matches.
 */
export function notFoundHandler(req, _res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}
