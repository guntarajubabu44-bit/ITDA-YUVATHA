import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'

process.env.JWT_SECRET = 'a'.repeat(32)
process.env.JWT_REFRESH_SECRET = 'b'.repeat(32)
process.env.OTP_PEPPER = 'c'.repeat(32)

const { default: app } = await import('../app.js')
const { default: Scheme } = await import('../models/Scheme.js')
const { default: Training } = await import('../models/Training.js')
const { default: User } = await import('../models/User.js')
let server

before(async () => {
  server = await new Promise((resolve) => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener))
  })
})

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()))
  })
})

test('returns live public portal statistics', async () => {
  const originalCountDocuments = User.countDocuments
  const originalTrainingCountDocuments = Training.countDocuments
  User.countDocuments = async (filter) => {
    assert.deepEqual(filter, {
      role: { $in: ['student', 'youth'] },
      isVerified: true,
      isActive: true,
    })
    return 17
  }
  Training.countDocuments = async () => 3

  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/stats`)
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.equal(body.success, true)
    assert.deepEqual(body.data, {
      registeredYouth: 17,
      activeTrainings: 3,
      itdasCovered: 8,
      isDemo: false,
    })
  } finally {
    User.countDocuments = originalCountDocuments
    Training.countDocuments = originalTrainingCountDocuments
  }
})

test('lists current schemes as opportunities with bounded pagination', async () => {
  const originalCountDocuments = Scheme.countDocuments
  const originalFind = Scheme.find
  let filter
  let query
  Scheme.countDocuments = async (value) => {
    filter = value
    return 1
  }
  Scheme.find = (value) => {
    assert.deepEqual(value, filter)
    query = {
      populate() {
        return this
      },
      sort() {
        return this
      },
      skip(value) {
        assert.equal(value, 0)
        return this
      },
      limit(value) {
        assert.equal(value, 100)
        return this
      },
      async lean() {
        return [
          {
            _id: '507f1f77bcf86cd799439011',
            title: 'Youth Training',
            description: 'Training opportunity',
            startDate: new Date('2026-01-01T00:00:00.000Z'),
            endDate: new Date('2027-01-01T00:00:00.000Z'),
            eligibility: { categories: ['ST'], education: ['degree'], itdas: [] },
            requiredDocuments: ['caste certificate'],
          },
        ]
      },
    }
    return query
  }

  try {
    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/api/opportunities?page=1&limit=1000&sort=newest`,
    )
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.equal(body.success, true)
    assert.equal(body.data.items[0].id, '507f1f77bcf86cd799439011')
    assert.equal(body.data.items[0].type, 'scheme')
    assert.equal(body.data.items[0].status, 'open')
    assert.equal(body.data.items[0].category, 'st')
    assert.equal(body.data.pagination.pageSize, 100)
    assert.equal(body.data.isDemo, false)
  } finally {
    Scheme.countDocuments = originalCountDocuments
    Scheme.find = originalFind
  }
})

test('includes stable slugs in the public ITDA directory', async () => {
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/itdas`)
  const body = await response.json()

  assert.equal(response.status, 200)
  assert.equal(body.success, true)
  assert.ok(body.data.items.length > 0)
  assert.ok(body.data.items.every((itda) => itda.slug === itda.id))
})
