import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import mongoose from 'mongoose'
import authRoutes from './routes/auth.js'
import adminAuthRoutes from './routes/adminAuth.js'
import studentPortalRoutes from './routes/studentPortal.js'
import studentCertificateRoutes from './routes/studentCertificates.js'
import publicRoutes from './routes/public.js'
import superRoutes from './routes/super.js'
import stateRoutes from './routes/state.js'
import itdaRoutes from './routes/itda.js'
import reportRoutes from './routes/reports.js'
import {
  authenticateAdmin,
  authenticateStudent,
  authorizeRoles,
  scopeGuard,
} from './middleware/authenticate.js'
import User from './models/User.js'
import { config } from './config/env.js'
import { itdas } from './data/itdas.js'
import Itda from './models/Itda.js'
import locationRoutes from './routes/locations.js'
import adminRoutes from './routes/admin.js'
import adminWorkspaceRoutes from './routes/adminWorkspace.js'
import studentAccountRoutes from './routes/studentAccount.js'
import { studentWorkflowRoutes } from './routes/workflowExtension.js'
import studentOpportunityRoutes from './routes/studentOpportunities.js'
import youthRoutes from './routes/youth.js'
import healthRoutes from './routes/health.js'
import exotelVoiceRoutes from './routes/exotelVoice.js'
import { errorHandler } from './middleware/errorHandler.js'
import { responseEnvelope } from './middleware/responseEnvelope.js'
import { logger } from './utils/logger.js'
import { sanitizeInput } from './middleware/sanitizeInput.js'
import { adminIpAllowlist } from './middleware/adminIpAllowlist.js'
import { issueCsrfToken } from './middleware/csrf.js'
import Mandal from './models/Mandal.js'
import Panchayat from './models/Panchayat.js'
import GramPanchayat from './models/GramPanchayat.js'
import Village from './models/Village.js'
import { findLocationByIdOrCode } from './services/locations.js'

const app = express()

app.set('trust proxy', config.trustProxyHops)
app.disable('x-powered-by')
app.use(helmet())
app.use(responseEnvelope)
app.use((request, response, next) => {
  const origin = request.get('origin')
  if (origin && !config.clientOrigins.includes(origin)) {
    return response.status(403).json({ message: 'The request origin is not allowed.' })
  }
  return next()
})
app.use(
  cors({
    origin: config.clientOrigins,
    credentials: true,
    allowedHeaders: [
      'Accept-Language',
      'Authorization',
      'Content-Type',
      'X-CSRF-Token',
      'X-Document-Type',
      'X-File-Name',
      'X-File-Type',
    ],
  }),
)
app.use(express.json({ limit: '1mb' }))
app.use(express.urlencoded({ extended: false, limit: '1mb', parameterLimit: 100 }))
app.use(express.text({ type: ['text/csv', 'application/csv'], limit: '2mb' }))
app.use(cookieParser())
app.use(sanitizeInput)
app.get('/api/security/csrf-token', issueCsrfToken)
app.use('/api/admin', adminIpAllowlist, authenticateAdmin, scopeGuard)
app.use(
  '/api/super',
  adminIpAllowlist,
  authenticateAdmin,
  authorizeRoles('super_admin'),
  superRoutes,
)
app.use(
  '/api/state',
  adminIpAllowlist,
  authenticateAdmin,
  authorizeRoles('state_admin', 'super_admin'),
  scopeGuard,
  stateRoutes,
)
app.use(
  '/api/itda',
  adminIpAllowlist,
  authenticateAdmin,
  authorizeRoles('itda_admin'),
  scopeGuard,
  itdaRoutes,
)
app.use(
  '/api/reports',
  adminIpAllowlist,
  authenticateAdmin,
  authorizeRoles('super_admin', 'state_admin', 'itda_admin'),
  scopeGuard,
  reportRoutes,
)
app.use('/api', healthRoutes)
app.use('/api/exotel/voice', exotelVoiceRoutes)
app.use('/api', studentAccountRoutes)
app.use('/api', studentWorkflowRoutes)
app.use('/api', studentOpportunityRoutes)
app.use('/api', publicRoutes)
app.use('/api', locationRoutes)
app.use('/api', studentCertificateRoutes)
app.use('/api', studentPortalRoutes)
app.use('/api', adminRoutes)
app.use('/api', adminWorkspaceRoutes)
app.use('/api/youth', youthRoutes)
app.use('/api/auth', authRoutes)
app.use('/api/admin-auth', adminAuthRoutes)

app.get('/api/auth/me', authenticateStudent, (request, response) => {
  response.json({
    user: {
      id: String(request.user._id),
      name: request.user.fullName,
      role: request.user.role,
      mobile: request.user.mobile,
      email: request.user.email || '',
      itdaId: request.user.itdaId,
      itdaName: request.user.itdaName,
      location: request.user.location
        ? {
            itdaId: request.user.location.itdaId ? String(request.user.location.itdaId) : null,
            mandalId: request.user.location.mandalId
              ? String(request.user.location.mandalId)
              : null,
            panchayatId: request.user.location.panchayatId
              ? String(request.user.location.panchayatId)
              : null,
            gramPanchayatId: request.user.location.gramPanchayatId
              ? String(request.user.location.gramPanchayatId)
              : null,
            villageId: request.user.location.villageId
              ? String(request.user.location.villageId)
              : null,
          }
        : null,
      censusLocation: request.user.censusLocation
        ? {
            year: request.user.censusLocation.year,
            mandalCode: request.user.censusLocation.mandalCode || null,
            villageRecordId: request.user.censusLocation.villageRecordId || null,
            villageCode: request.user.censusLocation.villageCode || null,
          }
        : null,
    },
  })
})

app.get('/api/itdas', async (request, response) => {
  response.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300')
  const page = Math.max(1, Number(request.query.page) || 1)
  const limit = Math.min(100, Math.max(1, Number(request.query.limit) || 20))
  const query =
    typeof request.query.q === 'string' ? request.query.q.trim().toLocaleLowerCase() : ''
  const filtered = itdas.filter((itda) => itda.name.toLocaleLowerCase().includes(query))
  const locationsByCode = new Map()
  if (mongoose.connection.readyState === 1) {
    const records = await Itda.find({ code: { $in: filtered.map((itda) => itda.id) } })
      .select('_id code lgdCode nameTe hq hqTown headquarters districtCode dataYear isActive')
      .lean()
    for (const record of records) locationsByCode.set(record.code, record)
  }
  const activeItdas = filtered
    .map(
      ({
        id,
        slug,
        name,
        district,
        hq,
        hqTown,
        districtCode,
        dataYear,
        isActive,
        supportsGramPanchayats,
      }) => {
        const location = locationsByCode.get(id)
        return {
          id,
          slug,
          name,
          district,
          code: location?.code || id,
          hq: location?.hq || location?.headquarters || hq || '',
          hqTown: location?.hqTown || location?.hq || hqTown || hq || '',
          districtCode: location?.districtCode || districtCode || null,
          dataYear: dataYear || location?.dataYear || null,
          hasGramPanchayatHierarchy: Boolean(supportsGramPanchayats),
          isActive: location?.isActive ?? isActive ?? true,
          locationId: location ? String(location._id) : null,
          lgdCode: location?.lgdCode || null,
          ...(location?.nameTe ? { nameTe: location.nameTe } : {}),
          isDemo: false,
        }
      },
    )
    .filter((itda) => itda.isActive)
  response.json({
    items: activeItdas.slice((page - 1) * limit, page * limit),
    pagination: {
      page,
      pageSize: limit,
      total: activeItdas.length,
      totalPages: Math.ceil(activeItdas.length / limit),
    },
    isDemo: false,
  })
})

app.get('/api/itdas/:slug', (request, response) => {
  response.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300')
  const itda = itdas.find((entry) => entry.slug === request.params.slug)
  if (!itda) return response.status(404).json({ message: 'ITDA not found.' })
  return response.json({ ...itda, isDemo: false })
})

app.get('/api/admin/overview', async (request, response) => {
  if (!['itda_admin', 'state_admin', 'super_admin'].includes(request.user.role)) {
    return response.status(403).json({ message: 'Administrator access is required.' })
  }
  const scope = request.adminScope.filter || {}
  const registeredYouth = await User.countDocuments({
    ...scope,
    role: { $in: ['student', 'youth'] },
    isVerified: true,
    isActive: true,
  })
  const itdaCodes =
    request.user.role === 'itda_admin'
      ? [request.adminScope.itdaCode].filter(Boolean)
      : request.user.role === 'state_admin'
        ? request.adminScope.itdaCodes
        : []
  const itdaCounts = await Promise.all(
    itdaCodes.map(async (itdaId) => ({
      itdaId,
      itdaName: itdas.find((itda) => itda.id === itdaId)?.name || itdaId,
      count: await User.countDocuments({
        ...scope,
        itdaId,
        role: { $in: ['student', 'youth'] },
        isVerified: true,
        isActive: true,
      }),
    })),
  )
  return response.json({
    kpis: { registeredYouth, activeTrainings: 0, applications: 0, notificationsSent: 0 },
    itdaCounts,
    ageDistribution: [],
    qualificationSplit: [],
    applicationFunnel: [],
    monthlyTrend: [],
    isDemo: false,
  })
})

app.get('/api/admin/youth', async (request, response) => {
  if (!['itda_admin', 'state_admin', 'super_admin'].includes(request.user.role)) {
    return response.status(403).json({ message: 'Administrator access is required.' })
  }
  const page = Math.max(1, Number(request.query.page) || 1)
  const limit = Math.min(100, Math.max(1, Number(request.query.limit) || 20))
  const filters = { role: { $in: ['student', 'youth'] }, isVerified: true }
  if (request.adminScope.filter) filters.$and = [request.adminScope.filter]
  if (request.query.itdaId && request.user.role === 'state_admin')
    filters.itdaId = request.query.itdaId
  if (request.query.mandalId) filters.mandalId = request.query.mandalId
  for (const [queryKey, Model, locationKey] of [
    ['locationMandalId', Mandal, 'mandalId'],
    ['panchayatId', Panchayat, 'panchayatId'],
  ]) {
    if (!request.query[queryKey]) continue
    const location = await findLocationByIdOrCode(Model, request.query[queryKey])
    if (!location)
      return response
        .status(400)
        .json({ message: `The selected ${locationKey} filter is invalid.` })
    filters[`location.${locationKey}`] = location._id
  }
  if (request.query.gramPanchayatId) {
    const gramPanchayat = await findLocationByIdOrCode(
      GramPanchayat,
      request.query.gramPanchayatId,
      'code',
    )
    if (!gramPanchayat)
      return response
        .status(400)
        .json({ message: 'The selected gramPanchayatId filter is invalid.' })
    filters.$and = [
      ...(filters.$and || []),
      {
        $or: [
          { 'location.gramPanchayatId': gramPanchayat._id },
          { gramPanchayatId: String(gramPanchayat._id) },
        ],
      },
    ]
  }
  if (request.query.villageId) {
    const village = await findLocationByIdOrCode(Village, request.query.villageId)
    if (!village)
      return response.status(400).json({ message: 'The selected villageId filter is invalid.' })
    filters.$and = [
      ...(filters.$and || []),
      {
        $or: [{ 'location.villageId': village._id }, { villageId: String(village._id) }],
      },
    ]
  }
  if (request.query.interests) {
    const interests = String(request.query.interests)
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean)
      .slice(0, 20)
    if (interests.length) filters.interests = { $in: interests }
  }
  if (request.query.qualification) filters.qualification = request.query.qualification
  if (request.query.gender) filters.gender = request.query.gender
  if (request.query.ageMin || request.query.ageMax) {
    filters.age = {}
    if (request.query.ageMin) filters.age.$gte = Number(request.query.ageMin)
    if (request.query.ageMax) filters.age.$lte = Number(request.query.ageMax)
  }
  if (request.query.q)
    filters.$and = [
      ...(filters.$and || []),
      {
        $or: [
          { fullName: { $regex: String(request.query.q).slice(0, 80), $options: 'i' } },
          { email: { $regex: String(request.query.q).slice(0, 80), $options: 'i' } },
        ],
      },
    ]
  const [total, users] = await Promise.all([
    User.countDocuments(filters),
    User.find(filters)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ])
  return response.json({
    items: users.map((user) => ({
      id: String(user._id),
      fullName: user.fullName,
      age: user.age,
      gender: user.gender,
      qualification: user.qualification,
      itdaId: user.itdaId,
      itdaName: user.itdaName,
      mandalId: user.mandalId,
      mandalName: user.mandal,
      email: user.email || '',
      profileCompleteness: 0,
      createdAt: user.createdAt,
      interests: user.interests || [],
    })),
    pagination: { page, pageSize: limit, total, totalPages: Math.ceil(total / limit) },
    isDemo: false,
  })
})

app.get('/api/admin/users', async (request, response) => {
  if (request.user.role !== 'state_admin')
    return response
      .status(403)
      .json({ message: 'Only a state administrator can view ITDA administrators.' })
  const users = await User.find({
    role: 'itda_admin',
    ...request.adminScope.filter,
  })
    .sort({ createdAt: -1 })
    .lean()
  return response.json({
    items: users.map((admin) => ({
      id: String(admin._id),
      name: admin.fullName,
      loginId: admin.loginId || '',
      email: admin.email || '',
      mobile: admin.mobile,
      role: admin.role,
      itdaId: admin.itdaId,
      itdaName: admin.itdaName,
      active: admin.isActive && admin.isVerified,
    })),
    isDemo: false,
  })
})

app.patch('/api/admin/users/:id', async (request, response) => {
  if (request.user.role !== 'state_admin')
    return response
      .status(403)
      .json({ message: 'Only a state administrator can update ITDA administrators.' })
  if (!mongoose.isValidObjectId(request.params.id) || typeof request.body.active !== 'boolean') {
    return response
      .status(400)
      .json({ message: 'Provide a valid administrator and account status.' })
  }
  const admin = await User.findOneAndUpdate(
    {
      $and: [{ _id: request.params.id, role: 'itda_admin' }, request.adminScope.filter],
    },
    { $set: { isActive: request.body.active } },
    { new: true },
  )
  if (!admin) return response.status(404).json({ message: 'Administrator account not found.' })
  return response.json({
    id: String(admin._id),
    name: admin.fullName,
    email: admin.email || '',
    mobile: admin.mobile,
    role: admin.role,
    itdaId: admin.itdaId,
    itdaName: admin.itdaName,
    active: admin.isActive && admin.isVerified,
  })
})

app.post('/api/admin/users', async (request, response) => {
  if (request.user.role !== 'super_admin')
    return response
      .status(403)
      .json({ message: 'Only a super administrator can create administrator accounts.' })
  return response.status(410).json({ message: 'Use POST /api/admin-auth/admins instead.' })
})

app.use('/api', (_request, response) => {
  response.status(404).json({ message: 'API route not found.' })
})

app.use(errorHandler(logger))

export default app
