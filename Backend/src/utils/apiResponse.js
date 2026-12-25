import { translateMessage } from '../config/i18n.js';

/**
 * Sends a standardized API JSON response matching { success, message, data, errors }
 * with automatic Telugu/English message localization via res.locals.lang.
 */
export function sendResponse(
  res,
  { statusCode = 200, success = true, message = 'Success', data = null, errors = null, code } = {}
) {
  const lang = res.locals?.lang || 'en';
  const localizedMessage = translateMessage(message, lang);

  return res.status(statusCode).json({
    success,
    message: localizedMessage,
    data,
    errors,
    ...(code ? { code } : {}),
  });
}
