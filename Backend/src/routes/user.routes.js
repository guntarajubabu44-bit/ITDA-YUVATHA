import { Router } from 'express';
import * as authController from '../controllers/auth.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { cacheControl } from '../middlewares/cacheControl.js';
import { validate } from '../middlewares/validate.js';
import {
  updateNotificationPrefsSchema,
  updateProfileSchema,
} from '../validators/auth.validator.js';
import { deviceTokenBodySchema } from '../validators/notification.validator.js';

const router = Router();

router.use(authenticate, cacheControl({ publicCache: false }));

// Authenticated user profile endpoints (/api/v1/users/me)
router.get('/me', authController.getMyProfile);
router.put('/me', validate({ body: updateProfileSchema }), authController.updateMyProfile);
router.patch('/me', validate({ body: updateProfileSchema }), authController.updateMyProfile);
router.patch(
  '/me/notification-preferences',
  validate({ body: updateNotificationPrefsSchema }),
  authController.updateNotificationPreferences
);
router.post(
  '/me/device-tokens',
  validate({ body: deviceTokenBodySchema }),
  authController.registerMyDeviceToken
);
router.delete(
  '/me/device-tokens',
  validate({ body: deviceTokenBodySchema }),
  authController.removeMyDeviceToken
);

export default router;
