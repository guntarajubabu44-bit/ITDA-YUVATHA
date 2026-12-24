import mongoose from 'mongoose'

const userLocationSchema = new mongoose.Schema({
  itdaId: { type: mongoose.Schema.Types.ObjectId, ref: 'Itda' },
  mandalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Mandal' },
  panchayatId: { type: mongoose.Schema.Types.ObjectId, ref: 'Panchayat' },
  gramPanchayatId: { type: mongoose.Schema.Types.ObjectId, ref: 'GramPanchayat' },
  villageId: { type: mongoose.Schema.Types.ObjectId, ref: 'Village' },
}, { _id: false })

const censusLocationSchema = new mongoose.Schema({
  year: { type: Number, enum: [2011, 2025] },
  mandalCode: { type: String, trim: true },
  villageRecordId: { type: String, trim: true },
  villageCode: { type: String, trim: true },
}, { _id: false })

const youthDocumentSchema = new mongoose.Schema({
  documentType: { type: String, enum: ['aadhaar', 'identity', 'caste', 'education', 'other'], required: true },
  originalName: { type: String, required: true, maxlength: 120 },
  format: { type: String, enum: ['pdf', 'jpg', 'png'], required: true },
  contentType: { type: String, enum: ['application/pdf', 'image/jpeg', 'image/png'], required: true },
  size: { type: Number, required: true, min: 1, max: 5 * 1024 * 1024 },
  cloudinaryPublicId: { type: String, required: true },
  uploadedAt: { type: Date, default: Date.now },
})

const userSchema = new mongoose.Schema({
  fullName: { type: String, required: true, trim: true, maxlength: 120 },
  mobile: { type: String, required: true, unique: true, index: true },
  email: { type: String, trim: true, lowercase: true, sparse: true, unique: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['youth', 'itda_admin', 'state_admin'], required: true },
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
    default: { dashboard: true, sms: false, whatsapp: false, email: false, push: false },
  },
  documents: { type: [youthDocumentSchema], default: [] },
  savedOpportunityIds: { type: [String], default: [] },
  refreshTokenHash: { type: String, select: false, default: null },
}, { timestamps: true })

userSchema.index({ role: 1, isVerified: 1, isActive: 1, itdaId: 1 })
userSchema.index({ 'location.mandalId': 1 })
userSchema.index({ 'location.panchayatId': 1 })
userSchema.index({ 'location.gramPanchayatId': 1 })
userSchema.index({ 'location.villageId': 1 })
userSchema.index({ gramPanchayatId: 1 })
userSchema.index({ villageId: 1 })
userSchema.index({ 'censusLocation.mandalCode': 1 })
userSchema.index({ 'censusLocation.villageRecordId': 1 })

export default mongoose.model('User', userSchema)
