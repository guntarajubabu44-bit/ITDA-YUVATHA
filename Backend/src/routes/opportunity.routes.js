import { Router } from 'express';
import { ADMIN_ROLES } from '../constants/roles.js';
import * as eligibilityController from '../controllers/eligibility.controller.js';
import * as opportunityController from '../controllers/opportunity.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import { cacheControl } from '../middlewares/cacheControl.js';
import { enforceItdaScope } from '../middlewares/itdaScope.middleware.js';
import { uploadOpportunityPdfs } from '../middlewares/upload.middleware.js';
import { validate } from '../middlewares/validate.js';
import { ApiError } from '../utils/ApiError.js';
import { previewEligibilityBodySchema } from '../validators/eligibility.validator.js';
import {
  attachmentParamSchema,
  createOpportunitySchema,
  eligibilityCountQuerySchema,
  listOpportunityQuerySchema,
  opportunityIdParamSchema,
  reportOpportunityBodySchema,
  updateOpportunitySchema,
  updateOpportunityStatusSchema,
} from '../validators/opportunity.validator.js';

const router = Router();

/**
 * Parses JSON-encoded object fields when creating opportunities via multipart/form-data.
 */
function parseMultipartJsonFields(fields) {
  return (req, _res, next) => {
    if (!req.body || typeof req.body !== 'object') return next();
    for (const field of fields) {
      const value = req.body[field];
      if (typeof value === 'string') {
        const trimmed = value.trim();
        if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
          try {
            req.body[field] = JSON.parse(trimmed);
          } catch {
            return next(new ApiError(400, `Invalid JSON format in multipart field "${field}"`));
          }
        }
      }
    }
    return next();
  };
}

// Youth personalized recommendations (must be registered before /:id)
router.get(
  '/recommended',
  authenticate,
  validate({ query: listOpportunityQuerySchema }),
  opportunityController.listRecommendedOpportunities
);

router.get('/eligibility-count', validate({ query: eligibilityCountQuerySchema }), opportunityController.getPublicEligibilityCount);

// Admin scoped list & detail (must be registered before /:id)
router.get(
  '/admin',
  authenticate,
  authorize(...ADMIN_ROLES),
  enforceItdaScope,
  validate({ query: listOpportunityQuerySchema }),
  opportunityController.listAdminOpportunities
);

router.get(
  '/admin/:id',
  authenticate,
  authorize(...ADMIN_ROLES),
  enforceItdaScope,
  validate({ params: opportunityIdParamSchema }),
  opportunityController.getAdminOpportunityById
);

// Admin eligibility preview before publishing (must be registered before /:id)
router.post(
  '/preview-eligibility',
  authenticate,
  authorize(...ADMIN_ROLES),
  enforceItdaScope,
  validate({ body: previewEligibilityBodySchema }),
  eligibilityController.previewEligibilityPayload
);

router.get(
  '/:id/eligibility-preview',
  authenticate,
  authorize(...ADMIN_ROLES),
  enforceItdaScope,
  validate({ params: opportunityIdParamSchema }),
  eligibilityController.previewEligibilityByOpportunityId
);

router.get(
  '/:id/eligibility',
  authenticate,
  authorize('youth'),
  validate({ params: opportunityIdParamSchema }),
  opportunityController.getOpportunityEligibility
);

router.post(
  '/:id/report',
  validate({ params: opportunityIdParamSchema, body: reportOpportunityBodySchema }),
  opportunityController.reportOpportunity
);

// Public / youth listing & detail
const publicListCache = cacheControl({ publicCache: true, maxAgeSeconds: 60 });
router.get(
  '/',
  publicListCache,
  validate({ query: listOpportunityQuerySchema }),
  opportunityController.listPublicOpportunities
);

router.get(
  '/:id',
  publicListCache,
  validate({ params: opportunityIdParamSchema }),
  opportunityController.getPublicOpportunityById
);

// Admin write & PDF upload routes (itda_admin scoped to own ITDA; state_admin/super_admin state-wide)
router.post(
  '/',
  authenticate,
  authorize(...ADMIN_ROLES),
  uploadOpportunityPdfs('attachments', 5),
  parseMultipartJsonFields(['title', 'description', 'eligibility', 'location']),
  enforceItdaScope,
  validate({ body: createOpportunitySchema }),
  opportunityController.createOpportunity
);

router.put(
  '/:id',
  authenticate,
  authorize(...ADMIN_ROLES),
  enforceItdaScope,
  validate({ params: opportunityIdParamSchema, body: updateOpportunitySchema }),
  opportunityController.updateOpportunity
);

router.patch(
  '/:id',
  authenticate,
  authorize(...ADMIN_ROLES),
  enforceItdaScope,
  validate({ params: opportunityIdParamSchema, body: updateOpportunitySchema }),
  opportunityController.updateOpportunity
);

router.patch(
  '/:id/status',
  authenticate,
  authorize(...ADMIN_ROLES),
  enforceItdaScope,
  validate({ params: opportunityIdParamSchema, body: updateOpportunityStatusSchema }),
  opportunityController.updateOpportunityStatus
);

router.post(
  '/:id/attachments',
  authenticate,
  authorize(...ADMIN_ROLES),
  enforceItdaScope,
  validate({ params: opportunityIdParamSchema }),
  uploadOpportunityPdfs('attachments', 5),
  opportunityController.addOpportunityAttachments
);

router.delete(
  '/:id/attachments/:attachmentId',
  authenticate,
  authorize(...ADMIN_ROLES),
  enforceItdaScope,
  validate({ params: attachmentParamSchema }),
  opportunityController.removeOpportunityAttachment
);

router.delete(
  '/:id',
  authenticate,
  authorize(...ADMIN_ROLES),
  enforceItdaScope,
  validate({ params: opportunityIdParamSchema }),
  opportunityController.deleteOpportunity
);

export default router;
