import mongoose from 'mongoose'

const callLogSchema = new mongoose.Schema(
  {
    provider: { type: String, enum: ['exotel'], default: 'exotel', required: true },
    providerCallSid: { type: String, trim: true, maxlength: 120, default: undefined },
    direction: { type: String, enum: ['inbound', 'outbound'], required: true },
    purpose: {
      type: String,
      enum: ['student_support', 'eligibility_notification'],
      required: true,
    },
    status: {
      type: String,
      enum: ['routing', 'queued', 'in-progress', 'completed', 'failed', 'busy', 'no-answer'],
      default: 'routing',
      required: true,
    },
    callerPhone: { type: String, trim: true, maxlength: 20, default: '' },
    destinationPhone: { type: String, trim: true, maxlength: 20, default: '' },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    itdaId: { type: String, trim: true, maxlength: 120, default: '' },
    staffUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    triedStaffIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    route: { type: String, enum: ['staff', 'backup', 'outbound'], default: 'outbound' },
    lastCallbackAt: { type: Date, default: null },
  },
  { timestamps: true },
)

callLogSchema.index({ providerCallSid: 1 }, { unique: true, sparse: true })
callLogSchema.index({ itdaId: 1, createdAt: -1 })
callLogSchema.index({ studentId: 1, createdAt: -1 })

export default mongoose.models.CallLog || mongoose.model('CallLog', callLogSchema)
