import mongoose from 'mongoose'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import Mandal from '../../src/models/Mandal.js'
import Village from '../../src/models/Village.js'

mongoose.set('autoIndex', false)
const scriptPath = fileURLToPath(import.meta.url)

async function ensurePartialUniqueIndex(Model, name, keys, partialFilterExpression) {
  const collection = Model.collection
  const exists = await mongoose.connection.db
    .listCollections({ name: collection.collectionName }, { nameOnly: true })
    .hasNext()
  const indexes = exists ? await collection.indexes() : []
  const existing = indexes.find((index) => index.name === name)

  if (existing) {
    const matchesDesired = existing.unique
      && JSON.stringify(existing.key) === JSON.stringify(keys)
      && JSON.stringify(existing.partialFilterExpression) === JSON.stringify(partialFilterExpression)
    if (!matchesDesired) {
      if (!existing.unique || JSON.stringify(existing.key) !== JSON.stringify(keys)) {
        throw new Error(`Index ${collection.collectionName}.${name} has an unexpected definition; refusing to replace it.`)
      }
      await collection.dropIndex(name)
    }
  }

  await collection.createIndex(keys, {
    name,
    unique: true,
    partialFilterExpression,
  })
}

export async function migratePaderuLocationIndexes() {
  await ensurePartialUniqueIndex(
    Mandal,
    'lgdCode_1',
    { lgdCode: 1 },
    { lgdCode: { $type: 'string' } },
  )
  await ensurePartialUniqueIndex(
    Village,
    'panchayatId_1_name_1',
    { panchayatId: 1, name: 1 },
    { panchayatId: { $type: 'objectId' } },
  )
  console.info('Paderu location indexes are ready.')
}

if (process.argv[1] && path.resolve(process.argv[1]) === scriptPath) {
  try {
    const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI
    if (!mongoUri) throw new Error('Set MONGO_URI before running the Paderu location index migration.')
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10_000 })
    await migratePaderuLocationIndexes()
  } catch (error) {
    console.error(`Paderu location index migration failed: ${error.message}`)
    process.exitCode = 1
  } finally {
    if (mongoose.connection.readyState) await mongoose.disconnect()
  }
}
