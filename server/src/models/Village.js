import mongoose from 'mongoose'

const villageSchema = new mongoose.Schema(
  {
    lgdCode: { type: String, required: true, trim: true },
    code: { type: String, trim: true },
    name: { type: String, required: true, trim: true },
    nameTe: { type: String, trim: true, maxlength: 160 },
    stateId: { type: mongoose.Schema.Types.ObjectId, ref: 'State', index: true },
    districtId: { type: mongoose.Schema.Types.ObjectId, ref: 'District', index: true },
    itdaId: { type: mongoose.Schema.Types.ObjectId, ref: 'Itda', required: true, index: true },
    mandalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Mandal', required: true, index: true },
    panchayatId: { type: mongoose.Schema.Types.ObjectId, ref: 'Panchayat', index: true },
    gramPanchayatId: { type: mongoose.Schema.Types.ObjectId, ref: 'GramPanchayat', index: true },
  },
  { timestamps: true },
)

villageSchema.index({ lgdCode: 1 }, { unique: true })
villageSchema.index(
  { panchayatId: 1, name: 1 },
  { unique: true, partialFilterExpression: { panchayatId: { $type: 'objectId' } } },
)
villageSchema.index(
  { gramPanchayatId: 1, name: 1 },
  { unique: true, partialFilterExpression: { gramPanchayatId: { $type: 'objectId' } } },
)
villageSchema.index({ name: 'text', nameTe: 'text' })

export default mongoose.models.Village || mongoose.model('Village', villageSchema)
