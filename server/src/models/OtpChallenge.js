import mongoose from 'mongoose'

const otpChallengeSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    purpose: {
      type: String,
      enum: ['login', 'register', 'forgot_password', 'invite'],
      required: true,
    },
    provider: { type: String, enum: ['local', 'msg91'], default: 'local', required: true },
    codeHash: { type: String, required: false },
    expiresAt: { type: Date, required: true, expires: 0 },
    attempts: { type: Number, default: 0 },
    resends: { type: Number, default: 0 },
    consumedAt: { type: Date, default: null },
  },
  { timestamps: true },
)

export default mongoose.model('OtpChallenge', otpChallengeSchema)
