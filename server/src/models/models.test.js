import assert from 'node:assert/strict'
import test from 'node:test'
import mongoose from 'mongoose'
import Application from './Application.js'
import Counter from './Counter.js'
import Notification from './Notification.js'
import Scheme from './Scheme.js'
import StudentProfile from './StudentProfile.js'

const objectId = () => new mongoose.Types.ObjectId()

test('scheme validates date ranges and eligibility age bounds', async () => {
  const scheme = new Scheme({
    title: 'Sample',
    description: 'Sample scheme description',
    department: 'Youth Development',
    eligibility: { ageRange: { min: 30, max: 18 } },
    requiredDocuments: ['Identity proof'],
    startDate: new Date('2026-12-31'),
    endDate: new Date('2026-01-01'),
    benefits: 'Training support',
    createdBy: objectId(),
  })

  await assert.rejects(scheme.validate(), (error) => {
    assert.ok(error.errors.endDate)
    assert.ok(error.errors['eligibility.ageRange.max'])
    return true
  })
})

test('application numbers are generated atomically using the year counter', async () => {
  const originalFindOneAndUpdate = Counter.findOneAndUpdate
  let counterFilter
  let counterUpdate
  Counter.findOneAndUpdate = async (filter, update) => {
    counterFilter = filter
    counterUpdate = update
    return { sequence: 42 }
  }

  try {
    const application = new Application({
      applicationNo: 'USER-SUPPLIED',
      studentId: objectId(),
      schemeId: objectId(),
      itdaId: objectId(),
      districtId: objectId(),
    })
    await application.validate()
    assert.match(application.applicationNo, /^YUV-\d{4}-000042$/)
    const generatedNumber = application.applicationNo
    await application.validate()
    assert.equal(application.applicationNo, generatedNumber)
    assert.equal(counterFilter._id, `application:${new Date().getFullYear()}`)
    assert.equal(counterUpdate.$inc.sequence, 1)
  } finally {
    Counter.findOneAndUpdate = originalFindOneAndUpdate
  }
})

test('student profile accepts only Aadhaar final-four digits and has no full Aadhaar field', async () => {
  assert.equal(StudentProfile.schema.path('aadhaar'), undefined)

  const profile = new StudentProfile({
    userId: objectId(),
    aadhaarLast4: '123',
    dob: new Date('2005-01-01'),
    gender: 'female',
    category: 'ST',
    education: 'Intermediate',
    district: objectId(),
    mandal: objectId(),
    village: objectId(),
    itdaId: objectId(),
  })

  await assert.rejects(profile.validate(), (error) => {
    assert.ok(error.errors.aadhaarLast4)
    return true
  })
})

test('student profile stores youth details separately from account fields', async () => {
  const profile = new StudentProfile({
    userId: objectId(),
    profileData: {
      dateOfBirth: new Date('2000-01-01'),
      gender: 'female',
      category: 'ST',
      district: 'District',
      itdaId: 'paderu',
      mandalId: '04845',
      villageId: '584104',
      qualification: 'degree',
      address: 'Village address',
      interests: ['jobs'],
    },
  })

  await profile.validate()
  assert.equal(profile.fullName, undefined)
  assert.equal(profile.profileData.itdaId, 'paderu')
})

test('notification supports scoped targets and synchronizes legacy read state', async () => {
  const notification = new Notification({
    targetScope: 'district',
    targetDistrictId: objectId(),
    title: 'Sample notice',
    message: 'A sample notice for district students.',
    createdBy: objectId(),
    readAt: new Date(),
  })

  await notification.validate()
  assert.equal(notification.isRead, true)
  assert.equal(notification.recipientId, null)

  notification.isRead = false
  await notification.validate()
  assert.equal(notification.readAt, null)
})
