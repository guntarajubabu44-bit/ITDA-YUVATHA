<<<<<<< HEAD
import { randomUUID } from 'node:crypto'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import bcrypt from 'bcryptjs'
import { rateLimit } from 'express-rate-limit'
import mongoose from 'mongoose'
import authRoutes from './routes/auth.js'
import { authenticate } from './middleware/authenticate.js'
import User from './models/User.js'
import { normalizeMobile } from './utils/auth.js'
import { config } from './config/env.js'
import { createOtpChallenge } from './routes/auth.js'
import { itdas } from './data/itdas.js'
import Itda from './models/Itda.js'
import locationRoutes from './routes/locations.js'
import adminRoutes from './routes/admin.js'
import youthRoutes from './routes/youth.js'
import Mandal from './models/Mandal.js'
import Panchayat from './models/Panchayat.js'
import GramPanchayat from './models/GramPanchayat.js'
import Village from './models/Village.js'
import { findLocationByIdOrCode } from './services/locations.js'

const app = express()

app.disable('x-powered-by')
app.use(helmet())
app.use(cors({ origin: config.clientOrigin, credentials: true }))
app.use(express.json({ limit: '1mb' }))
app.use(express.text({ type: ['text/csv', 'application/csv'], limit: '2mb' }))
app.use(cookieParser())
app.use('/api', locationRoutes)
app.use('/api', adminRoutes)
app.use('/api/youth', youthRoutes)

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok', database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' })
})

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many authentication attempts. Try again later.' },
})
app.use('/api/auth', authLimiter, authRoutes)

app.get('/api/auth/me', authenticate, (request, response) => {
  response.json({ user: {
    id: String(request.user._id),
    name: request.user.fullName,
    role: request.user.role,
    mobile: request.user.mobile,
    email: request.user.email || '',
    itdaId: request.user.itdaId,
    itdaName: request.user.itdaName,
    location: request.user.location ? {
      itdaId: request.user.location.itdaId ? String(request.user.location.itdaId) : null,
      mandalId: request.user.location.mandalId ? String(request.user.location.mandalId) : null,
      panchayatId: request.user.location.panchayatId ? String(request.user.location.panchayatId) : null,
      gramPanchayatId: request.user.location.gramPanchayatId ? String(request.user.location.gramPanchayatId) : null,
      villageId: request.user.location.villageId ? String(request.user.location.villageId) : null,
    } : null,
    censusLocation: request.user.censusLocation ? {
      year: request.user.censusLocation.year,
      mandalCode: request.user.censusLocation.mandalCode || null,
      villageRecordId: request.user.censusLocation.villageRecordId || null,
      villageCode: request.user.censusLocation.villageCode || null,
    } : null,
  } })
})

app.get('/api/itdas', async (request, response) => {
  response.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300')
  const page = Math.max(1, Number(request.query.page) || 1)
  const limit = Math.min(100, Math.max(1, Number(request.query.limit) || 20))
  const query = typeof request.query.q === 'string' ? request.query.q.trim().toLocaleLowerCase() : ''
  const filtered = itdas.filter((itda) => itda.name.toLocaleLowerCase().includes(query))
  const locationsByCode = new Map()
  if (mongoose.connection.readyState === 1) {
    const records = await Itda.find({ code: { $in: filtered.map((itda) => itda.id) } })
      .select('_id code lgdCode nameTe hq hqTown headquarters districtCode dataYear isActive').lean()
    for (const record of records) locationsByCode.set(record.code, record)
  }
  const activeItdas = filtered.map(({ id, slug, name, district, hq, hqTown, districtCode, dataYear, isActive, supportsGramPanchayats }) => {
    const location = locationsByCode.get(id)
    return {
      id, slug, name, district,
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
  }).filter((itda) => itda.isActive)
  response.json({
    items: activeItdas.slice((page - 1) * limit, page * limit),
    pagination: { page, pageSize: limit, total: activeItdas.length, totalPages: Math.ceil(activeItdas.length / limit) },
    isDemo: false,
  })

})

app.get('/api/itdas/:slug', (request, response) => {
  response.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300')
  const itda = itdas.find((entry) => entry.slug === request.params.slug)
  if (!itda) return response.status(404).json({ message: 'ITDA not found.' })
  return response.json({ ...itda, isDemo: false })
})

app.get('/api/admin/overview', authenticate, async (request, response) => {
  if (!['itda_admin', 'state_admin'].includes(request.user.role)) {
    return response.status(403).json({ message: 'Administrator access is required.' })
  }
  const scope = request.user.role === 'itda_admin' ? { itdaId: request.user.itdaId } : {}
  const registeredYouth = await User.countDocuments({ ...scope, role: 'youth', isVerified: true, isActive: true })
  return response.json({
    kpis: { registeredYouth, activeTrainings: 0, applications: 0, notificationsSent: 0 },
    itdaCounts: request.user.itdaId ? [{ itdaId: request.user.itdaId, itdaName: request.user.itdaName, count: registeredYouth }] : [],
    ageDistribution: [],
    qualificationSplit: [],
    applicationFunnel: [],
    monthlyTrend: [],
    isDemo: false,
  })
})

app.get('/api/admin/youth', authenticate, async (request, response) => {
  if (!['itda_admin', 'state_admin'].includes(request.user.role)) {
    return response.status(403).json({ message: 'Administrator access is required.' })
  }
  const page = Math.max(1, Number(request.query.page) || 1)
  const limit = Math.min(100, Math.max(1, Number(request.query.limit) || 20))
  const scope = request.user.role === 'itda_admin' ? { itdaId: request.user.itdaId } : {}
  const filters = { ...scope, role: 'youth', isVerified: true }
  if (request.query.itdaId && request.user.role === 'state_admin') filters.itdaId = request.query.itdaId
  if (request.query.mandalId) filters.mandalId = request.query.mandalId
  for (const [queryKey, Model, locationKey] of [
    ['locationMandalId', Mandal, 'mandalId'],
    ['panchayatId', Panchayat, 'panchayatId'],
  ]) {
    if (!request.query[queryKey]) continue
    const location = await findLocationByIdOrCode(Model, request.query[queryKey])
    if (!location) return response.status(400).json({ message: `The selected ${locationKey} filter is invalid.` })
    filters[`location.${locationKey}`] = location._id
  }
  if (request.query.gramPanchayatId) {
    const gramPanchayat = await findLocationByIdOrCode(GramPanchayat, request.query.gramPanchayatId, 'code')
    if (!gramPanchayat) return response.status(400).json({ message: 'The selected gramPanchayatId filter is invalid.' })
    filters.$and = [...(filters.$and || []), {
      $or: [
        { 'location.gramPanchayatId': gramPanchayat._id },
        { gramPanchayatId: String(gramPanchayat._id) },
      ],
    }]
  }
  if (request.query.villageId) {
    const village = await findLocationByIdOrCode(Village, request.query.villageId)
    if (!village) return response.status(400).json({ message: 'The selected villageId filter is invalid.' })
    filters.$and = [...(filters.$and || []), {
      $or: [
        { 'location.villageId': village._id },
        { villageId: String(village._id) },
      ],
    }]
  }
  if (request.query.interests) {
    const interests = String(request.query.interests).split(',').map((value) => value.trim()).filter(Boolean).slice(0, 20)
    if (interests.length) filters.interests = { $in: interests }
  }
  if (request.query.qualification) filters.qualification = request.query.qualification
  if (request.query.gender) filters.gender = request.query.gender
  if (request.query.ageMin || request.query.ageMax) {
    filters.age = {}
    if (request.query.ageMin) filters.age.$gte = Number(request.query.ageMin)
    if (request.query.ageMax) filters.age.$lte = Number(request.query.ageMax)
  }
  if (request.query.q) filters.$or = [
    { fullName: { $regex: String(request.query.q).slice(0, 80), $options: 'i' } },
    { email: { $regex: String(request.query.q).slice(0, 80), $options: 'i' } },
  ]
  const [total, users] = await Promise.all([
    User.countDocuments(filters),
    User.find(filters).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
  ])
  return response.json({
    items: users.map((user) => ({
      id: String(user._id), fullName: user.fullName, age: user.age, gender: user.gender,
      qualification: user.qualification, itdaId: user.itdaId, itdaName: user.itdaName,
      mandalId: user.mandalId, mandalName: user.mandal, email: user.email || '',
      profileCompleteness: 0, createdAt: user.createdAt, interests: user.interests || [],
    })),
    pagination: { page, pageSize: limit, total, totalPages: Math.ceil(total / limit) },
    isDemo: false,
  })
})

app.get('/api/admin/users', authenticate, async (request, response) => {
  if (request.user.role !== 'state_admin') return response.status(403).json({ message: 'Only a state administrator can view ITDA administrators.' })
  const users = await User.find({ role: 'itda_admin' }).sort({ createdAt: -1 }).lean()
  return response.json({
    items: users.map((admin) => ({
      id: String(admin._id),
      name: admin.fullName,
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

app.patch('/api/admin/users/:id', authenticate, async (request, response) => {
  if (request.user.role !== 'state_admin') return response.status(403).json({ message: 'Only a state administrator can update ITDA administrators.' })
  if (!mongoose.isValidObjectId(request.params.id) || typeof request.body.active !== 'boolean') {
    return response.status(400).json({ message: 'Provide a valid administrator and account status.' })
  }
  const admin = await User.findOneAndUpdate(
    { _id: request.params.id, role: 'itda_admin' },
    { $set: { isActive: request.body.active } },
    { new: true },
  )
  if (!admin) return response.status(404).json({ message: 'Administrator account not found.' })
  return response.json({
    id: String(admin._id), name: admin.fullName, email: admin.email || '',
    mobile: admin.mobile, role: admin.role, itdaId: admin.itdaId,
    itdaName: admin.itdaName, active: admin.isActive && admin.isVerified,
  })
})

app.post('/api/admin/users', authenticate, async (request, response) => {
  if (request.user.role !== 'state_admin') return response.status(403).json({ message: 'Only a state administrator can create ITDA administrators.' })
  const { name, email, itdaId } = request.body
  if (typeof name !== 'string' || typeof email !== 'string' || typeof itdaId !== 'string'
    || !name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || !/^[\w-]{1,80}$/.test(itdaId.trim())) {
    return response.status(400).json({ message: 'Enter a valid name, email address, and ITDA identifier.' })
  }
  const mobile = normalizeMobile(request.body.mobile)
  if (!mobile) return response.status(400).json({ message: 'A valid mobile number is required to activate the invited administrator.' })
  const temporaryPassword = randomUUID()
  const passwordHash = await bcrypt.hash(temporaryPassword, 12)
  try {
    const admin = await User.create({
      fullName: name.trim(), email: email.trim().toLowerCase(), mobile, passwordHash,
      role: 'itda_admin', itdaId: String(itdaId).trim(), itdaName: '', isVerified: false, isActive: true,
    })
    try {
      const activation = await createOtpChallenge(admin, 'invite')
      return response.status(201).json({
        id: String(admin._id), name: admin.fullName, email: admin.email,
        mobile: admin.mobile, role: admin.role, itdaId: admin.itdaId,
        itdaName: admin.itdaName, active: false, activation, isDemo: false,
      })
    } catch (error) {
      await User.deleteOne({ _id: admin._id })
      throw error
    }
  } catch (error) {
    if (error.code === 11000) return response.status(409).json({ message: 'An account already uses this mobile number or email.' })
    throw error
  }
})

app.use((error, _request, response, _next) => {
  const status = Number(error.status) || 500
  if (status >= 500) console.error('Unhandled API error:', error)
  response.status(status).json({
    message: status >= 500 ? 'The service encountered an error. Please try again.' : error.message,
  })
})

export default app
=======
import path from 'node:path';
import compression from 'compression';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { i18nMiddleware } from './middlewares/i18n.middleware.js';
import { notFoundHandler } from './middlewares/notFound.js';
import { apiRateLimiter } from './middlewares/rateLimiter.js';
import { requestLogger } from './middlewares/requestLogger.js';
import { sanitizeRequest } from './middlewares/sanitize.middleware.js';
import apiV1Routes from './routes/index.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.set('etag', 'weak');

  // Security headers & gzip compression for lightweight mobile payloads
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'https:'],
        },
      },
    })
  );
  app.use(compression());

  // CORS configuration for web & mobile clients
  app.use(
    cors({
      origin: env.corsOrigins,
      credentials: env.corsOrigins !== '*',
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: [
        'Content-Type',
        'Authorization',
        'Accept-Language',
        'X-Language',
        'X-Requested-With',
      ],
    })
  );

  // Body parsers with strict size & parameter limits
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb', parameterLimit: 100 }));

  // Input sanitization (NoSQL operator stripping & XSS scrubbing) and i18n (te/en)
  app.use(sanitizeRequest);
  app.use(i18nMiddleware);

  // HTTP request logging
  app.use(requestLogger);

  // Static local uploads (safe fallback when Cloudinary/S3 are not configured)
  app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));

  // Rate limiting on API routes
  app.use(env.apiPrefix, apiRateLimiter);

  // Versioned API routes (/api/v1)
  app.use(env.apiPrefix, apiV1Routes);

  // 404 and centralized error handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();

export default app;
>>>>>>> e4aafd0f7d29b42f3182bcc7d68e0f6bdcf48050
