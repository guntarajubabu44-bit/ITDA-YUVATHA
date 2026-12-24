import { z } from 'zod';
import { EXTERNAL_CHANNELS, NOTIFICATION_KINDS } from '../constants/notification.js';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId');

export const notificationIdParamSchema = z.object({
  id: objectIdSchema,
});

export const listNotificationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  isRead: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  kind: z.enum(NOTIFICATION_KINDS).optional(),
  sort: z.string().trim().optional(),
  sortBy: z.string().trim().optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});

export const resendFailedBodySchema = z
  .object({
    channel: z.enum(EXTERNAL_CHANNELS).optional(),
  })
  .optional()
  .default({});

export const deviceTokenBodySchema = z.object({
  token: z.string().trim().min(10, 'Valid FCM device token is required').max(512),
});
