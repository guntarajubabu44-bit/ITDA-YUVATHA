import { Router } from 'express';
import adminRoutes from './admin.routes.js';
import analyticsRoutes from './analytics.routes.js';
import applicationRoutes from './application.routes.js';
import districtRoutes from './district.routes.js';
import docsRoutes from './docs.routes.js';
import healthRoutes from './health.routes.js';
import itdaRoutes from './itda.routes.js';
import mandalRoutes from './mandal.routes.js';
import notificationRoutes from './notification.routes.js';
import opportunityRoutes from './opportunity.routes.js';
import supportRoutes from './support.routes.js';
import villageRoutes from './village.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/districts', districtRoutes);
router.use('/itdas', itdaRoutes);
router.use('/mandals', mandalRoutes);
router.use('/villages', villageRoutes);
router.use('/opportunities', opportunityRoutes);
router.use('/notifications', notificationRoutes);
router.use('/applications', applicationRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/admin', adminRoutes);
router.use('/support', supportRoutes);
router.use('/', docsRoutes);

export default router;
