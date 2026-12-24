import { ROLES, STATE_LEVEL_ROLES } from '../constants/roles.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Enforces ITDA scoping for itda_admin users and automatically injects ITDA filters.
 * - state_admin and super_admin have state-wide access (req.itdaScope = null, req.itdaFilter = {}).
 * - itda_admin must have an assigned itdaId; injects req.itdaScope, req.itdaFilter = { itda },
 *   and req.query.itda automatically while blocking cross-ITDA access.
 */
export function enforceItdaScope(req, _res, next) {
  if (!req.user) {
    return next(new ApiError(401, 'Authentication required'));
  }

  if (STATE_LEVEL_ROLES.includes(req.user.role)) {
    req.itdaScope = null;
    req.itdaFilter = req.query?.itda ? { itda: String(req.query.itda) } : {};
    return next();
  }

  if (req.user.role === ROLES.ITDA_ADMIN) {
    if (!req.user.itdaId) {
      return next(new ApiError(403, 'ITDA admin account is not bound to an ITDA'));
    }

    const scopedItdaId = String(req.user.itdaId);
    req.itdaScope = scopedItdaId;
    req.itdaFilter = { itda: scopedItdaId };

    // Prevent itda_admin from targeting "all" or another ITDA via query or body
    const requestedItda = req.body?.itda ?? req.query?.itda;
    if (requestedItda !== undefined && requestedItda !== null && requestedItda !== '') {
      if (String(requestedItda) === 'all' || String(requestedItda) !== scopedItdaId) {
        return next(
          new ApiError(403, 'ITDA admins cannot access or modify data outside their ITDA')
        );
      }
    }

    // Automatically inject itda filter into query/body for downstream handlers
    if (req.query) {
      req.query.itda = scopedItdaId;
    }
    if (req.body && req.method === 'POST' && !req.body.itda) {
      req.body.itda = scopedItdaId;
    }

    return next();
  }

  return next(new ApiError(403, 'Admin role required'));
}
