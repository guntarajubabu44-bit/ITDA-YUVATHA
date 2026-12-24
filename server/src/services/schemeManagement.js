import mongoose from 'mongoose'
import multer from 'multer'
import { extname } from 'node:path'
import SchemeHistory from '../models/SchemeHistory.js'
import AuditLog from '../models/AuditLog.js'
import User from '../models/User.js'
import Itda from '../models/Itda.js'
import StudentProfile from '../models/StudentProfile.js'
import { config } from '../config/env.js'
import { removePrivateFile, savePrivateFile } from './privateFiles.js'
import { notifyUsers } from './notificationService.js'
import Scheme, { schemeCategories, schemeStatuses, schemeTypes } from '../models/Scheme.js'
import { publishSchemeChanged } from '../realtime/index.js'

const bannerTypes = ['image/jpeg', 'image/png']

export const schemeBannerUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 8, fieldSize: 16 * 1024 },
  fileFilter: (_request, file, callback) => {
    if (schemeBannerMimeType(file)) return callback(null, true)
    const error = new Error('Choose a JPG or PNG scheme banner.')
    error.status = 400
    return callback(error)
  },
})

export function schemeBannerMimeType(file) {
  const extension = extname(file?.originalname || '').toLowerCase()
  if (extension === '.png') return 'image/png'
  if (['.jpg', '.jpeg'].includes(extension)) return 'image/jpeg'
  return ''
}

export async function replaceSchemeBanner(scheme, file) {
  if (!file) throw Object.assign(new Error('Choose a JPG or PNG scheme banner.'), { status: 400 })
  const mimetype = schemeBannerMimeType(file)
  if (!mimetype) throw Object.assign(new Error('Choose a JPG or PNG scheme banner.'), { status: 400 })
  // Trust the extension only to select the expected decoder; private file storage then verifies
  // the actual PNG/JPEG signature, so blank or generic browser MIME values remain safe.
  const filename = await savePrivateFile(
    { ...file, mimetype },
    bannerTypes,
    { maxBytes: 5 * 1024 * 1024 },
  )
  const previous = scheme.bannerImage
  scheme.bannerImage = filename
  return { previous, filename }
}

export async function removeReplacedBanner(filename) {
  if (filename) await removePrivateFile(filename)
}

function httpError(status, message) {
  const error = new Error(message)
  error.status = status
  return error
}

function requiredText(value, label, max) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    throw httpError(400, `${label} is required and must be at most ${max} characters.`)
  }
  return value.trim()
}

function optionalText(value, label, max, fallback = '') {
  if (value === undefined || value === null) return fallback
  if (typeof value !== 'string' || value.trim().length > max) {
    throw httpError(400, `${label} must be at most ${max} characters.`)
  }
  return value.trim()
}

function validOptionalId(value, label, fallback = null) {
  if (value === undefined) return fallback
  if (value === null || value === '') return null
  if (!mongoose.isValidObjectId(value)) throw httpError(400, `Choose a valid ${label}.`)
  return new mongoose.Types.ObjectId(value)
}

function list(value, label, allowed) {
  if (value === undefined) return []
  if (!Array.isArray(value) || value.length > 100) {
    throw httpError(400, `${label} must be a list of at most 100 values.`)
  }
  const result = [
    ...new Set(
      value.map((item) =>
        requiredText(
          typeof item === 'string'
            ? item
            : mongoose.isValidObjectId(item)
              ? String(item)
              : String(item?._id || item?.id || item),
          label,
          120,
        ),
      ),
    ),
  ]
  if (allowed && result.some((item) => !allowed.includes(item))) {
    throw httpError(400, `${label} contains an unsupported value.`)
  }
  return result
}

function validDate(value, label, fallback, { endOfDay = false } = {}) {
  if (value === undefined) return fallback
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) throw httpError(400, `Provide a valid ${label} date.`)
  if (endOfDay && typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    date.setUTCHours(23, 59, 59, 999)
  }
  return date
}

export function schemeFields(body, current = {}) {
  const eligibility =
    body.eligibility === undefined
      ? current.eligibility?.toObject?.() || current.eligibility || {}
      : body.eligibility
  if (!eligibility || typeof eligibility !== 'object' || Array.isArray(eligibility)) {
    throw httpError(400, 'Eligibility rules must be an object.')
  }
  const ageRangeInput = eligibility.ageRange || {}
  const ageRange = {}
  for (const key of ['min', 'max']) {
    const value = ageRangeInput[key]
    if (value !== undefined && value !== null && value !== '') {
      const number = Number(value)
      if (!Number.isInteger(number) || number < 0 || number > 120) {
        throw httpError(400, 'Eligible ages must be whole numbers from 0 to 120.')
      }
      ageRange[key] = number
    }
  }
  if (ageRange.min !== undefined && ageRange.max !== undefined && ageRange.max < ageRange.min) {
    throw httpError(400, 'Maximum eligible age must be at least the minimum age.')
  }
  if (
    (ageRange.min !== undefined &&
      (ageRange.min < config.eligibilityMinAge || ageRange.min > config.eligibilityMaxAge)) ||
    (ageRange.max !== undefined &&
      (ageRange.max < config.eligibilityMinAge || ageRange.max > config.eligibilityMaxAge))
  ) {
    throw httpError(
      400,
      `Scheme eligibility must stay within the youth age range ${config.eligibilityMinAge}–${config.eligibilityMaxAge}.`,
    )
  }

  const startDate = validDate(body.startDate, 'start', current.startDate)
  const endDate = validDate(body.endDate, 'end', current.endDate, { endOfDay: true })
  if (!startDate || !endDate || endDate < startDate) {
    throw httpError(400, 'Scheme end date must be on or after its start date.')
  }

  const category = body.category === undefined ? current.category || 'employment' : body.category
  const schemeType = body.schemeType === undefined ? current.schemeType || 'government' : body.schemeType
  const status = body.status === undefined ? current.status || 'draft' : body.status
  if (!schemeCategories.includes(category)) throw httpError(400, 'Scheme category is invalid.')
  if (!schemeTypes.includes(schemeType)) throw httpError(400, 'Scheme type is invalid.')
  if (!schemeStatuses.includes(status)) throw httpError(400, 'Scheme status is invalid.')

  const seatValue = body.availableSeats === undefined ? current.availableSeats : body.availableSeats
  let availableSeats = seatValue ?? null
  if (availableSeats !== null && availableSeats !== '') {
    availableSeats = Number(availableSeats)
    if (!Number.isInteger(availableSeats) || availableSeats < 0 || availableSeats > 1000000) {
      throw httpError(400, 'Available seats must be a whole number from 0 to 1000000.')
    }
  } else availableSeats = null

  const officialUrl = optionalText(body.officialUrl, 'Official URL', 2000, current.officialUrl || '')
  if (officialUrl) {
    let parsed
    try {
      parsed = new URL(officialUrl)
    } catch {
      throw httpError(400, 'Official scheme URL must be a valid HTTP or HTTPS URL.')
    }
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      throw httpError(400, 'Official scheme URL must be a valid HTTP or HTTPS URL.')
    }
  }
  const sourceName = optionalText(body.sourceName, 'Official source name', 160, current.sourceName || '')
  const sourceDataChanged =
    (body.title !== undefined && body.title !== current.title) ||
    (body.description !== undefined && body.description !== current.description) ||
    (body.department !== undefined && body.department !== current.department) ||
    (body.benefits !== undefined && body.benefits !== current.benefits) ||
    (body.officialUrl !== undefined && officialUrl !== (current.officialUrl || '')) ||
    (body.sourceName !== undefined && sourceName !== (current.sourceName || '')) ||
    (body.startDate !== undefined && String(startDate) !== String(current.startDate || '')) ||
    (body.endDate !== undefined && String(endDate) !== String(current.endDate || '')) ||
    body.eligibility !== undefined
  const sourceVerified =
    body.sourceVerified === true || body.sourceVerified === 'true'
      ? true
      : body.sourceVerified === false || body.sourceVerified === 'false' || sourceDataChanged
        ? false
        : Boolean(current.sourceVerified)
  if (sourceVerified && !officialUrl) {
    throw httpError(400, 'Add the official scheme URL before confirming source verification.')
  }

  return {
    title: body.title === undefined ? current.title : requiredText(body.title, 'Title', 200),
    description:
      body.description === undefined
        ? current.description
        : requiredText(body.description, 'Description', 10000),
    department:
      body.department === undefined
        ? current.department
        : requiredText(body.department, 'Department', 160),
    category,
    schemeType,
    ownerItdaId: validOptionalId(body.ownerItdaId, 'owner ITDA', current.ownerItdaId || null),
    targetItdaId: validOptionalId(body.targetItdaId, 'target ITDA', current.targetItdaId || null),
    targetMandalId: validOptionalId(body.targetMandalId, 'target mandal', current.targetMandalId || null),
    eligibility: {
      ageRange,
      categories: list(eligibility.categories, 'Category', ['SC', 'ST', 'BC', 'OC']),
      education: list(eligibility.education, 'Education'),
      districts: list(eligibility.districts, 'District ID'),
      itdas: list(eligibility.itdas, 'ITDA ID'),
    },
    requiredDocuments:
      body.requiredDocuments === undefined
        ? current.requiredDocuments || []
        : list(body.requiredDocuments, 'Required document'),
    availableSeats,
    selectionCriteria: optionalText(
      body.selectionCriteria,
      'Selection criteria',
      5000,
      current.selectionCriteria || '',
    ),
    contactDetails: optionalText(body.contactDetails, 'Contact details', 1000, current.contactDetails || ''),
    bannerImage: optionalText(body.bannerImage, 'Banner image', 64, current.bannerImage || ''),
    startDate,
    endDate,
    benefits:
      body.benefits === undefined
        ? current.benefits
        : requiredText(body.benefits, 'Benefits', 3000),
    officialUrl,
    sourceName,
    sourceVerified,
    sourceCheckedAt: sourceVerified ? current.sourceCheckedAt || new Date() : null,
    sourceVerifiedBy: sourceVerified ? current.sourceVerifiedBy || null : null,
    status,
  }
}

export function stampSchemeSourceVerification(fields, actor) {
  fields.sourceCheckedAt = fields.sourceVerified ? new Date() : null
  fields.sourceVerifiedBy = fields.sourceVerified ? actor._id : null
  return fields
}

export function schemeSnapshot(scheme) {
  const value = scheme?.toObject ? scheme.toObject() : scheme
  return JSON.parse(JSON.stringify(value))
}

export async function recordSchemeVersion(scheme, actor, action, remark = '') {
  scheme.version = (scheme.version || 0) + 1
  await scheme.save()
  await SchemeHistory.create({
    schemeId: scheme._id,
    version: scheme.version,
    action,
    actorId: actor._id,
    actorRole: actor.role,
    remark,
    snapshot: schemeSnapshot(scheme),
  })
  return scheme
}

export async function recordDeletedSchemeVersion(scheme, actor) {
  await SchemeHistory.create({
    schemeId: scheme._id,
    version: (scheme.version || 0) + 1,
    action: 'deleted',
    actorId: actor._id,
    actorRole: actor.role,
    snapshot: schemeSnapshot(scheme),
  })
}

function normalized(value) {
  return String(value || '').trim().toLocaleLowerCase()
}

function calculateAge(value) {
  if (!value) return null
  const birth = new Date(value)
  if (Number.isNaN(birth.getTime()) || birth > new Date()) return null
  const today = new Date()
  return (
    today.getFullYear() -
    birth.getFullYear() -
    (today < new Date(today.getFullYear(), birth.getMonth(), birth.getDate()) ? 1 : 0)
  )
}

function educationMatches(profileEducation, allowedEducation) {
  if (!allowedEducation?.length) return true
  const profile = normalized(profileEducation)
  if (!profile) return false
  const educationFamily = (value) => {
    if (/post\s*grad|masters?|m\.?\s*(a|sc|com|tech)|mtech|pg/.test(value)) return 'postgraduate'
    if (/bachelor|b\.?\s*(a|sc|com|tech)|btech|degree|graduat(e|ion)/.test(value)) return 'degree'
    if (/diploma|iti|polytechnic/.test(value)) return 'diploma'
    if (/10th|matric|ssc|class 10|class x/.test(value)) return '10th'
    if (/12th|intermediate|inter |hsc|plus two|class 12|class xii/.test(value)) return '12th'
    return ''
  }
  return allowedEducation.some((allowed) => {
    const expected = normalized(allowed)
    if (profile === expected) return true
    const profileFamily = educationFamily(profile)
    const allowedFamily = educationFamily(expected)
    return Boolean(profileFamily && allowedFamily && profileFamily === allowedFamily)
  })
}

function sameId(first, second) {
  return String(first?._id || first || '') === String(second?._id || second || '')
}

function profileEducation(profile) {
  return profile?.education || profile?.profileData?.qualification || ''
}

function profileDateOfBirth(profile) {
  return profile?.dob || profile?.profileData?.dateOfBirth
}

export function evaluateSchemeEligibility(profile, scheme) {
  const eligibility = scheme.eligibility || {}
  if (
    !profile ||
    !profileDateOfBirth(profile) ||
    !profile.gender ||
    !profile.category ||
    !profileEducation(profile) ||
    !profile.district ||
    !profile.mandal ||
    !profile.village ||
    !profile.address ||
    !profile.itdaId
  ) {
    return { eligible: false, reasons: ['profile'] }
  }

  const reasons = []
  const age = calculateAge(profileDateOfBirth(profile))
  const ageRange = eligibility.ageRange || {}
  if (
    (ageRange.min != null && (age == null || age < ageRange.min)) ||
    (ageRange.max != null && (age == null || age > ageRange.max))
  ) {
    reasons.push('age')
  }
  if (eligibility.categories?.length && !eligibility.categories.includes(profile.category)) {
    reasons.push('category')
  }
  if (!educationMatches(profileEducation(profile), eligibility.education)) reasons.push('education')
  if (
    eligibility.districts?.length &&
    !eligibility.districts.some((district) => sameId(district, profile.district))
  ) {
    reasons.push('district')
  }
  if (
    eligibility.itdas?.length &&
    !eligibility.itdas.some((itda) => sameId(itda, profile.itdaId))
  ) {
    reasons.push('itda')
  }
  if (scheme.targetItdaId && !sameId(scheme.targetItdaId, profile.itdaId)) reasons.push('itda')
  if (scheme.targetMandalId && !sameId(scheme.targetMandalId, profile.mandal)) reasons.push('mandal')
  return { eligible: reasons.length === 0, reasons }
}

export async function notifyUserOfActiveSchemeEligibility({
  user,
  profile,
  app,
  now = new Date(),
}) {
  if (!user?._id) return 0
  const schemes = await Scheme.find({
    status: 'active',
    startDate: { $lte: now },
    endDate: { $gte: now },
  })
    .populate('eligibility.districts', '_id name')
    .populate('eligibility.itdas', '_id code name')
    .populate('targetItdaId', '_id code name')
    .populate('targetMandalId', '_id name')
    .lean()

  let count = 0
  for (const scheme of schemes) {
    const result = evaluateSchemeEligibility(profile, scheme)
    const eligible = result.eligible
    count += await notifyUsers({
      users: [user],
      title: eligible ? `Eligible for: ${scheme.title}` : `Not currently eligible: ${scheme.title}`,
      message: eligible
        ? `Your age, education and profile match ${scheme.title}. Review the official notice and apply.`
        : `Your profile does not meet one or more current criteria for ${scheme.title}. Reasons: ${result.reasons.join(', ')}.`,
      type: eligible ? 'scheme_eligible' : 'scheme_not_eligible',
      target: {
        schemeId: String(scheme._id),
        eligible,
        reasons: result.reasons,
        checkedAt: now.toISOString(),
      },
      createdBy: scheme.createdBy,
      app,
      dedupeFilter:
        eligible
          ? { type: 'scheme_eligible', 'target.schemeId': String(scheme._id) }
          : { type: 'scheme_not_eligible', 'target.schemeId': String(scheme._id) },
    })
  }
  return count
}

export async function publishSchemeNotification(scheme, actorId, request) {
  const title = `New scheme: ${scheme.title}`
  publishSchemeChanged(request, scheme)
  let afterId = null
  let createdCount = 0
  const scopeItdaId = scheme.ownerItdaId || scheme.targetItdaId || scheme.eligibility?.itdas?.[0]
  const scopeItda = scopeItdaId ? await Itda.findById(scopeItdaId).select('_id code').lean() : null
  const scopeMandalId = scheme.targetMandalId
  const profileScopeIds = scopeItda
    ? await StudentProfile.distinct('userId', {
        $or: [
          { itdaId: scopeItda._id },
          { 'profileData.itdaId': scopeItda.code },
        ],
      })
    : []
  const mandalProfileIds = scopeMandalId
    ? await StudentProfile.distinct('userId', {
        $or: [{ mandal: scopeMandalId }, { 'profileData.mandalId': String(scopeMandalId) }],
      })
    : []
  while (true) {
    const filter = { role: { $in: ['student', 'youth'] }, isActive: true, isVerified: true }
    const scope = []
    if (scopeItda) {
      scope.push({
        $or: [
          { assignedItda: scopeItda._id },
          { 'location.itdaId': scopeItda._id },
          { itdaId: scopeItda.code },
          ...(profileScopeIds.length ? [{ _id: { $in: profileScopeIds } }] : []),
        ],
      })
    }
    if (scopeMandalId) {
      scope.push({
        $or: [
          { mandalId: String(scopeMandalId) },
          { 'location.mandalId': scopeMandalId },
          ...(mandalProfileIds.length ? [{ _id: { $in: mandalProfileIds } }] : []),
        ],
      })
    }
    if (scope.length) filter.$and = scope
    if (afterId) filter._id = { $gt: afterId }
    const recipients = await User.find(filter)
      .select('_id email mobile notificationPreferences')
      .sort({ _id: 1 })
      .limit(500)
      .lean()
    if (!recipients.length) break
    const profiles = await StudentProfile.find({ userId: { $in: recipients.map((user) => user._id) } })
      .populate('district', '_id name')
      .populate('mandal', '_id name')
      .populate('village', '_id name')
      .populate('itdaId', '_id code name')
      .lean()
    const profileByUserId = new Map(profiles.map((profile) => [String(profile.userId), profile]))

    for (const user of recipients) {
      const profile = profileByUserId.get(String(user._id))
      const result = evaluateSchemeEligibility(profile, scheme)
      createdCount += await notifyUsers({
        users: [user],
        title: result.eligible ? `Eligible for: ${scheme.title}` : `Not currently eligible: ${scheme.title}`,
        message: result.eligible
          ? `${title}. Your age, education and profile match the listed criteria.`
          : `${title}. Your profile does not meet one or more current criteria. Reasons: ${result.reasons.join(', ') || 'profile incomplete'}.`,
        type: result.eligible ? 'scheme_eligible' : 'scheme_not_eligible',
        target: {
          schemeId: String(scheme._id),
          eligible: result.eligible,
          reasons: result.reasons,
        },
        createdBy: actorId,
        app: request.app,
        dedupeFilter: {
          type: result.eligible ? 'scheme_eligible' : 'scheme_not_eligible',
          'target.schemeId': String(scheme._id),
        },
      })
    }
    afterId = recipients[recipients.length - 1]._id
  }
  return createdCount
}

export async function auditSchemeAction(request, action, scheme, before = null, after = null) {
  await AuditLog.create({
    actorId: request.user._id,
    role: request.user.role,
    action,
    entity: 'Scheme',
    entityId: String(scheme._id),
    before,
    after,
    ip: request.ip || '',
    userAgent: request.get('user-agent') || '',
  })
}
