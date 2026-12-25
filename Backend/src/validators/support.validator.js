import { z } from 'zod';
import { TICKET_CATEGORIES, TICKET_PRIORITIES, TICKET_STATUS_LIST } from '../constants/support.js';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId');

export const ticketIdParamSchema = z.object({
  id: objectIdSchema,
});

export const createTicketSchema = z.object({
  category: z.enum(TICKET_CATEGORIES).optional().default('other'),
  priority: z.enum(TICKET_PRIORITIES).optional().default('medium'),
  subject: z.string().trim().min(3).max(200),
  description: z.string().trim().min(5).max(3000),
});

export const callbackRequestSchema = z.object({
  preferredTimeWindow: z.enum(['morning', 'afternoon', 'evening']),
  message: z.string().trim().max(500).optional().default(''),
});

export const publicContactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  message: z.string().trim().min(10).max(3000),
});

export const ticketResponseSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  status: z.enum(TICKET_STATUS_LIST).optional(),
});

export const updateTicketStatusSchema = z.object({
  status: z.enum(TICKET_STATUS_LIST),
});

export const listTicketsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  status: z.enum(TICKET_STATUS_LIST).optional(),
  category: z.enum(TICKET_CATEGORIES).optional(),
  priority: z.enum(TICKET_PRIORITIES).optional(),
  itda: objectIdSchema.optional(),
  search: z.string().trim().max(100).optional(),
  sort: z.string().trim().optional(),
  sortBy: z.string().trim().optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});
