import { z } from 'zod';
import { EDUCATION_QUALIFICATIONS } from '../constants/opportunity.js';
import { ROLES } from '../constants/roles.js';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId');

const booleanQuerySchema = z
  .enum(['true', 'false'])
  .transform((v) => v === 'true')
  .optional();

export const adminIdParamSchema = z.object({
  id: objectIdSchema,
});

export const createStaffSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120),
    mobile: z
      .string()
      .trim()
      .regex(/^[6-9]\d{9}$/, 'Valid 10-digit Indian mobile number is required'),
    email: z.string().trim().email().optional(),
    password: z.string().min(8, 'Password must be at least 8 characters').max(100),
    role: z.enum([ROLES.ITDA_ADMIN, ROLES.STATE_ADMIN]).default(ROLES.ITDA_ADMIN),
    isOfficer: z.boolean().optional().default(false),
    designation: z.string().trim().max(120).optional().default(''),
    itda: objectIdSchema.nullable().optional(),
    isActive: z.boolean().optional().default(true),
  })
  .superRefine((data, ctx) => {
    if (data.role === ROLES.ITDA_ADMIN && !data.itda) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['itda'],
        message: 'Each ITDA admin or officer must be bound to one itdaId',
      });
    }
  });

export const updateStaffSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120).optional(),
    designation: z.string().trim().max(120).optional(),
    isOfficer: z.boolean().optional(),
    itda: objectIdSchema.optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const updateStaffStatusSchema = z.object({
  isActive: z.boolean(),
});

export const listStaffQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  itda: objectIdSchema.optional(),
  role: z.enum([ROLES.ITDA_ADMIN, ROLES.STATE_ADMIN]).optional(),
  isOfficer: booleanQuerySchema,
  isActive: booleanQuerySchema,
  search: z.string().trim().max(100).optional(),
  sort: z.string().trim().optional(),
  sortBy: z.string().trim().optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});

export const listYouthQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  itda: objectIdSchema.optional(),
  mandal: objectIdSchema.optional(),
  age: z.coerce.number().int().min(18).max(30).optional(),
  minAge: z.coerce.number().int().min(18).max(30).optional(),
  maxAge: z.coerce.number().int().min(18).max(30).optional(),
  qualification: z.enum(EDUCATION_QUALIFICATIONS).optional(),
  gender: z.enum(['male', 'female', 'other']).optional(),
  isActive: booleanQuerySchema,
  isVerified: booleanQuerySchema,
  search: z.string().trim().max(100).optional(),
  sort: z.string().trim().optional(),
  sortBy: z.string().trim().optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});

export const exportYouthQuerySchema = listYouthQuerySchema.extend({
  format: z.enum(['csv', 'xlsx', 'excel']).optional().default('csv'),
});

export const listAuditLogsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  action: z.string().trim().max(100).optional(),
  actor: objectIdSchema.optional(),
  actorItda: objectIdSchema.optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  sort: z.string().trim().optional(),
  sortBy: z.string().trim().optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});
