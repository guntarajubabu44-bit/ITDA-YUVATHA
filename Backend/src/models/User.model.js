import mongoose from 'mongoose';
import { EDUCATION_QUALIFICATIONS } from '../constants/opportunity.js';
import { ALL_ROLES, ROLES } from '../constants/roles.js';
import { calculateAgeFromDob } from '../utils/age.js';

const stripSensitiveFields = (_doc, ret) => {
  delete ret.passwordHash;
  delete ret.aadhaar;
  return ret;
};

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    dob: { type: Date },
    gender: { type: String, enum: ['male', 'female', 'other'] },
    mobile: { type: String, trim: true, unique: true, sparse: true },
    email: { type: String, trim: true, lowercase: true, unique: true, sparse: true },
    passwordHash: { type: String, select: false },
    casteCertificate: {
      number: { type: String, trim: true, default: '' },
      verified: { type: Boolean, default: false },
    },
    aadhaar: { type: String, select: false },
    designation: { type: String, trim: true, default: '' },
    isOfficer: { type: Boolean, default: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    itda: { type: mongoose.Schema.Types.ObjectId, ref: 'Itda', default: null },
    district: { type: mongoose.Schema.Types.ObjectId, ref: 'District', default: null },
    mandal: { type: mongoose.Schema.Types.ObjectId, ref: 'Mandal', default: null },
    village: { type: mongoose.Schema.Types.ObjectId, ref: 'Village', default: null },
    educationQualification: {
      type: String,
      enum: EDUCATION_QUALIFICATIONS,
    },
    interestedTrainings: [{ type: String, trim: true }],
    interestedJobs: [{ type: String, trim: true }],
    interestedExams: [{ type: String, trim: true }],
    skills: [{ type: String, trim: true }],
    experience: {
      years: { type: Number, min: 0, max: 30, default: 0 },
      description: { type: String, trim: true, default: '' },
    },
    deviceTokens: [{ type: String, trim: true }],
    savedOpportunities: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Opportunity' }],
    notificationPreferences: {
      web: { type: Boolean, default: true },
      sms: { type: Boolean, default: false },
      whatsapp: { type: Boolean, default: false },
      email: { type: Boolean, default: false },
      push: { type: Boolean, default: false },
    },
    notificationConsent: {
      noticeVersion: { type: String, trim: true, default: '' },
      smsGrantedAt: { type: Date, default: null },
      whatsappGrantedAt: { type: Date, default: null },
      emailGrantedAt: { type: Date, default: null },
      pushGrantedAt: { type: Date, default: null },
    },
    notificationQuietHours: {
      enabled: { type: Boolean, default: true },
      startHour: { type: Number, min: 0, max: 23, default: 21 },
      endHour: { type: Number, min: 0, max: 23, default: 8 },
      timezone: { type: String, default: 'Asia/Kolkata' },
    },
    notificationDigest: { type: String, enum: ['immediate', 'daily'], default: 'immediate' },
    reminderPreferences: {
      threeDay: { type: Boolean, default: true },
      oneDay: { type: Boolean, default: true },
    },
    language: { type: String, enum: ['te', 'en'], default: 'en' },
    role: { type: String, enum: ALL_ROLES, default: ROLES.YOUTH },
    isActive: { type: Boolean, default: true },
    isVerified: { type: Boolean, default: false },
    lastLoginAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: { virtuals: true, transform: stripSensitiveFields },
    toObject: { virtuals: true, transform: stripSensitiveFields },
  }
);

userSchema.virtual('age').get(function () {
  return calculateAgeFromDob(this.dob);
});

userSchema.index({ itda: 1, role: 1, isActive: 1 });
userSchema.index({ role: 1, isActive: 1, itda: 1, dob: 1, educationQualification: 1, gender: 1 });
userSchema.index({ role: 1, isActive: 1, dob: 1, educationQualification: 1, gender: 1 });
userSchema.index({ interestedTrainings: 1 });
userSchema.index({ interestedJobs: 1 });
userSchema.index({ interestedExams: 1 });
userSchema.index({ skills: 1 });

export const User = mongoose.models.User || mongoose.model('User', userSchema);
