import { Router } from 'express';
import { ADMIN_ROLES, STATE_LEVEL_ROLES } from '../constants/roles.js';
import * as adminController from '../controllers/admin.controller.js';
import { auditAction } from '../middlewares/audit.middleware.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import { cacheControl } from '../middlewares/cacheControl.js';
import { enforceItdaScope } from '../middlewares/itdaScope.middleware.js';
import { validate } from '../middlewares/validate.js';
import {
  adminIdParamSchema,
  createStaffSchema,
  exportYouthQuerySchema,
  listAuditLogsQuerySchema,
  listStaffQuerySchema,
  listYouthQuerySchema,
  updateStaffSchema,
  updateStaffStatusSchema,
} from '../validators/admin.validator.js';

const router = Router();

router.use(authenticate, cacheControl({ publicCache: false }));

// ITDA Admins & Officers management (state_admin / super_admin only)
router.post(
  '/staff',
  authorize(...STATE_LEVEL_ROLES),
  auditAction('admin.staff.create', { resourceType: 'User' }),
  validate({ body: createStaffSchema }),
  adminController.createAdminStaff
);
router.get(
  '/staff',
  authorize(...STATE_LEVEL_ROLES),
  validate({ query: listStaffQuerySchema }),
  adminController.listAdminStaff
);
router.get(
  '/staff/:id',
  authorize(...STATE_LEVEL_ROLES),
  validate({ params: adminIdParamSchema }),
  adminController.getAdminStaffById
);
router.patch(
  '/staff/:id',
  authorize(...STATE_LEVEL_ROLES),
  auditAction('admin.staff.update', { resourceType: 'User' }),
  validate({ params: adminIdParamSchema, body: updateStaffSchema }),
  adminController.updateAdminStaff
);
router.patch(
  '/staff/:id/status',
  authorize(...STATE_LEVEL_ROLES),
  auditAction('admin.staff.status', { resourceType: 'User' }),
  validate({ params: adminIdParamSchema, body: updateStaffStatusSchema }),
  adminController.setAdminStaffStatus
);

// Youth management & export (ITDA-scoped automatically via enforceItdaScope)
router.get(
  '/youth',
  authorize(...ADMIN_ROLES),
  enforceItdaScope,
  auditAction('admin.youth.list', { resourceType: 'User' }),
  validate({ query: listYouthQuerySchema }),
  adminController.listYouth
);
router.get(
  '/youth/counts-by-itda',
  authorize(...ADMIN_ROLES),
  enforceItdaScope,
  adminController.getRegisteredCountPerItda
);
router.get(
  '/youth/export',
  authorize(...ADMIN_ROLES),
  enforceItdaScope,
  auditAction('admin.youth.export', { resourceType: 'User' }),
  validate({ query: exportYouthQuerySchema }),
  adminController.exportYouthReport
);
router.get(
  '/youth/:id',
  authorize(...ADMIN_ROLES),
  enforceItdaScope,
  auditAction('admin.youth.view', { resourceType: 'User' }),
  validate({ params: adminIdParamSchema }),
  adminController.getYouthById
);

// Audit logs (ITDA-scoped for itda_admin; state-wide for state_admin/super_admin)
router.get(
  '/audit-logs',
  authorize(...ADMIN_ROLES),
  enforceItdaScope,
  validate({ query: listAuditLogsQuerySchema }),
  adminController.listAuditLogs
);

export default router;
