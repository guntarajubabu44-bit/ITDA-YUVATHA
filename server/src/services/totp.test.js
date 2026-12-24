import assert from 'node:assert/strict'
import test from 'node:test'

process.env.JWT_SECRET = 'a'.repeat(32)
process.env.JWT_REFRESH_SECRET = 'b'.repeat(32)
process.env.OTP_PEPPER = 'c'.repeat(32)
process.env.TOTP_ENCRYPTION_KEY = 'd'.repeat(32)

const {
  decryptTotpSecret,
  encryptTotpSecret,
  generateTotpCode,
  generateTotpSecret,
  verifyTotpCode,
} = await import('./totp.js')

test('encrypts TOTP secrets at rest and decrypts them for verification', () => {
  const secret = generateTotpSecret()
  const encrypted = encryptTotpSecret(secret)

  assert.notEqual(encrypted, secret)
  assert.equal(decryptTotpSecret(encrypted), secret)
})

test('accepts a current six-digit TOTP and rejects malformed or incorrect codes', () => {
  const secret = generateTotpSecret()
  const timestamp = 1_800_000_000_000
  const code = generateTotpCode(secret, timestamp)

  assert.equal(verifyTotpCode(secret, code, timestamp), true)
  assert.equal(verifyTotpCode(secret, `${code}0`, timestamp), false)
  assert.equal(verifyTotpCode(secret, '000000', timestamp), false)
})
