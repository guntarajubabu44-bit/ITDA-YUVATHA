const DANGEROUS_PROTO_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Strips script blocks, inline event handlers, javascript: URIs, and HTML tags to mitigate XSS.
 */
export function sanitizeString(value) {
  return value
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/on\w+\s*=\s*(['"]).*?\1/gi, '')
    .replace(/javascript\s*:/gi, '')
    .replace(/<\/?[^>]+(>|$)/g, '');
}

/**
 * Recursively strips MongoDB operators ($-prefixed or dotted keys) and sanitizes string values.
 */
export function sanitizeValue(input) {
  if (typeof input === 'string') {
    return sanitizeString(input);
  }

  if (Array.isArray(input)) {
    return input.map((item) => sanitizeValue(item));
  }

  if (input && typeof input === 'object' && input.constructor === Object) {
    const clean = {};
    for (const [key, val] of Object.entries(input)) {
      if (DANGEROUS_PROTO_KEYS.has(key)) continue;
      if (key.startsWith('$') || key.includes('.')) continue;
      clean[key] = sanitizeValue(val);
    }
    return clean;
  }

  return input;
}

/**
 * Express middleware mitigating NoSQL operator injection and XSS across body, query, and params.
 */
export function sanitizeRequest(req, _res, next) {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeValue(req.body);
  }

  if (req.query && typeof req.query === 'object') {
    const cleanQuery = sanitizeValue(req.query);
    for (const key of Object.keys(req.query)) {
      delete req.query[key];
    }
    Object.assign(req.query, cleanQuery);
  }

  if (req.params && typeof req.params === 'object') {
    const cleanParams = sanitizeValue(req.params);
    for (const key of Object.keys(req.params)) {
      delete req.params[key];
    }
    Object.assign(req.params, cleanParams);
  }

  next();
}
