import mongoose from 'mongoose'

const auditLogSchema = new mongoose.Schema(
  {
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    role: {
      type: String,
      enum: ['student', 'youth', 'itda_admin', 'state_admin', 'super_admin'],
      required: true,
    },
    action: { type: String, required: true, trim: true, maxlength: 120 },
    entity: { type: String, required: true, trim: true, maxlength: 120 },
    entityId: { type: String, required: true, trim: true, maxlength: 120 },
    before: { type: mongoose.Schema.Types.Mixed, default: null },
    after: { type: mongoose.Schema.Types.Mixed, default: null },
    ip: { type: String, trim: true, maxlength: 64, default: '' },
    userAgent: { type: String, trim: true, maxlength: 1000, default: '' },
    timestamp: { type: Date, default: Date.now, required: true },
  },
  { versionKey: false },
)

auditLogSchema.index({ actorId: 1, timestamp: -1 })
auditLogSchema.index({ entity: 1, entityId: 1, timestamp: -1 })
auditLogSchema.index({ action: 1, timestamp: -1 })

export default mongoose.models.AuditLog || mongoose.model('AuditLog', auditLogSchema)
