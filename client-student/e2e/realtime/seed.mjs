// Seeds a throwaway database for the real-time end-to-end test: one State, two ITDAs, a student in
// ITDA A with an application under review, and the ITDA A administrator who acts on it.
// Refuses to touch any database whose name does not contain "_e2e", because it drops it first.
import { writeFileSync } from 'node:fs'
import { URL } from 'node:url'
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
  student: { mobile: '9000000777', password: 'Student@12345' },
  itdaAdmin: { loginId: 'ITDA-E2E-RT', password: 'ItdaAdmin@12345' },
}

export async function seedRealtimeDatabase({ uri, outputFile }) {
  const dbName = new URL(uri).pathname.replace(/^\//, '')
  if (!dbName.includes('_e2e')) {
    throw new Error(`Refusing to reset "${dbName}": the e2e database name must contain "_e2e".`)
  }
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 })
  try {
    await mongoose.connection.dropDatabase()
    await Promise.all([User, Application, Itda, Document].map((model) => model.init()))

    const state = await State.create({ code: 'AP', name: 'Andhra Pradesh' })
    const district = await District.create({
      code: 'E2E',
      name: 'E2E District',
      stateId: state._id,
    })
    const [itdaA, itdaB] = await Itda.create([
      { code: 'e2e-itda-a', name: 'E2E ITDA A', hq: 'A', district: 'E2E', stateId: state._id },
      { code: 'e2e-itda-b', name: 'E2E ITDA B', hq: 'B', district: 'E2E', stateId: state._id },
    ])
    const [studentHash, adminHash] = await Promise.all([
      bcrypt.hash(credentials.student.password, 10),
      bcrypt.hash(credentials.itdaAdmin.password, 10),
    ])
    const student = await User.create({
      name: 'E2E Student',
      fullName: 'E2E Student',
      mobile: `+91${credentials.student.mobile}`,
      passwordHash: studentHash,
      role: 'student',
      isVerified: true,
      itdaId: itdaA.code,
    })
    const itdaAdmin = await User.create({
      name: 'E2E ITDA Admin',
      fullName: 'E2E ITDA Admin',
      mobile: '+919000000778',
      loginId: credentials.itdaAdmin.loginId,
      passwordHash: adminHash,
      role: 'itda_admin',
      isVerified: true,
      assignedItda: itdaA._id,
      itdaId: itdaA.code,
    })
    const scheme = await Scheme.create({
      title: 'E2E Skills Grant',
      description: 'Scheme used by the real-time end-to-end test.',
      department: 'Tribal Welfare',
      benefits: 'Training support',
      requiredDocuments: ['Fee receipt'],
      startDate: new Date(Date.now() - 86_400_000),
      endDate: new Date(Date.now() + 30 * 86_400_000),
      status: 'active',
      createdBy: itdaAdmin._id,
    })
    const application = await Application.create({
      studentId: student._id,
      schemeId: scheme._id,
      itdaId: itdaA._id,
      districtId: district._id,
      status: 'under_itda_review',
      statusHistory: [
        { status: 'submitted', by: student._id, at: new Date(Date.now() - 3_600_000) },
        { status: 'under_itda_review', by: itdaAdmin._id, at: new Date(Date.now() - 1_800_000) },
      ],
    })
    const document = await Document.create({
      applicationId: application._id,
      type: 'Fee receipt',
      fileUrl: '/private/00000000-0000-4000-8000-000000000000.pdf',
    })
    application.documents = [document._id]
    await application.save()

    const seeded = {
      applicationId: String(application._id),
      applicationNo: application.applicationNo,
      otherItdaId: String(itdaB._id),
      credentials,
    }
    if (outputFile) writeFileSync(outputFile, JSON.stringify(seeded, null, 2))
    return seeded
  } finally {
    await mongoose.disconnect()
  }
}
