import mongoose from 'mongoose'
import { config } from './env.js'

export async function connectDatabase() {
  if (!config.mongoUri) throw new Error('MONGODB_URI is required to start the API.')
  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 10_000 })
}
