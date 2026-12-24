import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto'
import { config } from '../config/env.js'

const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const stepSeconds = 30

function base32Encode(buffer) {
  let value = 0
  let bits = 0
  let result = ''
  for (const byte of buffer) {
    value = (value << 8) | byte
    bits += 8
    while (bits >= 5) {
      result += alphabet[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits) result += alphabet[(value << (5 - bits)) & 31]
  return result
}

function base32Decode(value) {
  let bits = 0
  let buffer = 0
  const result = []
  for (const character of value.toUpperCase().replace(/=+$/, '')) {
    const digit = alphabet.indexOf(character)
    if (digit < 0) throw new Error('Invalid Base32 TOTP secret.')
    buffer = (buffer << 5) | digit
    bits += 5
    if (bits >= 8) {
      result.push((buffer >>> (bits - 8)) & 255)
      bits -= 8
    }
  }
  return Buffer.from(result)
}

function encryptionKey() {
  return createHash('sha256').update(config.totpEncryptionKey).digest()
}

export function generateTotpSecret() {
  return base32Encode(randomBytes(20))
}

export function encryptTotpSecret(secret) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv)
  const ciphertext = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()])
  return [iv, cipher.getAuthTag(), ciphertext].map((part) => part.toString('base64url')).join('.')
}

export function decryptTotpSecret(value) {
  const [encodedIv, encodedTag, encodedCiphertext, extra] = String(value || '').split('.')
  if (!encodedIv || !encodedTag || !encodedCiphertext || extra !== undefined) {
    throw new Error('The stored TOTP secret is invalid.')
  }
  const decipher = createDecipheriv(
    'aes-256-gcm',
    encryptionKey(),
    Buffer.from(encodedIv, 'base64url'),
  )
  decipher.setAuthTag(Buffer.from(encodedTag, 'base64url'))
  return Buffer.concat([
    decipher.update(Buffer.from(encodedCiphertext, 'base64url')),
    decipher.final(),
  ]).toString('utf8')
}

export function generateTotpCode(secret, timestamp = Date.now()) {
  const counter = BigInt(Math.floor(timestamp / 1000 / stepSeconds))
  const message = Buffer.alloc(8)
  message.writeBigUInt64BE(counter)
  const digest = createHmac('sha1', base32Decode(secret)).update(message).digest()
  const offset = digest[digest.length - 1] & 15
  const binary =
    (((digest[offset] & 127) << 24) |
      ((digest[offset + 1] & 255) << 16) |
      ((digest[offset + 2] & 255) << 8) |
      (digest[offset + 3] & 255)) >>>
    0
  return String(binary % 1_000_000).padStart(6, '0')
}

export function verifyTotpCode(secret, code, timestamp = Date.now()) {
  if (typeof code !== 'string' || !/^\d{6}$/.test(code)) return false
  for (const drift of [-stepSeconds, 0, stepSeconds]) {
    const expected = Buffer.from(generateTotpCode(secret, timestamp + drift))
    const supplied = Buffer.from(code)
    if (expected.length === supplied.length && timingSafeEqual(expected, supplied)) return true
  }
  return false
}

export function authenticatorUri(secret, account, issuer = 'Yuvatha') {
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(account)}`
  const query = new URLSearchParams({
    secret,
    issuer,
    algorithm: 'SHA1',
    digits: '6',
    period: String(stepSeconds),
  })
  return `otpauth://totp/${label}?${query}`
}
