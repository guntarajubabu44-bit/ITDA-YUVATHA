import mongoose from 'mongoose'
import Counter from './Counter.js'

export const applicationStatuses = [
  'submitted',
  'under_itda_review',
  'itda_verified',
  'itda_rejected',
  'state_approved',
  'state_rejected',
  'more_info_needed',
]

const remarkSchema = new mongoose.Schema(
  {
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    at: { type: Date, default: Date.now },
    remark: { type: String, required: true, trim: true, maxlength: 3000 },
  },
  { _id: false },
)

const statusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, enum: applicationStatuses, required: true },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    at: { type: Date, default: Date.now },
    remark: { type: String, trim: true, maxlength: 3000, default: '' },
  },
  { _id: false },
)

const applicationSchema = new mongoose.Schema(
  {
    applicationNo: { type: String, required: true, unique: true, immutable: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    schemeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Scheme', required: true },
    itdaId: { type: mongoose.Schema.Types.ObjectId, ref: 'Itda', required: true },
    districtId: { type: mongoose.Schema.Types.ObjectId, ref: 'District', required: true },
    status: { type: String, enum: applicationStatuses, default: 'submitted', required: true },
    documents: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Document' }],
    remarks: { type: [remarkSchema], default: [] },
    statusHistory: { type: [statusHistorySchema], default: [] },
  },
  { timestamps: true },
)

applicationSchema.pre('validate', async function assignApplicationNumber() {
  if (!this.isNew || this.$locals.applicationNumberGenerated) return

  const year = new Date().getFullYear()
  const counter = await Counter.findOneAndUpdate(
    { _id: `application:${year}` },
    { $inc: { sequence: 1 } },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  )

  this.applicationNo = `YUV-${year}-${String(counter.sequence).padStart(6, '0')}`
  this.$locals.applicationNumberGenerated = true
})

applicationSchema.index({ studentId: 1, createdAt: -1 })
applicationSchema.index({ createdAt: 1 })
applicationSchema.index({ schemeId: 1, status: 1, createdAt: -1 })
applicationSchema.index({ itdaId: 1, status: 1, createdAt: -1 })
applicationSchema.index({ districtId: 1, status: 1, createdAt: -1 })
applicationSchema.index({ itdaId: 1, createdAt: 1 })
applicationSchema.index({ districtId: 1, createdAt: 1 })

export default mongoose.models.Application || mongoose.model('Application', applicationSchema)
