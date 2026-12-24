import { z } from 'zod';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId');

const optionalCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .min(2, 'Code must be at least 2 characters')
  .max(30, 'Code must be at most 30 characters')
  .optional();

const booleanQuerySchema = z
  .enum(['true', 'false'])
  .transform((val) => val === 'true')
  .optional();

const baseListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  search: z.string().trim().max(100).optional(),
  isActive: booleanQuerySchema,
  sort: z.string().trim().optional(),
  sortBy: z.string().trim().optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});

export const idParamSchema = z.object({
  id: objectIdSchema,
});

// District schemas
export const createDistrictSchema = z.object({
  name: z.string().trim().min(2).max(120),
  nameTe: z.string().trim().max(150).optional().default(''),
  code: optionalCodeSchema,
  state: z.string().trim().min(2).max(80).optional().default('Andhra Pradesh'),
  isActive: z.boolean().optional().default(true),
});

export const updateDistrictSchema = createDistrictSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const listDistrictQuerySchema = baseListQuerySchema;

// ITDA schemas
export const createItdaSchema = z.object({
  name: z.string().trim().min(2).max(120),
  nameTe: z.string().trim().max(150).optional().default(''),
  code: optionalCodeSchema,
  district: objectIdSchema,
  headquarters: z.string().trim().max(120).optional().default(''),
  isMappingEditable: z.boolean().optional().default(true),
  mappingNote: z.string().trim().max(300).optional(),
  isActive: z.boolean().optional().default(true),
});

export const updateItdaSchema = createItdaSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const listItdaQuerySchema = baseListQuerySchema.extend({
  district: objectIdSchema.optional(),
});

// Mandal schemas
export const createMandalSchema = z.object({
  name: z.string().trim().min(2).max(120),
  nameTe: z.string().trim().max(150).optional().default(''),
  code: optionalCodeSchema,
  itda: objectIdSchema,
  district: objectIdSchema.optional(),
  isEditable: z.boolean().optional().default(true),
  verifiedWithDepartment: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true),
});

export const updateMandalSchema = createMandalSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const listMandalQuerySchema = baseListQuerySchema.extend({
  itda: objectIdSchema.optional(),
  district: objectIdSchema.optional(),
  isEditable: booleanQuerySchema,
});

// Village schemas
export const createVillageSchema = z.object({
  name: z.string().trim().min(2).max(120),
  nameTe: z.string().trim().max(150).optional().default(''),
  code: optionalCodeSchema,
  mandal: objectIdSchema,
  itda: objectIdSchema.optional(),
  district: objectIdSchema.optional(),
  isEditable: z.boolean().optional().default(true),
  verifiedWithDepartment: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true),
});

export const updateVillageSchema = createVillageSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const listVillageQuerySchema = baseListQuerySchema.extend({
  mandal: objectIdSchema.optional(),
  itda: objectIdSchema.optional(),
  district: objectIdSchema.optional(),
  isEditable: booleanQuerySchema,
});
