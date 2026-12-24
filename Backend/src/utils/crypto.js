import crypto from 'node:crypto';
import { env } from '../config/env.js';

const ALGORITHM = 'aes-256-gcm';

function getAesKey() {
  const secret = env.encryptionKey || env.jwt.accessSecret;
  return crypto.createHash('sha256').update(String(secret)).digest();
}

/**
 * Encrypts sensitive plaintext (e.g. Aadhaar) using AES-256-GCM.
 */
export function encryptSensitive(plaintext) {
  if (!plaintext) return '';
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, getAesKey(), iv);
  const encrypted = Buffer.concat([cipher.update(String(plaintext), 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

/**
 * Decrypts AES-256-GCM ciphertext produced by encryptSensitive().
 */
export function decryptSensitive(payload) {
  if (!payload) return '';
  const parts = String(payload).split(':');
  if (parts.length !== 3) {
    throw new Error('Invalid encrypted payload format');
  }

  const [ivHex, tagHex, dataHex] = parts;
  const decipher = crypto.createDecipheriv(ALGORITHM, getAesKey(), Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

/**
 * Returns a deterministic SHA-256 hex digest for OTPs and refresh tokens.
 */
export function hashToken(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

/**
 * Constant-time comparison between two hex hash strings.
 */
export function safeCompareHashes(hashA, hashB) {
  if (!hashA || !hashB) return false;
  const bufA = Buffer.from(String(hashA), 'utf8');
  const bufB = Buffer.from(String(hashB), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
