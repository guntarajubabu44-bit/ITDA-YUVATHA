import mongoose from 'mongoose'

const schemeHistorySchema = new mongoose.Schema(
  {
    schemeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Scheme', required: true, index: true },
    version: { type: Number, min: 1, required: true },
    action: {
      type: String,
      enum: ['created', 'updated', 'submitted', 'approved', 'rejected', 'published', 'closed', 'deleted'],
      required: true,
    },
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    actorRole: { type: String, required: true, trim: true, maxlength: 40 },
    remark: { type: String, trim: true, maxlength: 3000, default: '' },
    snapshot: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { timestamps: true },
)

schemeHistorySchema.index({ schemeId: 1, version: -1 }, { unique: true })

export default mongoose.models.SchemeHistory ||
  mongoose.model('SchemeHistory', schemeHistorySchema)
