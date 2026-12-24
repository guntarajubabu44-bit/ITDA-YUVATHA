import { Router } from 'express'
import express from 'express'
import { authenticate, requireRoles } from '../middleware/authenticate.js'
import { resolveLocationSelection } from '../services/locations.js'
import { calculateAge } from '../utils/auth.js'
import { itdas } from '../data/itdas.js'
import {
  deleteYouthDocument,
  getYouthDocumentDownloadUrl,
  inspectYouthDocument,
  uploadYouthDocument,
} from '../services/youthDocuments.js'

const router = Router()
const youthOnly = [authenticate, requireRoles('youth')]
const documentTypes = new Set(['aadhaar', 'identity', 'caste', 'education', 'other'])

function publicProfile(user) {
  const dateOfBirth = user.dateOfBirth instanceof Date && !Number.isNaN(user.dateOfBirth.getTime())
    ? user.dateOfBirth.toISOString().slice(0, 10)
    : ''
  return {
    id: String(user._id),
    fullName: user.fullName,
    dateOfBirth,
    age: user.age,
    gender: user.gender,
    mobile: user.mobile,
    email: user.email || '',
    district: user.district || '',
    itdaId: user.itdaId,
    itdaSlug: user.itdaId,
    itdaName: user.itdaName,
    mandalId: user.mandalId || '',
    gramPanchayatId: user.gramPanchayatId || '',
    villageId: user.villageId || '',
    mandal: user.mandal || '',
    village: user.village || '',
    location: user.location ? {
      itdaId: user.location.itdaId ? String(user.location.itdaId) : null,
      mandalId: user.location.mandalId ? String(user.location.mandalId) : null,
      panchayatId: user.location.panchayatId ? String(user.location.panchayatId) : null,
      gramPanchayatId: user.location.gramPanchayatId ? String(user.location.gramPanchayatId) : null,
      villageId: user.location.villageId ? String(user.location.villageId) : null,
    } : null,
    censusLocation: user.censusLocation ? {
      year: user.censusLocation.year,
      mandalCode: user.censusLocation.mandalCode || '',
      villageRecordId: user.censusLocation.villageRecordId || '',
      villageCode: user.censusLocation.villageCode || '',
    } : null,
    qualification: user.qualification || '',
    specialization: user.specialization || '',
    experience: user.experience || '',
    skills: user.skills || [],
    interests: user.interests || [],
    notificationPreferences: user.notificationPreferences || {},
    isDemo: false,
  }
}

router.get('/profile', ...youthOnly, (request, response) => response.json(publicProfile(request.user)))

function publicDocument(document) {
  return {
    id: String(document._id),
    documentType: document.documentType,
    originalName: document.originalName,
    format: document.format,
    contentType: document.contentType,
    size: document.size,
    uploadedAt: document.uploadedAt,
  }
}

router.get('/documents', ...youthOnly, (request, response) => {
  response.set('Cache-Control', 'no-store')
  return response.json({ items: (request.user.documents || []).map(publicDocument) })
})

router.post('/documents', ...youthOnly, express.raw({ type: '*/*', limit: '5mb' }), async (request, response, next) => {
  try {
    const documentType = request.get('x-document-type')
    if (!documentTypes.has(documentType)) {
      return response.status(400).json({ message: 'Choose a valid document type.' })
    }
    if ((request.user.documents || []).length >= 20) {
      return response.status(400).json({ message: 'You can store up to 20 documents.' })
    }
    const contentType = request.get('x-file-type')
    const { format } = inspectYouthDocument(request.body, contentType)
    let originalName
    try {
      originalName = decodeURIComponent(request.get('x-file-name') || '')
    } catch {
      return response.status(400).json({ message: 'The file name is invalid.' })
    }
    originalName = originalName.split(/[\\/]/).pop().replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 120)
    if (!originalName) return response.status(400).json({ message: 'The file name is invalid.' })

    const uploaded = await uploadYouthDocument(request.body, request.user.id, format, originalName)
    request.user.documents.push({
      documentType,
      originalName,
      format,
      contentType,
      size: request.body.length,
      cloudinaryPublicId: uploaded.publicId,
    })
    try {
      await request.user.save()
    } catch (error) {
      try {
        await deleteYouthDocument(uploaded.publicId)
      } catch (cleanupError) {
        error.cleanupError = cleanupError
      }
      throw error
    }
    const document = request.user.documents.at(-1)
    response.set('Cache-Control', 'no-store')
    return response.status(201).json(publicDocument(document))
  } catch (error) {
    return next(error)
  }
})

router.get('/documents/:documentId/download', ...youthOnly, (request, response) => {
  const document = request.user.documents.id(request.params.documentId)
  if (!document) return response.status(404).json({ message: 'Document not found.' })
  const url = getYouthDocumentDownloadUrl(document.cloudinaryPublicId, document.format)
  response.set('Cache-Control', 'no-store')
  return response.json({ url })
})

router.patch('/profile', ...youthOnly, async (request, response) => {
  const body = request.body
  const requestedItda = String(body.itdaId || body.itdaSlug || request.user.itdaId || '').trim()
  const itda = itdas.find((entry) => entry.id === requestedItda || entry.slug === requestedItda)
  if (!itda) return response.status(400).json({ message: 'Choose a valid ITDA.' })

  if (body.fullName !== undefined) {
    const name = typeof body.fullName === 'string' ? body.fullName.trim() : ''
    if (name.length < 2 || name.length > 120) return response.status(400).json({ message: 'Enter a valid full name.' })
    request.user.fullName = name
  }
  if (body.dateOfBirth !== undefined) {
    const age = calculateAge(body.dateOfBirth)
    if (age === null || age < 18 || age > 30) return response.status(400).json({ message: 'The profile must be for a youth aged 18–30.' })
    request.user.dateOfBirth = new Date(body.dateOfBirth)
    request.user.age = age
  }
  for (const field of ['gender', 'district', 'qualification', 'specialization', 'experience']) {
    if (typeof body[field] === 'string') request.user[field] = body[field].trim()
  }
  if (Array.isArray(body.skills)) request.user.skills = body.skills.filter((value) => typeof value === 'string').map((value) => value.trim()).filter(Boolean)
  if (Array.isArray(body.interests)) request.user.interests = body.interests.filter((value) => typeof value === 'string').map((value) => value.trim()).filter(Boolean)
  if (body.email !== undefined) request.user.email = String(body.email || '').trim().toLowerCase() || undefined
  if (body.notificationPreferences && typeof body.notificationPreferences === 'object' && !Array.isArray(body.notificationPreferences)) {
    request.user.notificationPreferences = body.notificationPreferences
  }

  let resolved
  if (body.location !== undefined) {
    if (body.censusLocation !== undefined) {
      return response.status(400).json({ message: 'Choose either normalized or Census 2011 location identifiers.' })
    }
    if (!body.location || typeof body.location !== 'object' || Array.isArray(body.location)) {
      return response.status(400).json({ message: 'Provide location identifiers in the location object.' })
    }
    resolved = await resolveLocationSelection(body.location, itda.id)
    if (itda.supportsGramPanchayats && (!resolved.records.mandal || !resolved.records.gramPanchayat || !resolved.records.village)) {
      return response.status(400).json({ message: 'Select a mandal, Gram Panchayat and village for this ITDA.' })
    }
    request.user.location = Object.keys(resolved.location).length ? resolved.location : undefined
    request.user.itdaId = itda.id
    request.user.itdaName = itda.name
    if (resolved.records.mandal) {
      request.user.mandalId = String(resolved.records.mandal._id)
      request.user.mandal = resolved.records.mandal.name
    }
    request.user.gramPanchayatId = resolved.location.gramPanchayatId
      ? String(resolved.location.gramPanchayatId)
      : ''
    request.user.villageId = resolved.location.villageId ? String(resolved.location.villageId) : ''
    if (resolved.records.village) request.user.village = resolved.records.village.name
  }
  if (body.censusLocation !== undefined) {
    if (!body.censusLocation || typeof body.censusLocation !== 'object' || Array.isArray(body.censusLocation)) {
      return response.status(400).json({ message: 'Provide village directory identifiers in the censusLocation object.' })
    }
    const villageDirectoryYear = itda.villageData?.year
    if (![2011, 2025].includes(villageDirectoryYear) || Number(body.censusLocation.year) !== villageDirectoryYear) {
      return response.status(400).json({ message: 'The selected village directory location is invalid.' })
    }
    const mandalCode = String(body.censusLocation.mandalCode || '').trim()
    const mandal = itda.mandals.find((entry) => entry.id === mandalCode)
    const villageRecordId = String(body.censusLocation.villageRecordId || '').trim()
    const village = mandal?.villages?.find((entry) => entry.id === villageRecordId)
    if (!mandal || !village) {
      return response.status(400).json({ message: `Select a valid ${villageDirectoryYear} mandal and village.` })
    }
    request.user.itdaId = itda.id
    request.user.itdaName = itda.name
    request.user.mandalId = mandal.id
    request.user.mandal = mandal.name
    request.user.villageId = village.id
    request.user.village = village.name
    request.user.gramPanchayatId = ''
    request.user.location = undefined
    request.user.censusLocation = {
      year: villageDirectoryYear,
      mandalCode: mandal.id,
      villageRecordId: village.id,
      villageCode: village.censusCode || village.lgdCode || village.id,
    }
  }

  await request.user.save()
  return response.json(publicProfile(request.user))
})

export default router
