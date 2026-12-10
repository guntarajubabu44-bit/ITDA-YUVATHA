import { z } from 'zod';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId');

export const analyticsQuerySchema = z.object({
  itda: objectIdSchema.optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  refresh: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

export const exportReportQuerySchema = analyticsQuerySchema.extend({
  format: z.enum(['csv', 'xlsx', 'excel', 'pdf']).optional().default('csv'),
  type: z.enum(['overview', 'placement', 'demographics', 'funnel']).optional().default('overview'),
});
