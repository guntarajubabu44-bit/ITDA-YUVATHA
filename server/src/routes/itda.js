import { Router } from 'express'
import mongoose from 'mongoose'
import Application, { applicationStatuses } from '../models/Application.js'
import AuditLog from '../models/AuditLog.js'
import Document from '../models/Document.js'
import EligibilityCertificate, {
  certificateVerificationStatuses,
} from '../models/EligibilityCertificate.js'
import District from '../models/District.js'
import SchemeHistory from '../models/SchemeHistory.js'
import Itda from '../models/Itda.js'
import Mandal from '../models/Mandal.js'
import Notification from '../models/Notification.js'
import Scheme from '../models/Scheme.js'
import StudentProfile from '../models/StudentProfile.js'
import User from '../models/User.js'
import Village from '../models/Village.js'
import { itdas as staticItdas } from '../data/itdas.js'
import { emitApplicationChanged, transitionApplication } from '../services/applicationWorkflow.js'
import { notifyUsers, sendNotificationToUser } from '../services/notificationService.js'
import { privateFileContentType, readPrivateFile } from '../services/privateFiles.js'
import { createCertificateDownloadUrl } from '../services/cloudinaryCertificates.js'
import {
  auditSchemeAction,
  publishSchemeNotification,
  recordDeletedSchemeVersion,
  recordSchemeVersion,
  removeReplacedBanner,
  replaceSchemeBanner,
  stampSchemeSourceVerification,
  schemeBannerUpload,
  schemeFields,
} from '../services/schemeManagement.js'
import { calculateAge } from '../utils/auth.js'
import { calculateCertificateEligibility } from '../services/certificateEligibility.js'
import { logger } from '../utils/logger.js'
import {
  createEventBuffer,
  publishDocumentVerified,
  queueApplicationStatusChanged,
} from '../realtime/index.js'
import { itdaWorkflowRoutes } from './workflowExtension.js'
import itdaVoiceRoutes from './itdaVoice.js'

const router = Router()
const studentRoles = ['student', 'youth']
const actionableStatuses = ['submitted', 'under_itda_review']
const maxPageSize = 100

router.use('/voice', itdaVoiceRoutes)

router.use((request, response, next) => {
  if (
    ['POST', 'PATCH', 'PUT'].includes(request.method) &&
    !request.is('multipart/form-data') &&
    (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))
  ) {
    return response.status(400).json({ message: 'Provide a JSON object in the request body.' })
  }
  return next()
})

function httpError(status, message) {
  const error = new Error(message)
  error.status = status
  return error
}

function validId(value, label) {
  if (!mongoose.isValidObjectId(value)) throw httpError(400, `Choose a valid ${label}.`)
  return new mongoose.Types.ObjectId(value)
}

function positiveInt(value, fallback, maximum = Number.MAX_SAFE_INTEGER) {
  const parsed = Number.parseInt(value, 10)
  return Math.min(maximum, Math.max(1, Number.isInteger(parsed) ? parsed : fallback))
}

function requiredText(value, label, max) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    throw httpError(400, `${label} is required and must be at most ${max} characters.`)
  }
  return value.trim()
}

function optionalRemark(value, required = false) {
  if (value === undefined) {
    if (required) throw httpError(400, 'A remark is required for this decision.')
    return ''
  }
  if (typeof value !== 'string' || value.trim().length > 2000) {
    throw httpError(400, 'Remark must be a string of at most 2000 characters.')
  }
  const remark = value.trim()
  if (required && !remark) throw httpError(400, 'A remark is required for this decision.')
  return remark
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function staticItdaFor(context) {
  return staticItdas.find((entry) => entry.id === context.code || entry.slug === context.code)
}

function staticMandalFor(context, mandal) {
  return staticItdaFor(context)?.mandals?.find(
    (entry) =>
      [entry.id, entry.code, entry.lgdCode].some(
        (alias) => alias && [mandal.id, mandal.code].includes(String(alias)),
      ) || entry.name?.toLocaleLowerCase() === mandal.name?.toLocaleLowerCase(),
  )
}

async function itdaContext(request) {
  const scope = request.adminScope || {}
  let itda = null
  if (scope.itdaId && mongoose.isValidObjectId(scope.itdaId)) {
    itda = await Itda.findById(scope.itdaId).lean()
  }
  if (!itda && scope.itdaCode) itda = await Itda.findOne({ code: scope.itdaCode }).lean()
  if (!itda || !itda.isActive || (scope.itdaCode && itda.code !== scope.itdaCode)) {
    throw httpError(403, 'The assigned ITDA is unavailable.')
  }
  return { itda, id: itda._id, code: itda.code }
}

function profileItdaClause(context) {
  const staticItda = staticItdaFor(context)
  const aliases = [...new Set([context.code, staticItda?.id, staticItda?.slug].filter(Boolean))]
  return {
    $or: [
      { itdaId: context.id },
      ...(aliases.length ? [{ 'profileData.itdaId': { $in: aliases } }] : []),
    ],
  }
}

async function studentAreaFilter(context) {
  const profileIds = await StudentProfile.distinct('userId', profileItdaClause(context))
  return {
    role: { $in: studentRoles },
    isActive: true,
    isVerified: true,
    $or: [
      { itdaId: context.code },
      { assignedItda: context.id },
      { 'location.itdaId': context.id },
      ...(profileIds.length ? [{ _id: { $in: profileIds } }] : []),
    ],
  }
}

async function findMatchingStudents(context, expression) {
  const areaFilter = await studentAreaFilter(context)
  return User.distinct('_id', {
    $and: [
      areaFilter,
      {
        $or: [
          { fullName: expression },
          { name: expression },
          { mobile: expression },
          { email: expression },
        ],
      },
    ],
  })
}

function locationAliases(location) {
  return [...new Set([location.id, location.code, location.name].filter(Boolean).map(String))]
}

function userLocationClauses({ mandal, village }) {
  const clauses = []
  if (mandal) {
    const aliases = locationAliases(mandal)
    clauses.push({
      $or: [
        { mandalId: { $in: aliases } },
        { mandal: new RegExp(`^${escapeRegex(mandal.name)}$`, 'i') },
        { 'censusLocation.mandalCode': { $in: aliases } },
        ...(mongoose.isValidObjectId(mandal.id)
          ? [{ 'location.mandalId': new mongoose.Types.ObjectId(mandal.id) }]
          : []),
      ],
    })
  }
  if (village) {
    const aliases = locationAliases(village)
    clauses.push({
      $or: [
        { villageId: { $in: aliases } },
        { village: new RegExp(`^${escapeRegex(village.name)}$`, 'i') },
        { 'censusLocation.villageRecordId': { $in: aliases } },
        ...(mongoose.isValidObjectId(village.id)
          ? [{ 'location.villageId': new mongoose.Types.ObjectId(village.id) }]
          : []),
      ],
    })
  }
  return clauses
}

async function resolveMandal(context, value) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > 160) {
    throw httpError(400, 'Choose a valid mandal.')
  }
  const text = value.trim()
  const alternatives = [
    { code: text },
    { lgdCode: text },
    { name: new RegExp(`^${escapeRegex(text)}$`, 'i') },
    ...(mongoose.isValidObjectId(text) ? [{ _id: new mongoose.Types.ObjectId(text) }] : []),
  ]
  const record = await Mandal.findOne({ itdaId: context.id, $or: alternatives })
    .select('_id code lgdCode name')
    .lean()
  if (record) {
    return {
      id: String(record._id),
      code: record.code || record.lgdCode || '',
      name: record.name,
      record,
    }
  }
  const staticMandal = staticItdaFor(context)?.mandals?.find(
    (mandal) =>
      [mandal.id, mandal.code, mandal.lgdCode].some((alias) => alias && String(alias) === text) ||
      mandal.name?.toLocaleLowerCase() === text.toLocaleLowerCase(),
  )
  if (!staticMandal) throw httpError(400, 'The selected mandal is not part of your ITDA.')
  return {
    id: String(staticMandal.id),
    code: String(staticMandal.code || staticMandal.lgdCode || staticMandal.id),
    name: staticMandal.name,
    static: staticMandal,
  }
}

async function resolveVillage(context, value, mandal) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > 160) {
    throw httpError(400, 'Choose a valid village.')
  }
  const text = value.trim()
  const query = {
    itdaId: context.id,
    $or: [
      { lgdCode: text },
      { code: text },
      { name: new RegExp(`^${escapeRegex(text)}$`, 'i') },
      ...(mongoose.isValidObjectId(text) ? [{ _id: new mongoose.Types.ObjectId(text) }] : []),
    ],
  }
  if (mandal?.record) query.mandalId = mandal.record._id
  const record =
    mandal && !mandal.record
      ? null
      : await Village.findOne(query).select('_id code lgdCode name mandalId').lean()
  if (record) {
    return {
      id: String(record._id),
      code: record.code || record.lgdCode || '',
      name: record.name,
      record,
    }
  }
  const allMandals = staticItdaFor(context)?.mandals || []
  const staticMandal = mandal ? staticMandalFor(context, mandal) : null
  const candidates = mandal ? (staticMandal ? [staticMandal] : []) : allMandals
  const matching = candidates.flatMap((entry) =>
    (entry.villages || [])
      .filter(
        (village) =>
          [village.id, village.code, village.lgdCode, village.censusCode].some(
            (alias) => alias && String(alias) === text,
          ) || village.name?.toLocaleLowerCase() === text.toLocaleLowerCase(),
      )
      .map((village) => ({ village, mandal: entry })),
  )
  if (matching.length !== 1) {
    throw httpError(
      400,
      matching.length > 1
        ? 'Choose a mandal before filtering by this village.'
        : 'The selected village is not part of your ITDA.',
    )
  }
  const { village, mandal: parent } = matching[0]
  return {
    id: String(village.id),
    code: String(village.censusCode || village.lgdCode || village.id),
    name: village.name,
    mandalId: String(parent.id),
    static: village,
  }
}

async function profileMap(context, userIds) {
  if (!userIds.length) return new Map()
  const profiles = await StudentProfile.find({
    $and: [profileItdaClause(context), { userId: { $in: userIds } }],
  })
    .select(
      'userId dob gender category education district mandal village address photo profileCompletePercent profileData',
    )
    .populate('district', 'name')
    .populate('mandal', 'name')
    .populate('village', 'name')
    .lean()
  return new Map(profiles.map((profile) => [String(profile.userId), profile]))
}

function adminStudentProfile(profile, student) {
  const saved = profile?.profileData || {}
  const nameOf = (value) => (value && typeof value === 'object' ? value.name || '' : value || '')
  const dateOfBirth = saved.dateOfBirth || student?.dateOfBirth || profile?.dob || null

  return {
    dateOfBirth,
    age: saved.age ?? student?.age ?? (dateOfBirth ? calculateAge(dateOfBirth) : null),
    gender: saved.gender || profile?.gender || student?.gender || '',
    category: saved.category || profile?.category || '',
    education:
      saved.qualification || saved.education || profile?.education || student?.qualification || '',
    specialization: saved.specialization || student?.specialization || '',
    experience: saved.experience || student?.experience || '',
    district: saved.district || nameOf(profile?.district) || student?.district || '',
    mandal: saved.mandal || nameOf(profile?.mandal) || student?.mandal || '',
    village: saved.village || nameOf(profile?.village) || student?.village || '',
    address: saved.address || profile?.address || '',
    skills: saved.skills || student?.skills || [],
    interests: saved.interests || student?.interests || [],
    photo: profile?.photo || '',
    profileCompletePercent: saved.profileCompletePercent ?? profile?.profileCompletePercent ?? null,
  }
}

function publicYouth(user, profile) {
  const saved = profile?.profileData || {}
  return {
    id: String(user._id),
    name: user.fullName || user.name,
    mobile: user.mobile,
    email: user.email || '',
    age: saved.age ?? user.age ?? null,
    dateOfBirth: saved.dateOfBirth || user.dateOfBirth || profile?.dob || null,
    gender: saved.gender || profile?.gender || user.gender || '',
    category: saved.category || profile?.category || '',
    education:
      saved.qualification || saved.education || profile?.education || user.qualification || '',
    qualification: saved.qualification || user.qualification || profile?.education || '',
    district: saved.district || profile?.district?.name || user.district || '',
    mandalId:
      saved.mandalId || (profile?.mandal?._id ? String(profile.mandal._id) : user.mandalId || ''),
    mandal: saved.mandal || profile?.mandal?.name || user.mandal || '',
    villageId:
      saved.villageId ||
      (profile?.village?._id ? String(profile.village._id) : user.villageId || ''),
    village: saved.village || profile?.village?.name || user.village || '',
    photo: profile?.photo || '',
    profileCompletePercent: saved.profileCompletePercent ?? profile?.profileCompletePercent ?? null,
    createdAt: user.createdAt,
  }
}

async function writeAudit(request, action, entity, entityId, before, after) {
  await AuditLog.create({
    actorId: request.user._id,
    role: request.user.role,
    action,
    entity,
    entityId: String(entityId),
    before,
    after,
    ip: request.ip || '',
    userAgent: request.get('user-agent') || '',
  })
}

async function applicationGroups(context, filter = {}) {
  const grouped = await Application.aggregate([
    { $match: { ...filter, itdaId: context.id } },
    {
      $lookup: {
        from: StudentProfile.collection.name,
        localField: 'studentId',
        foreignField: 'userId',
        as: 'profile',
      },
    },
    { $unwind: { path: '$profile', preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: User.collection.name,
        localField: 'studentId',
        foreignField: '_id',
        as: 'student',
      },
    },
    { $unwind: { path: '$student', preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: Mandal.collection.name,
        localField: 'profile.mandal',
        foreignField: '_id',
        as: 'mandalRecord',
      },
    },
    {
      $lookup: {
        from: Village.collection.name,
        localField: 'profile.village',
        foreignField: '_id',
        as: 'villageRecord',
      },
    },
    {
      $addFields: {
        mandalName: {
          $ifNull: [
            { $arrayElemAt: ['$mandalRecord.name', 0] },
            { $ifNull: ['$student.mandal', 'Unspecified'] },
          ],
        },
        villageName: {
          $ifNull: [
            { $arrayElemAt: ['$villageRecord.name', 0] },
            { $ifNull: ['$student.village', 'Unspecified'] },
          ],
        },
      },
    },
    {
      $group: {
        _id: { mandal: '$mandalName', village: '$villageName', status: '$status' },
        count: { $sum: 1 },
      },
    },
    { $sort: { '_id.mandal': 1, '_id.village': 1, '_id.status': 1 } },
  ])
  const villages = new Map()
  const mandals = new Map()
  for (const row of grouped) {
    const { mandal, village, status } = row._id
    const villageKey = `${mandal}\u0000${village}`
    const villageGroup = villages.get(villageKey) || {
      mandal,
      village,
      total: 0,
      byStatus: {},
    }
    villageGroup.total += row.count
    villageGroup.byStatus[status] = row.count
    villages.set(villageKey, villageGroup)

    const mandalGroup = mandals.get(mandal) || { mandal, total: 0, byStatus: {} }
    mandalGroup.total += row.count
    mandalGroup.byStatus[status] = (mandalGroup.byStatus[status] || 0) + row.count
    mandals.set(mandal, mandalGroup)
  }
  return {
    mandals: [...mandals.values()].sort((first, second) =>
      first.mandal.localeCompare(second.mandal),
    ),
    villages: [...villages.values()].sort(
      (first, second) =>
        first.mandal.localeCompare(second.mandal) || first.village.localeCompare(second.village),
    ),
  }
}

router.get('/overview', async (request, response) => {
  const context = await itdaContext(request)
  const youthFilter = await studentAreaFilter(context)
  const applicationIds = await Application.distinct('_id', {
    itdaId: context.id,
    status: { $in: actionableStatuses },
  })
  const [youth, applications, pendingDocuments, pendingReview, verified, beneficiaries, groups] =
    await Promise.all([
      User.countDocuments(youthFilter),
      Application.countDocuments({ itdaId: context.id }),
      Document.countDocuments({
        applicationId: { $in: applicationIds },
        verifiedStatus: { $in: ['pending', 'rejected'] },
      }),
      Application.countDocuments({
        itdaId: context.id,
        status: { $in: actionableStatuses },
      }),
      Application.countDocuments({ itdaId: context.id, status: 'itda_verified' }),
      Application.countDocuments({ itdaId: context.id, status: 'state_approved' }),
      applicationGroups(context),
    ])
  return response.json({
    itda: { id: String(context.id), code: context.code, name: context.itda.name },
    youth,
    applications,
    pendingDocuments,
    pendingReview,
    verified,
    beneficiaries,
    groups,
  })
})

router.get('/locations/mandals', async (request, response) => {
  const context = await itdaContext(request)
  const records = await Mandal.find({ itdaId: context.id })
    .select('_id code lgdCode name')
    .sort({ name: 1 })
    .lean()
  const mandals = records.length
    ? records.map((record) => ({
        id: String(record._id),
        code: record.code || record.lgdCode || '',
        name: record.name,
      }))
    : (staticItdaFor(context)?.mandals || []).map((mandal) => ({
        id: String(mandal.id),
        code: String(mandal.code || mandal.lgdCode || mandal.id),
        name: mandal.name,
      }))
  return response.json({ items: mandals })
})

router.get('/locations/villages', async (request, response) => {
  const context = await itdaContext(request)
  const mandal = await resolveMandal(context, request.query.mandalId)
  if (mandal.record) {
    const records = await Village.find({ itdaId: context.id, mandalId: mandal.record._id })
      .select('_id code lgdCode name')
      .sort({ name: 1 })
      .lean()
    if (records.length) {
      return response.json({
        items: records.map((record) => ({
          id: String(record._id),
          code: record.code || record.lgdCode || '',
          name: record.name,
        })),
      })
    }
  }
  const staticMandal = staticMandalFor(context, mandal)
  return response.json({
    items: (staticMandal?.villages || []).map((village) => ({
      id: String(village.id),
      code: String(village.censusCode || village.lgdCode || village.id),
      name: village.name,
    })),
  })
})

router.get('/schemes', async (request, response) => {
  const context = await itdaContext(request)
  const schemeIds = await Application.distinct('schemeId', { itdaId: context.id })
  const schemes = await Scheme.find({ _id: { $in: schemeIds } })
    .select('_id title status')
    .sort({ title: 1 })
    .lean()
  return response.json({
    items: schemes.map((scheme) => ({
      id: String(scheme._id),
      title: scheme.title,
      status: scheme.status,
    })),
  })
})

async function itdaSchemeFields(request, context, current = {}) {
  const fields = schemeFields(
    {
      ...request.body,
      ownerItdaId: String(context.id),
      targetItdaId: String(context.id),
      schemeType: 'itda',
      status: current.status || 'draft',
      eligibility: {
        ...(request.body.eligibility ||
          current.eligibility?.toObject?.() ||
          current.eligibility ||
          {}),
        itdas: [String(context.id)],
      },
    },
    current,
  )
  stampSchemeSourceVerification(fields, request.user)
  if (fields.eligibility.districts.length) {
    const count = await District.countDocuments({ _id: { $in: fields.eligibility.districts } })
    if (count !== fields.eligibility.districts.length) {
      throw httpError(400, 'Eligibility includes an unknown district.')
    }
    if (
      !context.itda.districtId ||
      fields.eligibility.districts.some(
        (districtId) => String(districtId) !== String(context.itda.districtId),
      )
    ) {
      throw httpError(403, 'Eligibility districts must be within your assigned ITDA.')
    }
  }
  if (fields.targetMandalId) {
    const mandal = await Mandal.findOne({ _id: fields.targetMandalId, itdaId: context.id })
      .select('_id')
      .lean()
    if (!mandal) throw httpError(400, 'The target mandal must belong to your assigned ITDA.')
  }
  return fields
}

router.get('/managed-schemes', async (request, response) => {
  const context = await itdaContext(request)
  const filter = { ownerItdaId: context.id }
  if (
    request.query.status &&
    ['draft', 'pending_approval', 'approved', 'rejected', 'active', 'closed'].includes(
      request.query.status,
    )
  ) {
    filter.status = request.query.status
  }
  const schemes = await Scheme.find(filter)
    .populate('targetMandalId', 'name nameTe')
    .sort({ updatedAt: -1 })
    .limit(100)
    .lean()
  const applicationCounts = await Application.aggregate([
    { $match: { schemeId: { $in: schemes.map((scheme) => scheme._id) } } },
    { $group: { _id: '$schemeId', count: { $sum: 1 } } },
  ])
  const countsByScheme = new Map(applicationCounts.map((row) => [String(row._id), row.count]))
  return response.json({
    items: schemes.map((scheme) => ({
      ...scheme,
      id: String(scheme._id),
      targetMandal: scheme.targetMandalId || null,
      applicationCount: countsByScheme.get(String(scheme._id)) || 0,
    })),
  })
})

router.post('/managed-schemes', async (request, response) => {
  const context = await itdaContext(request)
  const fields = await itdaSchemeFields(request, context)
  const scheme = await Scheme.create({
    ...fields,
    createdBy: request.user._id,
    ownerItdaId: context.id,
    targetItdaId: context.id,
    schemeType: 'itda',
    status: 'draft',
  })
  await recordSchemeVersion(scheme, request.user, 'created')
  await auditSchemeAction(request, 'itda.scheme.create', scheme, null, {
    status: scheme.status,
    version: scheme.version,
  })
  return response.status(201).json({ scheme })
})

router.patch('/managed-schemes/:id', async (request, response) => {
  const context = await itdaContext(request)
  const id = validId(request.params.id, 'scheme')
  const scheme = await Scheme.findOne({ _id: id, ownerItdaId: context.id })
  if (!scheme) throw httpError(404, 'Scheme not found in your assigned ITDA.')
  if (!['draft', 'rejected'].includes(scheme.status)) {
    throw httpError(409, 'Only draft or rejected schemes can be edited.')
  }
  const before = { title: scheme.title, status: scheme.status, version: scheme.version }
  Object.assign(scheme, await itdaSchemeFields(request, context, scheme))
  if (scheme.status === 'rejected') {
    scheme.status = 'draft'
    scheme.reviewRemark = ''
    scheme.reviewedBy = null
    scheme.reviewedAt = null
  }
  await recordSchemeVersion(scheme, request.user, 'updated')
  await auditSchemeAction(request, 'itda.scheme.update', scheme, before, {
    title: scheme.title,
    status: scheme.status,
    version: scheme.version,
  })
  return response.json({ scheme })
})

router.post('/managed-schemes/:id/submit', async (request, response) => {
  const context = await itdaContext(request)
  const scheme = await Scheme.findOne({
    _id: validId(request.params.id, 'scheme'),
    ownerItdaId: context.id,
  })
  if (!scheme) throw httpError(404, 'Scheme not found in your assigned ITDA.')
  if (!['draft', 'rejected'].includes(scheme.status)) {
    throw httpError(409, 'Only a draft or rejected scheme can be submitted for approval.')
  }
  const before = { status: scheme.status, version: scheme.version }
  scheme.status = 'pending_approval'
  scheme.reviewRemark = ''
  scheme.reviewedBy = null
  scheme.reviewedAt = null
  await recordSchemeVersion(scheme, request.user, 'submitted')
  await auditSchemeAction(request, 'itda.scheme.submit', scheme, before, {
    status: scheme.status,
    version: scheme.version,
  })
  return response.json({ scheme })
})

router.post('/managed-schemes/:id/publish', async (request, response) => {
  const context = await itdaContext(request)
  const scheme = await Scheme.findOne({
    _id: validId(request.params.id, 'scheme'),
    ownerItdaId: context.id,
  })
  if (!scheme) throw httpError(404, 'Scheme not found in your assigned ITDA.')
  if (scheme.status !== 'approved')
    throw httpError(409, 'Only a State-approved scheme can be published.')
  if (!scheme.sourceVerified)
    throw httpError(409, 'Verify the official scheme source before publishing.')
  const before = { status: scheme.status, version: scheme.version }
  scheme.status = 'active'
  await recordSchemeVersion(scheme, request.user, 'published')
  const notificationsCreated = await publishSchemeNotification(scheme, request.user._id, request)
  await auditSchemeAction(request, 'itda.scheme.publish', scheme, before, {
    status: scheme.status,
    version: scheme.version,
  })
  return response.json({ scheme, notificationsCreated })
})

router.delete('/managed-schemes/:id', async (request, response) => {
  const context = await itdaContext(request)
  const scheme = await Scheme.findOne({
    _id: validId(request.params.id, 'scheme'),
    ownerItdaId: context.id,
  })
  if (!scheme) throw httpError(404, 'Scheme not found in your assigned ITDA.')
  if (scheme.status !== 'draft') throw httpError(409, 'Only draft schemes can be deleted.')
  if (await Application.exists({ schemeId: scheme._id })) {
    throw httpError(409, 'A scheme with applications cannot be deleted.')
  }
  await recordDeletedSchemeVersion(scheme, request.user)
  await Scheme.deleteOne({ _id: scheme._id, ownerItdaId: context.id, status: 'draft' })
  await removeReplacedBanner(scheme.bannerImage)
  await auditSchemeAction(request, 'itda.scheme.delete', scheme, {
    title: scheme.title,
    status: scheme.status,
  })
  return response.json({ deleted: true })
})

router.get('/managed-schemes/:id/history', async (request, response) => {
  const context = await itdaContext(request)
  const scheme = await Scheme.exists({
    _id: validId(request.params.id, 'scheme'),
    ownerItdaId: context.id,
  })
  if (!scheme) throw httpError(404, 'Scheme not found in your assigned ITDA.')
  const items = await SchemeHistory.find({ schemeId: scheme._id })
    .populate('actorId', 'fullName name role')
    .sort({ version: -1 })
    .limit(100)
    .lean()
  return response.json({
    items: items.map((item) => ({
      id: String(item._id),
      version: item.version,
      action: item.action,
      actor: item.actorId?.fullName || item.actorId?.name || 'Administrator',
      actorRole: item.actorRole,
      remark: item.remark,
      createdAt: item.createdAt,
      snapshot: item.snapshot,
    })),
  })
})

router.post(
  '/managed-schemes/:id/banner',
  schemeBannerUpload.single('banner'),
  async (request, response) => {
    const context = await itdaContext(request)
    const scheme = await Scheme.findOne({
      _id: validId(request.params.id, 'scheme'),
      ownerItdaId: context.id,
    })
    if (!scheme) throw httpError(404, 'Scheme not found in your assigned ITDA.')
    if (!['draft', 'rejected'].includes(scheme.status)) {
      throw httpError(409, 'Only draft or rejected schemes can change their banner.')
    }
    const { previous } = await replaceSchemeBanner(scheme, request.file)
    await recordSchemeVersion(scheme, request.user, 'updated', 'Scheme banner updated.')
    await removeReplacedBanner(previous)
    await auditSchemeAction(request, 'itda.scheme.banner.update', scheme, null, {
      version: scheme.version,
    })
    return response.json({ scheme })
  },
)

router.get('/managed-schemes/:id/banner', async (request, response) => {
  const context = await itdaContext(request)
  const scheme = await Scheme.findOne({
    _id: validId(request.params.id, 'scheme'),
    ownerItdaId: context.id,
  }).select('bannerImage')
  if (!scheme?.bannerImage) throw httpError(404, 'Scheme banner not found.')
  const file = await readPrivateFile(scheme.bannerImage)
  if (!file) throw httpError(404, 'Scheme banner not found.')
  response.set('Content-Type', privateFileContentType(scheme.bannerImage))
  response.set('Cache-Control', 'private, no-store')
  response.set('X-Content-Type-Options', 'nosniff')
  return response.send(file)
})

router.get('/youth', async (request, response) => {
  const context = await itdaContext(request)
  const page = positiveInt(request.query.page, 1)
  const limit = positiveInt(request.query.limit, 20, maxPageSize)
  const mandalValue = request.query.mandalId || request.query.mandal
  const villageValue = request.query.villageId || request.query.village
  const mandal = mandalValue ? await resolveMandal(context, mandalValue) : null
  const village = villageValue ? await resolveVillage(context, villageValue, mandal) : null
  if (village && mandal && !village.record && village.mandalId) {
    const staticMandal = staticMandalFor(context, mandal)
    if (!staticMandal || village.mandalId !== String(staticMandal.id)) {
      throw httpError(400, 'The selected village does not belong to the selected mandal.')
    }
  }

  const locationClauses = userLocationClauses({ mandal, village })
  const profileQuery = profileItdaClause(context)
  if (mandal) {
    const aliases = locationAliases(mandal)
    const mandalClauses = [
      { 'profileData.mandalId': { $in: aliases } },
      { 'profileData.mandal': new RegExp(`^${escapeRegex(mandal.name)}$`, 'i') },
    ]
    if (mandal.record) mandalClauses.push({ mandal: mandal.record._id })
    profileQuery.$and = [...(profileQuery.$and || []), { $or: mandalClauses }]
  }
  if (village) {
    const aliases = locationAliases(village)
    const villageClauses = [
      { 'profileData.villageId': { $in: aliases } },
      { 'profileData.village': new RegExp(`^${escapeRegex(village.name)}$`, 'i') },
    ]
    if (village.record) villageClauses.push({ village: village.record._id })
    profileQuery.$and = [...(profileQuery.$and || []), { $or: villageClauses }]
  }
  const profileIds = await StudentProfile.distinct('userId', profileQuery)
  const directScopeBranches = [
    { itdaId: context.code },
    { assignedItda: context.id },
    { 'location.itdaId': context.id },
  ].map((scope) => (locationClauses.length ? { $and: [scope, ...locationClauses] } : scope))
  const scopeBranches = [
    ...directScopeBranches,
    ...(profileIds.length ? [{ _id: { $in: profileIds } }] : []),
  ]
  const filters = {
    role: { $in: studentRoles },
    isVerified: true,
    isActive: true,
    $and: [{ $or: scopeBranches }],
  }
  const search = request.query.q ?? request.query.search
  if (search !== undefined) {
    if (typeof search !== 'string' || search.trim().length > 100) {
      throw httpError(400, 'Search must be a string of at most 100 characters.')
    }
    if (search.trim()) {
      const expression = new RegExp(escapeRegex(search.trim()), 'i')
      filters.$and.push({
        $or: [
          { fullName: expression },
          { name: expression },
          { mobile: expression },
          { email: expression },
        ],
      })
    }
  }
  const [total, users] = await Promise.all([
    User.countDocuments(filters),
    User.find(filters)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ])
  const profiles = await profileMap(
    context,
    users.map((user) => user._id),
  )
  return response.json({
    items: users.map((user) => publicYouth(user, profiles.get(String(user._id)))),
    pagination: { page, pageSize: limit, total, totalPages: Math.ceil(total / limit) },
  })
})

function applicationListRecord(application, profile) {
  const documents = application.documents || []
  return {
    id: String(application._id),
    applicationNo: application.applicationNo,
    status: application.status,
    submittedAt: application.createdAt,
    updatedAt: application.updatedAt,
    student: application.studentId
      ? {
          id: String(application.studentId._id),
          name: application.studentId.fullName || application.studentId.name,
          mobile: application.studentId.mobile,
          email: application.studentId.email || '',
        }
      : null,
    scheme: application.schemeId
      ? { id: String(application.schemeId._id), title: application.schemeId.title }
      : null,
    mandal: profile?.mandal?.name || application.studentId?.mandal || 'Unspecified',
    village: profile?.village?.name || application.studentId?.village || 'Unspecified',
    documentCount: documents.length,
    verifiedDocumentCount: documents.filter((document) => document.verifiedStatus === 'verified')
      .length,
    pendingDocumentCount: documents.filter((document) => document.verifiedStatus !== 'verified')
      .length,
  }
}

function adminCertificateRecord(certificate) {
  const student = certificate.userId || {}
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
    student: {
      id: student._id ? String(student._id) : '',
      name: student.fullName || student.name || 'Unknown student',
      mobile: student.mobile || '',
      dateOfBirth: student.dateOfBirth || null,
      age: student.dateOfBirth ? calculateAge(student.dateOfBirth) : null,
    },
  }
}

router.get('/certificates', async (request, response) => {
  const context = await itdaContext(request)
  const page = positiveInt(request.query.page, 1)
  const limit = positiveInt(request.query.limit, 20, maxPageSize)
  const filter = { itdaId: context.code }
  if (request.query.status) {
    if (!certificateVerificationStatuses.includes(request.query.status)) {
      throw httpError(400, 'The certificate status filter is invalid.')
    }
    filter.verificationStatus = request.query.status
  }
  if (request.query.q) {
    if (typeof request.query.q !== 'string' || request.query.q.trim().length > 100) {
      throw httpError(400, 'Search must be at most 100 characters.')
    }
    const expression = new RegExp(escapeRegex(request.query.q.trim()), 'i')
    const area = await studentAreaFilter(context)
    const students = await User.distinct('_id', {
      $and: [
        area,
        { $or: [{ fullName: expression }, { name: expression }, { mobile: expression }] },
      ],
    })
    filter.$or = [{ certificateNumber: expression }, { userId: { $in: students } }]
  }
  const [certificates, total] = await Promise.all([
    EligibilityCertificate.find(filter)
      .populate('userId', 'fullName name mobile dateOfBirth')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    EligibilityCertificate.countDocuments(filter),
  ])
  return response.json({
    items: certificates.map(adminCertificateRecord),
    pagination: { page, pageSize: limit, total, totalPages: Math.ceil(total / limit) },
  })
})

async function findScopedCertificate(context, id) {
  const certificate = await EligibilityCertificate.findOne({
    _id: validId(id, 'certificate'),
    itdaId: context.code,
  })
    .populate('userId', 'fullName name mobile dateOfBirth')
    .lean()
  if (!certificate) throw httpError(404, 'Certificate not found.')
  return certificate
}

router.get('/certificates/:id', async (request, response) => {
  const context = await itdaContext(request)
  return response.json({
    certificate: adminCertificateRecord(await findScopedCertificate(context, request.params.id)),
  })
})

router.get('/certificates/:id/file', async (request, response) => {
  const context = await itdaContext(request)
  const certificate = await findScopedCertificate(context, request.params.id)
  response.set('Cache-Control', 'private, no-store')
  return response.json(createCertificateDownloadUrl(certificate))
})

router.patch('/certificates/:id/verification', async (request, response) => {
  const context = await itdaContext(request)
  const certificate = await EligibilityCertificate.findOne({
    _id: validId(request.params.id, 'certificate'),
    itdaId: context.code,
  })
  if (!certificate) throw httpError(404, 'Certificate not found.')
  const status = request.body.status
  if (!['approved', 'rejected'].includes(status)) {
    throw httpError(400, 'Choose approved or rejected as the verification status.')
  }
  if (certificate.verificationStatus !== 'pending') {
    throw httpError(409, 'This certificate has already been reviewed.')
  }
  const reasonValue = request.body.rejectionReason
  if (
    reasonValue !== undefined &&
    (typeof reasonValue !== 'string' || reasonValue.trim().length > 2000)
  ) {
    throw httpError(400, 'Rejection reason must be at most 2000 characters.')
  }
  const rejectionReason = String(reasonValue || '').trim()
  if (status === 'rejected' && !rejectionReason) {
    throw httpError(400, 'Provide a reason when rejecting a certificate.')
  }
  const student = await User.findById(certificate.userId)
  const previousCertificates = await EligibilityCertificate.find({
    userId: certificate.userId,
  }).lean()
  const previousEligibility = student
    ? calculateCertificateEligibility(student, previousCertificates).status
    : null
  const before = { verificationStatus: certificate.verificationStatus }
  certificate.verificationStatus = status
  certificate.rejectionReason = status === 'rejected' ? rejectionReason : ''
  certificate.reviewedBy = request.user._id
  certificate.reviewedAt = new Date()
  await certificate.save()
  await writeAudit(
    request,
    `itda.certificate.${status}`,
    'EligibilityCertificate',
    certificate._id,
    before,
    { verificationStatus: status, rejectionReason: certificate.rejectionReason },
  )
  if (status === 'approved' && student && previousEligibility !== 'eligible') {
    const updatedCertificates = previousCertificates.map((item) =>
      String(item._id) === String(certificate._id)
        ? { ...item, verificationStatus: 'approved', reviewedAt: certificate.reviewedAt }
        : item,
    )
    const currentEligibility = calculateCertificateEligibility(student, updatedCertificates).status
    if (currentEligibility === 'eligible') {
      try {
        await sendNotificationToUser({
          userId: student._id,
          title: 'You are eligible',
          message:
            'Your verified certificate and profile meet the eligibility requirements. Please review the official notice before applying.',
          type: 'eligibility',
          target: { event: 'certificate_eligibility', status: 'eligible' },
          createdBy: request.user._id,
          app: request.app,
        })
      } catch (error) {
        logger.error('Could not record the student eligibility notification.', {
          studentId: String(student._id),
          message: error.message,
        })
      }
    }
  }
  return response.json({ certificate: adminCertificateRecord(certificate.toObject()) })
})

router.get('/applications', async (request, response) => {
  const context = await itdaContext(request)
  const page = positiveInt(request.query.page, 1)
  const limit = positiveInt(request.query.limit, 20, maxPageSize)
  const filter = { itdaId: context.id }
  if (request.query.status) {
    if (!applicationStatuses.includes(request.query.status)) {
      throw httpError(400, 'The application status filter is invalid.')
    }
    filter.status = request.query.status
  }
  const search = request.query.q ?? request.query.search
  if (search !== undefined) {
    if (typeof search !== 'string' || search.trim().length > 100) {
      throw httpError(400, 'Search must be a string of at most 100 characters.')
    }
    if (search.trim()) {
      const expression = new RegExp(escapeRegex(search.trim()), 'i')
      const matchingStudents = await findMatchingStudents(context, expression)
      filter.$or = [
        { applicationNo: expression },
        ...(matchingStudents.length ? [{ studentId: { $in: matchingStudents } }] : []),
      ]
    }
  }
  const [applications, total, groups] = await Promise.all([
    Application.find(filter)
      .populate('studentId', 'fullName name mobile email mandal village')
      .populate('schemeId', 'title')
      .populate('documents', 'type verifiedStatus')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Application.countDocuments(filter),
    applicationGroups(context, filter),
  ])
  const profiles = await profileMap(
    context,
    applications.map((application) => application.studentId?._id).filter(Boolean),
  )
  return response.json({
    items: applications.map((application) =>
      applicationListRecord(application, profiles.get(String(application.studentId?._id))),
    ),
    pagination: { page, pageSize: limit, total, totalPages: Math.ceil(total / limit) },
    groups,
  })
})

async function findScopedApplication(context, id) {
  const applicationId = validId(id, 'application')
  const application = await Application.findOne({ _id: applicationId, itdaId: context.id })
    .populate(
      'studentId',
      'fullName name mobile email dateOfBirth age gender district mandal village qualification specialization experience skills interests',
    )
    .populate('schemeId', 'title requiredDocuments')
    .populate('statusHistory.by', 'fullName name role')
    .populate('remarks.by', 'fullName name role')
    .populate('decisionNotification.releasedBy', 'fullName name')
    .lean()
  if (!application) throw httpError(404, 'Application not found.')
  const [documents, profiles] = await Promise.all([
    Document.find({ applicationId: application._id })
      .populate('verifiedBy', 'fullName name role')
      .sort({ createdAt: 1 })
      .lean(),
    application.studentId
      ? profileMap(context, [application.studentId._id])
      : Promise.resolve(new Map()),
  ])
  const decisionNotificationSent =
    ['state_approved', 'state_rejected'].includes(application.status) &&
    (application.decisionNotification?.status === application.status ||
      Boolean(
        await Notification.exists({
          recipientId: application.studentId?._id,
          type: 'application_status',
          'target.applicationId': String(application._id),
          'target.status': application.status,
        }),
      ))
  return {
    ...application,
    documents,
    decisionNotificationSent,
    studentProfile: application.studentId
      ? adminStudentProfile(profiles.get(String(application.studentId._id)), application.studentId)
      : null,
  }
}

router.get('/applications/:id', async (request, response) => {
  const context = await itdaContext(request)
  const application = await findScopedApplication(context, request.params.id)
  return response.json({ application })
})

router.patch('/documents/:docId/verify', async (request, response) => {
  const context = await itdaContext(request)
  const docId = validId(request.params.docId, 'document')
  const status = request.body.status
  if (!['verified', 'rejected'].includes(status)) {
    throw httpError(400, 'Document status must be verified or rejected.')
  }
  const remark = optionalRemark(request.body.remark, status === 'rejected')
  const document = await Document.findById(docId).select('applicationId type verifiedStatus remark')
  if (!document) throw httpError(404, 'Document not found.')
  const application = await Application.findOne({
    _id: document.applicationId,
    itdaId: context.id,
    status: { $in: actionableStatuses },
  }).select('_id applicationNo studentId status')
  if (!application) throw httpError(404, 'Document not found.')
  const updated = await Document.findOneAndUpdate(
    {
      _id: docId,
      applicationId: application._id,
      verifiedStatus: { $in: ['pending', 'rejected'] },
    },
    { $set: { verifiedStatus: status, verifiedBy: request.user._id, remark } },
    { new: true, runValidators: true },
  )
  if (!updated) throw httpError(409, 'This document has already been verified.')
  await writeAudit(
    request,
    `itda.document.${status}`,
    'Document',
    docId,
    { verifiedStatus: document.verifiedStatus, remark: document.remark },
    { verifiedStatus: updated.verifiedStatus, remark: updated.remark },
  )
  publishDocumentVerified(request, {
    document: updated,
    application: {
      _id: application._id,
      applicationNo: application.applicationNo,
      studentId: application.studentId,
      itdaId: context.id,
    },
  })
  if (application.status === 'submitted') {
    await transitionApplication({
      application,
      toStatus: 'under_itda_review',
      actor: request.user,
      request,
      action: 'itda.application.start_review',
      filter: { itdaId: context.id },
      idempotent: true,
    })
  } else {
    emitApplicationChanged(request, {
      _id: application._id,
      applicationNo: application.applicationNo,
      status: application.status,
      updatedAt: updated.updatedAt,
      itdaId: context.id,
    })
  }
  return response.json({
    document: {
      id: String(updated._id),
      applicationId: String(application._id),
      type: updated.type,
      verifiedStatus: updated.verifiedStatus,
      remark: updated.remark,
    },
  })
})

router.get('/documents/:docId/file', async (request, response) => {
  const context = await itdaContext(request)
  const docId = validId(request.params.docId, 'document')
  const document = await Document.findById(docId).select('applicationId fileUrl').lean()
  if (!document) throw httpError(404, 'Document not found.')
  const application = await Application.exists({
    _id: document.applicationId,
    itdaId: context.id,
  })
  const filename = /^\/private\/([0-9a-f-]{36}\.(?:pdf|jpg|png))$/i.exec(
    document.fileUrl || '',
  )?.[1]
  if (!application || !filename) throw httpError(404, 'Document not found.')
  const file = await readPrivateFile(filename)
  if (!file) throw httpError(404, 'Document not found.')
  response.set({
    'Content-Type': privateFileContentType(filename),
    'Content-Disposition': 'inline',
    'Content-Security-Policy': "default-src 'none'; sandbox",
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'private, no-store',
  })
  return response.send(file)
})

router.patch('/applications/:id/forward', async (request, response) => {
  const context = await itdaContext(request)
  const action = request.body.action || request.body.decision
  if (!['forward', 'more_info_needed', 'itda_rejected'].includes(action)) {
    throw httpError(400, 'Action must be forward, more_info_needed, or itda_rejected.')
  }
  const remark = optionalRemark(request.body.remark, action !== 'forward')
  const applicationId = validId(request.params.id, 'application')
  const current = await Application.findOne({
    _id: applicationId,
    itdaId: context.id,
  }).select('applicationNo studentId schemeId status')
  if (!current) throw httpError(404, 'Application not found.')
  if (current.status !== 'under_itda_review') {
    throw httpError(409, 'This application is no longer in ITDA review.')
  }
  if (action === 'forward') {
    const documents = await Document.find({ applicationId }).select('type verifiedStatus').lean()
    if (!documents.length) {
      throw httpError(409, 'At least one document must be attached before forwarding.')
    }
    const unverified = documents.filter((document) => document.verifiedStatus !== 'verified')
    if (unverified.length) {
      throw httpError(409, 'Verify every submitted document before forwarding the application.')
    }
  }
  const nextStatus =
    action === 'forward' ? 'itda_verified' : action === 'itda_rejected' ? 'itda_rejected' : action
  const { application: updated } = await transitionApplication({
    application: current,
    toStatus: nextStatus,
    actor: request.user,
    request,
    remark,
    action: `itda.application.${action}`,
    filter: { itdaId: context.id },
  })
  return response.json({
    application: {
      id: String(updated._id),
      applicationNo: updated.applicationNo,
      status: updated.status,
      remark,
    },
  })
})

router.post('/applications/:id/release-notification', async (request, response) => {
  const context = await itdaContext(request)
  const applicationId = validId(request.params.id, 'application')
  const current = await Application.findOne({
    _id: applicationId,
    itdaId: context.id,
    status: { $in: ['state_approved', 'state_rejected'] },
  }).select('applicationNo studentId itdaId status statusHistory decisionNotification')
  if (!current) {
    throw httpError(409, 'Only applications with a State decision can be sent to the student.')
  }

  const existingNotification = await Notification.exists({
    recipientId: current.studentId,
    type: 'application_status',
    'target.applicationId': String(current._id),
    'target.status': current.status,
  })
  if (current.decisionNotification?.status === current.status || existingNotification) {
    throw httpError(409, 'The student has already been notified of this State decision.')
  }

  const previousNotification =
    current.decisionNotification?.toObject?.() || current.decisionNotification || null
  const releasedAt = new Date()
  const claimed = await Application.findOneAndUpdate(
    {
      _id: current._id,
      itdaId: context.id,
      status: current.status,
      $or: [
        { 'decisionNotification.status': { $ne: current.status } },
        { 'decisionNotification.status': { $exists: false } },
      ],
    },
    {
      $set: {
        decisionNotification: {
          status: current.status,
          releasedAt,
          releasedBy: request.user._id,
        },
      },
    },
    { new: true, runValidators: true },
  )
  if (!claimed) {
    throw httpError(409, 'This application changed before its notification could be released.')
  }

  const approved = current.status === 'state_approved'
  const decisionRemark = [...(current.statusHistory || [])]
    .reverse()
    .find((entry) => entry.status === current.status)?.remark
  const title = approved ? 'Application approved by the State' : 'Application rejected by the State'
  const message = [
    `The State ${approved ? 'approved' : 'rejected'} application ${current.applicationNo}.`,
    decisionRemark ? `State decision: ${decisionRemark}` : '',
  ]
    .filter(Boolean)
    .join(' ')

  try {
    await sendNotificationToUser({
      userId: current.studentId,
      title,
      message,
      type: 'application_status',
      target: {
        applicationId: String(current._id),
        status: current.status,
        releaseSource: 'itda',
      },
      createdBy: request.user._id,
      app: request.app,
    })
  } catch (error) {
    const rollback = previousNotification
      ? {
          $set: { decisionNotification: previousNotification },
        }
      : { $unset: { decisionNotification: 1 } }
    const restored = await Application.updateOne(
      {
        _id: current._id,
        status: current.status,
        'decisionNotification.releasedAt': releasedAt,
      },
      rollback,
    )
    if (restored.modifiedCount !== 1) {
      const rollbackError = new Error(
        'Notification delivery failed and the release record could not be restored.',
        { cause: error },
      )
      rollbackError.status = 500
      throw rollbackError
    }
    throw error
  }

  await writeAudit(
    request,
    'itda.application.decision_notification.release',
    'Application',
    current._id,
    previousNotification,
    { status: current.status, releasedAt },
  )
  const events = createEventBuffer()
  await queueApplicationStatusChanged(events, claimed, {
    fromStatus: previousNotification?.status || 'itda_verified',
    source: request,
    includeStudent: true,
  })
  events.flush(request)
  emitApplicationChanged(request, claimed)
  return response.json({
    applicationId: String(current._id),
    status: current.status,
    releasedAt,
  })
})

router.get('/beneficiaries', async (request, response) => {
  const context = await itdaContext(request)
  const page = positiveInt(request.query.page, 1)
  const limit = positiveInt(request.query.limit, 20, maxPageSize)
  const filter = { itdaId: context.id, status: 'state_approved' }
  const search = request.query.q ?? request.query.search
  if (search !== undefined) {
    if (typeof search !== 'string' || search.trim().length > 100) {
      throw httpError(400, 'Search must be a string of at most 100 characters.')
    }
    if (search.trim()) {
      const expression = new RegExp(escapeRegex(search.trim()), 'i')
      const matchingStudents = await findMatchingStudents(context, expression)
      filter.$or = [
        { applicationNo: expression },
        ...(matchingStudents.length ? [{ studentId: { $in: matchingStudents } }] : []),
      ]
    }
  }
  const [applications, total] = await Promise.all([
    Application.find(filter)
      .populate('studentId', 'fullName name mobile email mandal village')
      .populate('schemeId', 'title')
      .populate('statusHistory.by', 'fullName name role')
      .sort({ updatedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Application.countDocuments(filter),
  ])
  const profiles = await profileMap(
    context,
    applications.map((application) => application.studentId?._id).filter(Boolean),
  )
  return response.json({
    items: applications.map((application) => {
      const record = applicationListRecord(
        { ...application, documents: [] },
        profiles.get(String(application.studentId?._id)),
      )
      return {
        ...record,
        timeline: (application.statusHistory || []).map((entry) => ({
          status: entry.status,
          at: entry.at,
          remark: entry.remark || '',
          by: entry.by?.fullName || entry.by?.name || 'System',
        })),
      }
    }),
    pagination: { page, pageSize: limit, total, totalPages: Math.ceil(total / limit) },
  })
})

async function createBulkNotifications(request, recipients, values, target) {
  const recipientIds = [...new Set(recipients.map(String))]
  let recipientCount = 0
  for (let offset = 0; offset < recipientIds.length; offset += 500) {
    const ids = recipientIds
      .slice(offset, offset + 500)
      .map((id) => new mongoose.Types.ObjectId(id))
    const activeRecipients = await User.find({
      _id: { $in: ids },
      role: { $in: studentRoles },
      isActive: true,
      isVerified: true,
    })
      .select('_id email mobile notificationPreferences')
      .lean()
    if (!activeRecipients.length) continue
    recipientCount += await notifyUsers({
      users: activeRecipients,
      ...values,
      type: 'itda_announcement',
      target,
      createdBy: request.user._id,
      app: request.app,
    })
  }
  return recipientCount
}

router.post('/notifications', async (request, response) => {
  const context = await itdaContext(request)
  const title = requiredText(request.body.title, 'Title', 160)
  const message = requiredText(request.body.message, 'Message', 5000)
  const scope = request.body.scope || 'area'
  let recipients
  let schemeId = null
  if (scope === 'area') {
    recipients = await User.distinct('_id', await studentAreaFilter(context))
  } else if (scope === 'scheme_applicants') {
    schemeId = validId(request.body.schemeId, 'scheme')
    const exists = await Application.exists({ itdaId: context.id, schemeId })
    if (!exists) throw httpError(404, 'The scheme has no applicants in your ITDA.')
    recipients = await Application.distinct('studentId', {
      itdaId: context.id,
      schemeId,
    })
  } else {
    throw httpError(400, 'Notification scope must be area or scheme_applicants.')
  }
  const target = {
    scope: 'itda',
    itdaId: String(context.id),
    ...(schemeId ? { schemeId: String(schemeId) } : {}),
  }
  const recipientCount = await createBulkNotifications(
    request,
    recipients,
    { title, message },
    target,
  )
  await writeAudit(
    request,
    'itda.notification.create',
    'Notification',
    schemeId || context.id,
    null,
    { scope, title, recipientCount, target },
  )
  return response.status(201).json({ recipientCount, target })
})

// Workflow extension routes (404 unless WORKFLOW_EXTENSIONS_ENABLED=true).
router.use(itdaWorkflowRoutes(itdaContext))

export default router
