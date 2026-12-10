import mongoose from 'mongoose';
import { logger } from '../config/logger.js';
import { AuditLog } from '../models/AuditLog.model.js';

const SENSITIVE_FIELDS = new Set([
  'password',
  'passwordHash',
  'aadhaar',
  'otp',
  'token',
  'refreshToken',
  'accessToken',
]);

function redactSensitive(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(redactSensitive);

  const out = {};
  for (const [key, val] of Object.entries(obj)) {
    if (SENSITIVE_FIELDS.has(key)) {
      out[key] = '[REDACTED]';
    } else if (val && typeof val === 'object') {
      out[key] = redactSensitive(val);
    } else {
      out[key] = val;
    }
  }
  return out;
}

/**
 * Persists an audit log entry cleanly without blocking the HTTP response.
 */
export async function recordAuditLog({
  actorId,
  actorRole,
  actorItda = null,
  action,
  resourceType = '',
  resourceId = '',
  method = 'SYSTEM',
  path = '',
  statusCode = 200,
  ip = '',
  userAgent = '',
  details = {},
}) {
  if (!actorId || !mongoose.Types.ObjectId.isValid(String(actorId))) {
    return null;
  }

  try {
    return await AuditLog.create({
      actor: actorId,
      actorRole,
      actorItda: actorItda && mongoose.Types.ObjectId.isValid(String(actorItda)) ? actorItda : null,
      action,
      resourceType,
      resourceId: resourceId ? String(resourceId) : '',
      method,
      path,
      statusCode,
      ip,
      userAgent,
      details: redactSensitive(details),
    });
  } catch (error) {
    logger.warn('Failed to persist AuditLog entry', { action, error: error.message });
    return null;
  }
}

/**
 * Express middleware that automatically logs who did what and when in AuditLog.
 */
export function auditAction(action, { resourceType = '', getResourceId } = {}) {
  return (req, res, next) => {
    res.on('finish', () => {
      if (!req.user?.id) return;

      const resolvedResourceId =
        typeof getResourceId === 'function'
          ? getResourceId(req, res)
          : req.params?.id || req.params?.opportunityId || res.locals?.auditResourceId || '';

      recordAuditLog({
        actorId: req.user.id,
        actorRole: req.user.role,
        actorItda: req.user.itdaId || null,
        action,
        resourceType,
        resourceId: resolvedResourceId,
        method: req.method,
        path: req.originalUrl,
        statusCode: res.statusCode,
        ip: req.ip || '',
        userAgent: String(req.headers['user-agent'] || '').slice(0, 200),
        details: {
          query: req.query || {},
          body: req.method !== 'GET' ? req.body || {} : undefined,
        },
      });
    });

    next();
  };
}
