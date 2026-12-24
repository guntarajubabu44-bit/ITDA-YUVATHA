import { z } from 'zod'

export const applicationDecisionSchema = z
  .object({
    decision: z.enum(['approve', 'reject']),
    remark: z
      .string()
      .max(3000)
      .optional()
      .transform((value) => value?.trim() || ''),
  })
  .refine((value) => value.decision !== 'reject' || Boolean(value.remark), {
    message: 'A remark is required when rejecting an application.',
    path: ['remark'],
  })
