// Seeds a throwaway database for the per-role admin flows: one State with two districts, one ITDA,
// an administrator for each role, and applications at each stage the three workspaces act on.
// Refuses any database whose name does not contain "_e2e", because it drops it first.
import { Buffer } from 'node:buffer'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, URL } from 'node:url'
import bcrypt from 'bcrypt'
import mongoose from 'mongoose'
import Application from '../../../server/src/models/Application.js'
import District from '../../../server/src/models/District.js'
import Document from '../../../server/src/models/Document.js'
import Itda from '../../../server/src/models/Itda.js'
import Scheme from '../../../server/src/models/Scheme.js'
import State from '../../../server/src/models/State.js'
import User from '../../../server/src/models/User.js'

export const credentials = {
  itda: { mobile: '9000000781', password: 'ItdaReview@12345' },
  state: { mobile: '9000000782', password: 'StateBoard@12345' },
  super: { mobile: '9000000783', password: 'SuperCenter@12345' },
}

// The server serves private files only from server/private-uploads, by UUID name. These are
// written for the run and removed by removeSeedFiles().
const uploads = resolve(dirname(fileURLToPath(import.meta.url)), '../../../server/private-uploads')
const fileNames = [
  'e2e00000-0000-4000-8000-000000000001.png',
  'e2e00000-0000-4000-8000-000000000002.png',
  'e2e00000-0000-4000-8000-000000000003.png',
  'e2e00000-0000-4000-8000-000000000004.png',
]
// A 1×1 PNG: enough for the viewer to render an image it can zoom and rotate.
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
)

export function removeSeedFiles() {
  for (const name of fileNames) rmSync(join(uploads, name), { force: true })
}

export async function seedAdminDatabase({ uri }) {
  const dbName = new URL(uri).pathname.replace(/^\//, '')
  if (!dbName.includes('_e2e')) {
    throw new Error(`Refusing to reset "${dbName}": the e2e database name must contain "_e2e".`)
  }
  mkdirSync(uploads, { recursive: true })
  for (const name of fileNames) writeFileSync(join(uploads, name), png)

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 })
  try {
    await mongoose.connection.dropDatabase()
    await Promise.all([User, Application, Itda, Document, District].map((model) => model.init()))

    const state = await State.create({ code: 'AP', name: 'Andhra Pradesh' })
    const [asr, vizag] = await District.create([
      { code: 'ASR', name: 'Alluri Sitharama Raju', stateId: state._id },
      { code: 'VSP', name: 'Visakhapatnam', stateId: state._id },
    ])
    const itda = await Itda.create({
      code: 'e2e-paderu',
      name: 'E2E Paderu ITDA',
      hq: 'Paderu',
      district: asr.name,
      districtId: asr._id,
      stateId: state._id,
    })
    const hash = (password) => bcrypt.hash(password, 10)
    const admin = async (role, values, password) =>
      User.create({
        role,
        passwordHash: await hash(password),
        isVerified: true,
        isActive: true,
        status: 'active',
        ...values,
      })
    const itdaAdmin = await admin(
      'itda_admin',
      {
        name: 'E2E ITDA Reviewer',
        fullName: 'E2E ITDA Reviewer',
        mobile: `+91${credentials.itda.mobile}`,
        assignedItda: itda._id,
        itdaId: itda.code,
      },
      credentials.itda.password,
    )
    await admin(
      'state_admin',
      {
        name: 'E2E State Officer',
        fullName: 'E2E State Officer',
        mobile: `+91${credentials.state.mobile}`,
        assignedState: state._id,
      },
      credentials.state.password,
    )
    await admin(
      'super_admin',
      {
        name: 'E2E Super Admin',
        fullName: 'E2E Super Admin',
        mobile: `+91${credentials.super.mobile}`,
      },
      credentials.super.password,
    )
    // An account the Command Center may deactivate without affecting the other flows.
    await admin(
      'itda_admin',
      {
        name: 'E2E Spare Admin',
        fullName: 'E2E Spare Admin',
        mobile: '+919000000784',
        assignedItda: itda._id,
        itdaId: itda.code,
      },
      'SpareAdmin@12345',
    )

    const studentHash = await hash('Student@12345')
    const students = await User.create(
      ['Lakshmi Korra', 'Ravi Gemmeli', 'Sita Vanthala', 'Arjun Killo'].map((name, index) => ({
        name,
        fullName: name,
        mobile: `+9190000008${index}${index}`,
        passwordHash: studentHash,
        role: 'student',
        isVerified: true,
        itdaId: itda.code,
        assignedItda: itda._id,
        mandal: 'Paderu',
        village: 'Minumuluru',
      })),
    )
    const scheme = await Scheme.create({
      title: 'E2E Skills Grant',
      description: 'Scheme used by the admin end-to-end flows.',
      department: 'Tribal Welfare',
      benefits: 'Training support',
      requiredDocuments: ['Fee receipt', 'Income certificate'],
      startDate: new Date(Date.now() - 86_400_000),
      endDate: new Date(Date.now() + 30 * 86_400_000),
      status: 'active',
      createdBy: itdaAdmin._id,
    })

    const hoursAgo = (hours) => new Date(Date.now() - hours * 3_600_000)
    let file = 0
    async function application(student, status, documents, extraHistory = []) {
      const record = await Application.create({
        studentId: student._id,
        schemeId: scheme._id,
        itdaId: itda._id,
        districtId: asr._id,
        status,
        statusHistory: [
          { status: 'submitted', by: student._id, at: hoursAgo(6) },
          { status: 'under_itda_review', by: itdaAdmin._id, at: hoursAgo(5) },
          ...extraHistory,
        ],
      })
      const created = await Document.create(
        documents.map(([type, verifiedStatus]) => ({
          applicationId: record._id,
          type,
          verifiedStatus,
          ...(verifiedStatus === 'verified' ? { verifiedBy: itdaAdmin._id } : {}),
          fileUrl: `/private/${fileNames[file++ % fileNames.length]}`,
        })),
      )
      record.documents = created.map((document) => document._id)
      await record.save()
      return record
    }

    // ITDA Review Desk: one to verify document by document and forward, one ready to bulk forward.
    const toReview = await application(students[0], 'under_itda_review', [
      ['Fee receipt', 'pending'],
      ['Income certificate', 'pending'],
    ])
    const ready = await application(students[1], 'under_itda_review', [
      ['Fee receipt', 'verified'],
      ['Income certificate', 'verified'],
    ])
    // State Decision Board: two forwarded applications awaiting a decision.
    const forwarded = {
      status: 'itda_verified',
      by: itdaAdmin._id,
      at: hoursAgo(2),
      remark: 'All documents in order.',
    }
    const awaitingOne = await application(
      students[2],
      'itda_verified',
      [
        ['Fee receipt', 'verified'],
        ['Income certificate', 'verified'],
      ],
      [forwarded],
    )
    const awaitingTwo = await application(
      students[3],
      'itda_verified',
      [
        ['Fee receipt', 'verified'],
        ['Income certificate', 'verified'],
      ],
      [forwarded],
    )

    return {
      credentials,
      districts: { asr: String(asr._id), vizag: String(vizag._id) },
      applications: {
        toReview: toReview.applicationNo,
        ready: ready.applicationNo,
        awaitingOne: awaitingOne.applicationNo,
        awaitingTwo: awaitingTwo.applicationNo,
      },
    }
  } finally {
    await mongoose.disconnect()
  }
}
