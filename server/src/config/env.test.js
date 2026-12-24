import assert from 'node:assert/strict'
import test from 'node:test'

process.env.CLIENT_STUDENT_URL = ''
process.env.CLIENT_ADMIN_URL = ''

const { config } = await import('./env.js')

test('defaults student and administrator development clients to their distinct origins', () => {
  assert.equal(config.clientStudentUrl, 'http://localhost:5174')
  assert.equal(config.clientAdminUrl, 'http://localhost:5173')
  assert.deepEqual(config.clientOrigins, [
    'http://localhost:5174',
    'http://127.0.0.1:5174',
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ])
})
