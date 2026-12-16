import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import express from 'express'
import request from 'supertest'
import { validateLogin } from './auth.js'

function createLoginApp() {
  const app = express()
  app.use(express.json())
  app.post('/login', validateLogin, (_request, response) => response.sendStatus(204))
  return app
}

describe('login request validation', () => {
  it('accepts email identifiers and legacy mobile fields', async () => {
    const app = createLoginApp()
    const emailResponse = await request(app)
      .post('/login')
      .send({ identifier: 'student@example.com', password: 'secure-password' })
    const mobileResponse = await request(app)
      .post('/login')
      .send({ mobile: '+919876543210', password: 'secure-password' })

    assert.equal(emailResponse.status, 204)
    assert.equal(mobileResponse.status, 204)
  })

  it('rejects missing identifiers and short passwords', async () => {
    const app = createLoginApp()
    const response = await request(app).post('/login').send({ identifier: '', password: 'short' })

    assert.equal(response.status, 400)
    assert.match(response.body.message, /mobile number or email/)
  })
})
