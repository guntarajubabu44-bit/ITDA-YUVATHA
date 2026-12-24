import { z } from 'zod';
import { EDUCATION_QUALIFICATIONS, ELIGIBILITY_GENDERS } from '../constants/opportunity.js';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId');

export const previewEligibilityBodySchema = z.object({
  itda: z.union([z.literal('all'), objectIdSchema]).optional(),
  eligibility: z
    .object({
      minAge: z.coerce.number().int().min(18).max(30).optional().default(18),
      maxAge: z.coerce.number().int().min(18).max(30).optional().default(30),
      qualifications: z.array(z.enum(EDUCATION_QUALIFICATIONS)).optional().default([]),
      gender: z.enum(ELIGIBILITY_GENDERS).optional().default('all'),
      interests: z.array(z.string().trim().min(1)).optional().default([]),
    })
    .refine((data) => data.minAge <= data.maxAge, {
      message: 'eligibility.minAge cannot be greater than eligibility.maxAge',
      path: ['minAge'],
    })
    .optional()
    .default({}),
});
