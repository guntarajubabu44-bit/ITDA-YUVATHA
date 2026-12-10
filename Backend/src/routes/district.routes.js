import { Router } from 'express';
import { STATE_LEVEL_ROLES } from '../constants/roles.js';
import * as locationController from '../controllers/location.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import { cacheControl } from '../middlewares/cacheControl.js';
import { validate } from '../middlewares/validate.js';
import {
  createDistrictSchema,
  idParamSchema,
  listDistrictQuerySchema,
  listItdaQuerySchema,
  updateDistrictSchema,
} from '../validators/location.validator.js';

const router = Router();

// Public read endpoints for registration dropdowns
const publicDropdownCache = cacheControl({ publicCache: true, maxAgeSeconds: 300 });
router.get(
  '/',
  publicDropdownCache,
  validate({ query: listDistrictQuerySchema }),
  locationController.listDistricts
);
router.get(
  '/:id',
  publicDropdownCache,
  validate({ params: idParamSchema }),
  locationController.getDistrictById
);
router.get(
  '/:id/itdas',
  publicDropdownCache,
  validate({ params: idParamSchema, query: listItdaQuerySchema }),
  locationController.listItdasByDistrict
);

// Protected write endpoints (super_admin / state_admin only)
router.use(authenticate, authorize(...STATE_LEVEL_ROLES));

router.post('/', validate({ body: createDistrictSchema }), locationController.createDistrict);
router.put(
  '/:id',
  validate({ params: idParamSchema, body: updateDistrictSchema }),
  locationController.updateDistrict
);
router.patch(
  '/:id',
  validate({ params: idParamSchema, body: updateDistrictSchema }),
  locationController.updateDistrict
);
router.delete('/:id', validate({ params: idParamSchema }), locationController.deleteDistrict);

export default router;
