import assert from 'node:assert/strict'
import test from 'node:test'
import mongoose from 'mongoose'
import { evaluateSchemeEligibility, schemeBannerMimeType, schemeFields } from './schemeManagement.js'

const id = () => new mongoose.Types.ObjectId()

function completeInput(overrides = {}) {
  return {
    title: 'Youth skills support',
    description: 'Training support for eligible youth.',
    department: 'Tribal Welfare',
    category: 'training',
    schemeType: 'itda',
    targetItdaId: String(id()),
    targetMandalId: String(id()),
    benefits: 'Training fees and travel support.',
    startDate: '2027-01-01',
    endDate: '2027-06-30',
    availableSeats: 75,
    selectionCriteria: 'Merit and household income.',
    contactDetails: 'ITDA office, 08999 123456',
    requiredDocuments: ['Education certificate', 'Caste certificate'],
    eligibility: {
      ageRange: { min: 18, max: 30 },
      categories: ['ST'],
      education: ['Intermediate', 'Degree'],
      districts: [],
      itdas: [],
    },
    status: 'draft',
    ...overrides,
  }
}

test('scheme fields preserve Phase 1 metadata and parse target references', () => {
  const fields = schemeFields(completeInput())
  assert.equal(fields.category, 'training')
  assert.equal(fields.schemeType, 'itda')
  assert.equal(fields.availableSeats, 75)
  assert.equal(fields.selectionCriteria, 'Merit and household income.')
  assert.equal(fields.contactDetails, 'ITDA office, 08999 123456')
  assert.equal(fields.status, 'draft')
  assert.ok(fields.targetItdaId instanceof mongoose.Types.ObjectId)
  assert.ok(fields.targetMandalId instanceof mongoose.Types.ObjectId)
  assert.equal(fields.endDate.toISOString(), '2027-06-30T23:59:59.999Z')
})

test('scheme fields accept new approval workflow statuses', () => {
  for (const status of ['pending_approval', 'approved', 'rejected']) {
    assert.equal(schemeFields(completeInput({ status })).status, status)
  }
})

test('scheme fields reject unsupported categories, types, and statuses', () => {
  assert.throws(() => schemeFields(completeInput({ category: 'other' })), { status: 400 })
  assert.throws(() => schemeFields(completeInput({ schemeType: 'private' })), { status: 400 })
  assert.throws(() => schemeFields(completeInput({ status: 'published' })), { status: 400 })
})

test('scheme fields reject invalid dates, age bounds, and seat values', () => {
  assert.throws(() => schemeFields(completeInput({ endDate: '2026-12-31' })), { status: 400 })
  assert.throws(
    () => schemeFields(completeInput({ eligibility: { ageRange: { min: 31 }, categories: [] } })),
    { status: 400 },
  )
  assert.throws(() => schemeFields(completeInput({ availableSeats: 1.5 })), { status: 400 })
})

test('scheme source verification requires an official URL and resets when source data changes', () => {
  assert.throws(() => schemeFields(completeInput({ sourceVerified: true })), { status: 400 })

  const verified = schemeFields(
    completeInput({
      officialUrl: 'https://official.gov.in/scheme',
      sourceName: 'Government department',
      sourceVerified: true,
    }),
  )
  assert.equal(verified.sourceVerified, true)

  const changed = schemeFields(
    { officialUrl: 'https://another.gov.in/scheme' },
    {
      ...verified,
      sourceVerified: true,
      officialUrl: 'https://official.gov.in/scheme',
    },
  )
  assert.equal(changed.sourceVerified, false)
  assert.equal(changed.sourceCheckedAt, null)
})

test('scheme eligibility accepts equivalent degree names and reports mismatches', () => {
  const profile = {
    dob: new Date('2000-01-01'),
    gender: 'female',
    category: 'ST',
    education: 'B.Tech',
    district: id(),
    mandal: id(),
    village: id(),
    itdaId: id(),
    address: 'Village address',
  }
  const scheme = {
    eligibility: {
      ageRange: { min: 18, max: 30 },
      categories: ['ST'],
      education: ['Degree'],
      districts: [],
      itdas: [],
    },
  }
  assert.equal(evaluateSchemeEligibility(profile, scheme).eligible, true)
  scheme.eligibility.education = ['Postgraduate']
  assert.equal(evaluateSchemeEligibility(profile, scheme).eligible, false)
})

test('scheme banner type is derived from JPG or PNG filename when browser MIME is missing', () => {
  assert.equal(schemeBannerMimeType({ originalname: 'Yuvatha AP Tribal Youth Opportunities.png', mimetype: '' }), 'image/png')
  assert.equal(schemeBannerMimeType({ originalname: 'banner.jpeg', mimetype: 'application/octet-stream' }), 'image/jpeg')
  assert.equal(schemeBannerMimeType({ originalname: 'banner.pdf', mimetype: 'image/png' }), '')
})
