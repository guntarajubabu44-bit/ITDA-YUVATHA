import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'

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
    server.close((error) => error ? reject(error) : resolve())
  })
})

describe('student document access', () => {
  it('requires authentication to list or upload documents', async () => {
    const baseUrl = `http://127.0.0.1:${server.address().port}/api/youth/documents`
    const listResponse = await fetch(baseUrl)
    const uploadResponse = await fetch(baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/pdf',
        'X-Document-Type': 'education',
        'X-File-Name': 'marksheet.pdf',
        'X-File-Type': 'application/pdf',
      },
      body: Buffer.from('%PDF-1.7 sample'),
    })

    assert.equal(listResponse.status, 401)
    assert.equal(uploadResponse.status, 401)
  })
})
