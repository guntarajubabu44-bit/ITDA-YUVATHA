import mongoose from 'mongoose';
import {
  EDUCATION_QUALIFICATIONS,
  ELIGIBILITY_GENDERS,
  OPPORTUNITY_CATEGORIES,
  OPPORTUNITY_STATUS,
  OPPORTUNITY_STATUS_LIST,
  OPPORTUNITY_TYPES,
} from '../constants/opportunity.js';

const localizedTextSchema = new mongoose.Schema(
  {
    en: { type: String, required: true, trim: true },
    te: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const attachmentSchema = new mongoose.Schema(
  {
    filename: { type: String, required: true, trim: true },
    originalName: { type: String, required: true, trim: true },
    url: { type: String, required: true, trim: true },
    publicId: { type: String, trim: true, default: '' },
    mimeType: { type: String, default: 'application/pdf' },
    size: { type: Number, required: true },
    sha256: { type: String, match: /^[a-f0-9]{64}$/i, default: '' },
    provider: { type: String, enum: ['local', 'cloudinary', 's3'], default: 'local' },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const opportunitySchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: OPPORTUNITY_TYPES,
      required: [true, 'Opportunity type is required'],
    },
    title: {
      type: localizedTextSchema,
      required: [true, 'Title is required'],
    },
    description: {
      type: localizedTextSchema,
      required: [true, 'Description is required'],
    },
    category: {
      type: String,
      enum: OPPORTUNITY_CATEGORIES,
      required: [true, 'Category is required'],
    },
    isAllItdas: {
      type: Boolean,
      default: false,
    },
    itda: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Itda',
      default: null,
    },
    location: {
      venue: { type: String, trim: true, default: '' },
      address: { type: String, trim: true, default: '' },
      district: { type: mongoose.Schema.Types.ObjectId, ref: 'District', default: null },
      mandal: { type: mongoose.Schema.Types.ObjectId, ref: 'Mandal', default: null },
      isOnline: { type: Boolean, default: false },
    },
    eligibility: {
      minAge: { type: Number, min: 18, max: 30, default: 18 },
      maxAge: { type: Number, min: 18, max: 30, default: 30 },
      qualifications: {
        type: [{ type: String, enum: EDUCATION_QUALIFICATIONS }],
        default: [],
      },
      gender: {
        type: String,
        enum: ELIGIBILITY_GENDERS,
        default: 'all',
      },
      interests: {
        type: [{ type: String, trim: true }],
        default: [],
      },
    },
    startDate: {
      type: Date,
      default: null,
    },
    lastDate: {
      type: Date,
      required: [true, 'Application last date is required'],
    },
    applyLink: {
      type: String,
      trim: true,
      default: '',
    },
    sourceDocument: {
      name: { type: String, trim: true, maxlength: 200, default: '' },
      url: { type: String, trim: true, maxlength: 2048, default: '' },
      sha256: { type: String, match: /^[a-f0-9]{64}$/i, default: '' },
    },
    partnerListings: {
      type: [{ partner: { type: String, enum: ['naipunyam', 'national-career-service', 'skill-india-digital'] }, label: { type: String, trim: true, maxlength: 100 }, url: { type: String, trim: true, maxlength: 2048 }, enabled: { type: Boolean, default: false } }],
      default: [],
    },
    reportCount: { type: Number, min: 0, default: 0 },
    reportedAt: { type: Date, default: null },
    attachments: {
      type: [attachmentSchema],
      default: [],
    },
    status: {
      type: String,
      enum: OPPORTUNITY_STATUS_LIST,
      default: OPPORTUNITY_STATUS.DRAFT,
    },
    publishedAt: {
      type: Date,
      default: null,
    },
    closedAt: {
      type: Date,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

opportunitySchema.index({ status: 1, lastDate: 1 });
opportunitySchema.index({ isAllItdas: 1, itda: 1, status: 1 });
opportunitySchema.index({ type: 1, category: 1, status: 1 });
opportunitySchema.index({ createdBy: 1, status: 1 });
opportunitySchema.index({
  'title.en': 'text',
  'title.te': 'text',
  'description.en': 'text',
  'description.te': 'text',
  category: 'text',
});

export const Opportunity = mongoose.model('Opportunity', opportunitySchema);
