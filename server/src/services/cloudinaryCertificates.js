import { createHash, randomUUID } from 'node:crypto'
import { config } from '../config/env.js'

const maxCertificateBytes = 5 * 1024 * 1024
const supportedMimeTypes = new Set(['application/pdf', 'image/jpeg', 'image/png'])

function httpError(status, message) {
  const error = new Error(message)
  error.status = status
  return error
}

function requireCloudinary() {
  if (!config.cloudinaryCloudName || !config.cloudinaryApiKey || !config.cloudinaryApiSecret) {
    throw httpError(503, 'Certificate storage is not configured. Contact the portal administrator.')
  }
}

function signatureFor(params) {
  const source = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${key}=${value}`)
    .join('&')
  return createHash('sha1').update(`${source}${config.cloudinaryApiSecret}`).digest('hex')
}

function cloudinaryRoot() {
  return `https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudinaryCloudName)}`
}

function cloudinaryAuthorization() {
  return `Basic ${Buffer.from(`${config.cloudinaryApiKey}:${config.cloudinaryApiSecret}`).toString('base64')}`
}

async function cloudinaryJson(url, options = {}) {
  let response
  try {
    response = await fetch(url, { ...options, signal: AbortSignal.timeout(12_000) })
  } catch {
    throw httpError(502, 'Certificate storage could not be reached. Please try again.')
  }
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    const message = payload.error?.message || 'Certificate storage rejected the request.'
    throw httpError(response.status === 404 ? 404 : 502, message)
  }
  return payload
}

function validateCertificateFile(file) {
  if (!file || !supportedMimeTypes.has(file.mimetype)) {
    throw httpError(400, 'Certificates must be PDF, JPG, or PNG files.')
  }
  if (!Buffer.isBuffer(file.buffer) || file.size < 1 || file.size > maxCertificateBytes) {
    throw httpError(400, 'Certificate files must be no larger than 5 MB.')
  }
  const signature = file.buffer.subarray(0, 8)
  const valid =
    (file.mimetype === 'application/pdf' && signature.subarray(0, 5).toString() === '%PDF-') ||
    (file.mimetype === 'image/jpeg' &&
      signature[0] === 0xff &&
      signature[1] === 0xd8 &&
      signature[2] === 0xff) ||
    (file.mimetype === 'image/png' &&
      signature.equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
  if (!valid)
    throw httpError(400, 'The file contents do not match the selected certificate format.')
}

export async function uploadCertificateAsset(userId, file) {
  requireCloudinary()
  validateCertificateFile(file)
  const { mimetype: mimeType } = file
  const resourceType = mimeType === 'application/pdf' ? 'raw' : 'image'
  const timestamp = Math.floor(Date.now() / 1000)
  const folder = `yuvatha/certificates/${userId}`
  const publicId = `${folder}/${randomUUID()}${resourceType === 'raw' ? '.pdf' : ''}`
  const params = { public_id: publicId, timestamp, type: 'authenticated', overwrite: 'false' }
  const body = new FormData()
  const filenameExtension = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png' }[
    mimeType
  ]
  body.set('file', new Blob([file.buffer], { type: mimeType }), `certificate.${filenameExtension}`)
  body.set('api_key', config.cloudinaryApiKey)
  for (const [key, value] of Object.entries(params)) body.set(key, String(value))
  body.set('signature', signatureFor(params))
  const asset = await cloudinaryJson(`${cloudinaryRoot()}/${resourceType}/upload`, {
    method: 'POST',
    body,
  })
  const format = String(asset.format || '').toLowerCase()
  const expectedFormat = {
    'application/pdf': ['pdf'],
    'image/jpeg': ['jpg', 'jpeg'],
    'image/png': ['png'],
  }[mimeType]
  if (
    asset.public_id !== publicId ||
    asset.type !== 'authenticated' ||
    asset.resource_type !== resourceType ||
    !asset.secure_url?.startsWith(`https://res.cloudinary.com/${config.cloudinaryCloudName}/`) ||
    !Number.isInteger(asset.bytes) ||
    asset.bytes !== file.size ||
    asset.bytes > maxCertificateBytes ||
    !expectedFormat.includes(format)
  ) {
    throw httpError(502, 'The uploaded certificate could not be verified. Please try again.')
  }
  return {
    secureUrl: asset.secure_url,
    publicId: asset.public_id,
    resourceType,
    format,
    bytes: asset.bytes,
  }
}

export async function verifyUploadedCertificate({ userId, publicId, resourceType, mimeType }) {
  requireCloudinary()
  if (!['image', 'raw'].includes(resourceType))
    throw httpError(400, 'The uploaded file type is invalid.')
  const expectedPrefix = `yuvatha/certificates/${userId}/`
  if (typeof publicId !== 'string' || !publicId.startsWith(expectedPrefix)) {
    throw httpError(403, 'The uploaded certificate does not belong to this account.')
  }
  const resourcePath = publicId.split('/').map(encodeURIComponent).join('/')
  const asset = await cloudinaryJson(
    `${cloudinaryRoot()}/resources/${resourceType}/authenticated/${resourcePath}`,
    { headers: { Authorization: cloudinaryAuthorization() } },
  )
  const format = String(asset.format || '').toLowerCase()
  const expectedFormat = {
    'application/pdf': ['pdf'],
    'image/jpeg': ['jpg', 'jpeg'],
    'image/png': ['png'],
  }[mimeType]
  if (
    asset.public_id !== publicId ||
    asset.type !== 'authenticated' ||
    !asset.secure_url?.startsWith(`https://res.cloudinary.com/${config.cloudinaryCloudName}/`) ||
    !Number.isInteger(asset.bytes) ||
    asset.bytes < 1 ||
    asset.bytes > maxCertificateBytes ||
    !expectedFormat?.includes(format)
  ) {
    throw httpError(400, 'The uploaded certificate could not be verified. Please upload it again.')
  }
  return {
    secureUrl: asset.secure_url,
    publicId: asset.public_id,
    resourceType,
    format,
    bytes: asset.bytes,
  }
}

export function createCertificateDownloadUrl(certificate, { attachment = false } = {}) {
  requireCloudinary()
  const timestamp = Math.floor(Date.now() / 1000)
  const expiresAt = timestamp + 5 * 60
  const params = {
    timestamp,
    public_id: certificate.publicId,
    format: certificate.format,
    type: 'authenticated',
    expires_at: expiresAt,
    ...(attachment ? { attachment: 'true' } : {}),
  }
  const signature = signatureFor(params)
  const query = new URLSearchParams({ ...params, api_key: config.cloudinaryApiKey, signature })
  return {
    url: `${cloudinaryRoot()}/${certificate.resourceType}/download?${query}`,
    expiresAt: new Date(expiresAt * 1000).toISOString(),
  }
}

export async function deleteCloudinaryCertificate(certificate) {
  requireCloudinary()
  const timestamp = Math.floor(Date.now() / 1000)
  const params = {
    public_id: certificate.publicId,
    timestamp,
    type: 'authenticated',
    invalidate: 'true',
  }
  const body = new URLSearchParams({
    ...params,
    api_key: config.cloudinaryApiKey,
    signature: signatureFor(params),
  })
  const result = await cloudinaryJson(`${cloudinaryRoot()}/${certificate.resourceType}/destroy`, {
    method: 'POST',
    headers: {
      Authorization: cloudinaryAuthorization(),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body,
  })
  if (!['ok', 'not found'].includes(result.result)) {
    throw httpError(502, 'The certificate could not be deleted from secure storage.')
  }
}
