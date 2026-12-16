import mongoose from 'mongoose'

const panchayatSchema = new mongoose.Schema(
  {
    lgdCode: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    nameTe: { type: String, trim: true, maxlength: 160 },
    itdaId: { type: mongoose.Schema.Types.ObjectId, ref: 'Itda', required: true, index: true },
    mandalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Mandal', required: true, index: true },
  },
  { timestamps: true },
)

panchayatSchema.index({ lgdCode: 1 }, { unique: true })
panchayatSchema.index({ mandalId: 1, name: 1 }, { unique: true })

export default mongoose.models.Panchayat || mongoose.model('Panchayat', panchayatSchema)
