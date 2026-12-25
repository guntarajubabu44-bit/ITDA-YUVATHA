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
  state: z.string().trim().min(2).max(80).optional().default('Andhra Pradesh'),
  officeAddress: z.string().trim().max(500).optional().default(''),
  pinCode: z
    .string()
    .trim()
    .regex(/^$|^\d{6}$/, 'PIN code must contain 6 digits')
    .optional()
    .default(''),
  officialPhone: z.string().trim().max(30).optional().default(''),
  officialEmail: z
    .union([z.literal(''), z.string().trim().email().max(254)])
    .optional()
    .default(''),
  projectOfficerName: z.string().trim().max(160).optional().default(''),
  projectOfficerDesignation: z.string().trim().max(120).optional().default(''),
  establishmentYear: z.coerce.number().int().min(1800).max(new Date().getFullYear()).optional(),
  numberOfDistricts: z.coerce.number().min(0).optional(),
  numberOfMandals: z.coerce.number().min(0).optional(),
  numberOfGramPanchayats: z.coerce.number().min(0).optional(),
  numberOfVillages: z.coerce.number().min(0).optional(),
  tribalPopulation: z.coerce.number().min(0).optional(),
  totalPopulation: z.coerce.number().min(0).optional(),
  area: z.coerce.number().min(0).optional(),
  scheduledAreaStatus: z.enum(['yes', 'no', 'unknown']).optional(),
  verificationStatus: z.enum(['pending', 'verified', 'rejected']).optional(),
  sourceName: z.string().trim().max(200).optional(),
  sourceUrl: z.union([z.literal(''), z.string().url().max(2048)]).optional(),
  sourceDocument: z.string().trim().max(500).optional(),
  sourceDate: z.coerce.date().optional(),
  lastVerifiedAt: z.coerce.date().optional(),
  verifiedBy: objectIdSchema.optional(),
  verificationNotes: z.string().trim().max(2000).optional(),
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
  q: z.string().trim().max(100).optional(),
  verificationStatus: z.enum(['pending', 'verified', 'rejected']).optional(),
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
