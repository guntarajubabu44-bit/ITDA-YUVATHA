import mongoose from 'mongoose'

const userLocationSchema = new mongoose.Schema(
  {
    itdaId: { type: mongoose.Schema.Types.ObjectId, ref: 'Itda' },
    mandalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Mandal' },
    panchayatId: { type: mongoose.Schema.Types.ObjectId, ref: 'Panchayat' },
    gramPanchayatId: { type: mongoose.Schema.Types.ObjectId, ref: 'GramPanchayat' },
    villageId: { type: mongoose.Schema.Types.ObjectId, ref: 'Village' },
  },
  { _id: false },
)

const censusLocationSchema = new mongoose.Schema(
  {
    year: { type: Number, enum: [2011, 2025] },
    mandalCode: { type: String, trim: true },
    villageRecordId: { type: String, trim: true },
    villageCode: { type: String, trim: true },
  },
  { _id: false },
)

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    fullName: { type: String, required: true, trim: true, maxlength: 120 },
    mobile: { type: String, required: true, unique: true, index: true },
    loginId: { type: String, trim: true, uppercase: true, sparse: true, unique: true },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      sparse: true,
      unique: true,
      validate: {
        validator: (value) => !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
        message: 'Enter a valid email address.',
      },
    },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ['student', 'itda_admin', 'state_admin', 'super_admin', 'youth'],
      required: true,
    },
    status: { type: String, enum: ['active', 'blocked'], default: 'active', required: true },
    assignedState: { type: mongoose.Schema.Types.ObjectId, ref: 'State', default: null },
    assignedItda: { type: mongoose.Schema.Types.ObjectId, ref: 'Itda', default: null },
    lastLogin: { type: Date, default: null },
    failedLoginAttempts: { type: Number, min: 0, default: 0, validate: Number.isInteger },
    lockUntil: { type: Date, default: null },
    tokenVersion: { type: Number, min: 0, default: 0, validate: Number.isInteger },
    totpEnabled: { type: Boolean, default: false },
    totpSecretEncrypted: { type: String, select: false, default: null },
    totpSetupSecretEncrypted: { type: String, select: false, default: null },
    adminSessionLastActivityAt: { type: Date, default: null },
    isVerified: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    itdaId: { type: String, default: '' },
    itdaName: { type: String, default: '' },
    dateOfBirth: { type: Date },
    age: { type: Number },
    gender: { type: String, default: '' },
    mandalId: { type: String, default: '' },
    gramPanchayatId: { type: String, default: '' },
    villageId: { type: String, default: '' },
    mandal: { type: String, default: '' },
    village: { type: String, default: '' },
    location: { type: userLocationSchema, default: undefined },
    censusLocation: { type: censusLocationSchema, default: undefined },
    district: { type: String, default: '' },
    qualification: { type: String, default: '' },
    specialization: { type: String, default: '' },
    skills: { type: [String], default: [] },
    experience: { type: String, default: '' },
    interests: { type: [String], default: [] },
    notificationPreferences: {
      type: mongoose.Schema.Types.Mixed,
      default: {
        dashboard: true,
        sms: false,
        whatsapp: false,
        email: false,
        voice: false,
        push: false,
      },
    },
    callAvailability: { type: String, enum: ['available', 'unavailable'], default: 'unavailable' },
    callActiveCallId: { type: mongoose.Schema.Types.ObjectId, ref: 'CallLog', default: null },
    callReservedUntil: { type: Date, default: null },
    callLastRoutedAt: { type: Date, default: null },
    savedOpportunityIds: { type: [String], default: [] },
    pushTokens: { type: [String], select: false, default: [] },
    deletionRequestedAt: { type: Date, default: null },
    refreshTokenHash: { type: String, select: false, default: null },
  },
  { timestamps: true },
)

userSchema.pre('validate', function syncCompatibilityFields() {
  if (!this.name && this.fullName) this.name = this.fullName
  if (!this.fullName && this.name) this.fullName = this.name

  if (this.isNew) {
    if (this.status === 'blocked' || this.isActive === false) {
      this.status = 'blocked'
      this.isActive = false
    } else {
      this.status = 'active'
      this.isActive = true
    }
  } else if (this.isModified('status')) {
    this.isActive = this.status === 'active'
  } else if (this.isModified('isActive')) {
    this.status = this.isActive ? 'active' : 'blocked'
  }
})

function syncUserUpdate(update) {
  if (!update || typeof update !== 'object') return update
  const fields = update.$set || update

  if (fields.fullName && !fields.name) fields.name = fields.fullName
  if (fields.name && !fields.fullName) fields.fullName = fields.name
  if (fields.status) fields.isActive = fields.status === 'active'
  else if (typeof fields.isActive === 'boolean')
    fields.status = fields.isActive ? 'active' : 'blocked'

  if (update.$set) update.$set = fields
  return update
}

userSchema.pre('findOneAndUpdate', function syncUserFindOneAndUpdate() {
  this.setUpdate(syncUserUpdate(this.getUpdate()))
})
userSchema.pre('updateOne', function syncUserUpdateOne() {
  this.setUpdate(syncUserUpdate(this.getUpdate()))
})

userSchema.index({ role: 1, isVerified: 1, isActive: 1, itdaId: 1 })
userSchema.index({ role: 1, status: 1, assignedState: 1 })
userSchema.index({ assignedItda: 1, role: 1, status: 1 })
userSchema.index({ 'location.mandalId': 1 })
userSchema.index({ 'location.panchayatId': 1 })
userSchema.index({ 'location.gramPanchayatId': 1 })
userSchema.index({ 'location.villageId': 1 })
userSchema.index({ gramPanchayatId: 1 })
userSchema.index({ villageId: 1 })
userSchema.index({ 'censusLocation.mandalCode': 1 })
userSchema.index({ 'censusLocation.villageRecordId': 1 })

export default mongoose.model('User', userSchema)
