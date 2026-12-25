import mongoose from 'mongoose';

const cvShareSchema = new mongoose.Schema({
  publicId: { type: String, required: true, unique: true, index: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  expiresAt: { type: Date, required: true, index: true },
  revokedAt: { type: Date, default: null },
}, { timestamps: true, versionKey: false });
cvShareSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const CvShare = mongoose.models.CvShare || mongoose.model('CvShare', cvShareSchema);
