import mongoose from 'mongoose'

const notificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    recipientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    targetScope: {
      type: String,
      enum: ['state', 'district', 'itda', 'all'],
      default: null,
    },
    targetStateId: { type: mongoose.Schema.Types.ObjectId, ref: 'State', default: null },
    targetDistrictId: { type: mongoose.Schema.Types.ObjectId, ref: 'District', default: null },
    targetItdaId: { type: mongoose.Schema.Types.ObjectId, ref: 'Itda', default: null },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    message: { type: String, required: true, trim: true, maxlength: 5000 },
    type: { type: String, trim: true, maxlength: 80, default: 'general' },
    trainingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Training', default: null },
    target: { type: mongoose.Schema.Types.Mixed, default: {} },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    isRead: { type: Boolean, default: false },
    readAt: { type: Date, default: null },
  },
  { timestamps: true },
)

notificationSchema.pre('validate', function validateAndSyncNotificationTarget() {
  if (!this.userId && this.recipientId) this.userId = this.recipientId
  if (!this.recipientId && this.userId) this.recipientId = this.userId

  if (this.userId && this.targetScope) {
    this.invalidate('targetScope', 'Notifications must target a user or a scope, not both.')
  } else if (!this.userId && !this.targetScope) {
    this.invalidate('userId', 'Provide a target user or target scope.')
  }

  if (this.targetScope === 'state' && !this.targetStateId) {
    this.invalidate('targetStateId', 'State-scoped notifications require a target state.')
  }
  if (this.targetScope === 'district' && !this.targetDistrictId) {
    this.invalidate('targetDistrictId', 'District-scoped notifications require a target district.')
  }
  if (this.targetScope === 'itda' && !this.targetItdaId) {
    this.invalidate('targetItdaId', 'ITDA-scoped notifications require a target ITDA.')
  }

  if (this.isRead) {
    if (!this.readAt) this.readAt = new Date()
  } else if (this.isModified('isRead')) {
    this.readAt = null
  } else if (this.readAt) {
    this.isRead = true
  }
})

notificationSchema.pre('findOneAndUpdate', function syncNotificationReadState() {
  const update = this.getUpdate() || {}
  const fields = update.$set || update
  if (fields.isRead === false) fields.readAt = null
  else if (fields.readAt && fields.isRead === undefined) fields.isRead = true
  else if (fields.isRead === true && !fields.readAt) fields.readAt = new Date()
  if (update.$set) update.$set = fields
  this.setUpdate(update)
})

notificationSchema.index({ recipientId: 1, createdAt: -1 })
notificationSchema.index({ userId: 1, createdAt: -1 })
notificationSchema.index({ targetScope: 1, createdAt: -1 })

export default mongoose.models.Notification || mongoose.model('Notification', notificationSchema)
