import mongoose from 'mongoose'

const documentSchema = new mongoose.Schema(
  {
    applicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Application',
      required: true,
      index: true,
    },
    type: { type: String, required: true, trim: true, maxlength: 120 },
    fileUrl: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2048,
      match: [
        /^(https?:\/\/\S+|\/[^\s]+)$/i,
        'Document file URL must be an HTTP(S) URL or an absolute path.',
      ],
    },
    verifiedStatus: {
      type: String,
      enum: ['pending', 'verified', 'rejected'],
      default: 'pending',
      required: true,
    },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    remark: { type: String, trim: true, maxlength: 2000, default: '' },
  },
  { timestamps: true },
)

documentSchema.index({ applicationId: 1, type: 1 })
documentSchema.index({ verifiedStatus: 1, createdAt: -1 })

export default mongoose.models.Document || mongoose.model('Document', documentSchema)
