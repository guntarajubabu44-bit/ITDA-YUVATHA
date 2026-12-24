import { Router } from 'express'
import bcrypt from 'bcrypt'
import mongoose from 'mongoose'
import Application from '../models/Application.js'
import AuditLog from '../models/AuditLog.js'
import District from '../models/District.js'
import GramPanchayat from '../models/GramPanchayat.js'
import Itda from '../models/Itda.js'
import Mandal from '../models/Mandal.js'
import Panchayat from '../models/Panchayat.js'
import Scheme from '../models/Scheme.js'
import State from '../models/State.js'
import StudentProfile from '../models/StudentProfile.js'
import User from '../models/User.js'
import Village from '../models/Village.js'
import { emitAdminAccountsChanged } from '../services/adminEvents.js'
import { generateAdminLoginId } from '../services/adminCredentials.js'
import { normalizeAdminMobile } from '../utils/auth.js'
import { superWorkflowRoutes } from './workflowExtension.js'
import SchemeHistory from '../models/SchemeHistory.js'
import { publishSchemeChanged } from '../realtime/index.js'
import {
  recordDeletedSchemeVersion,
  recordSchemeVersion,
  replaceSchemeBanner,
  removeReplacedBanner,
  publishSchemeNotification,
  stampSchemeSourceVerification,
  schemeBannerUpload,
  schemeFields,
} from '../services/schemeManagement.js'

const router = Router()
const studentRoles = ['student', 'youth']
const adminRoles = ['state_admin', 'itda_admin']
const manageableAdminRoles = [...adminRoles, 'super_admin']
const maxPageSize = 100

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

function requiredText(value, label, max = 160) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    throw httpError(400, `${label} is required and must be at most ${max} characters.`)
  }
  return value.trim()
}

function optionalText(value, label, max = 160) {
  if (value === undefined || value === null || value === '') return ''
  if (typeof value !== 'string' || value.trim().length > max) {
    throw httpError(400, `${label} must be at most ${max} characters.`)
  }
  return value.trim()
}

function booleanValue(value, label, fallback) {
  if (value === undefined) return fallback
  if (typeof value !== 'boolean') throw httpError(400, `${label} must be true or false.`)
  return value
}

function validId(value, label) {
  if (!mongoose.isValidObjectId(value)) throw httpError(400, `Choose a valid ${label}.`)
  return new mongoose.Types.ObjectId(value)
}

function pagination(query) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1)
  const limit = Math.min(maxPageSize, Math.max(1, Number.parseInt(query.limit, 10) || 20))
  return { page, limit, skip: (page - 1) * limit }
}

function publicAdmin(user) {
  return {
    id: String(user._id),
    name: user.fullName || user.name,
    loginId: user.loginId || '',
    email: user.email || '',
    mobile: user.mobile,
    role: user.role,
    status: user.status,
    assignedState: user.assignedState ? String(user.assignedState._id || user.assignedState) : null,
    assignedStateName: user.assignedState?.name || '',
    assignedItda: user.assignedItda ? String(user.assignedItda._id || user.assignedItda) : null,
    assignedItdaName: user.assignedItda?.name || user.itdaName || '',
    assignedDistrict: user.assignedItda?.districtId
      ? String(user.assignedItda.districtId._id || user.assignedItda.districtId)
      : '',
    lastLogin: user.lastLogin || null,
    createdAt: user.createdAt,
  }
}

async function writeAudit(request, action, entity, entityId, before = null, after = null) {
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

async function resolveAdminAssignment(role, input) {
  if (!adminRoles.includes(role))
    throw httpError(400, 'Only state_admin or itda_admin roles are allowed.')
  if (role === 'state_admin') {
    const state = await State.findById(validId(input.stateId, 'state'))
    if (!state || !state.isActive) throw httpError(400, 'Choose an active state.')
    return { assignedState: state._id, assignedItda: null, itdaId: '', itdaName: '' }
  }

  const itda = await Itda.findById(validId(input.itdaId, 'ITDA'))
  if (!itda || !itda.isActive || !itda.stateId) {
    throw httpError(400, 'Choose an active ITDA with a state assignment.')
  }
  if (
    (input.stateId && String(input.stateId) !== String(itda.stateId)) ||
    (input.districtId && String(input.districtId) !== String(itda.districtId))
  ) {
    throw httpError(400, 'The selected ITDA does not belong to the chosen state and district.')
  }
  const state = await State.findOne({ _id: itda.stateId, isActive: true })
  if (!state) throw httpError(400, 'The ITDA must be assigned to an active state.')
  return {
    assignedState: itda.stateId,
    assignedItda: itda._id,
    itdaId: itda.code,
    itdaName: itda.name,
  }
}

function adminFilter(query) {
  const filter = { role: { $in: manageableAdminRoles } }
  if (manageableAdminRoles.includes(query.role)) filter.role = query.role
  if (['active', 'blocked'].includes(query.status)) filter.status = query.status
  const search = optionalText(query.search, 'Search', 120)
  if (search) {
    const safeSearch = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    filter.$or = [
      { fullName: { $regex: safeSearch, $options: 'i' } },
      { loginId: { $regex: safeSearch, $options: 'i' } },
      { email: { $regex: safeSearch, $options: 'i' } },
      { mobile: { $regex: safeSearch, $options: 'i' } },
      { itdaName: { $regex: safeSearch, $options: 'i' } },
    ]
  }
  return filter
}

router.get('/states', async (request, response) => {
  const filter = request.query.includeInactive === 'true' ? {} : { isActive: true }
  const items = await State.find(filter).sort({ name: 1 }).lean()
  return response.json({ items })
})

router.post('/states', async (request, response) => {
  const state = await State.create({
    code: requiredText(request.body.code, 'State code', 8).toUpperCase(),
    name: requiredText(request.body.name, 'State name', 120),
    isActive: booleanValue(request.body.isActive, 'Active status', true),
  })
  await writeAudit(request, 'super.state.create', 'State', state._id, null, state.toObject())
  return response.status(201).json({ state })
})

router.patch('/states/:id', async (request, response) => {
  const state = await State.findById(validId(request.params.id, 'state'))
  if (!state) throw httpError(404, 'State not found.')
  const before = state.toObject()
  if (request.body.code !== undefined)
    state.code = requiredText(request.body.code, 'State code', 8).toUpperCase()
  if (request.body.name !== undefined)
    state.name = requiredText(request.body.name, 'State name', 120)
  if (request.body.isActive !== undefined)
    state.isActive = booleanValue(request.body.isActive, 'Active status', state.isActive)
  await state.save()
  await writeAudit(request, 'super.state.update', 'State', state._id, before, state.toObject())
  return response.json({ state })
})

router.delete('/states/:id', async (request, response) => {
  const id = validId(request.params.id, 'state')
  const references = await Promise.all([
    District.exists({ stateId: id }),
    Itda.exists({ stateId: id }),
    User.exists({ assignedState: id }),
  ])
  if (references.some(Boolean))
    throw httpError(409, 'This state is in use and cannot be deleted. Deactivate it instead.')
  const state = await State.findByIdAndDelete(id)
  if (!state) throw httpError(404, 'State not found.')
  await writeAudit(request, 'super.state.delete', 'State', state._id, state.toObject())
  return response.json({ deleted: true })
})

router.get('/admins', async (request, response) => {
  const { page, limit, skip } = pagination(request.query)
  const filter = adminFilter(request.query)
  const [users, total] = await Promise.all([
    User.find(filter)
      .populate('assignedState', 'name code')
      .populate('assignedItda', 'name code districtId')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ])
  return response.json({
    items: users.map(publicAdmin),
    pagination: { page, pageSize: limit, total, totalPages: Math.ceil(total / limit) },
  })
})

router.get('/admins/:id', async (request, response) => {
  const user = await User.findOne({
    _id: validId(request.params.id, 'administrator'),
    role: { $in: manageableAdminRoles },
  })
    .populate('assignedState', 'name code')
    .populate('assignedItda', 'name code districtId')
    .lean()
  if (!user) throw httpError(404, 'Administrator not found.')
  return response.json({ user: publicAdmin(user) })
})

router.post('/admins', async (request, response) => {
  const { name, email, password, role } = request.body
  const normalizedName = requiredText(name, 'Name', 120)
  const mobile = normalizeAdminMobile(request.body.mobile)
  const normalizedEmail = requiredText(email, 'Email', 254).toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw httpError(400, 'Provide a valid email address.')
  }
  if (!mobile) throw httpError(400, 'Provide a valid mobile number in international format.')
  if (
    typeof password !== 'string' ||
    password.length < 12 ||
    Buffer.byteLength(password, 'utf8') > 72
  ) {
    throw httpError(400, 'Password must be at least 12 characters and no more than 72 UTF-8 bytes.')
  }
  const assignment = await resolveAdminAssignment(role, request.body)
  const status = request.body.status === undefined ? 'active' : request.body.status
  if (!['active', 'blocked'].includes(status)) {
    throw httpError(400, 'Status must be active or blocked.')
  }
  const user = await User.create({
    name: normalizedName,
    fullName: normalizedName,
    email: normalizedEmail || undefined,
    mobile,
    loginId: await generateAdminLoginId(role),
    passwordHash: await bcrypt.hash(password, 12),
    role,
    status,
    isActive: status === 'active',
    isVerified: true,
    ...assignment,
  })
  await writeAudit(request, 'super.admin.create', 'User', user._id, null, {
    role: user.role,
    assignedState: assignment.assignedState,
    assignedItda: assignment.assignedItda,
  })
  emitAdminAccountsChanged(request)
  return response.status(201).json({ user: publicAdmin(user) })
})

router.patch('/admins/:id', async (request, response) => {
  const user = await User.findOne({
    _id: validId(request.params.id, 'administrator'),
    role: { $in: manageableAdminRoles },
  })
  if (!user) throw httpError(404, 'Administrator not found.')
  const before = {
    name: user.fullName,
    email: user.email || '',
    role: user.role,
    status: user.status,
  }
  if (request.body.name !== undefined) {
    user.name = requiredText(request.body.name, 'Name', 120)
    user.fullName = user.name
  }
  if (request.body.email !== undefined) {
    const email = optionalText(request.body.email, 'Email', 254).toLowerCase()
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw httpError(400, 'Provide a valid email address.')
    }
    user.email = email || undefined
  }
  if (request.body.mobile !== undefined) {
    const mobile = normalizeAdminMobile(request.body.mobile)
    if (!mobile) throw httpError(400, 'Provide a valid Indian mobile number.')
    user.mobile = mobile
  }
  if (
    request.body.role !== undefined ||
    request.body.stateId !== undefined ||
    request.body.itdaId !== undefined
  ) {
    if (user.role === 'super_admin') {
      throw httpError(400, 'Super Admin role and scope cannot be changed through this form.')
    }
    const role = request.body.role || user.role
    const assignmentInput = {
      stateId: request.body.stateId || user.assignedState,
      itdaId: request.body.itdaId || user.assignedItda,
    }
    Object.assign(user, await resolveAdminAssignment(role, assignmentInput))
    user.role = role
    user.tokenVersion = (user.tokenVersion || 0) + 1
    user.refreshTokenHash = null
  }
  await user.save()
  await writeAudit(request, 'super.admin.update', 'User', user._id, before, {
    name: user.fullName,
    email: user.email || '',
    role: user.role,
    assignedState: user.assignedState,
    assignedItda: user.assignedItda,
  })
  emitAdminAccountsChanged(request)
  return response.json({ user: publicAdmin(user) })
})

router.patch('/admins/:id/status', async (request, response) => {
  const user = await User.findOne({
    _id: validId(request.params.id, 'administrator'),
    role: { $in: manageableAdminRoles },
  })
  if (!user) throw httpError(404, 'Administrator not found.')
  if (!['active', 'blocked'].includes(request.body.status)) {
    throw httpError(400, 'Status must be active or blocked.')
  }
  if (String(user._id) === String(request.user._id) && request.body.status !== user.status) {
    throw httpError(409, 'You cannot deactivate your own Super Admin account.')
  }
  if (
    user.role === 'super_admin' &&
    request.body.status === 'blocked' &&
    user.status !== 'blocked'
  ) {
    const activeSuperAdminCount = await User.countDocuments({
      role: 'super_admin',
      status: 'active',
      isActive: true,
      isVerified: true,
    })
    if (activeSuperAdminCount <= 1) {
      throw httpError(409, 'The last active Super Admin account cannot be deactivated.')
    }
  }
  const previousStatus = user.status
  user.status = request.body.status
  user.isActive = request.body.status === 'active'
  user.tokenVersion = (user.tokenVersion || 0) + 1
  user.refreshTokenHash = null
  await user.save()
  await writeAudit(
    request,
    `super.admin.${user.status}`,
    'User',
    user._id,
    { status: previousStatus },
    { status: user.status },
  )
  emitAdminAccountsChanged(request)
  return response.json({ user: publicAdmin(user) })
})

router.post('/admins/:id/reset-password', async (request, response) => {
  const user = await User.findOne({
    _id: validId(request.params.id, 'administrator'),
    role: { $in: manageableAdminRoles },
  })
  if (!user) throw httpError(404, 'Administrator not found.')
  const password = request.body.password
  if (
    typeof password !== 'string' ||
    password.length < 12 ||
    Buffer.byteLength(password, 'utf8') > 72
  ) {
    throw httpError(400, 'Password must be at least 12 characters and no more than 72 UTF-8 bytes.')
  }
  user.passwordHash = await bcrypt.hash(password, 12)
  user.failedLoginAttempts = 0
  user.lockUntil = null
  user.tokenVersion = (user.tokenVersion || 0) + 1
  user.refreshTokenHash = null
  await user.save()
  await writeAudit(request, 'super.admin.password_reset', 'User', user._id)
  emitAdminAccountsChanged(request)
  return response.json({ message: 'Administrator password reset. Existing sessions were revoked.' })
})

router.delete('/admins/:id', async (request, response) => {
  const user = await User.findOne({
    _id: validId(request.params.id, 'administrator'),
    role: { $in: manageableAdminRoles },
  })
  if (!user) throw httpError(404, 'Administrator not found.')
  if (user.role === 'super_admin') {
    if (String(user._id) === String(request.user._id)) {
      throw httpError(409, 'You cannot delete your own Super Admin account.')
    }
    const superAdminCount = await User.countDocuments({ role: 'super_admin' })
    if (superAdminCount <= 1) {
      throw httpError(409, 'The last Super Admin account cannot be deleted.')
    }
  }
  await user.deleteOne()
  await writeAudit(request, 'super.admin.delete', 'User', user._id, {
    name: user.fullName,
    role: user.role,
    mobile: user.mobile,
  })
  emitAdminAccountsChanged(request)
  return response.json({ deleted: true })
})

function districtFields(body, current = {}) {
  return {
    code:
      body.code === undefined
        ? current.code
        : requiredText(body.code, 'District code', 24).toUpperCase(),
    name: body.name === undefined ? current.name : requiredText(body.name, 'District name', 120),
    stateId: body.stateId === undefined ? current.stateId : validId(body.stateId, 'state'),
    isActive: booleanValue(body.isActive, 'Active status', current.isActive),
  }
}

router.get('/districts', async (request, response) => {
  const { page, limit, skip } = pagination(request.query)
  const filter = {}
  if (request.query.stateId) filter.stateId = validId(request.query.stateId, 'state')
  if (request.query.isActive !== undefined) filter.isActive = request.query.isActive === 'true'
  const search = optionalText(request.query.search, 'Search', 120)
  if (search) filter.name = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' }
  const [items, total] = await Promise.all([
    District.find(filter)
      .populate('stateId', 'name code')
      .sort({ name: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    District.countDocuments(filter),
  ])
  return response.json({
    items,
    pagination: { page, pageSize: limit, total, totalPages: Math.ceil(total / limit) },
  })
})

router.post('/districts', async (request, response) => {
  const fields = districtFields(request.body)
  if (!(await State.exists({ _id: validId(fields.stateId, 'state'), isActive: true })))
    throw httpError(400, 'Choose an active state.')
  const district = await District.create(fields)
  await writeAudit(request, 'super.district.create', 'District', district._id, null, fields)
  return response.status(201).json({ district })
})

router.patch('/districts/:id', async (request, response) => {
  const district = await District.findById(validId(request.params.id, 'district'))
  if (!district) throw httpError(404, 'District not found.')
  const before = district.toObject()
  Object.assign(district, districtFields(request.body, district))
  if (!(await State.exists({ _id: validId(district.stateId, 'state'), isActive: true })))
    throw httpError(400, 'Choose an active state.')
  await district.save()
  await writeAudit(
    request,
    'super.district.update',
    'District',
    district._id,
    before,
    district.toObject(),
  )
  return response.json({ district })
})

router.delete('/districts/:id', async (request, response) => {
  const id = validId(request.params.id, 'district')
  const references = await Promise.all([
    Itda.exists({ districtId: id }),
    Mandal.exists({ districtId: id }),
    StudentProfile.exists({ district: id }),
    Application.exists({ districtId: id }),
  ])
  if (references.some(Boolean))
    throw httpError(409, 'This district is in use and cannot be deleted.')
  const district = await District.findByIdAndDelete(id)
  if (!district) throw httpError(404, 'District not found.')
  await writeAudit(request, 'super.district.delete', 'District', district._id, district.toObject())
  return response.json({ deleted: true })
})

function itdaFields(body, current = {}) {
  return {
    code: body.code === undefined ? current.code : requiredText(body.code, 'ITDA code', 40),
    name: body.name === undefined ? current.name : requiredText(body.name, 'ITDA name', 160),
    hq: body.hq === undefined ? current.hq : requiredText(body.hq, 'Headquarters', 160),
    hqTown: body.hqTown === undefined ? current.hqTown : optionalText(body.hqTown, 'HQ town', 160),
    nameTe:
      body.nameTe === undefined ? current.nameTe : optionalText(body.nameTe, 'Telugu name', 160),
    districtId:
      body.districtId === undefined ? current.districtId : validId(body.districtId, 'district'),
    isActive: booleanValue(body.isActive, 'Active status', current.isActive),
  }
}

async function saveItda(fields) {
  const district = await District.findOne({
    _id: validId(fields.districtId, 'district'),
    isActive: true,
  })
  if (!district) throw httpError(400, 'Choose an active district.')
  return {
    ...fields,
    district: district.name,
    districtCode: district.code,
    stateId: district.stateId,
  }
}

router.get('/itdas', async (request, response) => {
  const { page, limit, skip } = pagination(request.query)
  const filter = {}
  if (request.query.districtId) filter.districtId = validId(request.query.districtId, 'district')
  if (request.query.isActive !== undefined) filter.isActive = request.query.isActive === 'true'
  const search = optionalText(request.query.search, 'Search', 120)
  if (search) filter.name = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' }
  const [items, total] = await Promise.all([
    Itda.find(filter)
      .populate('districtId', 'name code')
      .populate('stateId', 'name code')
      .sort({ name: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Itda.countDocuments(filter),
  ])
  return response.json({
    items,
    pagination: { page, pageSize: limit, total, totalPages: Math.ceil(total / limit) },
  })
})

router.post('/itdas', async (request, response) => {
  const itda = await Itda.create(await saveItda(itdaFields(request.body)))
  await writeAudit(request, 'super.itda.create', 'Itda', itda._id, null, itda.toObject())
  return response.status(201).json({ itda })
})

router.patch('/itdas/:id', async (request, response) => {
  const itda = await Itda.findById(validId(request.params.id, 'ITDA'))
  if (!itda) throw httpError(404, 'ITDA not found.')
  const before = itda.toObject()
  Object.assign(itda, await saveItda(itdaFields(request.body, itda)))
  await itda.save()
  await writeAudit(request, 'super.itda.update', 'Itda', itda._id, before, itda.toObject())
  return response.json({ itda })
})

router.delete('/itdas/:id', async (request, response) => {
  const id = validId(request.params.id, 'ITDA')
  const references = await Promise.all([
    Mandal.exists({ itdaId: id }),
    StudentProfile.exists({ itdaId: id }),
    Application.exists({ itdaId: id }),
    User.exists({ assignedItda: id }),
    Itda.findById(id).then((itda) => (itda ? User.exists({ itdaId: itda.code }) : false)),
  ])
  if (references.some(Boolean)) throw httpError(409, 'This ITDA is in use and cannot be deleted.')
  const itda = await Itda.findByIdAndDelete(id)
  if (!itda) throw httpError(404, 'ITDA not found.')
  await writeAudit(request, 'super.itda.delete', 'Itda', itda._id, itda.toObject())
  return response.json({ deleted: true })
})

function mandalFields(body, current = {}) {
  return {
    code:
      body.code === undefined
        ? current.code
        : optionalText(body.code, 'Mandal code', 80) || undefined,
    lgdCode:
      body.lgdCode === undefined
        ? current.lgdCode
        : optionalText(body.lgdCode, 'LGD code', 80) || undefined,
    name: body.name === undefined ? current.name : requiredText(body.name, 'Mandal name', 160),
    nameTe:
      body.nameTe === undefined
        ? current.nameTe
        : optionalText(body.nameTe, 'Telugu name', 160) || undefined,
    districtId:
      body.districtId === undefined ? current.districtId : validId(body.districtId, 'district'),
    itdaId: body.itdaId === undefined ? current.itdaId : validId(body.itdaId, 'ITDA'),
  }
}

async function saveMandal(fields) {
  const itda = await Itda.findOne({
    _id: validId(fields.itdaId, 'ITDA'),
    isActive: true,
  })
  if (!itda) throw httpError(400, 'Choose an active ITDA.')
  const districtId = fields.districtId ? validId(fields.districtId, 'district') : itda.districtId
  if (!districtId || String(districtId) !== String(itda.districtId)) {
    throw httpError(400, 'The mandal district must match the selected ITDA district.')
  }
  return { ...fields, districtId, stateId: itda.stateId }
}

router.get('/mandals', async (request, response) => {
  const { page, limit, skip } = pagination(request.query)
  const filter = {}
  if (request.query.itdaId) filter.itdaId = validId(request.query.itdaId, 'ITDA')
  if (request.query.districtId) filter.districtId = validId(request.query.districtId, 'district')
  const search = optionalText(request.query.search, 'Search', 120)
  if (search) filter.name = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' }
  const [items, total] = await Promise.all([
    Mandal.find(filter)
      .populate('itdaId', 'name code')
      .populate('districtId', 'name code')
      .sort({ name: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Mandal.countDocuments(filter),
  ])
  return response.json({
    items,
    pagination: { page, pageSize: limit, total, totalPages: Math.ceil(total / limit) },
  })
})

router.post('/mandals', async (request, response) => {
  const mandal = await Mandal.create(await saveMandal(mandalFields(request.body)))
  await writeAudit(request, 'super.mandal.create', 'Mandal', mandal._id, null, mandal.toObject())
  return response.status(201).json({ mandal })
})

router.patch('/mandals/:id', async (request, response) => {
  const mandal = await Mandal.findById(validId(request.params.id, 'mandal'))
  if (!mandal) throw httpError(404, 'Mandal not found.')
  const before = mandal.toObject()
  Object.assign(mandal, await saveMandal(mandalFields(request.body, mandal)))
  await mandal.save()
  await writeAudit(request, 'super.mandal.update', 'Mandal', mandal._id, before, mandal.toObject())
  return response.json({ mandal })
})

router.delete('/mandals/:id', async (request, response) => {
  const id = validId(request.params.id, 'mandal')
  const references = await Promise.all([
    GramPanchayat.exists({ mandalId: id }),
    Panchayat.exists({ mandalId: id }),
    Village.exists({ mandalId: id }),
    StudentProfile.exists({ mandal: id }),
    User.exists({ $or: [{ 'location.mandalId': id }, { mandalId: String(id) }] }),
  ])
  if (references.some(Boolean)) throw httpError(409, 'This mandal is in use and cannot be deleted.')
  const mandal = await Mandal.findByIdAndDelete(id)
  if (!mandal) throw httpError(404, 'Mandal not found.')
  await writeAudit(request, 'super.mandal.delete', 'Mandal', mandal._id, mandal.toObject())
  return response.json({ deleted: true })
})

router.get('/schemes', async (request, response) => {
  const { page, limit, skip } = pagination(request.query)
  const filter = {}
  if (['draft', 'pending_approval', 'approved', 'rejected', 'active', 'closed'].includes(request.query.status))
    filter.status = request.query.status
  const search = optionalText(request.query.search, 'Search', 120)
  if (search) {
    const safeSearch = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    filter.$or = [
      { title: { $regex: safeSearch, $options: 'i' } },
      { department: { $regex: safeSearch, $options: 'i' } },
    ]
  }
  const [items, total] = await Promise.all([
    Scheme.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limit).lean(),
    Scheme.countDocuments(filter),
  ])
  return response.json({
    items,
    pagination: { page, pageSize: limit, total, totalPages: Math.ceil(total / limit) },
  })
})

async function validateSchemeReferences(fields) {
  if (fields.schemeType === 'itda' && !fields.targetItdaId) {
    throw httpError(400, 'Choose a target ITDA for an ITDA scheme.')
  }
  const [districts, itdas, targetItda, ownerItda, targetMandal] = await Promise.all([
    District.countDocuments({ _id: { $in: fields.eligibility.districts } }),
    Itda.countDocuments({ _id: { $in: fields.eligibility.itdas } }),
    fields.targetItdaId ? Itda.findById(fields.targetItdaId).select('_id').lean() : null,
    fields.ownerItdaId ? Itda.findById(fields.ownerItdaId).select('_id').lean() : null,
    fields.targetMandalId
      ? Mandal.findById(fields.targetMandalId).select('_id itdaId').lean()
      : null,
  ])
  if (districts !== fields.eligibility.districts.length || itdas !== fields.eligibility.itdas.length) {
    throw httpError(400, 'Eligibility includes an unknown district or ITDA.')
  }
  if (fields.targetItdaId && !targetItda) throw httpError(400, 'The target ITDA was not found.')
  if (fields.ownerItdaId && !ownerItda) throw httpError(400, 'The owner ITDA was not found.')
  if (fields.targetMandalId && !targetMandal) throw httpError(400, 'The target mandal was not found.')
  if (fields.targetMandalId && !fields.targetItdaId) {
    throw httpError(400, 'Choose a target ITDA before choosing a target mandal.')
  }
  if (
    fields.targetMandalId &&
    fields.targetItdaId &&
    String(targetMandal.itdaId) !== String(fields.targetItdaId)
  ) {
    throw httpError(400, 'The target mandal must belong to the target ITDA.')
  }
}

router.post('/schemes', async (request, response) => {
  const fields = stampSchemeSourceVerification(schemeFields(request.body), request.user)
  if (fields.status === 'active' && !fields.sourceVerified) {
    throw httpError(409, 'Verify the official scheme source before publishing.')
  }
  if (fields.ownerItdaId || ['pending_approval', 'approved', 'rejected'].includes(fields.status)) {
    throw httpError(400, 'ITDA ownership and State approval status must be set through their scoped workflows.')
  }
  await validateSchemeReferences(fields)
  const scheme = await Scheme.create({ ...fields, createdBy: request.user._id })
  await recordSchemeVersion(scheme, request.user, 'created')
  if (scheme.status === 'active') await publishSchemeNotification(scheme, request.user._id, request)
  await writeAudit(request, 'super.scheme.create', 'Scheme', scheme._id, null, {
    status: scheme.status,
  })
  return response.status(201).json({ scheme })
})

router.patch('/schemes/:id', async (request, response) => {
  const scheme = await Scheme.findById(validId(request.params.id, 'scheme'))
  if (!scheme) throw httpError(404, 'Scheme not found.')
  if (scheme.ownerItdaId && !['draft', 'rejected'].includes(scheme.status)) {
    throw httpError(409, 'ITDA-owned schemes cannot be edited outside their scoped workflow.')
  }
  if (['pending_approval', 'approved', 'rejected'].includes(request.body.status)) {
    throw httpError(400, 'State approval status can only be changed through the State review workflow.')
  }
  if (
    scheme.ownerItdaId &&
    request.body.status !== undefined &&
    request.body.status !== scheme.status
  ) {
    throw httpError(409, 'ITDA-owned schemes must use the State approval workflow before publishing.')
  }
  const before = scheme.toObject()
  const fields = stampSchemeSourceVerification(schemeFields(request.body, scheme), request.user)
  if (fields.status === 'active' && !fields.sourceVerified) {
    throw httpError(409, 'Verify the official scheme source before publishing.')
  }
  await validateSchemeReferences(fields)
  Object.assign(scheme, fields)
  const action = before.status !== scheme.status
    ? scheme.status === 'active'
      ? 'published'
      : scheme.status === 'closed'
        ? 'closed'
        : 'updated'
    : 'updated'
  await recordSchemeVersion(scheme, request.user, action)
  if (before.status === 'active' && scheme.status === 'active') publishSchemeChanged(request, scheme)
  if (before.status !== 'active' && scheme.status === 'active') {
    await publishSchemeNotification(scheme, request.user._id, request)
  }
  await writeAudit(
    request,
    'super.scheme.update',
    'Scheme',
    scheme._id,
    {
      title: before.title,
      status: before.status,
    },
    { title: scheme.title, status: scheme.status },
  )
  return response.json({ scheme })
})

router.post('/schemes/:id/publish', async (request, response) => {
  const scheme = await Scheme.findById(validId(request.params.id, 'scheme'))
  if (!scheme) throw httpError(404, 'Scheme not found.')
  if (scheme.ownerItdaId && scheme.status !== 'approved') {
    throw httpError(409, 'An ITDA-owned scheme must be approved by the State before publication.')
  }
  if (!scheme.sourceVerified) {
    throw httpError(409, 'Verify the official scheme source before publishing.')
  }
  if (scheme.status !== 'active') {
    scheme.status = 'active'
    await recordSchemeVersion(scheme, request.user, 'published')
  }
  const notificationsCreated = await publishSchemeNotification(scheme, request.user._id, request)
  await writeAudit(request, 'super.scheme.publish', 'Scheme', scheme._id, null, {
    status: scheme.status,
  })
  return response.json({ scheme, notificationsCreated })
})

router.delete('/schemes/:id', async (request, response) => {
  const id = validId(request.params.id, 'scheme')
  const scheme = await Scheme.findById(id)
  if (!scheme) throw httpError(404, 'Scheme not found.')
  if (scheme.status !== 'draft') throw httpError(409, 'Only draft schemes can be deleted.')
  if (await Application.exists({ schemeId: id })) {
    throw httpError(409, 'This scheme has applications and cannot be deleted.')
  }
  await recordDeletedSchemeVersion(scheme, request.user)
  await Scheme.deleteOne({ _id: id, status: 'draft' })
  await removeReplacedBanner(scheme.bannerImage)
  await writeAudit(request, 'super.scheme.delete', 'Scheme', scheme._id, {
    title: scheme.title,
    status: scheme.status,
  })
  return response.json({ deleted: true })
})

router.get('/schemes/:id/history', async (request, response) => {
  const id = validId(request.params.id, 'scheme')
  if (!(await Scheme.exists({ _id: id }))) throw httpError(404, 'Scheme not found.')
  const items = await SchemeHistory.find({ schemeId: id })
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

router.post('/schemes/:id/banner', schemeBannerUpload.single('banner'), async (request, response) => {
  const id = validId(request.params.id, 'scheme')
  const scheme = await Scheme.findById(id)
  if (!scheme) throw httpError(404, 'Scheme not found.')
  const { previous } = await replaceSchemeBanner(scheme, request.file)
  await recordSchemeVersion(scheme, request.user, 'updated', 'Scheme banner updated.')
  await removeReplacedBanner(previous)
  await writeAudit(request, 'super.scheme.banner.update', 'Scheme', scheme._id, null, {
    version: scheme.version,
  })
  return response.json({ scheme })
})

router.get('/analytics', async (_request, response) => {
  const now = new Date()
  const firstMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1))
  const [
    totalStudents,
    totalApplications,
    activeSchemes,
    totalAdmins,
    byStatus,
    byScheme,
    byDistrict,
    byItda,
    trend,
  ] = await Promise.all([
    User.countDocuments({ role: { $in: studentRoles }, isActive: true, isVerified: true }),
    Application.countDocuments(),
    Scheme.countDocuments({ status: 'active' }),
    User.countDocuments({ role: { $in: adminRoles } }),
    Application.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    Application.aggregate([
      { $group: { _id: '$schemeId', count: { $sum: 1 } } },
      {
        $lookup: {
          from: Scheme.collection.name,
          localField: '_id',
          foreignField: '_id',
          as: 'scheme',
        },
      },
      { $unwind: { path: '$scheme', preserveNullAndEmptyArrays: true } },
      { $project: { _id: 1, name: { $ifNull: ['$scheme.title', 'Unknown scheme'] }, count: 1 } },
      { $sort: { count: -1, name: 1 } },
      { $limit: 100 },
    ]),
    Application.aggregate([
      { $group: { _id: '$districtId', count: { $sum: 1 } } },
      {
        $lookup: {
          from: District.collection.name,
          localField: '_id',
          foreignField: '_id',
          as: 'district',
        },
      },
      { $unwind: { path: '$district', preserveNullAndEmptyArrays: true } },
      { $project: { _id: 1, name: { $ifNull: ['$district.name', 'Unknown district'] }, count: 1 } },
      { $sort: { count: -1, name: 1 } },
      { $limit: 100 },
    ]),
    Application.aggregate([
      { $group: { _id: '$itdaId', count: { $sum: 1 } } },
      {
        $lookup: { from: Itda.collection.name, localField: '_id', foreignField: '_id', as: 'itda' },
      },
      { $unwind: { path: '$itda', preserveNullAndEmptyArrays: true } },
      { $project: { _id: 1, name: { $ifNull: ['$itda.name', 'Unknown ITDA'] }, count: 1 } },
      { $sort: { count: -1, name: 1 } },
      { $limit: 100 },
    ]),
    Application.aggregate([
      { $match: { createdAt: { $gte: firstMonth } } },
      {
        $group: {
          _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } },
          count: { $sum: 1 },
        },
      },
    ]),
  ])
  const trendByMonth = new Map(
    trend.map((item) => [`${item._id.year}-${item._id.month}`, item.count]),
  )
  const monthlyTrend = Array.from({ length: 12 }, (_, index) => {
    const date = new Date(
      Date.UTC(firstMonth.getUTCFullYear(), firstMonth.getUTCMonth() + index, 1),
    )
    return {
      month: date.toISOString().slice(0, 7),
      label: date.toLocaleString('en', { month: 'short', timeZone: 'UTC' }),
      applications: trendByMonth.get(`${date.getUTCFullYear()}-${date.getUTCMonth() + 1}`) || 0,
    }
  })
  return response.json({
    totalStudents,
    totalApplications,
    activeSchemes,
    totalAdmins,
    applicationsByStatus: byStatus.map(({ _id, count }) => ({ status: _id, count })),
    applicationsByScheme: byScheme,
    applicationsByDistrict: byDistrict,
    applicationsByItda: byItda,
    monthlyTrend,
  })
})

function auditFilter(query) {
  const filter = {}
  if (query.actor) filter.actorId = validId(query.actor, 'actor')
  if (query.entity) filter.entity = requiredText(query.entity, 'Entity', 120)
  if (query.action) {
    const action = requiredText(query.action, 'Action', 120)
    filter.action = { $regex: action.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' }
  }
  if (query.from || query.to) {
    filter.timestamp = {}
    if (query.from) {
      filter.timestamp.$gte = new Date(query.from)
      if (Number.isNaN(filter.timestamp.$gte.getTime()))
        throw httpError(400, 'The from date is invalid.')
    }
    if (query.to) {
      filter.timestamp.$lte = new Date(
        /^\d{4}-\d{2}-\d{2}$/.test(query.to) ? `${query.to}T23:59:59.999Z` : query.to,
      )
      if (Number.isNaN(filter.timestamp.$lte.getTime()))
        throw httpError(400, 'The to date is invalid.')
    }
    if (
      filter.timestamp.$gte &&
      filter.timestamp.$lte &&
      filter.timestamp.$gte > filter.timestamp.$lte
    ) {
      throw httpError(400, 'The from date must be before the to date.')
    }
  }
  return filter
}

router.get('/audit-logs', async (request, response) => {
  const { page, limit, skip } = pagination(request.query)
  const filter = auditFilter(request.query)
  const [items, total] = await Promise.all([
    AuditLog.find(filter)
      .populate('actorId', 'fullName name email role')
      .sort({ timestamp: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    AuditLog.countDocuments(filter),
  ])
  return response.json({
    items: items.map((item) => ({
      ...item,
      actor: item.actorId
        ? {
            id: String(item.actorId._id),
            name: item.actorId.fullName || item.actorId.name,
            email: item.actorId.email || '',
          }
        : null,
      actorId: item.actorId ? String(item.actorId._id) : String(item.actorId || ''),
    })),
    pagination: { page, pageSize: limit, total, totalPages: Math.ceil(total / limit) },
  })
})

function csvCell(value) {
  let text = value === undefined || value === null ? '' : String(value)
  if (/^[=+\-@]/.test(text)) text = `'${text}`
  return `"${text.replace(/"/g, '""')}"`
}

router.get('/audit-logs/export.csv', async (request, response) => {
  const filter = auditFilter(request.query)
  const logs = await AuditLog.find(filter)
    .populate('actorId', 'fullName name email role')
    .sort({ timestamp: -1, _id: -1 })
    .limit(10000)
    .lean()
  const header = [
    'timestamp',
    'actor',
    'actor_email',
    'role',
    'action',
    'entity',
    'entity_id',
    'ip',
    'user_agent',
  ]
  const rows = logs.map((item) => [
    item.timestamp?.toISOString(),
    item.actorId?.fullName || item.actorId?.name,
    item.actorId?.email,
    item.role,
    item.action,
    item.entity,
    item.entityId,
    item.ip,
    item.userAgent,
  ])
  response.set('Content-Type', 'text/csv; charset=utf-8')
  response.set('Content-Disposition', 'attachment; filename="yuvatha-audit-logs.csv"')
  return response.send([header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n'))
})

// Workflow extension routes (404 unless WORKFLOW_EXTENSIONS_ENABLED=true).
router.use(superWorkflowRoutes)

export default router
