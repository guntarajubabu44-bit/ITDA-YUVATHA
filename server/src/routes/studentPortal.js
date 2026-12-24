import { Router } from 'express'
import multer from 'multer'
import mongoose from 'mongoose'
import Application from '../models/Application.js'
import District from '../models/District.js'
import Document from '../models/Document.js'
import Itda from '../models/Itda.js'
import Mandal from '../models/Mandal.js'
import Scheme from '../models/Scheme.js'
import StudentProfile from '../models/StudentProfile.js'
import Village from '../models/Village.js'
import { config } from '../config/env.js'
import { authenticateStudent, authorizeRoles } from '../middleware/authenticate.js'
import {
  recordApplicationSubmission,
  transitionApplication,
} from '../services/applicationWorkflow.js'
import {
  privateFileContentType,
  readPrivateFile,
  removePrivateFile,
  savePrivateFile,
} from '../services/privateFiles.js'
import {
  finalStateStatuses,
  releasedDecisionStatuses,
  visibleApplicationStatus,
} from '../services/studentApplicationVisibility.js'
import { notifyUserOfActiveSchemeEligibility } from '../services/schemeManagement.js'

const router = Router()
const studentOnly = [authenticateStudent, authorizeRoles('student', 'youth')]
const documentMimeTypes = ['application/pdf', 'image/jpeg']
const photoMimeTypes = ['image/jpeg', 'image/png']
const maxFileSize = 2 * 1024 * 1024
const documentUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxFileSize, files: 20, fields: 20, fieldSize: 1024, parts: 40 },
  fileFilter: allowMimeTypes(documentMimeTypes, 'Only PDF and JPG documents are accepted.'),
})
const photoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxFileSize, files: 1, fields: 20, fieldSize: 16 * 1024, parts: 21 },
  fileFilter: allowMimeTypes(photoMimeTypes, 'Choose a JPG or PNG photo.'),
})
const categoryValues = ['SC', 'ST', 'BC', 'OC']

router.get('/eligibility/policy', (_request, response) => {
  return response.json({
    minimumAge: config.eligibilityMinAge,
    maximumAge: config.eligibilityMaxAge,
    requiredCertificateTypes: config.eligibilityRequiredCertificateTypes,
  })
})

function allowMimeTypes(types, message) {
  return (_request, file, callback) => {
    if (types.includes(file.mimetype)) return callback(null, true)
    const error = new Error(message)
    error.status = 400
    return callback(error)
  }
}

function httpError(status, message) {
  const error = new Error(message)
  error.status = status
  return error
}

function validId(value, label) {
  if (!mongoose.isValidObjectId(value)) throw httpError(400, `Choose a valid ${label}.`)
  return new mongoose.Types.ObjectId(value)
}

function text(value, label, maximum, { required = false } = {}) {
  if (typeof value !== 'string') {
    if (required) throw httpError(400, `${label} is required.`)
    return ''
  }
  const result = value.trim()
  if ((required && !result) || result.length > maximum) {
    throw httpError(400, `${label} is required and must be at most ${maximum} characters.`)
  }
  return result
}

function normalized(value) {
  return String(value || '')
    .trim()
    .toLocaleLowerCase()
}

function calculateProfilePercent({ user, profile }) {
  const values = [
    user.fullName,
    user.mobile,
    profile?.dob || user.dateOfBirth,
    profile?.gender || user.gender,
    profile?.category,
    profile?.education || user.qualification,
    profile?.district,
    profile?.mandal,
    profile?.village,
    profile?.address,
    profile?.itdaId,
  ]
  return Math.round((values.filter(Boolean).length / values.length) * 100)
}

function publicProfile(user, profile) {
  const district = profile?.district
  const mandal = profile?.mandal
  const village = profile?.village
  return {
    id: String(user._id),
    fullName: user.fullName,
    mobile: user.mobile,
    email: user.email || '',
    dateOfBirth: (profile?.dob || user.dateOfBirth)?.toISOString?.().slice(0, 10) || '',
    gender: profile?.gender || user.gender || '',
    category: profile?.category || '',
    education: profile?.education || user.qualification || '',
    districtId: district?._id ? String(district._id) : '',
    districtName: district?.name || '',
    mandalId: mandal?._id ? String(mandal._id) : '',
    mandalName: mandal?.name || user.mandal || '',
    villageId: village?._id ? String(village._id) : '',
    villageName: village?.name || user.village || '',
    itdaId: profile?.itdaId?._id ? String(profile.itdaId._id) : '',
    itdaName: profile?.itdaId?.name || '',
    address: profile?.address || '',
    photoAvailable: Boolean(profile?.photo),
    profileCompletePercent:
      profile?.profileCompletePercent ?? calculateProfilePercent({ user, profile }),
  }
}

export async function loadProfile(userId) {
  const profile = await StudentProfile.findOne({ userId })
    .populate('district', '_id name')
    .populate('mandal', '_id name districtId')
    .populate('village', '_id name districtId')
    .populate('itdaId', '_id code name')
    .lean()
  // Older profiles stored a mandal and village but no district. Fill the district
  // in from the village (or mandal) so the form is not left with an empty
  // district, which made every later save fail with "Choose a valid district."
  if (profile && !profile.district?._id) {
    const districtId = profile.village?.districtId || profile.mandal?.districtId
    const district = districtId
      ? await District.findById(districtId).select('_id name').lean()
      : null
    if (district) profile.district = district
  }
  if (!profile?.profileData) return profile
  const saved = profile.profileData
  return {
    ...profile,
    dob: saved.dateOfBirth || profile.dob,
    category: saved.category || profile.category,
    education: saved.qualification || profile.education,
    district: profile.district || saved.district,
    mandal: profile.mandal || saved.mandal,
    village: profile.village || saved.village,
    address: saved.address || profile.address,
    profileCompletePercent: saved.profileCompletePercent ?? profile.profileCompletePercent,
  }
}

function profileIsComplete(profile) {
  return Boolean(
    profile &&
    profile.dob &&
    profile.gender &&
    profile.category &&
    profile.education &&
    profile.district &&
    profile.mandal &&
    profile.village &&
    profile.address &&
    profile.itdaId,
  )
}

function calculateAge(dateOfBirth) {
  if (!dateOfBirth) return null
  const birth = new Date(dateOfBirth)
  if (Number.isNaN(birth.getTime()) || birth > new Date()) return null
  const today = new Date()
  return (
    today.getFullYear() -
    birth.getFullYear() -
    (today < new Date(today.getFullYear(), birth.getMonth(), birth.getDate()) ? 1 : 0)
  )
}

export function getSchemeEligibility(profile, scheme) {
  const reasons = []
  if (!profileIsComplete(profile)) {
    reasons.push({ key: 'profile' })
    return { eligible: false, reasons }
  }

  const eligibility = scheme.eligibility || {}
  const ageRange = eligibility.ageRange || {}
  const age = calculateAge(profile.dob)
  if (
    (ageRange.min != null && (age == null || age < ageRange.min)) ||
    (ageRange.max != null && (age == null || age > ageRange.max))
  ) {
    reasons.push({ key: 'age', min: ageRange.min ?? null, max: ageRange.max ?? null })
  }
  if (eligibility.categories?.length && !eligibility.categories.includes(profile.category)) {
    reasons.push({ key: 'category', allowed: eligibility.categories })
  }
  if (
    eligibility.education?.length &&
    !eligibility.education.some((value) => normalized(value) === normalized(profile.education))
  ) {
    reasons.push({ key: 'education', allowed: eligibility.education })
  }
  if (
    eligibility.districts?.length &&
    !eligibility.districts.some(
      (district) =>
        String(district._id || district) === String(profile.district._id || profile.district),
    )
  ) {
    reasons.push({ key: 'district' })
  }
  if (
    eligibility.itdas?.length &&
    !eligibility.itdas.some(
      (itda) => String(itda._id || itda) === String(profile.itdaId._id || profile.itdaId),
    )
  ) {
    reasons.push({ key: 'itda' })
  }
  const targetItdaId = scheme.targetItdaId?._id || scheme.targetItdaId
  if (
    targetItdaId &&
    !eligibility.itdas?.some((item) => String(item._id || item) === String(targetItdaId)) &&
    String(targetItdaId) !== String(profile.itdaId._id || profile.itdaId)
  ) {
    reasons.push({ key: 'itda' })
  }
  const targetMandalId = scheme.targetMandalId?._id || scheme.targetMandalId
  if (targetMandalId && String(targetMandalId) !== String(profile.mandal._id || profile.mandal)) {
    reasons.push({ key: 'mandal' })
  }
  return { eligible: reasons.length === 0, reasons }
}

export function applicantSnapshot(user, profile, scheme, eligibility) {
  const id = (value) => String(value?._id || value || '')
  return {
    personal: {
      fullName: user.fullName || user.name || '',
      mobile: user.mobile || '',
      email: user.email || '',
      dateOfBirth: profile.dob,
      gender: profile.gender,
      address: profile.address,
      district: { id: id(profile.district), name: profile.district?.name || '' },
      mandal: { id: id(profile.mandal), name: profile.mandal?.name || '' },
      village: { id: id(profile.village), name: profile.village?.name || '' },
    },
    education: {
      qualification: profile.education,
      specialization: profile.profileData?.specialization || '',
      experience: profile.profileData?.experience || '',
    },
    eligibility: {
      age: calculateAge(profile.dob),
      category: profile.category,
      education: profile.education,
      itda: { id: id(profile.itdaId), name: profile.itdaId?.name || '' },
      schemeId: String(scheme._id),
      eligible: eligibility.eligible,
      checkedAt: new Date(),
    },
  }
}

export function declarationConfirmed(value) {
  return value === true || value === 'true'
}

export function activeSchemeFilter() {
  const now = new Date()
  return { status: 'active', startDate: { $lte: now }, endDate: { $gte: now } }
}

export function closedSchemeFilter(now = new Date()) {
  return {
    $or: [{ status: 'closed' }, { status: 'active', endDate: { $lt: now } }],
  }
}

export function publicScheme(scheme, now = new Date()) {
  const eligibility = scheme.eligibility || {}
  const isClosed = scheme.status === 'closed' || new Date(scheme.endDate) < now
  return {
    id: String(scheme._id),
    title: scheme.title,
    description: scheme.description,
    department: scheme.department,
    category: scheme.category || 'employment',
    schemeType: scheme.schemeType || 'government',
    status: scheme.status || 'active',
    isClosed,
    targetItda: scheme.targetItdaId
      ? {
          id: String(scheme.targetItdaId._id || scheme.targetItdaId),
          name: scheme.targetItdaId.name || '',
        }
      : null,
    targetMandal: scheme.targetMandalId
      ? {
          id: String(scheme.targetMandalId._id || scheme.targetMandalId),
          name: scheme.targetMandalId.name || '',
        }
      : null,
    eligibility: {
      ageRange: eligibility.ageRange || {},
      categories: eligibility.categories || [],
      education: eligibility.education || [],
      districts: (eligibility.districts || []).map((district) => ({
        id: String(district._id || district),
        name: district.name || '',
      })),
      itdas: (eligibility.itdas || []).map((itda) => ({
        id: String(itda._id || itda),
        name: itda.name || '',
        code: itda.code || '',
      })),
    },
    requiredDocuments: scheme.requiredDocuments || [],
    availableSeats: scheme.availableSeats ?? null,
    selectionCriteria: scheme.selectionCriteria || '',
    contactDetails: scheme.contactDetails || '',
    bannerUrl: scheme.bannerImage
      ? `/api/schemes/${encodeURIComponent(String(scheme._id))}/banner`
      : '',
    startDate: scheme.startDate,
    endDate: scheme.endDate,
    publishedAt: scheme.updatedAt || scheme.createdAt || scheme.startDate,
    benefits: scheme.benefits,
    officialUrl: scheme.officialUrl || '',
    sourceName: scheme.sourceName || '',
    sourceVerified: Boolean(scheme.sourceVerified),
    sourceCheckedAt: scheme.sourceCheckedAt || null,
  }
}

async function profileForScheme(request) {
  return loadProfile(request.user._id)
}

function parseDocumentTypes(value, fileCount) {
  let types
  try {
    types = JSON.parse(value || '[]')
  } catch {
    throw httpError(400, 'Document names are invalid.')
  }
  if (
    !Array.isArray(types) ||
    types.length !== fileCount ||
    types.some((type) => typeof type !== 'string' || !type.trim() || type.trim().length > 120)
  ) {
    throw httpError(400, 'Select one document name for each uploaded file.')
  }
  const result = types.map((type) => type.trim())
  if (new Set(result).size !== result.length) {
    throw httpError(400, 'Upload each document type only once per submission.')
  }
  return result
}

async function verifyFileFields(files, types, requiredDocuments, { requireAll = false } = {}) {
  if (types.some((type) => !requiredDocuments.includes(type))) {
    throw httpError(400, 'Upload only the documents required for this scheme.')
  }
  if (requireAll && requiredDocuments.some((type) => !types.includes(type))) {
    throw httpError(400, 'Upload every required document before submitting.')
  }
  const filenames = []
  try {
    for (const file of files) filenames.push(await savePrivateFile(file, documentMimeTypes))
    return filenames
  } catch (error) {
    await Promise.all(filenames.map(removePrivateFile))
    throw error
  }
}

function privateFilename(fileUrl) {
  const match = /^\/private\/([0-9a-f-]{36}\.(?:pdf|jpg|png))$/i.exec(fileUrl || '')
  return match?.[1] || null
}

export function publicApplication(application, documents = [], previouslyReleasedStatus = '') {
  const visibleStatus = visibleApplicationStatus(application, previouslyReleasedStatus)
  const hasPendingStateDecision = visibleStatus !== application.status
  const pendingDecisionEntry = hasPendingStateDecision
    ? [...(application.statusHistory || [])]
        .reverse()
        .find((entry) => entry.status === application.status)
    : null
  const hiddenDecisionTime = pendingDecisionEntry?.at
    ? new Date(pendingDecisionEntry.at).getTime()
    : null

  return {
    id: String(application._id),
    applicationNo: application.applicationNo,
    status: visibleStatus,
    applicantSnapshot: application.applicantSnapshot || null,
    submittedAt: application.createdAt,
    updatedAt: application.updatedAt,
    itdaName: application.itdaId?.name || '',
    scheme: application.schemeId
      ? { id: String(application.schemeId._id), title: application.schemeId.title }
      : null,
    documents: documents.map((document) => ({
      id: String(document._id),
      type: document.type,
      verifiedStatus: document.verifiedStatus,
      remark: document.remark || '',
    })),
    timeline: (application.statusHistory || [])
      .filter(
        (entry) =>
          !hasPendingStateDecision ||
          !finalStateStatuses.includes(entry.status) ||
          entry.status !== application.status,
      )
      .map((entry) => ({
        status: entry.status,
        at: entry.at,
        remark: entry.remark || '',
        by: entry.by?.fullName || entry.by?.name || 'Yuvatha',
      })),
    remarks: (application.remarks || [])
      .filter(
        (entry) =>
          hiddenDecisionTime === null || new Date(entry.at).getTime() !== hiddenDecisionTime,
      )
      .map((entry) => ({
        at: entry.at,
        remark: entry.remark,
        by: entry.by?.fullName || entry.by?.name || 'Administrator',
      })),
    requiredDocuments: application.schemeId?.requiredDocuments || [],
    canReupload: application.status === 'more_info_needed',
  }
}

async function findStudentApplication(request, id) {
  const applicationId = validId(id, 'application')
  const application = await Application.findOne({
    _id: applicationId,
    studentId: request.user._id,
  })
    .populate('schemeId', 'title requiredDocuments')
    .populate('itdaId', 'name')
    .populate('statusHistory.by', 'fullName name')
    .populate('remarks.by', 'fullName name')
    .lean()
  if (!application) throw httpError(404, 'Application not found.')
  const documents = await Document.find({ applicationId })
    .select('_id type verifiedStatus remark fileUrl')
    .sort({ createdAt: 1 })
    .lean()
  return { application, documents }
}

router.get('/schemes', async (request, response) => {
  const status = request.query.status ?? 'active'
  if (typeof status !== 'string' || !['active', 'closed'].includes(status)) {
    throw httpError(400, 'The scheme status filter is invalid.')
  }
  const filter = status === 'closed' ? closedSchemeFilter() : activeSchemeFilter()
  for (const field of ['department']) {
    if (request.query[field]) {
      if (typeof request.query[field] !== 'string' || request.query[field].length > 160) {
        throw httpError(400, `The ${field} filter is invalid.`)
      }
      filter[field] = new RegExp(request.query[field].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
    }
  }
  if (request.query.category) {
    if (!categoryValues.includes(request.query.category)) {
      throw httpError(400, 'The category filter is invalid.')
    }
    filter['eligibility.categories'] = request.query.category
  }
  const search = request.query.q ?? request.query.search
  if (search !== undefined) {
    if (typeof search !== 'string' || search.trim().length > 100) {
      throw httpError(400, 'Search must be a string of at most 100 characters.')
    }
    if (search.trim()) {
      const expression = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
      filter.$or = [{ title: expression }, { description: expression }, { department: expression }]
    }
  }
  const schemes = await Scheme.find(filter)
    .populate('eligibility.districts', 'name')
    .populate('eligibility.itdas', 'name code')
    .populate('targetItdaId', 'name code')
    .populate('targetMandalId', 'name nameTe')
    .sort({ updatedAt: -1, _id: -1 })
    .limit(100)
    .lean()
  return response.json({
    items: schemes.map(publicScheme),
  })
})

router.get('/schemes/:id', async (request, response) => {
  const schemeId = validId(request.params.id, 'scheme')
  const scheme = await Scheme.findOne({ _id: schemeId, ...activeSchemeFilter() })
    .populate('eligibility.districts', 'name')
    .populate('eligibility.itdas', 'name code')
    .populate('targetItdaId', 'name code')
    .populate('targetMandalId', 'name nameTe')
    .lean()
  if (!scheme) throw httpError(404, 'Scheme not found.')
  return response.json({
    scheme: {
      ...publicScheme(scheme),
      eligibilityResult: null,
    },
  })
})

router.get('/schemes/:id/banner', async (request, response) => {
  const scheme = await Scheme.findOne({
    _id: validId(request.params.id, 'scheme'),
    ...activeSchemeFilter(),
  }).select('bannerImage')
  if (!scheme?.bannerImage) throw httpError(404, 'Scheme banner not found.')
  const file = await readPrivateFile(scheme.bannerImage)
  if (!file) throw httpError(404, 'Scheme banner not found.')
  response.set('Content-Type', privateFileContentType(scheme.bannerImage))
  response.set('Cache-Control', 'public, max-age=300')
  response.set('X-Content-Type-Options', 'nosniff')
  return response.send(file)
})

router.get('/student/locations/districts', async (_request, response) => {
  const districts = await District.find({ isActive: true })
    .select('_id name')
    .sort({ name: 1 })
    .lean()
  return response.json({
    items: districts.map((district) => ({
      id: String(district._id),
      name: district.name,
    })),
  })
})

router.get('/student/locations/districts/:districtId/mandals', async (request, response) => {
  const districtId = validId(request.params.districtId, 'district')
  if (!(await District.exists({ _id: districtId, isActive: true }))) {
    throw httpError(404, 'District not found.')
  }
  const mandals = await Mandal.find({ districtId })
    .select('_id name nameTe')
    .sort({ name: 1 })
    .lean()
  return response.json({
    items: mandals.map((mandal) => ({
      id: String(mandal._id),
      name: mandal.name,
      nameTe: mandal.nameTe || '',
    })),
  })
})

router.get('/student/locations/mandals/:mandalId/villages', async (request, response) => {
  const mandalId = validId(request.params.mandalId, 'mandal')
  if (!(await Mandal.exists({ _id: mandalId }))) throw httpError(404, 'Mandal not found.')
  const villages = await Village.find({ mandalId })
    .select('_id name nameTe')
    .sort({ name: 1 })
    .lean()
  return response.json({
    items: villages.map((village) => ({
      id: String(village._id),
      name: village.name,
      nameTe: village.nameTe || '',
    })),
  })
})

const exactName = (value) =>
  new RegExp(
    `^${String(value)
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
    'i',
  )

// Students who signed up through the registration form have their ITDA, mandal
// and village saved on the account as names (e.g. "kr-puram", "Jeelugu Milli")
// rather than as location records. Match those names to the location records so
// the profile form opens with district, mandal and village already chosen;
// otherwise the district stays empty and saving fails with "Choose a valid district."
export async function fillRegisteredLocation(user, profile) {
  if (profile?.mandal?._id && profile?.village?._id && profile?.district?._id) return profile
  const itdaCode = String(user?.itdaId || '').trim()
  const mandalName = String(user?.mandal || '').trim()
  const villageName = String(user?.village || '').trim()
  if (!itdaCode || !mandalName || !villageName) return profile

  const itda = await Itda.findOne({ code: itdaCode.toLowerCase() }).select('_id code name').lean()
  if (!itda) return profile
  const mandal = await Mandal.findOne({ itdaId: itda._id, name: exactName(mandalName) })
    .select('_id name districtId')
    .lean()
  if (!mandal) return profile
  const village = await Village.findOne({ mandalId: mandal._id, name: exactName(villageName) })
    .select('_id name districtId')
    .lean()
  if (!village) return profile
  const district = await District.findOne({
    _id: village.districtId || mandal.districtId,
    isActive: true,
  })
    .select('_id name')
    .lean()
  if (!district) return profile
  return {
    ...(profile || {}),
    district,
    mandal,
    village,
    itdaId: profile?.itdaId?._id ? profile.itdaId : itda,
  }
}

router.get('/student/profile', ...studentOnly, async (request, response) => {
  const profile = await fillRegisteredLocation(request.user, await loadProfile(request.user._id))
  return response.json({ profile: publicProfile(request.user, profile) })
})

router.patch(
  '/student/profile',
  ...studentOnly,
  photoUpload.single('photo'),
  async (request, response) => {
    let input = request.body.profile || request.body
    if (typeof input === 'string') {
      try {
        input = JSON.parse(input)
      } catch {
        throw httpError(400, 'Profile information is invalid.')
      }
    }
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      throw httpError(400, 'Provide profile information.')
    }
    const fullName = text(input.fullName, 'Full name', 120, { required: true })
    const email = text(input.email, 'Email', 254)
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw httpError(400, 'Enter a valid email address.')
    }
    const dob = new Date(input.dateOfBirth)
    const age = calculateAge(dob)
    if (age === null || age < config.eligibilityMinAge || age > config.eligibilityMaxAge) {
      throw httpError(
        400,
        `The profile must be for a youth aged ${config.eligibilityMinAge}–${config.eligibilityMaxAge}.`,
      )
    }
    const gender = text(input.gender, 'Gender', 40, { required: true })
    const category = text(input.category, 'Category', 2, { required: true })
    if (!['female', 'male', 'other', 'prefer_not_to_say'].includes(gender)) {
      throw httpError(400, 'Choose a valid gender.')
    }
    if (!categoryValues.includes(category)) throw httpError(400, 'Choose a valid category.')
    const education = text(input.education, 'Education', 120, { required: true })
    const address = text(input.address, 'Address', 500, { required: true })
    const districtId = validId(input.districtId, 'district')
    const mandalId = validId(input.mandalId, 'mandal')
    const villageId = validId(input.villageId, 'village')
    const [district, mandal, village] = await Promise.all([
      District.findOne({ _id: districtId, isActive: true }).lean(),
      Mandal.findOne({ _id: mandalId, districtId }).lean(),
      Village.findOne({ _id: villageId, districtId, mandalId }).lean(),
    ])
    if (!district || !mandal || !village) {
      throw httpError(400, 'Choose a matching district, mandal, and village.')
    }
    const itda = await Itda.findOne({ _id: village.itdaId, isActive: true }).lean()
    if (!itda) throw httpError(400, 'The selected village is not assigned to an active ITDA.')

    const priorProfile = await StudentProfile.findOne({ userId: request.user._id }).select('photo')
    const uploadedPhoto = request.file
      ? await savePrivateFile(request.file, photoMimeTypes)
      : priorProfile?.photo || ''
    const profileValues = {
      userId: request.user._id,
      dob,
      gender,
      category,
      education,
      district: district._id,
      mandal: mandal._id,
      village: village._id,
      itdaId: itda._id,
      address,
      photo: uploadedPhoto,
    }
    const profileCompletePercent = calculateProfilePercent({
      user: { ...request.user.toObject(), fullName, email },
      profile: profileValues,
    })
    profileValues.profileCompletePercent = profileCompletePercent

    let profileSaved = false
    try {
      await StudentProfile.findOneAndUpdate(
        { userId: request.user._id },
        { $set: profileValues },
        { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
      )
      profileSaved = true
      request.user.fullName = fullName
      request.user.name = fullName
      request.user.email = email || undefined
      request.user.dateOfBirth = dob
      request.user.age = age
      request.user.gender = gender
      request.user.district = district.name
      request.user.qualification = education
      request.user.itdaId = itda.code
      request.user.itdaName = itda.name
      request.user.mandalId = String(mandal._id)
      request.user.mandal = mandal.name
      request.user.villageId = String(village._id)
      request.user.village = village.name
      request.user.location = {
        itdaId: itda._id,
        mandalId: mandal._id,
        villageId: village._id,
      }
      await request.user.save()
    } catch (error) {
      if (request.file && uploadedPhoto && !profileSaved) await removePrivateFile(uploadedPhoto)
      throw error
    }
    if (request.file && priorProfile?.photo && priorProfile.photo !== uploadedPhoto) {
      await removePrivateFile(priorProfile.photo)
    }
    const profile = await loadProfile(request.user._id)
    await notifyUserOfActiveSchemeEligibility({
      user: request.user,
      profile,
      app: request.app,
    })
    return response.json({ profile: publicProfile(request.user, profile) })
  },
)

router.get('/student/profile/photo', ...studentOnly, async (request, response) => {
  const profile = await StudentProfile.findOne({ userId: request.user._id }).select('photo').lean()
  if (!profile?.photo) throw httpError(404, 'Profile photo not found.')
  const file = await readPrivateFile(profile.photo)
  if (!file) throw httpError(404, 'Profile photo not found.')
  response.set({
    'Content-Type': privateFileContentType(profile.photo),
    'Content-Disposition': 'inline',
    'Content-Security-Policy': "default-src 'none'; sandbox",
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'private, no-store',
  })
  return response.send(file)
})

router.get('/student/applications', ...studentOnly, async (request, response) => {
  const applications = await Application.find({ studentId: request.user._id })
    .populate('schemeId', 'title requiredDocuments')
    .populate('itdaId', 'name')
    .populate('statusHistory.by', 'fullName name')
    .populate('remarks.by', 'fullName name')
    .sort({ createdAt: -1 })
    .lean()
  const documents = applications.length
    ? await Document.find({ applicationId: { $in: applications.map(({ _id }) => _id) } })
        .select('_id applicationId type verifiedStatus remark')
        .lean()
    : []
  const documentsByApplication = new Map()
  for (const document of documents) {
    const key = String(document.applicationId)
    const items = documentsByApplication.get(key) || []
    items.push(document)
    documentsByApplication.set(key, items)
  }
  const releasedStatuses = await releasedDecisionStatuses(request.user._id, applications)
  const items = applications.map((application) =>
    publicApplication(
      application,
      documentsByApplication.get(String(application._id)) || [],
      releasedStatuses.get(String(application._id)),
    ),
  )
  return response.json({ items })
})

router.get('/student/applications/:id', ...studentOnly, async (request, response) => {
  const { application, documents } = await findStudentApplication(request, request.params.id)
  const releasedStatuses = await releasedDecisionStatuses(request.user._id, [application])
  return response.json({
    application: publicApplication(
      application,
      documents,
      releasedStatuses.get(String(application._id)),
    ),
  })
})

router.post(
  '/student/schemes/:schemeId/applications',
  ...studentOnly,
  documentUpload.array('documents', 20),
  async (request, response) => {
    const schemeId = validId(request.params.schemeId, 'scheme')
    const scheme = await Scheme.findOne({ _id: schemeId, ...activeSchemeFilter() })
      .populate('eligibility.districts', 'name')
      .populate('eligibility.itdas', 'name code')
      .populate('targetItdaId', 'name code')
      .populate('targetMandalId', 'name')
      .lean()
    if (!scheme) throw httpError(404, 'Scheme not found or applications are closed.')
    const profile = await profileForScheme(request)
    if (!profileIsComplete(profile)) {
      throw httpError(400, 'Complete your profile before applying to a scheme.')
    }
    if (!text(request.user.fullName || request.user.name, 'Full name', 120, { required: true })) {
      throw httpError(400, 'Complete your personal information before applying.')
    }
    if (!text(request.user.mobile, 'Mobile number', 30, { required: true })) {
      throw httpError(400, 'Complete your personal information before applying.')
    }
    if (!declarationConfirmed(request.body.declaration)) {
      throw httpError(400, 'Confirm the application declaration before submitting.')
    }
    const eligibility = getSchemeEligibility(profile, scheme)
    if (!eligibility.eligible)
      throw httpError(403, 'Your profile does not meet this scheme eligibility.')
    const existing = await Application.exists({
      studentId: request.user._id,
      schemeId: scheme._id,
    })
    if (existing) throw httpError(409, 'You have already applied to this scheme.')

    const files = request.files || []
    const types = parseDocumentTypes(request.body.documentTypes, files.length)
    const requiredDocuments = scheme.requiredDocuments || []
    const storedFiles = await verifyFileFields(files, types, requiredDocuments, {
      requireAll: true,
    })
    let application
    try {
      application = await Application.create({
        studentId: request.user._id,
        schemeId: scheme._id,
        itdaId: profile.itdaId._id,
        districtId: profile.district._id,
        status: 'submitted',
        applicantSnapshot: applicantSnapshot(request.user, profile, scheme, eligibility),
        statusHistory: [{ status: 'submitted', by: request.user._id, at: new Date() }],
      })
      const documents = await Document.insertMany(
        files.map((file, index) => ({
          applicationId: application._id,
          type: types[index],
          fileUrl: `/private/${storedFiles[index]}`,
        })),
      )
      application.documents = documents.map((document) => document._id)
      await application.save()
    } catch (error) {
      if (application) {
        await Document.deleteMany({ applicationId: application._id })
        await Application.deleteOne({ _id: application._id })
      }
      await Promise.all(storedFiles.map(removePrivateFile))
      if (error?.code === 11000) {
        throw httpError(409, 'You have already applied to this scheme.')
      }
      throw error
    }
    await recordApplicationSubmission({ application, actor: request.user, request })
    return response.status(201).json({
      application: {
        id: String(application._id),
        applicationNo: application.applicationNo,
        status: application.status,
      },
    })
  },
)

router.post(
  '/student/applications/:id/documents',
  ...studentOnly,
  documentUpload.array('documents', 20),
  async (request, response) => {
    const applicationId = validId(request.params.id, 'application')
    const application = await Application.findOne({
      _id: applicationId,
      studentId: request.user._id,
      status: 'more_info_needed',
    }).populate('schemeId', 'requiredDocuments')
    if (!application) throw httpError(404, 'Application is not awaiting more information.')
    const files = request.files || []
    if (!files.length) throw httpError(400, 'Choose at least one replacement document.')
    const types = parseDocumentTypes(request.body.documentTypes, files.length)
    const requiredDocuments = application.schemeId.requiredDocuments || []
    const storedFiles = await verifyFileFields(files, types, requiredDocuments)
    const oldFilenames = []
    const newDocumentIds = []
    const attachedFilenames = new Set()
    try {
      for (let index = 0; index < files.length; index += 1) {
        const existing = await Document.findOne({
          applicationId,
          type: types[index],
        }).sort({ createdAt: -1 })
        if (existing) {
          const previousFilename = privateFilename(existing.fileUrl)
          if (previousFilename) oldFilenames.push(previousFilename)
          existing.fileUrl = `/private/${storedFiles[index]}`
          existing.verifiedStatus = 'pending'
          existing.verifiedBy = null
          existing.remark = ''
          await existing.save()
          attachedFilenames.add(storedFiles[index])
          newDocumentIds.push(existing._id)
        } else {
          const document = await Document.create({
            applicationId,
            type: types[index],
            fileUrl: `/private/${storedFiles[index]}`,
          })
          attachedFilenames.add(storedFiles[index])
          newDocumentIds.push(document._id)
        }
      }
      application.documents = [
        ...new Set([...application.documents.map(String), ...newDocumentIds.map(String)]),
      ]
      await application.save()
      const { application: resubmitted } = await transitionApplication({
        application,
        toStatus: 'submitted',
        actor: request.user,
        request,
        remark: 'Updated documents submitted after a request for more information.',
        action: 'student.application.documents_reuploaded',
      })
      application.status = resubmitted.status
    } catch (error) {
      await Promise.all(
        storedFiles.filter((filename) => !attachedFilenames.has(filename)).map(removePrivateFile),
      )
      throw error
    }
    await Promise.all(oldFilenames.map(removePrivateFile))
    return response.json({
      application: {
        id: String(application._id),
        applicationNo: application.applicationNo,
        status: application.status,
      },
    })
  },
)

router.get(
  '/student/applications/:id/documents/:docId/file',
  ...studentOnly,
  async (request, response) => {
    const applicationId = validId(request.params.id, 'application')
    const docId = validId(request.params.docId, 'document')
    const [application, document] = await Promise.all([
      Application.exists({ _id: applicationId, studentId: request.user._id }),
      Document.findOne({ _id: docId, applicationId }).select('fileUrl').lean(),
    ])
    if (!application || !document) throw httpError(404, 'Document not found.')
    const filename = privateFilename(document.fileUrl)
    const file = filename ? await readPrivateFile(filename) : null
    if (!filename || !file) throw httpError(404, 'Document not found.')
    response.set({
      'Content-Type': privateFileContentType(filename),
      'Content-Disposition': 'inline',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    })
    return response.send(file)
  },
)

export default router
