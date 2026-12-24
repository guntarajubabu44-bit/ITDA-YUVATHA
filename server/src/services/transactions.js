import mongoose from 'mongoose'
import { config } from '../config/env.js'

// Runs `work(session)` in a MongoDB transaction when MONGO_TRANSACTIONS=true (needs a replica
// set, such as the one in docker-compose). Otherwise runs it without a session, as before.
// `work` may run more than once if the transaction is retried, so it must not have side
// effects outside the database: queue real-time events and send them after this resolves.
export async function withOptionalTransaction(work) {
  if (!config.mongoTransactions) return work(null)
  const session = await mongoose.startSession()
  try {
    let result
    await session.withTransaction(async () => {
      result = await work(session)
    })
    return result
  } finally {
    await session.endSession()
  }
}

export function sessionOptions(session, options = {}) {
  return session ? { ...options, session } : options
}
