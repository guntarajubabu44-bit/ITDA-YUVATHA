import mongoose from 'mongoose'

export const youthDocumentTypes = ['aadhaar', 'identity', 'caste', 'education', 'other']

// Documents a student keeps on their own profile, separate from documents attached to an application.
const youthDocumentSchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    documentType: { type: String, enum: youthDocumentTypes, required: true },
    originalName: { type: String, required: true, trim: true, maxlength: 200 },
    contentType: {
      type: String,
      enum: ['application/pdf', 'image/jpeg', 'image/png'],
      required: true,
    },
    size: { type: Number, required: true, min: 1 },
    filename: { type: String, required: true, select: false },
  },
  { timestamps: true },
)

youthDocumentSchema.index({ studentId: 1, createdAt: -1 })

export default mongoose.models.YouthDocument || mongoose.model('YouthDocument', youthDocumentSchema)
