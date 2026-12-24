import { Router } from 'express';
import { ADMIN_ROLES } from '../constants/roles.js';
import * as analyticsController from '../controllers/analytics.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import { cacheControl } from '../middlewares/cacheControl.js';
import { enforceItdaScope } from '../middlewares/itdaScope.middleware.js';
import { validate } from '../middlewares/validate.js';
import {
  analyticsQuerySchema,
  exportReportQuerySchema,
} from '../validators/analytics.validator.js';

const router = Router();

router.use(
  authenticate,
  authorize(...ADMIN_ROLES),
  enforceItdaScope,
  cacheControl({ publicCache: false })
);

router.get(
  '/dashboard',
  validate({ query: analyticsQuerySchema }),
  analyticsController.getDashboardOverview
);
router.get(
  '/youth-demographics',
  validate({ query: analyticsQuerySchema }),
  analyticsController.getYouthDemographics
);
router.get(
  '/opportunities',
  validate({ query: analyticsQuerySchema }),
  analyticsController.getOpportunitiesSummary
);
router.get(
  '/applications-funnel',
  validate({ query: analyticsQuerySchema }),
  analyticsController.getApplicationsFunnel
);
router.get(
  '/notification-rates',
  validate({ query: analyticsQuerySchema }),
  analyticsController.getNotificationDeliveryAnalytics
);
router.get(
  '/placements',
  validate({ query: analyticsQuerySchema }),
  analyticsController.getPlacementStatistics
);
router.get(
  '/reports/export',
  validate({ query: exportReportQuerySchema }),
  analyticsController.downloadReport
);

export default router;
