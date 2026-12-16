import 'dotenv/config'
import bcrypt from 'bcrypt'
import mongoose from 'mongoose'
import District from '../src/models/District.js'
import Itda from '../src/models/Itda.js'
import Mandal from '../src/models/Mandal.js'
import Scheme from '../src/models/Scheme.js'
import State from '../src/models/State.js'
import StudentProfile from '../src/models/StudentProfile.js'
import User from '../src/models/User.js'
import Village from '../src/models/Village.js'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

function requireSeedPassword(name) {
  const password = process.env[name]
  if (!password || password.length < 12) {
    throw new Error(`${name} must be set to a password with at least 12 characters.`)
  }
  return password
}

async function upsert(Model, filter, values) {
  return Model.findOneAndUpdate(
    filter,
    { $set: values },
    { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true },
  )
}

export async function seedYuvatha() {
  const adminPassword = requireSeedPassword('SEED_ADMIN_PASSWORD')
  const studentPassword = requireSeedPassword('SEED_STUDENT_PASSWORD')
  const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI
  if (!mongoUri) throw new Error('Set MONGO_URI in server/.env before running the demo seed.')

  await mongoose.connect(mongoUri)

  try {
    const [adminPasswordHash, studentPasswordHash] = await Promise.all([
      bcrypt.hash(adminPassword, 12),
      bcrypt.hash(studentPassword, 12),
    ])

    const state = await upsert(State, { code: 'AP' }, { code: 'AP', name: 'Andhra Pradesh' })
    const districts = await Promise.all([
      upsert(
        District,
        { stateId: state._id, code: 'ASR' },
        { stateId: state._id, code: 'ASR', name: 'Alluri Sitharama Raju' },
      ),
      upsert(
        District,
        { stateId: state._id, code: 'NEL' },
        { stateId: state._id, code: 'NEL', name: 'Sri Potti Sriramulu Nellore' },
      ),
    ])
    const districtByCode = new Map(districts.map((district) => [district.code, district]))

    const itdas = await Promise.all([
      upsert(
        Itda,
        { code: 'paderu' },
        {
          code: 'paderu',
          name: 'Paderu',
          hq: 'Paderu',
          hqTown: 'Paderu',
          headquarters: 'Paderu',
          district: districtByCode.get('ASR').name,
          districtCode: 'ASR',
          districtId: districtByCode.get('ASR')._id,
          state: state.name,
          stateId: state._id,
          isActive: true,
        },
      ),
      upsert(
        Itda,
        { code: 'nellore' },
        {
          code: 'nellore',
          name: 'Nellore',
          hq: 'Nellore',
          hqTown: 'Nellore',
          headquarters: 'Nellore',
          district: districtByCode.get('NEL').name,
          districtCode: 'NEL',
          districtId: districtByCode.get('NEL')._id,
          state: state.name,
          stateId: state._id,
          isActive: true,
        },
      ),
    ])
    const itdaByCode = new Map(itdas.map((itda) => [itda.code, itda]))

    const adminSpecs = [
      {
        name: 'Yuvatha Super Admin',
        email: 'superadmin@yuvatha.example',
        mobile: '+919999990001',
        role: 'super_admin',
      },
      {
        name: 'Yuvatha State Admin',
        email: 'stateadmin@yuvatha.example',
        mobile: '+919999990002',
        role: 'state_admin',
        assignedState: state._id,
      },
      {
        name: 'Paderu ITDA Admin',
        email: 'paderu.admin@yuvatha.example',
        mobile: '+919999990003',
        role: 'itda_admin',
        assignedState: state._id,
        assignedItda: itdaByCode.get('paderu')._id,
        itdaId: 'paderu',
        itdaName: 'Paderu',
      },
      {
        name: 'Nellore ITDA Admin',
        email: 'nellore.admin@yuvatha.example',
        mobile: '+919999990004',
        role: 'itda_admin',
        assignedState: state._id,
        assignedItda: itdaByCode.get('nellore')._id,
        itdaId: 'nellore',
        itdaName: 'Nellore',
      },
    ]

    const admins = await Promise.all(
      adminSpecs.map(({ name, email, mobile, role, ...assignments }) =>
        upsert(
          User,
          { email },
          {
            name,
            fullName: name,
            email,
            mobile,
            passwordHash: adminPasswordHash,
            role,
            status: 'active',
            isActive: true,
            isVerified: true,
            ...assignments,
          },
        ),
      ),
    )
    const stateAdmin = admins.find((admin) => admin.role === 'state_admin')

    const locationSpecs = [
      {
        itda: itdaByCode.get('paderu'),
        district: districtByCode.get('ASR'),
        mandalCode: 'SEED-PADERU-001',
        mandalName: 'Paderu Sample Mandal',
        villageCode: 'SEED-PADERU-V001',
        villageName: 'Paderu Sample Village',
      },
      {
        itda: itdaByCode.get('paderu'),
        district: districtByCode.get('ASR'),
        mandalCode: 'SEED-PADERU-002',
        mandalName: 'Hukumpeta Sample Mandal',
        villageCode: 'SEED-PADERU-V002',
        villageName: 'Hukumpeta Sample Village',
      },
      {
        itda: itdaByCode.get('nellore'),
        district: districtByCode.get('NEL'),
        mandalCode: 'SEED-NELLORE-001',
        mandalName: 'Nellore Sample Mandal',
        villageCode: 'SEED-NELLORE-V001',
        villageName: 'Nellore Sample Village',
      },
      {
        itda: itdaByCode.get('nellore'),
        district: districtByCode.get('NEL'),
        mandalCode: 'SEED-NELLORE-002',
        mandalName: 'Kovur Sample Mandal',
        villageCode: 'SEED-NELLORE-V002',
        villageName: 'Kovur Sample Village',
      },
    ]

    const locations = await Promise.all(
      locationSpecs.map(async (location) => {
        const mandal = await upsert(
          Mandal,
          { itdaId: location.itda._id, code: location.mandalCode },
          {
            itdaId: location.itda._id,
            stateId: state._id,
            districtId: location.district._id,
            code: location.mandalCode,
            name: location.mandalName,
            villageCount: 1,
          },
        )
        const village = await upsert(
          Village,
          { lgdCode: location.villageCode },
          {
            lgdCode: location.villageCode,
            code: location.villageCode,
            name: location.villageName,
            stateId: state._id,
            districtId: location.district._id,
            itdaId: location.itda._id,
            mandalId: mandal._id,
          },
        )
        return { ...location, mandal, village }
      }),
    )

    const year = new Date().getFullYear()
    const schemes = await Promise.all([
      upsert(
        Scheme,
        { department: 'Youth Development', title: 'Youth Skills Scholarship' },
        {
          title: 'Youth Skills Scholarship',
          description: 'Sample support for eligible students enrolling in approved skill training.',
          department: 'Youth Development',
          eligibility: {
            ageRange: { min: 18, max: 29 },
            categories: ['SC', 'ST', 'BC', 'OC'],
            education: ['Intermediate', 'Degree'],
            districts: districts.map((district) => district._id),
            itdas: itdas.map((itda) => itda._id),
          },
          requiredDocuments: ['Identity proof', 'Education certificate', 'Residence certificate'],
          startDate: new Date(`${year}-01-01T00:00:00.000Z`),
          endDate: new Date(`${year}-12-31T23:59:59.999Z`),
          benefits: 'Training tuition support and career guidance.',
          status: 'active',
          createdBy: stateAdmin._id,
        },
      ),
      upsert(
        Scheme,
        { department: 'Higher Education', title: 'Tribal Higher Education Support' },
        {
          title: 'Tribal Higher Education Support',
          description: 'Sample assistance for eligible students continuing higher education.',
          department: 'Higher Education',
          eligibility: {
            ageRange: { min: 17, max: 30 },
            categories: ['ST'],
            education: ['Intermediate', 'Degree'],
            districts: [districtByCode.get('ASR')._id],
            itdas: [itdaByCode.get('paderu')._id],
          },
          requiredDocuments: ['Identity proof', 'Admission proof', 'Education certificate'],
          startDate: new Date(`${year}-01-01T00:00:00.000Z`),
          endDate: new Date(`${year}-12-31T23:59:59.999Z`),
          benefits: 'Education-related support as determined by the department.',
          status: 'draft',
          createdBy: stateAdmin._id,
        },
      ),
    ])

    const studentSpecs = [
      {
        name: 'Sample Student One',
        email: 'student1@yuvatha.example',
        mobile: '+919999990005',
        index: 0,
      },
      {
        name: 'Sample Student Two',
        email: 'student2@yuvatha.example',
        mobile: '+919999990006',
        index: 2,
      },
    ]
    const students = await Promise.all(
      studentSpecs.map(async ({ name, email, mobile, index }) => {
        const user = await upsert(
          User,
          { email },
          {
            name,
            fullName: name,
            email,
            mobile,
            passwordHash: studentPasswordHash,
            role: 'student',
            status: 'active',
            isActive: true,
            isVerified: true,
            assignedState: state._id,
            assignedItda: locations[index].itda._id,
            itdaId: locations[index].itda.code,
            itdaName: locations[index].itda.name,
          },
        )

        await upsert(
          StudentProfile,
          { userId: user._id },
          {
            userId: user._id,
            aadhaarLast4: index === 0 ? '0001' : '0002',
            dob: new Date('2005-10-12T00:00:00.000Z'),
            gender: index === 0 ? 'female' : 'male',
            category: index === 0 ? 'ST' : 'BC',
            education: 'Intermediate',
            district: locations[index].district._id,
            mandal: locations[index].mandal._id,
            village: locations[index].village._id,
            itdaId: locations[index].itda._id,
            address: 'Sample address for local development only',
            profileCompletePercent: 80,
          },
        )

        return user
      }),
    )

    return { state, districts, itdas, admins, locations, schemes, students }
  } finally {
    await mongoose.disconnect()
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  seedYuvatha()
    .then(({ admins, districts, locations, schemes, students }) => {
      console.info(
        `Yuvatha demo seed complete: ${admins.length} admins, ${districts.length} districts, ${locations.length} mandals/villages, ${schemes.length} schemes, ${students.length} students.`,
      )
    })
    .catch((error) => {
      console.error(`Yuvatha demo seed failed: ${error.message}`)
      process.exitCode = 1
    })
}
