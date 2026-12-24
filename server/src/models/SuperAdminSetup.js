import mongoose from 'mongoose'

const superAdminSetupSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
  },
  { timestamps: true, versionKey: false },
)

export default mongoose.models.SuperAdminSetup ||
  mongoose.model('SuperAdminSetup', superAdminSetupSchema)
