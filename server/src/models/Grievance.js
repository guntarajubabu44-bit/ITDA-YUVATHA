import mongoose from 'mongoose'
import Counter from './Counter.js'

export const grievanceStatuses = ['open', 'in_progress', 'escalated', 'resolved', 'closed']
export const grievanceLevels = ['itda', 'state', 'super']
export const grievanceCategories = [
  'application_delay',
  'document_verification',
  'payment',
  'decision',
  'portal',
  'other',
]

const entrySchema = new mongoose.Schema(
  {
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    role: { type: String, trim: true, maxlength: 40, default: 'system' },
    at: { type: Date, default: Date.now },
    message: { type: String, trim: true, maxlength: 3000, default: '' },
  },
  { _id: false },
)

const escalationSchema = new mongoose.Schema(
  {
    fromLevel: { type: String, enum: grievanceLevels, required: true },
    toLevel: { type: String, enum: grievanceLevels, required: true },
    at: { type: Date, default: Date.now },
    reason: { type: String, enum: ['sla_breached', 'student_request'], required: true },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { _id: false },
)

const grievanceSchema = new mongoose.Schema(
  {
    grievanceNo: { type: String, required: true, unique: true, immutable: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    applicationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Application', default: null },
    itdaId: { type: mongoose.Schema.Types.ObjectId, ref: 'Itda', default: null },
    stateId: { type: mongoose.Schema.Types.ObjectId, ref: 'State', default: null },
    category: { type: String, enum: grievanceCategories, required: true },
    subject: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, required: true, trim: true, maxlength: 3000 },
    status: { type: String, enum: grievanceStatuses, default: 'open', required: true },
    level: { type: String, enum: grievanceLevels, default: 'itda', required: true },
    // When the current level must have resolved it; escalation moves it on and resets the clock.
    slaDueAt: { type: Date, required: true },
    responses: { type: [entrySchema], default: [] },
    escalations: { type: [escalationSchema], default: [] },
    resolvedAt: { type: Date, default: null },
    resolution: { type: String, trim: true, maxlength: 3000, default: '' },
  },
  { timestamps: true },
)

grievanceSchema.pre('validate', async function assignGrievanceNumber() {
  if (!this.isNew || this.grievanceNo) return
  const year = new Date().getFullYear()
  const counter = await Counter.findOneAndUpdate(
    { _id: `grievance:${year}` },
    { $inc: { sequence: 1 } },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  )
  this.grievanceNo = `GRV-${year}-${String(counter.sequence).padStart(6, '0')}`
})

// The same index definitions are created by scripts/migrations/workflowExtension.js.
grievanceSchema.index({ studentId: 1, createdAt: -1 }, { name: 'studentId_1_createdAt_-1' })
grievanceSchema.index(
  { itdaId: 1, status: 1, slaDueAt: 1 },
  { name: 'itdaId_1_status_1_slaDueAt_1' },
)
grievanceSchema.index(
  { stateId: 1, level: 1, status: 1, slaDueAt: 1 },
  { name: 'stateId_1_level_1_status_1_slaDueAt_1' },
)
grievanceSchema.index({ status: 1, slaDueAt: 1 }, { name: 'status_1_slaDueAt_1' })

export default mongoose.models.Grievance || mongoose.model('Grievance', grievanceSchema)
