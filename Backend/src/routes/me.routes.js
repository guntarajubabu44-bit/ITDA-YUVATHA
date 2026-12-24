import { Router } from 'express';
import * as myPathController from '../controllers/myPath.controller.js';
import { ROLES } from '../constants/roles.js';
import * as opportunityController from '../controllers/opportunity.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import { cacheControl } from '../middlewares/cacheControl.js';
import { validate } from '../middlewares/validate.js';
import { listOpportunityQuerySchema } from '../validators/opportunity.validator.js';
import { z } from 'zod';

const cvShareBody = z.object({ expiresInDays: z.number().int().min(1).max(30).optional().default(7) });
const reminderPreferencesBody = z.object({ threeDay: z.boolean().optional(), oneDay: z.boolean().optional() }).refine((data) => Object.keys(data).length > 0);
const digiLockerBody = z.object({ consent: z.literal(true), documentTypes: z.array(z.enum(['identity', 'education', 'caste'])).max(3).default([]) });

const router = Router();

router.get('/saved', authenticate, authorize(ROLES.YOUTH), myPathController.getSaved);
router.post('/saved', authenticate, authorize(ROLES.YOUTH), myPathController.addSaved);
router.delete('/saved/:id', authenticate, authorize(ROLES.YOUTH), myPathController.removeSaved);
router.patch('/reminder-preferences', authenticate, authorize(ROLES.YOUTH), validate({ body: reminderPreferencesBody }), myPathController.updateReminderPreferences);
router.get('/reminder-preferences', authenticate, authorize(ROLES.YOUTH), myPathController.getReminderPreferences);
router.get('/integrations/digilocker', authenticate, authorize(ROLES.YOUTH), myPathController.getDigiLockerStatus);
router.post('/integrations/digilocker/import', authenticate, authorize(ROLES.YOUTH), validate({ body: digiLockerBody }), myPathController.startDigiLockerImport);
router.get('/cv', authenticate, authorize(ROLES.YOUTH), myPathController.getCv);
router.get('/cv.pdf', authenticate, authorize(ROLES.YOUTH), myPathController.downloadCv);
router.post('/cv/share', authenticate, authorize(ROLES.YOUTH), validate({ body: cvShareBody }), myPathController.createCvShare);
router.get('/cv/shares', authenticate, authorize(ROLES.YOUTH), myPathController.listCvShares);
router.delete('/cv/share/:publicId', authenticate, authorize(ROLES.YOUTH), myPathController.revokeCvShare);

router.get(
  '/feed',
  authenticate,
  authorize(ROLES.YOUTH),
  cacheControl({ publicCache: false }),
  validate({ query: listOpportunityQuerySchema }),
  opportunityController.listPersonalizedFeed
);

export default router;
