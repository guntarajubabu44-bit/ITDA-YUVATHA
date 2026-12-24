import mongoose from 'mongoose'
import { allApplicationStatuses, applicationStatuses } from '@yuvatha/shared/application'
import Counter from './Counter.js'

export { applicationStatuses }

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
    // Stored statuses include the workflow extension; routes still validate their own inputs.
    status: { type: String, enum: allApplicationStatuses, required: true },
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
    status: { type: String, enum: allApplicationStatuses, default: 'submitted', required: true },
    // Immutable facts reviewed at submission time; live profile edits must not rewrite an
    // application's original personal, education, or eligibility details.
    applicantSnapshot: { type: mongoose.Schema.Types.Mixed, default: null },
    documents: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Document' }],
    remarks: { type: [remarkSchema], default: [] },
    statusHistory: { type: [statusHistorySchema], default: [] },
    decisionNotification: {
      type: new mongoose.Schema(
        {
          status: { type: String, enum: ['state_approved', 'state_rejected'], required: true },
          releasedAt: { type: Date, required: true },
          releasedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        },
        { _id: false },
      ),
      default: undefined,
    },
    // Workflow extension details. Absent on applications that never used the new routes.
    withdrawal: {
      type: new mongoose.Schema(
        { at: Date, reason: { type: String, trim: true, maxlength: 1000 } },
        { _id: false },
      ),
      default: undefined,
    },
    appeal: {
      type: new mongoose.Schema(
        {
          filedAt: Date,
          fromStatus: { type: String, enum: ['itda_rejected', 'state_rejected'] },
          reason: { type: String, trim: true, maxlength: 3000 },
          decidedAt: Date,
          outcome: { type: String, enum: ['upheld', 'dismissed', 'returned_to_itda'] },
        },
        { _id: false },
      ),
      default: undefined,
    },
    sanction: {
      type: new mongoose.Schema(
        {
          amount: { type: Number, min: 0 },
          orderNo: { type: String, trim: true, maxlength: 80 },
          sanctionedAt: Date,
          sanctionedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        },
        { _id: false },
      ),
      default: undefined,
    },
    payment: {
      type: new mongoose.Schema(
        {
          status: { type: String, enum: ['initiated', 'paid', 'failed'] },
          reference: { type: String, trim: true, maxlength: 120 },
          amount: { type: Number, min: 0 },
          attempts: { type: Number, min: 0, default: 0 },
          initiatedAt: Date,
          paidAt: Date,
          failedAt: Date,
          failureReason: { type: String, trim: true, maxlength: 1000 },
        },
        { _id: false },
      ),
      default: undefined,
    },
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
applicationSchema.index({ studentId: 1, schemeId: 1 }, { unique: true })
applicationSchema.index({ createdAt: 1 })
applicationSchema.index({ schemeId: 1, status: 1, createdAt: -1 })
applicationSchema.index({ itdaId: 1, status: 1, createdAt: -1 })
applicationSchema.index({ districtId: 1, status: 1, createdAt: -1 })
applicationSchema.index({ itdaId: 1, createdAt: 1 })
applicationSchema.index({ districtId: 1, createdAt: 1 })

export default mongoose.models.Application || mongoose.model('Application', applicationSchema)
