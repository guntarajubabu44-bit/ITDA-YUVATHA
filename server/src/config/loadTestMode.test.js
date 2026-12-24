import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import test from 'node:test'

// env.js reads process.env once at import, so each case runs in its own process.
function loadTestModeWith(env) {
  return execFileSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      "const { config } = await import('./src/config/env.js'); console.log(config.loadTestMode)",
    ],
    { env: { ...process.env, ...env }, encoding: 'utf8' },
  ).trim()
}

test('LOAD_TEST_MODE turns the sign-in rate limits off outside production', () => {
  assert.equal(loadTestModeWith({ NODE_ENV: 'test', LOAD_TEST_MODE: 'true' }), 'true')
  assert.equal(loadTestModeWith({ NODE_ENV: 'test', LOAD_TEST_MODE: '' }), 'false')
})

test('LOAD_TEST_MODE is ignored in production', () => {
  assert.equal(loadTestModeWith({ NODE_ENV: 'production', LOAD_TEST_MODE: 'true' }), 'false')
})
