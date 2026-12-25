import { z } from 'zod';
import { EDUCATION_QUALIFICATIONS } from '../constants/opportunity.js';
import { OTP_PURPOSES } from '../models/Otp.model.js';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId');

const mobileSchema = z
  .string()
  .trim()
  .regex(/^[6-9]\d{9}$/, 'Valid 10-digit Indian mobile number is required');

const aadhaarSchema = z
  .string()
  .trim()
  .regex(/^\d{12}$/, 'Aadhaar must be a 12-digit number');

const casteCertSchema = z.object({
  number: z.string().trim().min(3).max(60),
});

const experienceSchema = z.union([
  z
    .string()
    .trim()
    .max(500)
    .transform((description) => ({ years: 0, description })),
  z.object({
    years: z.coerce.number().min(0).max(30).default(0),
    description: z.string().trim().max(500).optional().default(''),
  }),
]);

const notificationPrefsSchema = z.object({
  web: z.boolean().optional(),
  sms: z.boolean().optional(),
  whatsapp: z.boolean().optional(),
  email: z.boolean().optional(),
  push: z.boolean().optional(),
});

export const registerYouthSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  dob: z.coerce.date(),
  gender: z.enum(['male', 'female', 'other']).optional(),
  mobile: mobileSchema,
  email: z.string().trim().email().optional(),
  password: z.string().min(8).max(100).optional(),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'OTP must be 6 digits'),
  casteCertificate: casteCertSchema.optional(),
  stCertificate: casteCertSchema.optional(),
  itda: objectIdSchema,
  district: objectIdSchema.optional(),
  mandal: objectIdSchema.optional(),
  village: objectIdSchema.optional(),
  educationQualification: z.enum(EDUCATION_QUALIFICATIONS),
  interestedTrainings: z.array(z.string().trim().min(1)).optional().default([]),
  interestedJobs: z.array(z.string().trim().min(1)).optional().default([]),
  interestedExams: z.array(z.string().trim().min(1)).optional().default([]),
  skills: z.array(z.string().trim().min(1)).optional().default([]),
  experience: experienceSchema.optional(),
  notificationPreferences: notificationPrefsSchema.optional(),
  language: z.enum(['te', 'en']).optional().default('en'),
});

export const sendOtpSchema = z.object({
  mobile: mobileSchema,
  purpose: z.enum(OTP_PURPOSES).optional().default('login'),
});

export const verifyOtpSchema = z.object({
  mobile: mobileSchema,
  purpose: z.enum(OTP_PURPOSES).optional().default('login'),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'OTP must be 6 digits'),
});

export const loginPasswordSchema = z
  .object({
    identifier: z.string().trim().min(3).optional(),
    mobile: mobileSchema.optional(),
    email: z.string().trim().email().optional(),
    password: z.string().min(1),
  })
  .refine((data) => Boolean(data.identifier || data.mobile || data.email), {
    message: 'Mobile, email, or identifier is required',
  });

export const loginOtpSchema = z.object({
  mobile: mobileSchema,
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'OTP must be 6 digits'),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().trim().min(10),
});

export const logoutSchema = z
  .object({
    refreshToken: z.string().trim().optional(),
    allSessions: z.boolean().optional().default(false),
  })
  .optional()
  .default({});

export const forgotPasswordSchema = z.object({
  mobile: mobileSchema,
});

export const resetPasswordSchema = z.object({
  mobile: mobileSchema,
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'OTP must be 6 digits'),
  newPassword: z.string().min(8).max(100),
});

export const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120).optional(),
    dob: z.coerce.date().optional(),
    gender: z.enum(['male', 'female', 'other']).optional(),
    email: z.string().trim().email().optional(),
    casteCertificate: casteCertSchema.optional(),
    aadhaar: aadhaarSchema.nullable().optional(),
    itda: objectIdSchema.optional(),
    district: objectIdSchema.optional(),
    mandal: objectIdSchema.nullable().optional(),
    village: objectIdSchema.nullable().optional(),
    educationQualification: z.enum(EDUCATION_QUALIFICATIONS).optional(),
    interestedTrainings: z.array(z.string().trim().min(1)).optional(),
    interestedJobs: z.array(z.string().trim().min(1)).optional(),
    interestedExams: z.array(z.string().trim().min(1)).optional(),
    skills: z.array(z.string().trim().min(1)).optional(),
    experience: experienceSchema.optional(),
    language: z.enum(['te', 'en']).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const updateNotificationPrefsSchema = notificationPrefsSchema.extend({
  quietHours: z.object({
    enabled: z.boolean().optional(),
    startHour: z.number().int().min(0).max(23).optional(),
    endHour: z.number().int().min(0).max(23).optional(),
    timezone: z.string().trim().min(1).max(64).optional(),
  }).optional(),
  digest: z.enum(['immediate', 'daily']).optional(),
}).refine(
  (data) => Object.keys(data).length > 0,
  { message: 'At least one notification preference must be provided' }
);
