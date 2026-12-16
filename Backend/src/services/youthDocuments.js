import { randomUUID } from 'node:crypto'
import { v2 as cloudinary } from 'cloudinary'
import { config } from '../config/env.js'

const signatures = [
  { format: 'pdf', contentType: 'application/pdf', matches: (buffer) => buffer.subarray(0, 5).toString('ascii') === '%PDF-' },
  { format: 'jpg', contentType: 'image/jpeg', matches: (buffer) => buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff },
  { format: 'png', contentType: 'image/png', matches: (buffer) => buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
]

function httpError(message, status) {
  const error = new Error(message)
  error.status = status
  return error
}

function configuredCloudinary() {
  const { cloudinaryCloudName, cloudinaryApiKey, cloudinaryApiSecret } = config
  if (!cloudinaryCloudName || !cloudinaryApiKey || !cloudinaryApiSecret) {
    throw httpError('Secure document storage is not configured.', 503)
  }
  cloudinary.config({
    cloud_name: cloudinaryCloudName,
    api_key: cloudinaryApiKey,
    api_secret: cloudinaryApiSecret,
    secure: true,
  })
  return cloudinary
}

export function inspectYouthDocument(buffer, contentType) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw httpError('Choose a non-empty PDF, JPG, or PNG file.', 400)
  }
  const detected = signatures.find(({ matches }) => matches(buffer))
  if (!detected || detected.contentType !== contentType) {
    throw httpError('The selected file type does not match its contents. Use a valid PDF, JPG, or PNG.', 400)
  }
  return detected
}

export async function uploadYouthDocument(buffer, userId, format, originalName) {
  const client = configuredCloudinary()
  const publicId = `student-documents/${userId}/${randomUUID()}.${format}`
  return new Promise((resolve, reject) => {
    const stream = client.uploader.upload_stream({
      resource_type: 'raw',
      type: 'authenticated',
      public_id: publicId,
      filename_override: originalName,
      use_filename: false,
      unique_filename: false,
      overwrite: false,
    }, (error, result) => {
      if (error) return reject(error)
      return resolve({ publicId, assetId: result.asset_id })
    })
    stream.end(buffer)
  })
}

export async function deleteYouthDocument(publicId) {
  const client = configuredCloudinary()
  return client.uploader.destroy(publicId, {
    resource_type: 'raw',
    type: 'authenticated',
  })
}

export function getYouthDocumentDownloadUrl(publicId, format) {
  const client = configuredCloudinary()
  return client.utils.private_download_url(publicId, format, {
    resource_type: 'raw',
    type: 'authenticated',
    expires_at: Math.floor(Date.now() / 1000) + 300,
    attachment: true,
  })
}
