import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'

process.env.JWT_SECRET = 'a'.repeat(32)
process.env.JWT_ACCESS_SECRET = 'a'.repeat(32)
process.env.JWT_REFRESH_SECRET = 'b'.repeat(32)
process.env.OTP_PEPPER = 'c'.repeat(32)

const { default: app } = await import('../app.js')
const { issueAccessToken } = await import('../utils/auth.js')
const { eligibilityRequirements, postedOpportunityTypes } =
  await import('./studentOpportunities.js')
let server
let base

before(async () => {
  server = await new Promise((resolve) => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener))
  })
  base = `http://127.0.0.1:${server.address().port}/api`
})

after(async () => {
  await new Promise((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  )
})

const adminToken = issueAccessToken(
  { _id: '507f1f77bcf86cd799439011', role: 'itda_admin', tokenVersion: 0 },
  'admin',
)

describe('student opportunity routes', () => {
  for (const [method, path] of [
    ['GET', '/student/opportunities'],
    ['GET', '/student/opportunities/507f1f77bcf86cd799439012'],
    ['GET', '/student/opportunities/507f1f77bcf86cd799439012/attachment'],
    ['POST', '/student/opportunities/507f1f77bcf86cd799439012/applications'],
    ['GET', '/student/opportunity-applications'],
  ]) {
    it(`${method} ${path} requires a student session`, async () => {
      const response = await fetch(`${base}${path}`, { method })
      assert.equal(response.status, 401)
    })

    it(`${method} ${path} rejects administrator tokens`, async () => {
      const response = await fetch(`${base}${path}`, {
        method,
        headers: { Authorization: `Bearer ${adminToken}`, Origin: 'http://localhost:5173' },
      })
      assert.equal(response.status, 403)
    })
  }

  it('admin applicant list rejects student-less requests', async () => {
    const response = await fetch(
      `${base}/admin/opportunities/507f1f77bcf86cd799439012/applications`,
    )
    assert.equal(response.status, 401)
  })
})

describe('eligibilityRequirements', () => {
  it('summarises an opportunity target for students', () => {
    assert.deepEqual(
      eligibilityRequirements({
        itdaCodes: ['paderu'],
        mandalIds: ['m1'],
        ageMin: 18,
        ageMax: 25,
        qualifications: ['degree'],
        interests: ['jobs'],
        gender: 'female',
      }),
      {
        ageMin: 18,
        ageMax: 25,
        qualifications: ['degree'],
        interests: ['jobs'],
        gender: 'female',
        itdas: [{ id: 'paderu', name: 'Paderu' }],
        limitedToSelectedAreas: true,
      },
    )
  })

  it('treats an empty target as open to every eligible student', () => {
    const summary = eligibilityRequirements({})
    assert.equal(summary.ageMin, null)
    assert.deepEqual(summary.itdas, [])
    assert.equal(summary.limitedToSelectedAreas, false)
  })

  it('lists the posted opportunity types', () => {
    assert.deepEqual(postedOpportunityTypes, [
      'training',
      'job',
      'exam',
      'skill',
      'apprenticeship',
      'job_fair',
    ])
  })
})
