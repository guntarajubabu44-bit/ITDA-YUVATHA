import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'

process.env.JWT_SECRET = 'a'.repeat(32)
process.env.JWT_REFRESH_SECRET = 'b'.repeat(32)
process.env.OTP_PEPPER = 'c'.repeat(32)

const { default: app } = await import('../app.js')
const { issueAccessToken } = await import('../utils/auth.js')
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

test('protects report data and exports from unauthenticated requests', async () => {
  for (const path of [
    '/api/reports',
    '/api/reports/export.csv',
    '/api/reports/export.xlsx',
    '/api/reports/export.pdf',
  ]) {
    const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`)
    assert.equal(response.status, 401, path)
  }
})

test('rejects student tokens from report APIs', async () => {
  const token = issueAccessToken({ _id: '507f1f77bcf86cd799439011', role: 'student' }, 'student')
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/reports`, {
    headers: { authorization: `Bearer ${token}` },
  })

  assert.equal(response.status, 403)
})
