import mongoose from 'mongoose'

export const certificateTypes = ['type_1', 'type_2', 'type_3', 'type_4', 'type_5']
export const certificateVerificationStatuses = ['pending', 'approved', 'rejected']

const certificateSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    itdaId: { type: String, required: true, index: true },
    type: { type: String, enum: certificateTypes, required: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    certificateNumber: { type: String, required: true, trim: true, maxlength: 100 },
    issuedAt: { type: Date, required: true },
    expiresAt: { type: Date, default: null },
    publicId: { type: String, required: true, unique: true, immutable: true },
    secureUrl: { type: String, required: true, select: false },
    resourceType: { type: String, enum: ['image', 'raw'], required: true },
    format: { type: String, required: true, trim: true, maxlength: 12 },
    mimeType: {
      type: String,
      enum: ['application/pdf', 'image/jpeg', 'image/png'],
      required: true,
    },
    bytes: { type: Number, required: true, min: 1, max: 5 * 1024 * 1024 },
    verificationStatus: {
      type: String,
      enum: certificateVerificationStatuses,
      default: 'pending',
      required: true,
      index: true,
    },
    rejectionReason: { type: String, default: '', trim: true, maxlength: 2000 },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true },
)

certificateSchema.index({ userId: 1, type: 1, createdAt: -1 })
certificateSchema.index({ itdaId: 1, verificationStatus: 1, createdAt: -1 })

export default mongoose.models.EligibilityCertificate ||
  mongoose.model('EligibilityCertificate', certificateSchema)
