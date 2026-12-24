import mongoose from 'mongoose'

export const supportRequestStatuses = ['open', 'in_progress', 'resolved', 'closed']

// A message sent from the public Help page. Kept so staff can follow up; this is the
// starting point for a full help-desk (ticket) feature.
const supportRequestSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, trim: true, lowercase: true, maxlength: 254, default: '' },
    mobile: { type: String, trim: true, maxlength: 15, default: '' },
    message: { type: String, required: true, trim: true, maxlength: 3000 },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    status: { type: String, enum: supportRequestStatuses, default: 'open', index: true },
    ip: { type: String, default: '' },
  },
  { timestamps: true },
)

supportRequestSchema.index({ createdAt: -1 })

export default mongoose.models.SupportRequest ||
  mongoose.model('SupportRequest', supportRequestSchema)
