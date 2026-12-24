import mongoose from 'mongoose'

export const schemeCategories = [
  'training',
  'scholarship',
  'employment',
  'self_employment',
  'entrepreneurship',
]
export const schemeTypes = ['government', 'itda']
export const schemeStatuses = [
  'draft',
  'pending_approval',
  'approved',
  'rejected',
  'active',
  'closed',
]

const eligibilitySchema = new mongoose.Schema(
  {
    ageRange: {
      min: { type: Number, min: 0, max: 120 },
      max: { type: Number, min: 0, max: 120 },
    },
    categories: [{ type: String, enum: ['SC', 'ST', 'BC', 'OC'] }],
    education: [{ type: String, trim: true, maxlength: 120 }],
    districts: [{ type: mongoose.Schema.Types.ObjectId, ref: 'District' }],
    itdas: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Itda' }],
  },
  { _id: false },
)

const schemeSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, required: true, trim: true, maxlength: 10000 },
    department: { type: String, required: true, trim: true, maxlength: 160 },
    category: { type: String, enum: schemeCategories, default: 'employment', index: true },
    schemeType: { type: String, enum: schemeTypes, default: 'government', index: true },
    ownerItdaId: { type: mongoose.Schema.Types.ObjectId, ref: 'Itda', default: null, index: true },
    targetItdaId: { type: mongoose.Schema.Types.ObjectId, ref: 'Itda', default: null, index: true },
    targetMandalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Mandal', default: null },
    eligibility: { type: eligibilitySchema, default: () => ({}) },
    requiredDocuments: [{ type: String, trim: true, maxlength: 120 }],
    availableSeats: { type: Number, min: 0, max: 1000000, default: null },
    selectionCriteria: { type: String, trim: true, maxlength: 5000, default: '' },
    contactDetails: { type: String, trim: true, maxlength: 1000, default: '' },
    bannerImage: { type: String, trim: true, maxlength: 64, default: '' },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    benefits: { type: String, required: true, trim: true, maxlength: 3000 },
    officialUrl: { type: String, trim: true, maxlength: 2000, default: '' },
    sourceName: { type: String, trim: true, maxlength: 160, default: '' },
    sourceVerified: { type: Boolean, default: false },
    sourceCheckedAt: { type: Date, default: null },
    sourceVerifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    status: { type: String, enum: schemeStatuses, default: 'draft', index: true },
    reviewRemark: { type: String, trim: true, maxlength: 3000, default: '' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    version: { type: Number, min: 0, default: 0, validate: Number.isInteger },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
)

schemeSchema.pre('validate', function validateSchemeDates() {
  if (this.startDate && this.endDate && this.endDate < this.startDate) {
    this.invalidate('endDate', 'The scheme end date must be on or after its start date.')
  }

  const ageRange = this.eligibility?.ageRange
  if (ageRange?.min != null && ageRange?.max != null && ageRange.max < ageRange.min) {
    this.invalidate(
      'eligibility.ageRange.max',
      'Maximum eligible age must be at least the minimum age.',
    )
  }
  if (
    (ageRange?.min != null && (ageRange.min < 18 || ageRange.min > 30)) ||
    (ageRange?.max != null && (ageRange.max < 18 || ageRange.max > 30))
  ) {
    this.invalidate(
      'eligibility.ageRange',
      'Scheme eligibility must be within the youth age range 18–30.',
    )
  }
})

schemeSchema.index({ status: 1, startDate: 1, endDate: 1 })
schemeSchema.index({ department: 1, status: 1 })
schemeSchema.index({ ownerItdaId: 1, status: 1, updatedAt: -1 })
schemeSchema.index({ targetItdaId: 1, targetMandalId: 1, status: 1 })

export default mongoose.models.Scheme || mongoose.model('Scheme', schemeSchema)
