import mongoose from 'mongoose'

const gramPanchayatSchema = new mongoose.Schema(
  {
    code: { type: String, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    nameTe: { type: String, trim: true, maxlength: 160 },
    itdaId: { type: mongoose.Schema.Types.ObjectId, ref: 'Itda', required: true, index: true },
    mandalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Mandal', required: true, index: true },
  },
  { timestamps: true },
)

gramPanchayatSchema.index(
  { code: 1 },
  { unique: true, partialFilterExpression: { code: { $type: 'string' } } },
)
gramPanchayatSchema.index({ mandalId: 1, name: 1 }, { unique: true })
gramPanchayatSchema.index({ name: 'text', nameTe: 'text' })

export default mongoose.models.GramPanchayat || mongoose.model('GramPanchayat', gramPanchayatSchema)
