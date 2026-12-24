import { Router } from 'express';
import { ADMIN_ROLES } from '../constants/roles.js';
import * as supportController from '../controllers/support.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import { cacheControl } from '../middlewares/cacheControl.js';
import { enforceItdaScope } from '../middlewares/itdaScope.middleware.js';
import { validate } from '../middlewares/validate.js';
import {
  createTicketSchema,
  callbackRequestSchema,
  listTicketsQuerySchema,
  publicContactSchema,
  ticketIdParamSchema,
  ticketResponseSchema,
  updateTicketStatusSchema,
} from '../validators/support.validator.js';

const router = Router();

router.post(
  '/contact',
  validate({ body: publicContactSchema }),
  supportController.createPublicContact
);

router.use(authenticate, cacheControl({ publicCache: false }));

// Youth support ticket endpoints
router.post('/tickets', validate({ body: createTicketSchema }), supportController.createTicket);
router.post('/callbacks', validate({ body: callbackRequestSchema }), supportController.createCallbackRequest);
router.get(
  '/tickets/me',
  validate({ query: listTicketsQuerySchema }),
  supportController.listMyTickets
);
router.get(
  '/tickets/me/:id',
  validate({ params: ticketIdParamSchema }),
  supportController.getMyTicketById
);
router.post(
  '/tickets/me/:id/responses',
  validate({ params: ticketIdParamSchema, body: ticketResponseSchema }),
  supportController.replyMyTicket
);

// Admin support ticket endpoints (ITDA-scoped)
router.get(
  '/tickets/admin',
  authorize(...ADMIN_ROLES),
  enforceItdaScope,
  validate({ query: listTicketsQuerySchema }),
  supportController.listAdminTickets
);
router.get(
  '/tickets/admin/:id',
  authorize(...ADMIN_ROLES),
  enforceItdaScope,
  validate({ params: ticketIdParamSchema }),
  supportController.getAdminTicketById
);
router.post(
  '/tickets/admin/:id/respond',
  authorize(...ADMIN_ROLES),
  enforceItdaScope,
  validate({ params: ticketIdParamSchema, body: ticketResponseSchema }),
  supportController.respondToTicket
);
router.patch(
  '/tickets/admin/:id/status',
  authorize(...ADMIN_ROLES),
  enforceItdaScope,
  validate({ params: ticketIdParamSchema, body: updateTicketStatusSchema }),
  supportController.updateTicketStatus
);

export default router;
