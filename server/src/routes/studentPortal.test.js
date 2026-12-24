import assert from 'node:assert/strict'
import test from 'node:test'
import {
  activeSchemeFilter,
  applicantSnapshot,
  closedSchemeFilter,
  declarationConfirmed,
  publicScheme,
  publicApplication,
} from './studentPortal.js'

test('student scheme API only selects active schemes whose dates include now', () => {
  const before = new Date()
  const filter = activeSchemeFilter()
  const after = new Date()

  assert.equal(filter.status, 'active')
  assert.ok(filter.startDate.$lte >= before && filter.startDate.$lte <= after)
  assert.ok(filter.endDate.$gte >= before && filter.endDate.$gte <= after)
  for (const hiddenStatus of ['draft', 'pending_approval', 'approved', 'rejected', 'closed']) {
    assert.notEqual(filter.status, hiddenStatus)
  }
})

test('student closed-scheme filter includes only manually closed or expired active schemes', () => {
  const now = new Date('2026-10-10T00:00:00.000Z')
  const filter = closedSchemeFilter(now)

  assert.deepEqual(filter, {
    $or: [{ status: 'closed' }, { status: 'active', endDate: { $lt: now } }],
  })
})

test('student scheme detail serializes only public fields and preserves date bounds', () => {
  const startDate = new Date('2026-12-01T00:00:00.000Z')
  const endDate = new Date('2026-12-31T23:59:59.999Z')
  const result = publicScheme(
    {
      _id: '507f1f77bcf86cd799439012',
      title: 'Test scheme',
      description: 'Test description',
      department: 'Tribal Welfare',
      status: 'active',
      startDate,
      endDate,
      eligibility: {},
      requiredDocuments: [],
    },
    new Date('2026-10-10T00:00:00.000Z'),
  )

  assert.equal(result.id, '507f1f77bcf86cd799439012')
  assert.equal(result.startDate, startDate)
  assert.equal(result.endDate, endDate)
  assert.equal(result.status, 'active')
  assert.equal(result.isClosed, false)
  assert.equal(Object.hasOwn(result, 'ownerItdaId'), false)
  assert.equal(Object.hasOwn(result, 'createdBy'), false)
})

function application(status) {
  const decisionAt = new Date('2026-10-03T10:00:00.000Z')
  return {
    _id: '507f1f77bcf86cd799439012',
    applicationNo: 'YV-2026-001',
    status,
    createdAt: new Date('2026-10-01T10:00:00.000Z'),
    updatedAt: decisionAt,
    itdaId: { name: 'Example ITDA' },
    schemeId: { _id: '507f1f77bcf86cd799439013', title: 'Youth Scheme' },
    statusHistory: [
      { status: 'submitted', at: new Date('2026-10-01T10:00:00.000Z') },
      { status: 'itda_verified', at: new Date('2026-10-02T10:00:00.000Z') },
      { status, at: decisionAt, remark: 'State decision details' },
    ],
    remarks: [{ at: decisionAt, remark: 'State decision details' }],
  }
}

test('student application hides a State decision until ITDA releases it', () => {
  const result = publicApplication(application('state_approved'))

  assert.equal(result.status, 'itda_verified')
  assert.equal(
    result.timeline.some((entry) => entry.status === 'state_approved'),
    false,
  )
  assert.equal(result.remarks.length, 0)
})

test('student application reveals the State decision after its notification exists', () => {
  const result = publicApplication(application('state_rejected'), [], 'state_rejected')

  assert.equal(result.status, 'state_rejected')
  assert.equal(result.timeline.at(-1).status, 'state_rejected')
  assert.equal(result.remarks[0].remark, 'State decision details')
})

test('student application retains the last released decision while an override is pending', () => {
  const result = publicApplication(application('state_rejected'), [], 'state_approved')

  assert.equal(result.status, 'state_approved')
  assert.equal(
    result.timeline.some((entry) => entry.status === 'state_rejected'),
    false,
  )
})

test('application declaration accepts only an explicit true value', () => {
  assert.equal(declarationConfirmed('true'), true)
  assert.equal(declarationConfirmed(true), true)
  assert.equal(declarationConfirmed('false'), false)
  assert.equal(declarationConfirmed(undefined), false)
})

test('application snapshot captures server profile and eligibility facts', () => {
  const checkedAt = applicantSnapshot(
    { _id: 'user-1', fullName: 'A Student', mobile: '9876543210', email: 'a@example.test' },
    {
      dob: new Date('2004-05-10T00:00:00.000Z'),
      gender: 'female',
      address: 'Village address',
      category: 'ST',
      education: 'Intermediate',
      district: { _id: 'district-1', name: 'District One' },
      mandal: { _id: 'mandal-1', name: 'Mandal One' },
      village: { _id: 'village-1', name: 'Village One' },
      itdaId: { _id: 'itda-1', name: 'ITDA One' },
    },
    { _id: 'scheme-1' },
    { eligible: true },
  )

  assert.equal(checkedAt.personal.fullName, 'A Student')
  assert.equal(checkedAt.education.qualification, 'Intermediate')
  assert.equal(checkedAt.eligibility.category, 'ST')
  assert.equal(checkedAt.eligibility.eligible, true)
  assert.equal(checkedAt.personal.district.name, 'District One')
})

test('student receives their application snapshot in the authenticated application response', () => {
  const source = application('submitted')
  source.applicantSnapshot = { personal: { fullName: 'A Student' } }
  assert.deepEqual(publicApplication(source).applicantSnapshot, source.applicantSnapshot)
})
