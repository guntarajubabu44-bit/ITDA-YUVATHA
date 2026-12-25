import { Router } from 'express';
import { ADMIN_ROLES } from '../constants/roles.js';
import * as notificationController from '../controllers/notification.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import { cacheControl } from '../middlewares/cacheControl.js';
import { enforceItdaScope } from '../middlewares/itdaScope.middleware.js';
import { validate } from '../middlewares/validate.js';
import {
  deviceTokenBodySchema,
  listNotificationsQuerySchema,
  notificationIdParamSchema,
  resendFailedBodySchema,
} from '../validators/notification.validator.js';

const router = Router();

// All notification routes require authentication and should not be cached publicly
router.use(authenticate, cacheControl({ publicCache: false }));

// Mobile FCM device token registration/removal
router.post(
  '/device-tokens',
  validate({ body: deviceTokenBodySchema }),
  notificationController.registerDeviceToken
);
router.delete(
  '/device-tokens',
  validate({ body: deviceTokenBodySchema }),
  notificationController.removeDeviceToken
);

// Youth in-app notification endpoints
router.get(
  '/',
  validate({ query: listNotificationsQuerySchema }),
  notificationController.listMyNotifications
);
router.get('/unread-count', notificationController.getUnreadCount);
router.patch('/read-all', notificationController.markAllAsRead);
router.patch(
  '/:id/read',
  validate({ params: notificationIdParamSchema }),
  notificationController.markAsRead
);
router.patch(
  '/:id/unread',
  validate({ params: notificationIdParamSchema }),
  notificationController.markAsUnread
);
router.delete(
  '/:id',
  validate({ params: notificationIdParamSchema }),
  notificationController.deleteMyNotification
);

// Admin delivery reports & resend failed (ITDA-scoped)
router.get(
  '/admin/opportunities/:id/report',
  authorize(...ADMIN_ROLES),
  enforceItdaScope,
  validate({ params: notificationIdParamSchema }),
  notificationController.getDeliveryReport
);

router.post(
  '/admin/opportunities/:id/resend-failed',
  authorize(...ADMIN_ROLES),
  enforceItdaScope,
  validate({ params: notificationIdParamSchema, body: resendFailedBodySchema }),
  notificationController.resendFailed
);

export default router;
