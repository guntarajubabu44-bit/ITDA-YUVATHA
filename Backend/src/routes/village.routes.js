import { Router } from 'express';
import { STATE_LEVEL_ROLES } from '../constants/roles.js';
import * as locationController from '../controllers/location.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import { cacheControl } from '../middlewares/cacheControl.js';
import { validate } from '../middlewares/validate.js';
import {
  createVillageSchema,
  idParamSchema,
  listVillageQuerySchema,
  updateVillageSchema,
} from '../validators/location.validator.js';

const router = Router();

// Public read endpoints
const publicDropdownCache = cacheControl({ publicCache: true, maxAgeSeconds: 300 });
router.get(
  '/',
  publicDropdownCache,
  validate({ query: listVillageQuerySchema }),
  locationController.listVillages
);
router.get(
  '/:id',
  publicDropdownCache,
  validate({ params: idParamSchema }),
  locationController.getVillageById
);

// Protected write endpoints (super_admin / state_admin only)
router.use(authenticate, authorize(...STATE_LEVEL_ROLES));

router.post('/', validate({ body: createVillageSchema }), locationController.createVillage);
router.put(
  '/:id',
  validate({ params: idParamSchema, body: updateVillageSchema }),
  locationController.updateVillage
);
router.patch(
  '/:id',
  validate({ params: idParamSchema, body: updateVillageSchema }),
  locationController.updateVillage
);
router.delete('/:id', validate({ params: idParamSchema }), locationController.deleteVillage);

export default router;
