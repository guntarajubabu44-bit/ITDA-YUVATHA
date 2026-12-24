import { z } from 'zod';
import {
  ADMIN_UPDATABLE_APPLICATION_STATUSES,
  APPLICATION_STATUS_LIST,
} from '../constants/application.js';
import { EDUCATION_QUALIFICATIONS } from '../constants/opportunity.js';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId');

export const applicationIdParamSchema = z.object({
  id: objectIdSchema,
});

export const opportunityParamSchema = z.object({
  opportunityId: objectIdSchema,
});

export const applyBodySchema = z
  .object({
    remarks: z.string().trim().max(500).optional().default(''),
  })
  .optional()
  .default({});

export const withdrawBodySchema = z
  .object({
    remarks: z.string().trim().max(500).optional().default(''),
  })
  .optional()
  .default({});

export const listMyApplicationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  status: z.enum(APPLICATION_STATUS_LIST).optional(),
  sort: z.string().trim().optional(),
  sortBy: z.string().trim().optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});

export const listApplicantsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  status: z.enum(APPLICATION_STATUS_LIST).optional(),
  itda: objectIdSchema.optional(),
  qualification: z.enum(EDUCATION_QUALIFICATIONS).optional(),
  gender: z.enum(['male', 'female', 'other']).optional(),
  search: z.string().trim().max(100).optional(),
  sort: z.string().trim().optional(),
  sortBy: z.string().trim().optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});

export const updateApplicationStatusBodySchema = z.object({
  status: z.enum(ADMIN_UPDATABLE_APPLICATION_STATUSES),
  remarks: z.string().trim().max(500).optional().default(''),
});

export const bulkUpdateStatusBodySchema = z.object({
  applicationIds: z.array(objectIdSchema).min(1).max(200),
  status: z.enum(ADMIN_UPDATABLE_APPLICATION_STATUSES),
  remarks: z.string().trim().max(500).optional().default(''),
});
