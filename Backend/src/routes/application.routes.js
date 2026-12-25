import { Router } from 'express';
import { ADMIN_ROLES, ROLES } from '../constants/roles.js';
import * as applicationController from '../controllers/application.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import { cacheControl } from '../middlewares/cacheControl.js';
import { enforceItdaScope } from '../middlewares/itdaScope.middleware.js';
import { validate } from '../middlewares/validate.js';
import {
  applicationIdParamSchema,
  applyBodySchema,
  bulkUpdateStatusBodySchema,
  listApplicantsQuerySchema,
  listMyApplicationsQuerySchema,
  opportunityParamSchema,
  updateApplicationStatusBodySchema,
  withdrawBodySchema,
} from '../validators/application.validator.js';

const router = Router();

router.use(authenticate, cacheControl({ publicCache: false }));

// Youth application endpoints
router.post(
  '/opportunities/:opportunityId',
  authorize(ROLES.YOUTH),
  validate({ params: opportunityParamSchema, body: applyBodySchema }),
  applicationController.applyToOpportunity
);

router.get(
  '/me',
  authorize(ROLES.YOUTH),
  validate({ query: listMyApplicationsQuerySchema }),
  applicationController.listMyApplications
);

router.get(
  '/me/:id/acknowledgement.pdf',
  authorize(ROLES.YOUTH),
  validate({ params: applicationIdParamSchema }),
  applicationController.downloadMyApplicationAcknowledgement
);

router.get(
  '/me/:id',
  authorize(ROLES.YOUTH),
  validate({ params: applicationIdParamSchema }),
  applicationController.getMyApplicationById
);

router.patch(
  '/me/:id/withdraw',
  authorize(ROLES.YOUTH),
  validate({ params: applicationIdParamSchema, body: withdrawBodySchema }),
  applicationController.withdrawMyApplication
);

// Admin applicant tracking, bulk status updates & CSV export (ITDA-scoped)
router.get(
  '/opportunities/:opportunityId',
  authorize(...ADMIN_ROLES),
  enforceItdaScope,
  validate({ params: opportunityParamSchema, query: listApplicantsQuerySchema }),
  applicationController.listOpportunityApplicants
);

router.get(
  '/opportunities/:opportunityId/export',
  authorize(...ADMIN_ROLES),
  enforceItdaScope,
  validate({ params: opportunityParamSchema, query: listApplicantsQuerySchema }),
  applicationController.exportOpportunityApplicantsReport
);

router.patch(
  '/opportunities/:opportunityId/bulk-status',
  authorize(...ADMIN_ROLES),
  enforceItdaScope,
  validate({ params: opportunityParamSchema, body: bulkUpdateStatusBodySchema }),
  applicationController.bulkUpdateApplicationStatus
);

router.patch(
  '/:id/status',
  authorize(...ADMIN_ROLES),
  enforceItdaScope,
  validate({ params: applicationIdParamSchema, body: updateApplicationStatusBodySchema }),
  applicationController.updateApplicationStatus
);

export default router;
