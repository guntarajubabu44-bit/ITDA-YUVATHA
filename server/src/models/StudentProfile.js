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
    dob: { type: Date, required: true, validate: (value) => value <= new Date() },
    gender: {
      type: String,
      enum: ['female', 'male', 'other', 'prefer_not_to_say'],
      required: true,
    },
    category: { type: String, enum: ['SC', 'ST', 'BC', 'OC'], required: true },
    education: { type: String, required: true, trim: true, maxlength: 120 },
    district: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'District',
      required: true,
      index: true,
    },
    mandal: { type: mongoose.Schema.Types.ObjectId, ref: 'Mandal', required: true, index: true },
    village: { type: mongoose.Schema.Types.ObjectId, ref: 'Village', required: true, index: true },
    itdaId: { type: mongoose.Schema.Types.ObjectId, ref: 'Itda', required: true, index: true },
    address: { type: String, trim: true, maxlength: 500, default: '' },
    photo: { type: String, trim: true, maxlength: 2048, default: '' },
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

export default mongoose.models.StudentProfile ||
  mongoose.model('StudentProfile', studentProfileSchema)
