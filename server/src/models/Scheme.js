import mongoose from 'mongoose'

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
    eligibility: { type: eligibilitySchema, default: () => ({}) },
    requiredDocuments: [{ type: String, trim: true, maxlength: 120 }],
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    benefits: { type: String, required: true, trim: true, maxlength: 3000 },
    status: { type: String, enum: ['draft', 'active', 'closed'], default: 'draft', index: true },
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
})

schemeSchema.index({ status: 1, startDate: 1, endDate: 1 })
schemeSchema.index({ department: 1, status: 1 })

export default mongoose.models.Scheme || mongoose.model('Scheme', schemeSchema)
