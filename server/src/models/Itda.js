import mongoose from 'mongoose'

const itdaSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, trim: true, unique: true, index: true },
    lgdCode: { type: String, trim: true, default: null },
    name: { type: String, required: true, trim: true },
    nameTe: { type: String, trim: true, maxlength: 160 },
    hq: { type: String, required: true, trim: true },
    hqTown: { type: String, trim: true },
    headquarters: { type: String, trim: true },
    district: { type: String, required: true, trim: true },
    districtCode: { type: String, trim: true, default: null },
    state: { type: String, default: 'Andhra Pradesh', trim: true },
    stateId: { type: mongoose.Schema.Types.ObjectId, ref: 'State', index: true },
    districtId: { type: mongoose.Schema.Types.ObjectId, ref: 'District', index: true },
    dataYear: { type: Number, min: 1900, max: 9999 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
)

itdaSchema.index(
  { lgdCode: 1 },
  { unique: true, partialFilterExpression: { lgdCode: { $type: 'string' } } },
)
itdaSchema.index({ district: 1, name: 1 })

export default mongoose.models.Itda || mongoose.model('Itda', itdaSchema)
