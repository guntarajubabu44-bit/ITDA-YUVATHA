import mongoose from 'mongoose'

const studentProfileSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    aadhaarLast4: {
      type: String,
      trim: true,
      match: [/^\d{4}$/, 'Aadhaar must be represented by its final four digits only.'],
      select: false,
    },
    dob: { type: Date, validate: (value) => value <= new Date() },
    gender: {
      type: String,
      enum: ['female', 'male', 'other', 'prefer_not_to_say'],
    },
    category: { type: String, enum: ['SC', 'ST', 'BC', 'OC'] },
    education: { type: String, trim: true, maxlength: 120 },
    district: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'District',
      index: true,
    },
    mandal: { type: mongoose.Schema.Types.ObjectId, ref: 'Mandal', index: true },
    village: { type: mongoose.Schema.Types.ObjectId, ref: 'Village', index: true },
    itdaId: { type: mongoose.Schema.Types.ObjectId, ref: 'Itda', index: true },
    address: { type: String, trim: true, maxlength: 500, default: '' },
    photo: { type: String, trim: true, maxlength: 2048, default: '' },
    profileData: {
      dateOfBirth: { type: Date, validate: (value) => value <= new Date() },
      age: { type: Number, min: 0, max: 120 },
      gender: { type: String, trim: true, maxlength: 40, default: '' },
      category: { type: String, enum: ['SC', 'ST', 'BC', 'OC'] },
      district: { type: String, trim: true, maxlength: 120, default: '' },
      itdaId: { type: String, trim: true, maxlength: 120, default: '' },
      itdaName: { type: String, trim: true, maxlength: 120, default: '' },
      mandalId: { type: String, trim: true, maxlength: 120, default: '' },
      mandal: { type: String, trim: true, maxlength: 120, default: '' },
      panchayatId: { type: String, trim: true, maxlength: 120, default: '' },
      gramPanchayatId: { type: String, trim: true, maxlength: 120, default: '' },
      villageId: { type: String, trim: true, maxlength: 120, default: '' },
      village: { type: String, trim: true, maxlength: 120, default: '' },
      location: {
        itdaId: { type: String, trim: true, default: '' },
        mandalId: { type: String, trim: true, default: '' },
        panchayatId: { type: String, trim: true, default: '' },
        gramPanchayatId: { type: String, trim: true, default: '' },
        villageId: { type: String, trim: true, default: '' },
      },
      censusLocation: {
        year: { type: Number, enum: [2011, 2025] },
        mandalCode: { type: String, trim: true, default: '' },
        villageRecordId: { type: String, trim: true, default: '' },
        villageCode: { type: String, trim: true, default: '' },
      },
      qualification: { type: String, trim: true, maxlength: 120, default: '' },
      specialization: { type: String, trim: true, maxlength: 120, default: '' },
      experience: { type: String, trim: true, maxlength: 500, default: '' },
      skills: { type: [String], default: [] },
      interests: { type: [String], default: [] },
      address: { type: String, trim: true, maxlength: 500, default: '' },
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
      profileCompletePercent: { type: Number, min: 0, max: 100, default: 0 },
    },
    profileCompletePercent: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
      validate: Number.isInteger,
    },
  },
  { timestamps: true },
)

studentProfileSchema.index({ itdaId: 1, district: 1, mandal: 1 })
studentProfileSchema.index({
  'profileData.itdaId': 1,
  'profileData.mandalId': 1,
  'profileData.villageId': 1,
})

export default mongoose.models.StudentProfile ||
  mongoose.model('StudentProfile', studentProfileSchema)
