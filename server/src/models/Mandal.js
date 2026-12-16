import mongoose from 'mongoose'

const mandalSchema = new mongoose.Schema(
  {
    lgdCode: { type: String, trim: true },
    code: { type: String, trim: true },
    name: { type: String, required: true, trim: true },
    nameTe: { type: String, trim: true, maxlength: 160 },
    revenueDivision: { type: String, trim: true, maxlength: 160 },
    gpCount: { type: Number, min: 0 },
    villageCount: { type: Number, min: 0 },
    stateId: { type: mongoose.Schema.Types.ObjectId, ref: 'State', index: true },
    districtId: { type: mongoose.Schema.Types.ObjectId, ref: 'District', index: true },
    itdaId: { type: mongoose.Schema.Types.ObjectId, ref: 'Itda', required: true, index: true },
  },
  { timestamps: true },
)

mandalSchema.index(
  { lgdCode: 1 },
  { unique: true, partialFilterExpression: { lgdCode: { $type: 'string' } } },
)
mandalSchema.index(
  { code: 1 },
  { unique: true, partialFilterExpression: { code: { $type: 'string' } } },
)
mandalSchema.index({ itdaId: 1, name: 1 }, { unique: true })
mandalSchema.index({ name: 'text', nameTe: 'text' })

export default mongoose.models.Mandal || mongoose.model('Mandal', mandalSchema)
