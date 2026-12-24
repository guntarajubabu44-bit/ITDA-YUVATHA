import { Router } from 'express';
import { STATE_LEVEL_ROLES } from '../constants/roles.js';
import * as locationController from '../controllers/location.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import { cacheControl } from '../middlewares/cacheControl.js';
import { validate } from '../middlewares/validate.js';
import {
  createMandalSchema,
  idParamSchema,
  listMandalQuerySchema,
  listVillageQuerySchema,
  updateMandalSchema,
} from '../validators/location.validator.js';

const router = Router();

// Public read & cascading dropdown endpoints
const publicDropdownCache = cacheControl({ publicCache: true, maxAgeSeconds: 300 });
router.get(
  '/',
  publicDropdownCache,
  validate({ query: listMandalQuerySchema }),
  locationController.listMandals
);
router.get(
  '/:id',
  publicDropdownCache,
  validate({ params: idParamSchema }),
  locationController.getMandalById
);
router.get(
  '/:id/villages',
  publicDropdownCache,
  validate({ params: idParamSchema, query: listVillageQuerySchema }),
  locationController.listVillagesByMandal
);

// Protected write endpoints (super_admin / state_admin only)
router.use(authenticate, authorize(...STATE_LEVEL_ROLES));

router.post('/', validate({ body: createMandalSchema }), locationController.createMandal);
router.put(
  '/:id',
  validate({ params: idParamSchema, body: updateMandalSchema }),
  locationController.updateMandal
);
router.patch(
  '/:id',
  validate({ params: idParamSchema, body: updateMandalSchema }),
  locationController.updateMandal
);
router.delete('/:id', validate({ params: idParamSchema }), locationController.deleteMandal);

export default router;
