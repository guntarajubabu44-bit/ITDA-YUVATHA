import mongoose from 'mongoose'

export const opportunityApplicationStatuses = [
  'applied',
  'shortlisted',
  'selected',
  'rejected',
  'withdrawn',
]

const historySchema = new mongoose.Schema(
  {
    status: { type: String, enum: opportunityApplicationStatuses, required: true },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    at: { type: Date, default: Date.now },
    remark: { type: String, trim: true, maxlength: 2000, default: '' },
  },
  { _id: false },
)

// A student's application to an opportunity an admin posted (job, training, exam, event).
// Scheme applications live in Application; this collection is only for posted opportunities.
const opportunityApplicationSchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    trainingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Training', required: true },
    itdaCode: { type: String, trim: true, default: '' },
    status: {
      type: String,
      enum: opportunityApplicationStatuses,
      default: 'applied',
      required: true,
    },
    statusHistory: { type: [historySchema], default: [] },
  },
  { timestamps: true },
)

// One application per student per opportunity, enforced by the database as well.
opportunityApplicationSchema.index({ studentId: 1, trainingId: 1 }, { unique: true })
opportunityApplicationSchema.index({ trainingId: 1, status: 1, createdAt: -1 })
opportunityApplicationSchema.index({ studentId: 1, createdAt: -1 })

export default mongoose.models.OpportunityApplication ||
  mongoose.model('OpportunityApplication', opportunityApplicationSchema)
