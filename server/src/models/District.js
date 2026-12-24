import mongoose from 'mongoose'

const districtSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, trim: true, uppercase: true, maxlength: 24 },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    stateId: { type: mongoose.Schema.Types.ObjectId, ref: 'State', required: true, index: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
)

districtSchema.index({ stateId: 1, code: 1 }, { unique: true })
districtSchema.index({ stateId: 1, name: 1 }, { unique: true })

export default mongoose.models.District || mongoose.model('District', districtSchema)
