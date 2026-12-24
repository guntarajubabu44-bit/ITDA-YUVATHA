import mongoose from 'mongoose'

const stateSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, trim: true, uppercase: true, maxlength: 8 },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
)

stateSchema.index({ code: 1 }, { unique: true })
stateSchema.index({ name: 1 }, { unique: true })

export default mongoose.models.State || mongoose.model('State', stateSchema)
