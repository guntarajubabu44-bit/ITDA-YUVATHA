import mongoose from 'mongoose';

const mandalSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Mandal name is required'],
      trim: true,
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
    itda: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Itda',
      required: [true, 'ITDA reference is required'],
    },
    district: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'District',
      required: [true, 'District reference is required'],
    },
    isEditable: {
      type: Boolean,
      default: true,
    },
    verifiedWithDepartment: {
      type: Boolean,
      default: false,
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

mandalSchema.index({ name: 1 });
mandalSchema.index({ itda: 1, name: 1 }, { unique: true });
mandalSchema.index({ district: 1, name: 1 });

export const Mandal = mongoose.model('Mandal', mandalSchema);
