import mongoose from 'mongoose'

const trainingSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, default: '', trim: true, maxlength: 5000 },
    startsAt: { type: Date },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    target: {
      itdaCode: { type: String, default: '' },
      itdaCodes: { type: [String], default: [] },
      mandalId: { type: mongoose.Schema.Types.Mixed, default: null },
      mandalIds: { type: [mongoose.Schema.Types.Mixed], default: [] },
      panchayatId: { type: mongoose.Schema.Types.Mixed, default: null },
      panchayatIds: { type: [mongoose.Schema.Types.Mixed], default: [] },
      villageId: { type: mongoose.Schema.Types.Mixed, default: null },
      villageIds: { type: [mongoose.Schema.Types.Mixed], default: [] },
      ageMin: { type: Number, default: null },
      ageMax: { type: Number, default: null },
      qualification: { type: String, default: '' },
      qualifications: { type: [String], default: [] },
      interests: { type: [String], default: [] },
      gender: { type: String, default: '' },
    },
  },
  { timestamps: true },
)

export default mongoose.models.Training || mongoose.model('Training', trainingSchema)
