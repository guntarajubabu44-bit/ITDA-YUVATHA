import { z } from 'zod';
import {
  EDUCATION_QUALIFICATIONS,
  ELIGIBILITY_GENDERS,
  OPPORTUNITY_CATEGORIES,
  OPPORTUNITY_STATUS_LIST,
  OPPORTUNITY_TYPES,
} from '../constants/opportunity.js';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId');

const localizedTextInputSchema = z.union([
  z
    .string()
    .trim()
    .min(2)
    .transform((val) => ({ en: val, te: '' })),
  z.object({
    en: z.string().trim().min(2).max(5000),
    te: z.string().trim().max(5000).optional().default(''),
  }),
]);

const itdaInputSchema = z.union([z.literal('all'), objectIdSchema]);

const locationInputSchema = z
  .union([
    z
      .string()
      .trim()
      .transform((venue) => ({
        venue,
        address: '',
        district: null,
        mandal: null,
        isOnline: false,
      })),
    z.object({
      venue: z.string().trim().max(200).optional().default(''),
      address: z.string().trim().max(400).optional().default(''),
      district: objectIdSchema.nullable().optional().default(null),
      mandal: objectIdSchema.nullable().optional().default(null),
      isOnline: z.boolean().optional().default(false),
    }),
  ])
  .optional()
  .default({ venue: '', address: '', district: null, mandal: null, isOnline: false });

const eligibilitySchema = z
  .object({
    minAge: z.coerce.number().int().min(18).max(30).default(18),
    maxAge: z.coerce.number().int().min(18).max(30).default(30),
    qualifications: z.array(z.enum(EDUCATION_QUALIFICATIONS)).optional().default([]),
    gender: z.enum(ELIGIBILITY_GENDERS).optional().default('all'),
    interests: z.array(z.string().trim().min(1)).optional().default([]),
  })
  .refine((data) => data.minAge <= data.maxAge, {
    message: 'eligibility.minAge cannot be greater than eligibility.maxAge',
    path: ['minAge'],
  });

export const opportunityIdParamSchema = z.object({
  id: objectIdSchema,
});

export const eligibilityCountQuerySchema = z.object({
  itda: objectIdSchema,
  age: z.coerce.number().int().min(18).max(30),
  qualification: z.enum(EDUCATION_QUALIFICATIONS),
});

export const reportOpportunityBodySchema = z.object({
  reason: z.enum(['scam', 'incorrect_notice', 'misleading', 'other']),
  details: z.string().trim().min(10).max(2000),
});

export const attachmentParamSchema = z.object({
  id: objectIdSchema,
  attachmentId: objectIdSchema,
});

export const createOpportunitySchema = z
  .object({
    type: z.enum(OPPORTUNITY_TYPES),
    title: localizedTextInputSchema,
    description: localizedTextInputSchema,
    category: z.enum(OPPORTUNITY_CATEGORIES),
    itda: itdaInputSchema.optional(),
    location: locationInputSchema,
    eligibility: eligibilitySchema.optional().default({}),
    startDate: z.coerce.date().nullable().optional().default(null),
    lastDate: z.coerce.date(),
    applyLink: z
      .string()
      .trim()
      .url('applyLink must be a valid URL')
      .or(z.literal(''))
      .optional()
      .default(''),
    sourceDocument: z.object({ name: z.string().trim().max(200), url: z.string().trim().url().max(2048) }).optional(),
    status: z.enum(OPPORTUNITY_STATUS_LIST).optional().default('draft'),
  })
  .refine(
    (data) => {
      if (data.startDate && data.lastDate) {
        return data.startDate <= data.lastDate;
      }
      return true;
    },
    {
      message: 'startDate cannot be after lastDate',
      path: ['startDate'],
    }
  );

export const updateOpportunitySchema = z
  .object({
    type: z.enum(OPPORTUNITY_TYPES).optional(),
    title: localizedTextInputSchema.optional(),
    description: localizedTextInputSchema.optional(),
    category: z.enum(OPPORTUNITY_CATEGORIES).optional(),
    itda: itdaInputSchema.optional(),
    location: locationInputSchema.optional(),
    eligibility: eligibilitySchema.optional(),
    startDate: z.coerce.date().nullable().optional(),
    lastDate: z.coerce.date().optional(),
    applyLink: z.string().trim().url('applyLink must be a valid URL').or(z.literal('')).optional(),
    sourceDocument: z.object({ name: z.string().trim().max(200), url: z.string().trim().url().max(2048) }).optional(),
    status: z.enum(OPPORTUNITY_STATUS_LIST).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const updateOpportunityStatusSchema = z.object({
  status: z.enum(OPPORTUNITY_STATUS_LIST),
});

export const listOpportunityQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  search: z.string().trim().max(120).optional(),
  type: z.enum(OPPORTUNITY_TYPES).optional(),
  category: z.enum(OPPORTUNITY_CATEGORIES).optional(),
  itda: z.union([z.literal('all'), objectIdSchema]).optional(),
  status: z.enum([...OPPORTUNITY_STATUS_LIST, 'open', 'closing']).optional(),
  qualification: z.enum(EDUCATION_QUALIFICATIONS).optional(),
  gender: z.enum(ELIGIBILITY_GENDERS).optional(),
  age: z.coerce.number().int().min(18).max(30).optional(),
  mode: z.enum(['online', 'offline', 'hybrid']).optional(),
  lastDate: z.coerce.date().optional(),
  activeOnly: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  verifiedOnly: z.enum(['true', 'false']).transform((value) => value === 'true').optional(),
  sort: z.string().trim().optional(),
  sortBy: z.string().trim().optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});
