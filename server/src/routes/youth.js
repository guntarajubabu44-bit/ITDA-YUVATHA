import { Router } from 'express'
import Application from '../models/Application.js'
import District from '../models/District.js'
import Itda from '../models/Itda.js'
import Notification from '../models/Notification.js'
import Scheme from '../models/Scheme.js'
import StudentProfile from '../models/StudentProfile.js'
import User from '../models/User.js'
import { config } from '../config/env.js'
import { authenticateStudent, authorizeRoles } from '../middleware/authenticate.js'
import { resolveLocationSelection } from '../services/locations.js'
import {
  calculateStudentProfileCompleteness,
  isSchemeEligibleForStudent,
  summarizeStudentApplications,
} from '../services/studentDashboard.js'
import {
  releasedDecisionStatuses,
  visibleApplicationStatus,
} from '../services/studentApplicationVisibility.js'
import { calculateAge } from '../utils/auth.js'
import { itdas } from '../data/itdas.js'
import { isYouthProfileComplete } from '../services/youthProfile.js'
import express from 'express'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import YouthDocument, { youthDocumentTypes } from '../models/YouthDocument.js'
import {
  privateFileContentType,
  readPrivateFile,
  removePrivateFile,
  savePrivateFile,
} from '../services/privateFiles.js'

const router = Router()
const youthOnly = [authenticateStudent, authorizeRoles('student', 'youth')]

function publicProfile(user, studentProfile) {
  const saved = studentProfile?.profileData || {}
  const legacy = studentProfile || {}
  const dateOfBirth = saved.dateOfBirth || legacy.dob || user.dateOfBirth
  return {
    id: String(user._id),
    fullName: user.fullName,
    dateOfBirth:
      dateOfBirth instanceof Date && !Number.isNaN(dateOfBirth.getTime())
        ? dateOfBirth.toISOString().slice(0, 10)
        : '',
    age: saved.age ?? user.age,
    gender: saved.gender || legacy.gender || user.gender || '',
    category: saved.category || legacy.category || '',
    mobile: user.mobile,
    email: user.email || '',
    district: saved.district || legacy.district?.name || user.district || '',
    itdaId: saved.itdaId || user.itdaId || legacy.itdaId?.code || '',
    itdaSlug: saved.itdaId || user.itdaId || legacy.itdaId?.code || '',
    itdaName: saved.itdaName || user.itdaName || legacy.itdaId?.name || '',
    mandalId: saved.mandalId || user.mandalId || '',
    gramPanchayatId: saved.gramPanchayatId || user.gramPanchayatId || '',
    villageId: saved.villageId || user.villageId || '',
    mandal: saved.mandal || legacy.mandal?.name || legacy.mandal || user.mandal || '',
    village: saved.village || legacy.village?.name || legacy.village || user.village || '',
    location: saved.location
      ? {
          itdaId: saved.location.itdaId || '',
          mandalId: saved.location.mandalId || '',
          panchayatId: saved.location.panchayatId || '',
          gramPanchayatId: saved.location.gramPanchayatId || '',
          villageId: saved.location.villageId || '',
        }
      : user.location
        ? {
            itdaId: user.location.itdaId ? String(user.location.itdaId) : null,
            mandalId: user.location.mandalId ? String(user.location.mandalId) : null,
            panchayatId: user.location.panchayatId ? String(user.location.panchayatId) : null,
            gramPanchayatId: user.location.gramPanchayatId
              ? String(user.location.gramPanchayatId)
              : null,
            villageId: user.location.villageId ? String(user.location.villageId) : null,
          }
        : null,
    censusLocation: saved.censusLocation
      ? {
          year: saved.censusLocation.year,
          mandalCode: saved.censusLocation.mandalCode || '',
          villageRecordId: saved.censusLocation.villageRecordId || '',
          villageCode: saved.censusLocation.villageCode || '',
        }
      : user.censusLocation
        ? {
            year: user.censusLocation.year,
            mandalCode: user.censusLocation.mandalCode || '',
            villageRecordId: user.censusLocation.villageRecordId || '',
            villageCode: user.censusLocation.villageCode || '',
          }
        : null,
    qualification: saved.qualification || legacy.education || user.qualification || '',
    specialization: saved.specialization || user.specialization || '',
    experience: saved.experience || user.experience || '',
    skills: saved.skills || user.skills || [],
    interests: saved.interests || user.interests || [],
    address: saved.address || legacy.address || '',
    notificationPreferences: saved.notificationPreferences || user.notificationPreferences || {},
    profileComplete: isYouthProfileComplete(user, studentProfile),
    profileCompletePercent: saved.profileCompletePercent ?? legacy.profileCompletePercent ?? null,
    isDemo: false,
  }
}

router.get('/dashboard', ...youthOnly, async (request, response) => {
  const now = new Date()
  const [profile, applications, unreadNotifications, activeSchemes] = await Promise.all([
    StudentProfile.findOne({ userId: request.user._id }).lean(),
    Application.find({ studentId: request.user._id }).select('_id status').lean(),
    Notification.countDocuments({
      isRead: false,
      $or: [{ recipientId: request.user._id }, { userId: request.user._id }],
    }),
    Scheme.find({ status: 'active', startDate: { $lte: now }, endDate: { $gte: now } })
      .populate('eligibility.districts', '_id name')
      .populate('eligibility.itdas', '_id code name')
      .sort({ endDate: 1, title: 1 })
      .limit(100)
      .lean(),
  ])
  const recommendedOpportunities = activeSchemes
    .filter((scheme) => isSchemeEligibleForStudent(scheme, request.user, profile))
    .slice(0, 3)
    .map((scheme) => ({
      id: String(scheme._id),
      title: scheme.title,
      summary: scheme.description,
      description: scheme.description,
      type: 'scheme',
      status: 'open',
      deadline: scheme.endDate,
      startDate: scheme.startDate,
      endDate: scheme.endDate,
      itdaName: scheme.eligibility?.itdas?.[0]?.name || request.user.itdaName || '',
      itdaId: scheme.eligibility?.itdas?.[0]?.code || request.user.itdaId || '',
      ageMin: scheme.eligibility?.ageRange?.min,
      ageMax: scheme.eligibility?.ageRange?.max,
      qualification: scheme.eligibility?.education?.[0] || 'any',
      isDemo: false,
    }))
  const releasedStatuses = await releasedDecisionStatuses(request.user._id, applications)
  const visibleApplications = applications.map((application) => ({
    ...application,
    status: visibleApplicationStatus(
      application,
      releasedStatuses.get(String(application._id)),
    ),
  }))
  const applicationSummary = summarizeStudentApplications(visibleApplications)
  return response.json({
    profileCompleteness: calculateStudentProfileCompleteness(request.user, profile),
    recommendedOpportunities,
    upcomingDeadlines: recommendedOpportunities,
    applicationSummary,
    unreadNotifications,
    isDemo: false,
  })
})

router.get('/profile', ...youthOnly, async (request, response) => {
  const profile = await StudentProfile.findOne({ userId: request.user._id })
    .populate('district', 'name')
    .populate('mandal', 'name')
    .populate('village', 'name')
    .populate('itdaId', 'code name')
    .lean()
  return response.json(publicProfile(request.user, profile))
})

router.patch('/profile', ...youthOnly, async (request, response) => {
  const body = request.body
  const requestedItda = String(body.itdaId || body.itdaSlug || request.user.itdaId || '').trim()
  const itda = itdas.find((entry) => entry.id === requestedItda || entry.slug === requestedItda)
  if (!itda) return response.status(400).json({ message: 'Choose a valid ITDA.' })

  const existing = await StudentProfile.findOne({ userId: request.user._id }).lean()
  const saved = existing?.profileData || {}
  const profileData = { ...saved }
  if (body.fullName !== undefined) {
    const name = typeof body.fullName === 'string' ? body.fullName.trim() : ''
    if (name.length < 2 || name.length > 120)
      return response.status(400).json({ message: 'Enter a valid full name.' })
    request.user.fullName = name
  }
  if (body.dateOfBirth !== undefined) {
    const age = calculateAge(body.dateOfBirth)
    if (age === null || age < config.eligibilityMinAge || age > config.eligibilityMaxAge)
      return response.status(400).json({
        message: `The profile must be for a youth aged ${config.eligibilityMinAge}–${config.eligibilityMaxAge}.`,
      })
    profileData.dateOfBirth = new Date(body.dateOfBirth)
    profileData.age = age
  }
  const profileTextLimits = {
    gender: 40,
    district: 120,
    qualification: 120,
    specialization: 120,
    experience: 500,
    address: 500,
  }
  for (const [field, maximum] of Object.entries(profileTextLimits)) {
    if (body[field] === undefined) continue
    if (typeof body[field] !== 'string' || body[field].trim().length > maximum)
      return response
        .status(400)
        .json({ message: `${field} must be a string of at most ${maximum} characters.` })
    profileData[field] = body[field].trim()
  }
  if (
    body.gender !== undefined &&
    !['female', 'male', 'nonBinary', 'preferNotToSay', 'other', 'prefer_not_to_say'].includes(
      profileData.gender,
    )
  )
    return response.status(400).json({ message: 'Choose a valid gender.' })
  if (body.category !== undefined) {
    if (!['SC', 'ST', 'BC', 'OC'].includes(body.category))
      return response.status(400).json({ message: 'Choose a valid category.' })
    profileData.category = body.category
  }
  if (Array.isArray(body.skills))
    profileData.skills = body.skills
      .filter((value) => typeof value === 'string')
      .map((value) => value.trim())
      .filter(Boolean)
  if (Array.isArray(body.interests))
    profileData.interests = body.interests
      .filter((value) => typeof value === 'string')
      .map((value) => value.trim())
      .filter(Boolean)
  if (body.email !== undefined) {
    if (typeof body.email !== 'string')
      return response.status(400).json({ message: 'Enter a valid email address.' })
    const email = String(body.email || '')
      .trim()
      .toLowerCase()
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return response.status(400).json({ message: 'Enter a valid email address.' })
    request.user.email = email || undefined
  }
  if (
    body.notificationPreferences &&
    typeof body.notificationPreferences === 'object' &&
    !Array.isArray(body.notificationPreferences)
  ) {
    profileData.notificationPreferences = body.notificationPreferences
  }
  profileData.itdaId = itda.id
  profileData.itdaName = itda.name

  let resolved
  if (body.location !== undefined) {
    if (body.censusLocation !== undefined) {
      return response
        .status(400)
        .json({ message: 'Choose either normalized or Census 2011 location identifiers.' })
    }
    if (!body.location || typeof body.location !== 'object' || Array.isArray(body.location)) {
      return response
        .status(400)
        .json({ message: 'Provide location identifiers in the location object.' })
    }
    resolved = await resolveLocationSelection(body.location, itda.id)
    if (
      itda.supportsGramPanchayats &&
      (!resolved.records.mandal || !resolved.records.gramPanchayat || !resolved.records.village)
    ) {
      return response
        .status(400)
        .json({ message: 'Select a mandal, Gram Panchayat and village for this ITDA.' })
    }
    profileData.location = Object.fromEntries(
      Object.entries(resolved.location).map(([key, value]) => [key, String(value)]),
    )
    if (resolved.records.mandal) {
      profileData.mandalId = String(resolved.records.mandal._id)
      profileData.mandal = resolved.records.mandal.name
    }
    profileData.panchayatId = resolved.location.panchayatId
      ? String(resolved.location.panchayatId)
      : ''
    profileData.gramPanchayatId = resolved.location.gramPanchayatId
      ? String(resolved.location.gramPanchayatId)
      : ''
    profileData.villageId = resolved.location.villageId ? String(resolved.location.villageId) : ''
    if (resolved.records.village) profileData.village = resolved.records.village.name
  }
  if (body.censusLocation !== undefined) {
    if (
      !body.censusLocation ||
      typeof body.censusLocation !== 'object' ||
      Array.isArray(body.censusLocation)
    ) {
      return response
        .status(400)
        .json({ message: 'Provide village directory identifiers in the censusLocation object.' })
    }
    const villageDirectoryYear = itda.villageData?.year
    if (
      ![2011, 2025].includes(villageDirectoryYear) ||
      Number(body.censusLocation.year) !== villageDirectoryYear
    ) {
      return response
        .status(400)
        .json({ message: 'The selected village directory location is invalid.' })
    }
    const mandalCode = String(body.censusLocation.mandalCode || '').trim()
    const mandal = itda.mandals.find((entry) => entry.id === mandalCode)
    const villageRecordId = String(body.censusLocation.villageRecordId || '').trim()
    const village = mandal?.villages?.find((entry) => entry.id === villageRecordId)
    if (!mandal || !village) {
      return response
        .status(400)
        .json({ message: `Select a valid ${villageDirectoryYear} mandal and village.` })
    }
    profileData.mandalId = mandal.id
    profileData.mandal = mandal.name
    profileData.villageId = village.id
    profileData.village = village.name
    profileData.gramPanchayatId = ''
    profileData.location = undefined
    profileData.censusLocation = {
      year: villageDirectoryYear,
      mandalCode: mandal.id,
      villageRecordId: village.id,
      villageCode: village.censusCode || village.lgdCode || village.id,
    }
  }

  if (body.email !== undefined && request.user.email) {
    const duplicateEmail = await User.exists({
      email: request.user.email,
      _id: { $ne: request.user._id },
    })
    if (duplicateEmail)
      return response.status(409).json({ message: 'An account already uses this email address.' })
  }

  if (request.user.isModified('fullName') || request.user.isModified('email')) {
    try {
      await request.user.save()
    } catch (error) {
      if (error.code === 11000)
        return response.status(409).json({ message: 'An account already uses this email address.' })
      throw error
    }
  }

  const profileCompleteness = calculateStudentProfileCompleteness(request.user, { profileData })
  profileData.profileCompletePercent = profileCompleteness
  const itdaRecord = await Itda.findOne({ code: itda.id }).select('_id districtId').lean()
  const districtRecord = itdaRecord?.districtId
    ? await District.findById(itdaRecord.districtId).select('_id name').lean()
    : null
  const legacyGender =
    profileData.gender === 'nonBinary'
      ? 'other'
      : profileData.gender === 'preferNotToSay'
        ? 'prefer_not_to_say'
        : profileData.gender
  const legacyProfileFields = {
    profileData,
    profileCompletePercent: profileCompleteness,
    dob: profileData.dateOfBirth,
    ...(['female', 'male', 'other', 'prefer_not_to_say'].includes(legacyGender)
      ? { gender: legacyGender }
      : {}),
    ...(profileData.category ? { category: profileData.category } : {}),
    education: profileData.qualification,
    address: profileData.address,
    ...(itdaRecord ? { itdaId: itdaRecord._id } : {}),
    ...(districtRecord ? { district: districtRecord._id } : {}),
    ...(resolved?.records.mandal ? { mandal: resolved.records.mandal._id } : {}),
    ...(resolved?.records.village ? { village: resolved.records.village._id } : {}),
  }
  const profile = await StudentProfile.findOneAndUpdate(
    { userId: request.user._id },
    { $set: legacyProfileFields },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
  ).lean()

  return response.json(publicProfile(request.user, profile))
})

// ---- Profile documents ----------------------------------------------------
const maxYouthDocumentBytes = 5 * 1024 * 1024
const maxYouthDocuments = 20
const youthDocumentMimeTypes = ['application/pdf', 'image/jpeg', 'image/png']
const downloadAudience = 'youth-document-download'

function documentError(status, message) {
  const error = new Error(message)
  error.status = status
  return error
}

// Reads the raw file body, turning parser errors into messages a student can act on.
function readDocumentBody(request, response, next) {
  express.raw({ type: () => true, limit: maxYouthDocumentBytes })(request, response, (error) => {
    if (!error) return next()
    if (error.type === 'entity.too.large')
      return next(documentError(413, 'The file must be 5 MB or smaller.'))
    return next(documentError(400, 'The file could not be read. Choose the file again.'))
  })
}

function publicYouthDocument(document) {
  return {
    id: String(document._id),
    documentType: document.documentType,
    originalName: document.originalName,
    contentType: document.contentType,
    size: document.size,
    uploadedAt: document.createdAt,
  }
}

router.get('/documents', ...youthOnly, async (request, response) => {
  const documents = await YouthDocument.find({ studentId: request.user._id })
    .sort({ createdAt: -1 })
    .lean()
  return response.json({ items: documents.map(publicYouthDocument) })
})

router.post('/documents', ...youthOnly, readDocumentBody, async (request, response) => {
  const documentType = String(request.get('x-document-type') || '')
  if (!youthDocumentTypes.includes(documentType))
    throw documentError(400, 'Choose a valid document type.')

  const contentType = String(request.get('content-type') || '')
    .split(';')[0]
    .trim()
    .toLowerCase()
  if (!youthDocumentMimeTypes.includes(contentType))
    throw documentError(400, 'Choose a PDF, JPG, or PNG file.')

  const buffer = Buffer.isBuffer(request.body) ? request.body : Buffer.alloc(0)
  if (!buffer.length) throw documentError(400, 'The selected file is empty.')
  if (buffer.length > maxYouthDocumentBytes)
    throw documentError(413, 'The file must be 5 MB or smaller.')

  let originalName = ''
  try {
    originalName = decodeURIComponent(String(request.get('x-file-name') || ''))
  } catch {
    originalName = ''
  }
  originalName = [...(originalName.split(/[\\/]/).pop() || '')]
    .filter((character) => character.charCodeAt(0) > 31)
    .join('')
    .trim()
    .slice(0, 200)
  if (!originalName) throw documentError(400, 'The file name is missing.')

  if ((await YouthDocument.countDocuments({ studentId: request.user._id })) >= maxYouthDocuments) {
    throw documentError(
      409,
      `You can keep up to ${maxYouthDocuments} documents. Remove one before uploading another.`,
    )
  }

  let filename
  try {
    filename = await savePrivateFile(
      { buffer, mimetype: contentType, originalname: originalName, size: buffer.length },
      youthDocumentMimeTypes,
      { maxBytes: maxYouthDocumentBytes },
    )
  } catch (error) {
    if (error.status === 400) {
      throw documentError(
        400,
        'The file does not match its type. Upload a real PDF, JPG, or PNG file with the matching extension.',
      )
    }
    throw error
  }

  try {
    const document = await YouthDocument.create({
      studentId: request.user._id,
      documentType,
      originalName,
      contentType,
      size: buffer.length,
      filename,
    })
    return response.status(201).json(publicYouthDocument(document))
  } catch (error) {
    await removePrivateFile(filename)
    throw error
  }
})

// Returns a short-lived link, because a browser download cannot send the Authorization header.
router.get('/documents/:id/download', ...youthOnly, async (request, response) => {
  if (!mongoose.isValidObjectId(request.params.id)) throw documentError(404, 'Document not found.')
  const document = await YouthDocument.findOne({
    _id: request.params.id,
    studentId: request.user._id,
  }).lean()
  if (!document) throw documentError(404, 'Document not found.')
  const token = jwt.sign({ documentId: String(document._id) }, config.accessSecret, {
    audience: downloadAudience,
    subject: String(request.user._id),
    expiresIn: '2m',
  })
  return response.json({
    url: `${request.baseUrl}/documents/${document._id}/file?token=${encodeURIComponent(token)}`,
  })
})

router.get('/documents/:id/file', async (request, response) => {
  let claims
  try {
    claims = jwt.verify(String(request.query.token || ''), config.accessSecret, {
      audience: downloadAudience,
    })
  } catch {
    throw documentError(401, 'This download link has expired. Choose Download again.')
  }
  if (claims.documentId !== request.params.id || !mongoose.isValidObjectId(request.params.id)) {
    throw documentError(404, 'Document not found.')
  }
  const document = await YouthDocument.findOne({ _id: request.params.id, studentId: claims.sub })
    .select('+filename')
    .lean()
  const file = document ? await readPrivateFile(document.filename) : null
  if (!file) throw documentError(404, 'Document not found.')
  const safeName = document.originalName.replace(/[^\w.\- ]/g, '_')
  response.set({
    'Content-Type': privateFileContentType(document.filename),
    'Content-Disposition': `attachment; filename="${safeName}"; filename*=UTF-8''${encodeURIComponent(document.originalName)}`,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'private, no-store',
  })
  return response.send(file)
})

export default router
