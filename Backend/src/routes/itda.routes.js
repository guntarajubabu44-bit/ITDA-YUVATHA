import { Router } from 'express';
import { STATE_LEVEL_ROLES } from '../constants/roles.js';
import * as locationController from '../controllers/location.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import { cacheControl } from '../middlewares/cacheControl.js';
import { validate } from '../middlewares/validate.js';
import {
  createItdaSchema,
  idParamSchema,
  listItdaQuerySchema,
  listMandalQuerySchema,
  updateItdaSchema,
} from '../validators/location.validator.js';

const router = Router();

// Public read & cascading dropdown endpoints
const publicDropdownCache = cacheControl({ publicCache: true, maxAgeSeconds: 300 });
router.get(
  '/',
  publicDropdownCache,
  validate({ query: listItdaQuerySchema }),
  locationController.listItdas
);
router.get(
  '/search',
  publicDropdownCache,
  validate({ query: listItdaQuerySchema }),
  locationController.searchItdas
);
router.get(
  '/:id',
  publicDropdownCache,
  validate({ params: idParamSchema }),
  locationController.getItdaById
);
router.get(
  '/:id/mandals',
  publicDropdownCache,
  validate({ params: idParamSchema, query: listMandalQuerySchema }),
  locationController.listMandalsByItda
);

// Protected write endpoints (super_admin / state_admin only)
router.use(authenticate, authorize(...STATE_LEVEL_ROLES));

router.post('/', validate({ body: createItdaSchema }), locationController.createItda);
router.put(
  '/:id',
  validate({ params: idParamSchema, body: updateItdaSchema }),
  locationController.updateItda
);
router.patch(
  '/:id',
  validate({ params: idParamSchema, body: updateItdaSchema }),
  locationController.updateItda
);
router.delete('/:id', validate({ params: idParamSchema }), locationController.deleteItda);

export default router;
