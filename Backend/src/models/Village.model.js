import mongoose from 'mongoose';

const villageSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Village name is required'],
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
    mandal: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Mandal',
      required: [true, 'Mandal reference is required'],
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

villageSchema.index({ name: 1 });
villageSchema.index({ mandal: 1, name: 1 }, { unique: true });
villageSchema.index({ itda: 1, name: 1 });
villageSchema.index({ district: 1, name: 1 });

export const Village = mongoose.model('Village', villageSchema);
