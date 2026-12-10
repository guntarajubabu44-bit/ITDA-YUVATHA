import { resolveRequestLanguage, translateMessage } from '../config/i18n.js';

/**
 * Detects preferred language (te/en), exposes req.lang & req.t, and sets Content-Language.
 */
export function i18nMiddleware(req, res, next) {
  const lang = resolveRequestLanguage(req);
  req.lang = lang;
  res.locals.lang = lang;
  req.t = (message) => translateMessage(message, lang);
  res.setHeader('Content-Language', lang);
  next();
}
