import { Router } from 'express'
import mongoose from 'mongoose'
import User from '../models/User.js'
import Training from '../models/Training.js'
import Notification from '../models/Notification.js'
import Itda from '../models/Itda.js'
import Mandal from '../models/Mandal.js'
import Panchayat from '../models/Panchayat.js'
import GramPanchayat from '../models/GramPanchayat.js'
import Village from '../models/Village.js'
import { itdas } from '../data/itdas.js'
import { authenticateStudent, authorizeRoles } from '../middleware/authenticate.js'
import {
  buildYouthTargetFilter,
  findLocationByIdOrCode,
  locationPublicRecord,
  normalizeYouthTarget,
} from '../services/locations.js'
import { importLocationRows, parseCsv } from '../services/locationImport.js'
import { csvUpload, validateCsvFile } from '../middleware/upload.js'

const router = Router()
const administrators = [authorizeRoles('itda_admin', 'state_admin', 'super_admin')]

function badRequest(message) {
  const error = new Error(message)
  error.status = 400
  return error
}

function forbidden(message) {
  const error = new Error(message)
  error.status = 403
  return error
}

async function resolveAdminItda(request, requestedId) {
  const value =
    request.user.role === 'itda_admin'
      ? request.adminScope.itdaCode
      : String(requestedId || '').trim()
  if (!value) throw badRequest('State administrators must provide an ITDA identifier.')
  if (
    request.user.role === 'state_admin' &&
    !request.adminScope.itdaCodes.includes(value) &&
    !request.adminScope.itdaIds.includes(value)
  ) {
    throw forbidden('State administrators may edit only ITDAs in their assigned state.')
  }
  let itda = await findLocationByIdOrCode(Itda, value, 'code')
  if (!itda) {
    const metadata = itdas.find((entry) => entry.id === value || entry.slug === value)
    if (!metadata) throw badRequest('The selected ITDA is invalid.')
    itda = await Itda.findOneAndUpdate(
      { code: metadata.id },
      {
        $setOnInsert: {
          name: metadata.name,
          hq: metadata.hq || metadata.hqTown || metadata.name,
          hqTown: metadata.hqTown || metadata.hq || metadata.name,
          district: metadata.district,
          state: 'Andhra Pradesh',
          dataYear: metadata.dataYear,
          isActive: true,
        },
      },
      { new: true, upsert: true, runValidators: true },
    )
  }
  if (request.user.role === 'itda_admin' && itda.code !== request.adminScope.itdaCode) {
    const error = new Error('ITDA administrators may edit only their assigned ITDA.')
    error.status = 403
    throw error
  }
  if (
    request.user.role === 'state_admin' &&
    !request.adminScope.itdaCodes.includes(itda.code) &&
    !request.adminScope.itdaIds.includes(String(itda._id))
  ) {
    throw forbidden('State administrators may edit only ITDAs in their assigned state.')
  }
  return itda
}

function locationName(value, label) {
  const name = typeof value === 'string' ? value.trim() : ''
  if (!name || name.length > 160) throw badRequest(`${label} must be between 1 and 160 characters.`)
  return name
}

function optionalCode(value, label) {
  const code = typeof value === 'string' ? value.trim() : ''
  if (code.length > 80) throw badRequest(`${label} must not exceed 80 characters.`)
  return code || undefined
}

async function resolveMandal(mandalId, itdaId) {
  const mandal = await findLocationByIdOrCode(Mandal, mandalId, 'code')
  if (!mandal || String(mandal.itdaId) !== String(itdaId))
    throw badRequest('The selected mandal is invalid for this ITDA.')
  return mandal
}

async function resolveGramPanchayat(gpId, itdaId) {
  const gramPanchayat = await findLocationByIdOrCode(GramPanchayat, gpId, 'code')
  if (!gramPanchayat || String(gramPanchayat.itdaId) !== String(itdaId)) {
    throw badRequest('The selected Gram Panchayat is invalid for this ITDA.')
  }
  return gramPanchayat
}

async function normalizeAdminTarget(request, rawTarget) {
  const target = await normalizeYouthTarget(rawTarget, {
    role: request.user.role,
    itdaId: request.user.itdaId,
    adminScope: request.adminScope,
  })
  if (request.user.role === 'super_admin') return target

  const allowedCodes =
    request.user.role === 'itda_admin'
      ? [request.adminScope.itdaCode].filter(Boolean)
      : request.adminScope.itdaCodes
  if (!allowedCodes.length || target.itdaCodes?.some((code) => !allowedCodes.includes(code))) {
    throw forbidden('Notification targets must stay within your assigned scope.')
  }
  if (!target.itdaCodes?.length) target.itdaCodes = [...allowedCodes]
  if (target.itdaCodes.length === 1) target.itdaCode = target.itdaCodes[0]
  return target
}

router.post('/admin/locations/mandals', ...administrators, async (request, response) => {
  const itda = await resolveAdminItda(request, request.body.itdaId)
  const name = locationName(request.body.name, 'Mandal name')
  const code = optionalCode(request.body.code || request.body.lgdCode, 'Mandal code')
  const gpCount = request.body.gpCount === undefined ? undefined : Number(request.body.gpCount)
  const villageCount =
    request.body.villageCount === undefined ? undefined : Number(request.body.villageCount)
  if (
    [gpCount, villageCount].some(
      (value) => value !== undefined && (!Number.isInteger(value) || value < 0),
    )
  ) {
    throw badRequest('Mandal GP and village counts must be non-negative integers.')
  }
  const mandal = await Mandal.create({
    itdaId: itda._id,
    name,
    ...(code ? { code } : {}),
    ...(request.body.lgdCode ? { lgdCode: code } : {}),
    ...(request.body.nameTe
      ? { nameTe: locationName(request.body.nameTe, 'Telugu mandal name') }
      : {}),
    ...(gpCount !== undefined ? { gpCount } : {}),
    ...(villageCount !== undefined ? { villageCount } : {}),
  })
  return response
    .status(201)
    .json(locationPublicRecord(mandal, 'mandal', { itdaId: String(itda._id) }))
})

router.patch('/admin/locations/mandals/:id', ...administrators, async (request, response) => {
  const mandal = await findLocationByIdOrCode(Mandal, request.params.id, 'code')
  if (!mandal) return response.status(404).json({ message: 'Mandal not found.' })
  const itda = await resolveAdminItda(request, mandal.itdaId)
  if (String(mandal.itdaId) !== String(itda._id)) {
    throw forbidden('ITDA administrators may edit only their assigned ITDA.')
  }
  const set = {}
  if (request.body.name !== undefined) set.name = locationName(request.body.name, 'Mandal name')
  if (request.body.nameTe !== undefined)
    set.nameTe = locationName(request.body.nameTe, 'Telugu mandal name')
  if (request.body.code !== undefined || request.body.lgdCode !== undefined) {
    set.code = optionalCode(request.body.code || request.body.lgdCode, 'Mandal code')
  }
  for (const field of ['gpCount', 'villageCount']) {
    if (request.body[field] === undefined) continue
    const value = Number(request.body[field])
    if (!Number.isInteger(value) || value < 0)
      throw badRequest(`${field} must be a non-negative integer.`)
    set[field] = value
  }
  const updated = await Mandal.findByIdAndUpdate(
    mandal._id,
    { $set: set },
    { new: true, runValidators: true },
  )
  return response.json(locationPublicRecord(updated, 'mandal', { itdaId: String(itda._id) }))
})

router.post('/admin/locations/gram-panchayats', ...administrators, async (request, response) => {
  const name = locationName(request.body.name, 'Gram Panchayat name')
  const code = optionalCode(request.body.code, 'Gram Panchayat code')
  const mandal = await findLocationByIdOrCode(Mandal, request.body.mandalId, 'code')
  if (!mandal) throw badRequest('The selected mandal is invalid.')
  const itda = await resolveAdminItda(request, mandal.itdaId)
  if (String(mandal.itdaId) !== String(itda._id)) {
    throw forbidden('ITDA administrators may edit only their assigned ITDA.')
  }
  const gramPanchayat = await GramPanchayat.create({
    itdaId: itda._id,
    mandalId: mandal._id,
    name,
    ...(code ? { code } : {}),
    ...(request.body.nameTe
      ? { nameTe: locationName(request.body.nameTe, 'Telugu Gram Panchayat name') }
      : {}),
  })
  return response.status(201).json(
    locationPublicRecord(gramPanchayat, 'gram_panchayat', {
      itdaId: String(itda._id),
      mandalId: String(mandal._id),
    }),
  )
})

router.patch(
  '/admin/locations/gram-panchayats/:id',
  ...administrators,
  async (request, response) => {
    const gramPanchayat = await findLocationByIdOrCode(GramPanchayat, request.params.id, 'code')
    if (!gramPanchayat) return response.status(404).json({ message: 'Gram Panchayat not found.' })
    const itda = await resolveAdminItda(request, gramPanchayat.itdaId)
    const mandal = request.body.mandalId
      ? await resolveMandal(request.body.mandalId, itda._id)
      : await resolveMandal(gramPanchayat.mandalId, itda._id)
    const set = { mandalId: mandal._id }
    if (request.body.name !== undefined)
      set.name = locationName(request.body.name, 'Gram Panchayat name')
    if (request.body.nameTe !== undefined)
      set.nameTe = locationName(request.body.nameTe, 'Telugu Gram Panchayat name')
    if (request.body.code !== undefined)
      set.code = optionalCode(request.body.code, 'Gram Panchayat code')
    const updated = await GramPanchayat.findByIdAndUpdate(
      gramPanchayat._id,
      { $set: set },
      { new: true, runValidators: true },
    )
    return response.json(
      locationPublicRecord(updated, 'gram_panchayat', {
        itdaId: String(itda._id),
        mandalId: String(mandal._id),
      }),
    )
  },
)

router.post('/admin/locations/villages', ...administrators, async (request, response) => {
  const name = locationName(request.body.name, 'Village name')
  const code = optionalCode(request.body.code || request.body.villageCode, 'Village code')
  if (!code) throw badRequest('An official village code is required.')
  const gramPanchayat = await findLocationByIdOrCode(
    GramPanchayat,
    request.body.gramPanchayatId,
    'code',
  )
  if (!gramPanchayat) throw badRequest('The selected Gram Panchayat is invalid.')
  const itda = await resolveAdminItda(request, gramPanchayat.itdaId)
  if (String(gramPanchayat.itdaId) !== String(itda._id)) {
    throw forbidden('ITDA administrators may edit only their assigned ITDA.')
  }
  const mandal = await resolveMandal(gramPanchayat.mandalId, itda._id)
  const village = await Village.create({
    lgdCode: code,
    code,
    name,
    itdaId: itda._id,
    mandalId: mandal._id,
    gramPanchayatId: gramPanchayat._id,
    ...(request.body.nameTe
      ? { nameTe: locationName(request.body.nameTe, 'Telugu village name') }
      : {}),
  })
  return response.status(201).json(
    locationPublicRecord(village, 'village', {
      itdaId: String(itda._id),
      mandalId: String(mandal._id),
      gramPanchayatId: String(gramPanchayat._id),
    }),
  )
})

router.patch('/admin/locations/villages/:id', ...administrators, async (request, response) => {
  const village = await findLocationByIdOrCode(Village, request.params.id)
  if (!village) return response.status(404).json({ message: 'Village not found.' })
  const itda = await resolveAdminItda(request, village.itdaId)
  const gramPanchayat = request.body.gramPanchayatId
    ? await resolveGramPanchayat(request.body.gramPanchayatId, itda._id)
    : await resolveGramPanchayat(village.gramPanchayatId, itda._id)
  const set = {
    mandalId: gramPanchayat.mandalId,
    gramPanchayatId: gramPanchayat._id,
  }
  if (request.body.name !== undefined) set.name = locationName(request.body.name, 'Village name')
  if (request.body.nameTe !== undefined)
    set.nameTe = locationName(request.body.nameTe, 'Telugu village name')
  if (request.body.code !== undefined || request.body.villageCode !== undefined) {
    const code = optionalCode(request.body.code || request.body.villageCode, 'Village code')
    if (!code) throw badRequest('An official village code is required.')
    set.code = code
    set.lgdCode = code
  }
  const updated = await Village.findByIdAndUpdate(
    village._id,
    { $set: set, $unset: { panchayatId: 1 } },
    { new: true, runValidators: true },
  )
  return response.json(
    locationPublicRecord(updated, 'village', {
      itdaId: String(itda._id),
      mandalId: String(gramPanchayat.mandalId),
      gramPanchayatId: String(gramPanchayat._id),
    }),
  )
})

function publicNotification(notification) {
  return {
    id: String(notification._id),
    title: notification.title,
    message: notification.message,
    trainingId: notification.trainingId ? String(notification.trainingId) : null,
    createdAt: notification.createdAt,
    isRead: notification.isRead,
    readAt: notification.readAt || null,
  }
}

async function createNotifications({ app, target, title, message, createdBy, trainingId = null }) {
  const filter = buildYouthTargetFilter(target)
  let afterId = null
  let total = 0
  const io = app.get('io')
  while (true) {
    const batchFilter = afterId ? { ...filter, _id: { $gt: afterId } } : filter
    const recipients = await User.find(batchFilter).select('_id').sort({ _id: 1 }).limit(500).lean()
    if (!recipients.length) break
    const now = new Date()
    const created = await Notification.insertMany(
      recipients.map(({ _id }) => ({
        userId: _id,
        recipientId: _id,
        title,
        message,
        trainingId,
        target,
        createdBy,
        createdAt: now,
        updatedAt: now,
      })),
    )
    if (io) {
      for (const notification of created) {
        io.to(`user:${notification.recipientId}`).emit(
          'notification:new',
          publicNotification(notification),
        )
      }
    }
    total += created.length
    afterId = recipients[recipients.length - 1]._id
  }
  return total
}

router.post(
  '/admin/locations/import',
  ...administrators,
  csvUpload.single('file'),
  async (request, response) => {
    if (!request.file) return response.status(400).json({ message: 'A CSV file is required.' })
    validateCsvFile(request.file)
    const type = String(request.body.type || '').replace(/s$/, '')
    if (!['mandal', 'panchayat', 'village'].includes(type)) {
      return response
        .status(400)
        .json({ message: 'type must be mandals, panchayats, or villages.' })
    }
    let itdaCode
    if (request.user.role === 'itda_admin') {
      itdaCode = request.adminScope.itdaCode
    } else {
      const requested = String(request.query.itdaId || '').trim()
      if (!requested)
        return response
          .status(400)
          .json({ message: 'State administrators must provide an itdaId query parameter.' })
      const known = itdas.find((entry) => entry.id === requested || entry.slug === requested)
      const record = known ? null : await findLocationByIdOrCode(Itda, requested, 'code')
      itdaCode = known?.id || record?.code
      if (!itdaCode) return response.status(400).json({ message: 'The selected ITDA is invalid.' })
    }
    const importActor = request.user.toObject()
    if (request.user.role === 'itda_admin') importActor.itdaId = request.adminScope.itdaCode
    const result = await importLocationRows(
      parseCsv(request.file.buffer.toString('utf8')),
      importActor,
      {
        type,
        itdaCode,
      },
    )
    return response.status(201).json(result)
  },
)

router.post('/admin/trainings', ...administrators, async (request, response) => {
  const title = typeof request.body.title === 'string' ? request.body.title.trim() : ''
  const description =
    typeof request.body.description === 'string' ? request.body.description.trim() : ''
  if (!title || title.length > 160 || description.length > 5000) {
    return response
      .status(400)
      .json({ message: 'Provide a training title and a valid description.' })
  }
  const target = await normalizeAdminTarget(request, request.body.target || {})
  let startsAt
  if (request.body.startsAt) {
    startsAt = new Date(request.body.startsAt)
    if (Number.isNaN(startsAt.getTime()))
      return response.status(400).json({ message: 'Provide a valid training date.' })
  }
  const training = await Training.create({
    title,
    description,
    ...(startsAt ? { startsAt } : {}),
    createdBy: request.user._id,
    target,
  })
  const notificationCount = await createNotifications({
    app: request.app,
    target,
    title,
    message: description || title,
    createdBy: request.user._id,
    trainingId: training._id,
  })
  return response.status(201).json({
    id: String(training._id),
    title: training.title,
    description: training.description,
    startsAt: training.startsAt || null,
    target,
    notificationCount,
    isDemo: false,
  })
})

router.post('/admin/notifications', ...administrators, async (request, response) => {
  const title = typeof request.body.title === 'string' ? request.body.title.trim() : ''
  const message = typeof request.body.message === 'string' ? request.body.message.trim() : ''
  if (!title || title.length > 160 || !message || message.length > 5000) {
    return response.status(400).json({ message: 'Provide a valid notification title and message.' })
  }
  const target = await normalizeAdminTarget(request, request.body.target || {})
  const recipientCount = await createNotifications({
    app: request.app,
    target,
    title,
    message,
    createdBy: request.user._id,
  })
  return response.status(201).json({ title, recipientCount, target, isDemo: false })
})

router.post('/admin/recipient-estimate', ...administrators, async (request, response) => {
  const target = await normalizeAdminTarget(request, request.body)
  const count = await User.countDocuments(buildYouthTargetFilter(target))
  return response.json({ count, target, isDemo: false })
})

router.get('/admin/trainings', ...administrators, async (request, response) => {
  const filter =
    request.user.role === 'itda_admin'
      ? {
          $or: [
            { 'target.itdaCode': request.adminScope.itdaCode },
            { 'target.itdaCodes': request.adminScope.itdaCode },
          ],
        }
      : request.user.role === 'state_admin'
        ? {
            $or: [
              { 'target.itdaCode': { $in: request.adminScope.itdaCodes } },
              { 'target.itdaCodes': { $in: request.adminScope.itdaCodes } },
            ],
          }
        : {}
  const trainings = await Training.find(filter).sort({ createdAt: -1 }).limit(100).lean()
  return response.json({
    items: trainings.map((training) => ({
      id: String(training._id),
      title: training.title,
      description: training.description,
      startsAt: training.startsAt || null,
      target: training.target,
      createdAt: training.createdAt,
    })),
    isDemo: false,
  })
})

router.get(
  '/notifications',
  authenticateStudent,
  authorizeRoles('student', 'youth'),
  async (request, response) => {
    const limit = Math.min(100, Math.max(1, Number(request.query.limit) || 30))
    const notifications = await Notification.find({ recipientId: request.user._id })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean()
    return response.json({ items: notifications.map(publicNotification), isDemo: false })
  },
)

router.patch(
  '/notifications/:id/read',
  authenticateStudent,
  authorizeRoles('student', 'youth'),
  async (request, response) => {
    if (!mongoose.isValidObjectId(request.params.id)) {
      return response.status(400).json({ message: 'Provide a valid notification identifier.' })
    }
    const notification = await Notification.findOneAndUpdate(
      { _id: request.params.id, recipientId: request.user._id },
      { $set: { readAt: new Date() } },
      { new: true },
    )
    if (!notification) return response.status(404).json({ message: 'Notification not found.' })
    return response.json(publicNotification(notification))
  },
)

export default router
