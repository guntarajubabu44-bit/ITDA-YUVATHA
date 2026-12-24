import mongoose from 'mongoose'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { applicationStatuses, workflowExtensionStatuses } from '@yuvatha/shared/application'

// Workflow extension migration (docs/audit/04-workflow-extension.md).
//
//   node scripts/migrations/workflowExtension.js up   [--dry-run]
//   node scripts/migrations/workflowExtension.js down [--dry-run] [--force]
//
// up    creates the grievance and application indexes the extension uses, and puts back any
//       application status that an earlier `down` set aside.
// down  makes the data readable by the code from before the extension: every application in a
//       new status is moved to the last status the old code knows, with its exact status and
//       history kept in `workflowExtensionBackup` so a later `up` restores them; the new indexes
//       are dropped; the grievances collection is dropped only when it is empty, or with --force.
//
// Both directions are idempotent: running one twice changes nothing the second time. Each
// application is changed with a conditional update on the status that was read, so an
// application the API moves during the run is skipped (and reported) rather than overwritten.

const scriptPath = fileURLToPath(import.meta.url)
export const migrationId = '2026-12-workflow-extension'
const backupField = 'workflowExtensionBackup'
const legacyStatuses = new Set(applicationStatuses)
// A draft was never submitted, so with no older status to fall back to it is withdrawn: the old
// code then never shows it to a reviewer.
const fallbackStatus = { draft: 'withdrawn' }

export const grievanceIndexes = [
  { key: { grievanceNo: 1 }, name: 'grievanceNo_1', unique: true },
  { key: { studentId: 1, createdAt: -1 }, name: 'studentId_1_createdAt_-1' },
  { key: { itdaId: 1, status: 1, slaDueAt: 1 }, name: 'itdaId_1_status_1_slaDueAt_1' },
  { key: { stateId: 1, level: 1, status: 1, slaDueAt: 1 }, name: 'stateId_1_level_1_status_1_slaDueAt_1' },
  { key: { status: 1, slaDueAt: 1 }, name: 'status_1_slaDueAt_1' },
]
export const applicationIndexes = [
  {
    key: { status: 1, updatedAt: 1 },
    name: 'workflowExtension_status_1_updatedAt_1',
    partialFilterExpression: { status: { $in: workflowExtensionStatuses } },
  },
]

export function legacyStatusFor(application) {
  const previous = [...(application.statusHistory || [])]
    .reverse()
    .find((entry) => legacyStatuses.has(entry.status))
  return previous?.status || fallbackStatus[application.status] || 'submitted'
}

async function collectionExists(db, name) {
  return db.listCollections({ name }, { nameOnly: true }).hasNext()
}

async function indexNames(db, name) {
  if (!(await collectionExists(db, name))) return new Set()
  return new Set((await db.collection(name).indexes()).map((index) => index.name))
}

async function ensureIndexes(db, collectionName, wanted, { dryRun, log }) {
  const existing = await indexNames(db, collectionName)
  const missing = wanted.filter((index) => !existing.has(index.name))
  for (const index of wanted) {
    log(`  ${existing.has(index.name) ? 'keep  ' : 'create'} index ${collectionName}.${index.name}`)
  }
  if (!dryRun && missing.length) {
    await db.collection(collectionName).createIndexes(missing.map((index) => ({ ...index })))
  }
  return missing.length
}

async function dropIndexes(db, collectionName, wanted, { dryRun, log }) {
  const existing = await indexNames(db, collectionName)
  const present = wanted.filter((index) => existing.has(index.name))
  for (const index of wanted) {
    log(`  ${existing.has(index.name) ? 'drop  ' : 'absent'} index ${collectionName}.${index.name}`)
  }
  if (!dryRun) {
    for (const index of present) await db.collection(collectionName).dropIndex(index.name)
  }
  return present.length
}

async function recordRun(db, direction, summary, dryRun) {
  if (dryRun) return
  await db.collection('migrations').updateOne(
    { _id: migrationId },
    {
      $set: { state: direction, updatedAt: new Date() },
      $push: { runs: { $each: [{ direction, at: new Date(), summary }], $slice: -20 } },
    },
    { upsert: true },
  )
}

export async function up(db, { dryRun = false, log = console.info } = {}) {
  log(`${dryRun ? '[dry run] ' : ''}workflow extension: up`)
  const summary = { indexesCreated: 0, applicationsRestored: 0, applicationsSkipped: 0 }
  summary.indexesCreated += await ensureIndexes(db, 'grievances', grievanceIndexes, { dryRun, log })
  summary.indexesCreated += await ensureIndexes(db, 'applications', applicationIndexes, { dryRun, log })

  const applications = db.collection('applications')
  const stashed = await applications
    .find({ [backupField]: { $exists: true } })
    .project({ applicationNo: 1, status: 1, [backupField]: 1 })
    .toArray()
  log(`  restore ${stashed.length} application status(es) set aside by an earlier down`)
  for (const application of stashed) {
    const backup = application[backupField]
    log(`    ${application.applicationNo || application._id}: ${application.status} -> ${backup.status}`)
    if (dryRun) continue
    const result = await applications.updateOne(
      { _id: application._id, status: application.status, [backupField]: { $exists: true } },
      { $set: { status: backup.status, statusHistory: backup.statusHistory }, $unset: { [backupField]: '' } },
    )
    if (result.modifiedCount) summary.applicationsRestored += 1
    else summary.applicationsSkipped += 1
  }
  await recordRun(db, 'up', summary, dryRun)
  log(`  summary ${JSON.stringify(summary)}`)
  return summary
}

export async function down(db, { dryRun = false, force = false, log = console.info } = {}) {
  log(`${dryRun ? '[dry run] ' : ''}workflow extension: down${force ? ' --force' : ''}`)
  const summary = {
    applicationsMoved: 0,
    applicationsSkipped: 0,
    indexesDropped: 0,
    grievancesCollection: 'absent',
  }
  const applications = db.collection('applications')
  const affected = await applications
    .find({ status: { $in: workflowExtensionStatuses }, [backupField]: { $exists: false } })
    .project({ applicationNo: 1, status: 1, statusHistory: 1 })
    .toArray()
  log(`  move ${affected.length} application(s) in a new status to the status the old code knows`)
  for (const application of affected) {
    const toStatus = legacyStatusFor(application)
    log(`    ${application.applicationNo || application._id}: ${application.status} -> ${toStatus}`)
    if (dryRun) continue
    const history = application.statusHistory || []
    const result = await applications.updateOne(
      { _id: application._id, status: application.status, [backupField]: { $exists: false } },
      {
        $set: {
          status: toStatus,
          statusHistory: history.filter((entry) => legacyStatuses.has(entry.status)),
          [backupField]: { status: application.status, statusHistory: history, at: new Date() },
        },
      },
    )
    if (result.modifiedCount) summary.applicationsMoved += 1
    else summary.applicationsSkipped += 1
  }

  summary.indexesDropped += await dropIndexes(db, 'applications', applicationIndexes, { dryRun, log })
  if (await collectionExists(db, 'grievances')) {
    const count = await db.collection('grievances').countDocuments()
    if (count === 0 || force) {
      log(`  drop   collection grievances (${count} document(s))`)
      if (!dryRun) await db.collection('grievances').drop()
      summary.grievancesCollection = 'dropped'
    } else {
      log(`  keep   collection grievances: it holds ${count} grievance(s); pass --force to drop it`)
      summary.indexesDropped += await dropIndexes(
        db,
        'grievances',
        grievanceIndexes.filter((index) => index.name !== 'grievanceNo_1'),
        { dryRun, log },
      )
      summary.grievancesCollection = 'kept'
    }
  }
  await recordRun(db, 'down', summary, dryRun)
  log(`  summary ${JSON.stringify(summary)}`)
  return summary
}

export async function migrateWorkflowExtension(db, direction, options = {}) {
  if (direction === 'up') return up(db, options)
  if (direction === 'down') return down(db, options)
  throw new Error('Direction must be up or down.')
}

if (process.argv[1] && path.resolve(process.argv[1]) === scriptPath) {
  const args = process.argv.slice(2)
  const direction = args.find((arg) => !arg.startsWith('--')) || 'up'
  try {
    const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI
    if (!mongoUri) throw new Error('Set MONGO_URI before running the workflow extension migration.')
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10_000, autoIndex: false })
    await migrateWorkflowExtension(mongoose.connection.db, direction, {
      dryRun: args.includes('--dry-run'),
      force: args.includes('--force'),
    })
  } catch (error) {
    console.error(`Workflow extension migration failed: ${error.message}`)
    process.exitCode = 1
  } finally {
    if (mongoose.connection.readyState) await mongoose.disconnect()
  }
}
