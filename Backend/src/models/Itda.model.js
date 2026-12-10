import mongoose from 'mongoose';

const itdaSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'ITDA name is required'],
      trim: true,
      unique: true,
    },
    nameTe: {
      type: String,
      trim: true,
      default: '',
    },
    code: {
      type: String,
      trim: true,
      uppercase: true,
      unique: true,
      sparse: true,
    },
    district: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'District',
      required: [true, 'Primary district reference is required'],
    },
    headquarters: {
      type: String,
      trim: true,
      default: '',
    },
    isMappingEditable: {
      type: Boolean,
      default: true,
    },
    mappingNote: {
      type: String,
      trim: true,
      default:
        'Editable: mandal and village mapping must be verified with the Tribal Welfare Department.',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

itdaSchema.index({ district: 1, name: 1 });
itdaSchema.index({ isActive: 1, name: 1 });

export const Itda = mongoose.model('Itda', itdaSchema);
