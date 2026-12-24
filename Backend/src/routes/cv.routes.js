import { Router } from 'express';
import * as myPathController from '../controllers/myPath.controller.js';
import { cacheControl } from '../middlewares/cacheControl.js';
import { validate } from '../middlewares/validate.js';
import { z } from 'zod';

const router = Router();
router.get('/:publicId', cacheControl({ publicCache: false }), validate({ params: z.object({ publicId: z.string().regex(/^[A-Za-z0-9_-]{32}$/) }) }), myPathController.getPublicCv);
export default router;
