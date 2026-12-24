import mongoose from 'mongoose'

const trainingSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, default: '', trim: true, maxlength: 5000 },
    startsAt: { type: Date },
    type: {
      type: String,
      enum: ['training', 'job', 'exam', 'skill', 'apprenticeship', 'job_fair'],
      default: 'training',
    },
    status: {
      type: String,
      enum: ['draft', 'scheduled', 'published', 'closed'],
      default: 'published',
      index: true,
    },
    endDate: { type: Date, default: null },
    deadline: { type: Date, default: null },
    seats: { type: Number, min: 1, max: 100000, default: null },
    channels: { type: [String], default: ['dashboard'] },
    scheduledAt: { type: Date, default: null },
    publishedAt: { type: Date, default: null },
    recipientCount: { type: Number, default: 0 },
    attachment: {
      type: {
        filename: String,
        originalName: String,
        contentType: String,
        size: Number,
      },
      select: false,
      default: null,
    },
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
