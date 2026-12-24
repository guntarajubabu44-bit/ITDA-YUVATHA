import { afterAll, beforeAll, describe, expect, test } from '@jest/globals'
import mongoose from 'mongoose'

// Runs against a real MongoDB only when MONGO_TEST_URI is set, for example
//   MONGO_TEST_URI=mongodb://127.0.0.1:27017/yuvatha_workflow_test npm run test:jest
// The database named in the URI is dropped at the end, so never point it at real data.
// CI has no MongoDB service, so there the suite is skipped; the mocked suite in
// workflowExtension.jest.js always runs.

const uri = process.env.MONGO_TEST_URI
const suite = uri ? describe : describe.skip

let Application, AuditLog, Grievance, Notification
let transitionApplicationExtended, createGrievance, runGrievanceEscalations, migration
const student = { _id: new mongoose.Types.ObjectId(), role: 'student' }
const admin = { _id: new mongoose.Types.ObjectId(), role: 'state_admin' }
const itdaId = new mongoose.Types.ObjectId()
const stateId = new mongoose.Types.ObjectId()

async function insertApplication(status, extra = {}) {
  const _id = new mongoose.Types.ObjectId()
  await Application.collection.insertOne({
    _id,
    applicationNo: `TEST-${_id}`,
    studentId: student._id,
    schemeId: new mongoose.Types.ObjectId(),
    itdaId,
    status,
    statusHistory: [
      { status: 'submitted', at: new Date() },
      { status, at: new Date() },
    ],
    createdAt: new Date(),
    updatedAt: new Date(),
    ...extra,
  })
  return Application.findById(_id)
}

suite('workflow extension against MongoDB', () => {
  beforeAll(async () => {
    if (!/test|e2e/i.test(new URL(uri).pathname)) {
      throw new Error(
        'MONGO_TEST_URI must name a database containing "test" or "e2e"; it is dropped.',
      )
    }
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 })
    await mongoose.connection.dropDatabase()
    ;({ default: Application } = await import('../src/models/Application.js'))
    ;({ default: AuditLog } = await import('../src/models/AuditLog.js'))
    ;({ default: Grievance } = await import('../src/models/Grievance.js'))
    ;({ default: Notification } = await import('../src/models/Notification.js'))
    ;({ transitionApplicationExtended } =
      await import('../src/services/applicationWorkflowExtended.js'))
    ;({ createGrievance, runGrievanceEscalations } = await import('../src/services/grievances.js'))
    migration = await import('../scripts/migrations/workflowExtension.js')
    await mongoose.connection
      .collection('itdas')
      .insertOne({ _id: itdaId, code: 'TST', name: 'Test ITDA', stateId, isActive: true })
  })

  afterAll(async () => {
    if (mongoose.connection.readyState) {
      await mongoose.connection.dropDatabase()
      await mongoose.disconnect()
    }
  })

  test('ten concurrent sanctions: one succeeds, nine get 409, one history entry', async () => {
    const application = await insertApplication('state_approved')
    const results = await Promise.allSettled(
      Array.from({ length: 10 }, (_, index) =>
        transitionApplicationExtended({
          application,
          toStatus: 'sanctioned',
          actor: admin,
          request: {},
          set: { sanction: { amount: 1000 + index, sanctionedAt: new Date() } },
        }),
      ),
    )
    const fulfilled = results.filter((result) => result.status === 'fulfilled')
    const rejected = results.filter((result) => result.status === 'rejected')
    expect(fulfilled).toHaveLength(1)
    expect(rejected).toHaveLength(9)
    expect(rejected.every((result) => result.reason.status === 409)).toBe(true)

    const stored = await Application.findById(application._id).lean()
    expect(stored.status).toBe('sanctioned')
    expect(stored.statusHistory.filter((entry) => entry.status === 'sanctioned')).toHaveLength(1)
    expect(await AuditLog.countDocuments({ entityId: String(application._id) })).toBe(1)
    expect(
      await Notification.countDocuments({ userId: student._id, 'target.status': 'sanctioned' }),
    ).toBe(1)
  })

  test('grievance gets an SLA date and escalates once it is overdue', async () => {
    const grievance = await createGrievance({
      student,
      body: {
        category: 'application_delay',
        subject: 'No response',
        description: 'Waiting for weeks.',
      },
      request: {},
    })
    expect(grievance.grievanceNo).toMatch(/^GRV-\d{4}-\d{6}$/)
    expect(grievance.level).toBe('itda')
    expect(grievance.stateId).toEqual(stateId)

    const later = new Date(grievance.slaDueAt.getTime() + 60_000)
    const [first, second] = await Promise.all([
      runGrievanceEscalations({ now: later }),
      runGrievanceEscalations({ now: later }),
    ])
    expect(first.escalated + second.escalated).toBe(1)
    const stored = await Grievance.findById(grievance._id).lean()
    expect(stored).toEqual(expect.objectContaining({ level: 'state', status: 'escalated' }))
    expect(stored.escalations).toHaveLength(1)
  })

  test('migration: dry run writes nothing; down and up are reversible and idempotent', async () => {
    const lines = []
    const log = (line) => lines.push(line)
    const paid = await insertApplication('paid')
    const appealed = await insertApplication('appealed', {
      statusHistory: [{ status: 'submitted' }, { status: 'itda_rejected' }, { status: 'appealed' }],
    })
    const before = await Application.find({ _id: { $in: [paid._id, appealed._id] } })
      .sort({ _id: 1 })
      .lean()

    await migration.down(mongoose.connection.db, { dryRun: true, log })
    expect(lines.join('\n')).toMatch(/\[dry run\]/)
    expect((await Application.findById(paid._id).lean()).status).toBe('paid')

    const firstDown = await migration.down(mongoose.connection.db, { log })
    expect(firstDown.applicationsMoved).toBeGreaterThanOrEqual(2)
    expect(firstDown.grievancesCollection).toBe('kept')
    expect((await Application.findById(paid._id).lean()).status).toBe('state_approved')
    expect((await Application.findById(appealed._id).lean()).status).toBe('itda_rejected')
    expect((await migration.down(mongoose.connection.db, { log })).applicationsMoved).toBe(0)

    const firstUp = await migration.up(mongoose.connection.db, { log })
    expect(firstUp.applicationsRestored).toBeGreaterThanOrEqual(2)
    const after = await Application.find({ _id: { $in: [paid._id, appealed._id] } })
      .sort({ _id: 1 })
      .lean()
    expect(after.map(({ status, statusHistory }) => ({ status, statusHistory }))).toEqual(
      before.map(({ status, statusHistory }) => ({ status, statusHistory })),
    )
    const secondUp = await migration.up(mongoose.connection.db, { log })
    expect(secondUp).toEqual({ indexesCreated: 0, applicationsRestored: 0, applicationsSkipped: 0 })
    const record = await mongoose.connection
      .collection('migrations')
      .findOne({ _id: migration.migrationId })
    expect(record.state).toBe('up')
  })
})
