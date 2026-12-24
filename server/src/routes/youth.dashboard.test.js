import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'

process.env.JWT_SECRET = 'a'.repeat(32)
process.env.JWT_ACCESS_SECRET = 'a'.repeat(32)
process.env.JWT_REFRESH_SECRET = 'b'.repeat(32)
process.env.OTP_PEPPER = 'c'.repeat(32)

const { default: app } = await import('../app.js')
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

describe('live student dashboard route', () => {
  it('requires an authenticated student session', async () => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/youth/dashboard`)

    assert.equal(response.status, 401)
  })
})
