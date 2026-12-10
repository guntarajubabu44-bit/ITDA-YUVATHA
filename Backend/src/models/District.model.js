import mongoose from 'mongoose';

const districtSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'District name is required'],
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
    state: {
      type: String,
      trim: true,
      default: 'Andhra Pradesh',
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

districtSchema.index({ isActive: 1, name: 1 });

export const District = mongoose.model('District', districtSchema);
