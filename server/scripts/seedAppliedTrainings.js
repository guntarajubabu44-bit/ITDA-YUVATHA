import 'dotenv/config'
import mongoose from 'mongoose'
import OpportunityApplication from '../src/models/OpportunityApplication.js'
import Training from '../src/models/Training.js'
import User from '../src/models/User.js'

const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI
if (!mongoUri) throw new Error('Set MONGO_URI before seeding applied trainings.')

const mobile = process.argv[2] || '+917569321928'
const now = new Date()

const trainings = [
  {
    title: 'Digital Literacy and Computer Basics',
    description: 'Learn computer basics, internet use, email, and digital documents.',
    status: 'applied',
  },
  {
    title: 'Organic Farming and Nursery Management',
    description: 'Training in organic cultivation, composting, and nursery operations.',
    status: 'shortlisted',
  },
  {
    title: 'Tailoring and Embroidery Skills',
    description: 'Learn garment stitching, measuring, alterations, and basic embroidery.',
    status: 'applied',
  },
  {
    title: 'Light Motor Vehicle Driving Training',
    description: 'Practical and theory sessions for light-motor-vehicle driving.',
    status: 'selected',
  },
  {
    title: 'Hospitality and Customer Service Training',
    description: 'Food service, housekeeping, communication, and customer-care skills.',
    status: 'rejected',
  },
]

await mongoose.connect(mongoUri)

try {
  const student = await User.findOne({ mobile })
  if (!student) throw new Error(`Student with mobile ${mobile} was not found.`)

  const admin =
    (await User.findOne({ role: 'super_admin' })) ||
    (await User.findOne({ role: 'itda_admin', assignedItda: { $exists: true } }))
  if (!admin) throw new Error('No administrator account is available for audit ownership.')

  for (const [index, spec] of trainings.entries()) {
    const training =
      (await Training.findOne({ title: spec.title })) ||
      (await Training.create({
        title: spec.title,
        description: spec.description,
        type: 'training',
        status: 'published',
        startsAt: new Date(now.getTime() + (18 + index * 4) * 86_400_000),
        endDate: new Date(now.getTime() + (32 + index * 4) * 86_400_000),
        deadline: new Date(now.getTime() + 12 * 86_400_000),
        seats: [40, 35, 30, 25, 45][index],
        channels: ['dashboard'],
        scheduledAt: null,
        publishedAt: now,
        recipientCount: 1,
        createdBy: admin._id,
        target: {
          itdaCode: 'kr-puram',
          itdaCodes: ['kr-puram'],
          ageMin: 18,
          ageMax: 35,
          qualifications: [],
          interests: [],
          gender: '',
        },
      }))

    const existing = await OpportunityApplication.findOne({
      studentId: student._id,
      trainingId: training._id,
    })
    if (existing) continue

    await OpportunityApplication.create({
      studentId: student._id,
      trainingId: training._id,
      itdaCode: 'kr-puram',
      status: spec.status,
      statusHistory: [
        { status: 'applied', by: student._id, at: new Date(now.getTime() - (30 - index * 5) * 86_400_000) },
        { status: spec.status, by: admin._id, at: new Date(now.getTime() - 2 * 86_400_000) },
      ],
    })
  }

  console.log(`Seeded 5 applied trainings for ${student.fullName || student.name}.`)
} finally {
  await mongoose.disconnect()
}
