import { Router } from 'express'
import multer from 'multer'
import mongoose from 'mongoose'
import EligibilityCertificate, { certificateTypes } from '../models/EligibilityCertificate.js'
import { authenticateStudent, authorizeRoles } from '../middleware/authenticate.js'
import {
  createCertificateDownloadUrl,
  deleteCloudinaryCertificate,
  uploadCertificateAsset,
} from '../services/cloudinaryCertificates.js'
import { calculateCertificateEligibility } from '../services/certificateEligibility.js'
import { scanUploadedFile } from '../services/privateFiles.js'

const router = Router()
const studentOnly = [authenticateStudent, authorizeRoles('student', 'youth')]
const maximumFileBytes = 5 * 1024 * 1024
const allowedMimeTypes = new Set(['application/pdf', 'image/jpeg', 'image/png'])
const certificateUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maximumFileBytes, files: 1, fields: 10, fieldSize: 2048, parts: 12 },
  fileFilter: (_request, file, callback) => {
    if (allowedMimeTypes.has(file.mimetype)) return callback(null, true)
    const error = new Error('Certificates must be PDF, JPG, or PNG files.')
    error.status = 400
    return callback(error)
  },
})

function httpError(status, message) {
  const error = new Error(message)
  error.status = status
  return error
}

function validId(value) {
  if (!mongoose.isValidObjectId(value)) throw httpError(400, 'Choose a valid certificate.')
  return new mongoose.Types.ObjectId(value)
}

function requiredText(value, label, max) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    throw httpError(400, `${label} is required and must be at most ${max} characters.`)
  }
  return value.trim()
}

function dateValue(value, label, required = false) {
  if (!value && !required) return null
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw httpError(400, `${label} must be a valid date.`)
  }
  const date = new Date(`${value}T00:00:00.000Z`)
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw httpError(400, `${label} must be a valid date.`)
  }
  return date
}

function publicCertificate(certificate) {
  return {
    id: String(certificate._id),
    type: certificate.type,
    name: certificate.name,
    certificateNumber: certificate.certificateNumber,
    issuedAt: certificate.issuedAt,
    expiresAt: certificate.expiresAt,
    mimeType: certificate.mimeType,
    bytes: certificate.bytes,
    verificationStatus: certificate.verificationStatus,
    rejectionReason: certificate.rejectionReason || '',
    reviewedAt: certificate.reviewedAt || null,
    createdAt: certificate.createdAt,
  }
}

router.get('/student/eligibility', ...studentOnly, async (request, response) => {
  const certificates = await EligibilityCertificate.find({ userId: request.user._id })
    .sort({ createdAt: -1 })
    .lean()
  return response.json({
    eligibility: calculateCertificateEligibility(request.user, certificates),
    certificates: certificates.map(publicCertificate),
  })
})

router.get('/student/certificates', ...studentOnly, async (request, response) => {
  const certificates = await EligibilityCertificate.find({ userId: request.user._id })
    .sort({ createdAt: -1 })
    .lean()
  return response.json({ items: certificates.map(publicCertificate) })
})

router.post(
  '/student/certificates',
  ...studentOnly,
  certificateUpload.single('file'),
  async (request, response) => {
    const { type } = request.body || {}
    if (!certificateTypes.includes(type)) {
      throw httpError(400, 'Choose one of the five certificate types.')
    }
    if (!request.file) throw httpError(400, 'Choose a certificate file to upload.')
    await scanUploadedFile(request.file)
    const name = requiredText(request.body.name, 'Certificate name', 120)
    const certificateNumber = requiredText(
      request.body.certificateNumber,
      'Certificate number',
      100,
    )
    const issuedAt = dateValue(request.body.issuedAt, 'Issue date', true)
    const expiresAt = dateValue(request.body.expiresAt, 'Expiry date')
    if (issuedAt > new Date()) throw httpError(400, 'Issue date cannot be in the future.')
    if (expiresAt && expiresAt < issuedAt) {
      throw httpError(400, 'Expiry date must be on or after the issue date.')
    }

    const previous = await EligibilityCertificate.findOne({ userId: request.user._id, type })
      .sort({ createdAt: -1 })
      .lean()
    if (
      previous?.verificationStatus === 'pending' ||
      (previous?.verificationStatus === 'approved' &&
        (!previous.expiresAt || new Date(previous.expiresAt) >= new Date()))
    ) {
      throw httpError(
        409,
        'A pending or valid approved certificate of this type is already on file.',
      )
    }

    const stored = await uploadCertificateAsset(String(request.user._id), request.file)
    try {
      const certificate = await EligibilityCertificate.create({
        userId: request.user._id,
        itdaId: request.user.itdaId,
        type,
        name,
        certificateNumber,
        issuedAt,
        expiresAt,
        mimeType: request.file.mimetype,
        ...stored,
      })
      return response.status(201).json({ certificate: publicCertificate(certificate) })
    } catch (error) {
      await deleteCloudinaryCertificate({
        publicId: stored.publicId,
        resourceType: stored.resourceType,
      }).catch(() => {})
      throw error
    }
  },
)

router.get('/student/certificates/:id/file', ...studentOnly, async (request, response) => {
  const certificate = await EligibilityCertificate.findOne({
    _id: validId(request.params.id),
    userId: request.user._id,
  })
  if (!certificate) throw httpError(404, 'Certificate not found.')
  response.set('Cache-Control', 'private, no-store')
  return response.json(createCertificateDownloadUrl(certificate))
})

router.delete('/student/certificates/:id', ...studentOnly, async (request, response) => {
  const certificate = await EligibilityCertificate.findOne({
    _id: validId(request.params.id),
    userId: request.user._id,
  })
  if (!certificate) throw httpError(404, 'Certificate not found.')
  if (!['pending', 'rejected'].includes(certificate.verificationStatus)) {
    throw httpError(409, 'Only pending or rejected certificates can be deleted.')
  }
  await deleteCloudinaryCertificate(certificate)
  await certificate.deleteOne()
  return response.json({ deleted: true })
})

export default router
