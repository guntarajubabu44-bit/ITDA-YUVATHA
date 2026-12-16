import { Router } from 'express'
import PDFDocument from 'pdfkit'
import mongoose from 'mongoose'
import Application, { applicationStatuses } from '../models/Application.js'
import AuditLog from '../models/AuditLog.js'
import District from '../models/District.js'
import Document from '../models/Document.js'
import Itda from '../models/Itda.js'
import Notification from '../models/Notification.js'
import Scheme from '../models/Scheme.js'
import State from '../models/State.js'
import StudentProfile from '../models/StudentProfile.js'
import User from '../models/User.js'
import { transitionApplication } from '../services/applicationWorkflow.js'
import { maskMobile } from '../utils/auth.js'

const router = Router()
const studentRoles = ['student', 'youth']
const maxPageSize = 100

router.use((request, response, next) => {
  if (
    ['POST', 'PATCH', 'PUT'].includes(request.method) &&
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

function pagination(query) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1)
  const limit = Math.min(maxPageSize, Math.max(1, Number.parseInt(query.limit, 10) || 20))
  return { page, limit, skip: (page - 1) * limit }
}

function requiredText(value, label, max) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    throw httpError(400, `${label} is required and must be at most ${max} characters.`)
  }
  return value.trim()
}

function optionalText(value, label, max) {
  if (value === undefined) return ''
  if (typeof value !== 'string' || value.trim().length > max) {
    throw httpError(400, `${label} must be a string of at most ${max} characters.`)
  }
  return value.trim()
}

export function validateDecisionRemark(decision, value) {
  const remark = optionalText(value, 'Remark', 3000)
  if (decision === 'reject' && !remark) {
    throw httpError(400, 'A remark is required when rejecting an application.')
  }
  return remark
}

function safeDate(value, label, endOfDay = false) {
  if (typeof value !== 'string' || !value.trim()) {
    throw httpError(400, `The ${label} date is invalid.`)
  }
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (dateOnly) {
    const [, year, month, day] = dateOnly
    const candidate = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)))
    if (
      candidate.getUTCFullYear() !== Number(year) ||
      candidate.getUTCMonth() !== Number(month) - 1 ||
      candidate.getUTCDate() !== Number(day)
    ) {
      throw httpError(400, `The ${label} date is invalid.`)
    }
    if (endOfDay) candidate.setUTCHours(23, 59, 59, 999)
    return candidate
  }
  const input = value
  const date = new Date(input)
  if (Number.isNaN(date.getTime())) throw httpError(400, `The ${label} date is invalid.`)
  return date
}

async function stateContext(request) {
  if (!request.user?.assignedState || !mongoose.isValidObjectId(request.user.assignedState)) {
    throw httpError(403, 'This State Admin account has no assigned state.')
  }
  const state = await State.findById(request.user.assignedState).select('_id code name').lean()
  if (!state) throw httpError(403, 'The assigned state is unavailable.')
  const districts = await District.find({ stateId: state._id }).select('_id name code').lean()
  return { state, districts, districtIds: districts.map((district) => district._id) }
}

async function stateStudentFilter(context) {
  const itdas = await Itda.find({
    $or: [{ stateId: context.state._id }, { districtId: { $in: context.districtIds } }],
  })
    .select('_id code')
    .lean()
  const itdaIds = itdas.map((itda) => itda._id)
  const itdaCodes = itdas.map((itda) => itda.code)
  return {
    role: { $in: studentRoles },
    isActive: true,
    isVerified: true,
    $or: [
      { assignedState: context.state._id },
      ...(itdaIds.length ? [{ assignedItda: { $in: itdaIds } }] : []),
      ...(itdaCodes.length ? [{ itdaId: { $in: itdaCodes } }] : []),
    ],
  }
}

function applicationFilter(request, context) {
  const filter = { districtId: { $in: context.districtIds } }
  if (request.query.scheme) filter.schemeId = validId(request.query.scheme, 'scheme')
  if (request.query.district) {
    const districtId = validId(request.query.district, 'district')
    if (!context.districtIds.some((id) => String(id) === String(districtId))) {
      throw httpError(403, 'The selected district is outside your assigned state.')
    }
    filter.districtId = districtId
  }
  if (request.query.status) {
    if (!applicationStatuses.includes(request.query.status)) {
      throw httpError(400, 'The application status filter is invalid.')
    }
    filter.status = request.query.status
  }
  if (request.query.from || request.query.to) {
    filter.createdAt = {}
    if (request.query.from) filter.createdAt.$gte = safeDate(request.query.from, 'from')
    if (request.query.to) filter.createdAt.$lte = safeDate(request.query.to, 'to', true)
    if (
      filter.createdAt.$gte &&
      filter.createdAt.$lte &&
      filter.createdAt.$gte > filter.createdAt.$lte
    ) {
      throw httpError(400, 'The from date must be on or before the to date.')
    }
  }
  return filter
}

function publicActor(value) {
  if (!value) return null
  return {
    id: String(value._id || value),
    name: value.fullName || value.name || '',
    role: value.role || '',
  }
}

function publicApplicationSummary(application) {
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
          mobile: maskMobile(application.studentId.mobile),
          email: application.studentId.email || '',
        }
      : null,
    scheme: application.schemeId
      ? { id: String(application.schemeId._id), title: application.schemeId.title }
      : null,
    district: application.districtId
      ? { id: String(application.districtId._id), name: application.districtId.name }
      : null,
    itda: application.itdaId
      ? { id: String(application.itdaId._id), name: application.itdaId.name }
      : null,
  }
}

router.get('/overview', async (request, response) => {
  const context = await stateContext(request)
  const studentFilter = await stateStudentFilter(context)
  const districtFilter = { districtId: { $in: context.districtIds } }
  const [verifiedStudents, totalApplications, awaitingDecision, approved, rejected] =
    await Promise.all([
      User.countDocuments(studentFilter),
      Application.countDocuments(districtFilter),
      Application.countDocuments({ ...districtFilter, status: 'itda_verified' }),
      Application.countDocuments({ ...districtFilter, status: 'state_approved' }),
      Application.countDocuments({ ...districtFilter, status: 'state_rejected' }),
    ])
  return response.json({
    state: { id: String(context.state._id), name: context.state.name },
    verifiedStudents,
    totalApplications,
    awaitingDecision,
    approved,
    rejected,
    districts: context.districts.length,
  })
})

router.get('/schemes', async (request, response) => {
  const context = await stateContext(request)
  const schemeIds = await Application.distinct('schemeId', {
    districtId: { $in: context.districtIds },
  })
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

router.get('/applications', async (request, response) => {
  const context = await stateContext(request)
  const { page, limit, skip } = pagination(request.query)
  const filter = applicationFilter(request, context)
  const [applications, total] = await Promise.all([
    Application.find(filter)
      .populate('studentId', 'fullName name mobile email')
      .populate('schemeId', 'title')
      .populate('districtId', 'name')
      .populate('itdaId', 'name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Application.countDocuments(filter),
  ])
  return response.json({
    items: applications.map(publicApplicationSummary),
    pagination: { page, pageSize: limit, total, totalPages: Math.ceil(total / limit) },
  })
})

router.get('/applications/:id', async (request, response) => {
  const context = await stateContext(request)
  const application = await Application.findOne({
    _id: validId(request.params.id, 'application'),
    districtId: { $in: context.districtIds },
  })
    .populate(
      'studentId',
      'fullName name mobile email dateOfBirth age gender district mandal village',
    )
    .populate('schemeId')
    .populate('districtId', 'name code stateId')
    .populate('itdaId', 'name code district')
    .populate('statusHistory.by', 'fullName name role')
    .populate('remarks.by', 'fullName name role')
    .lean()
  if (!application) throw httpError(404, 'Application not found.')
  const documents = await Document.find({ applicationId: application._id })
    .populate('verifiedBy', 'fullName name role')
    .sort({ createdAt: 1 })
    .lean()
  const studentProfile = application.studentId
    ? await StudentProfile.findOne({ userId: application.studentId._id })
        .select(
          'dob gender category education district mandal village itdaId address photo profileCompletePercent',
        )
        .populate('district', 'name code')
        .populate('mandal', 'name code')
        .populate('village', 'name code')
        .populate('itdaId', 'name code')
        .lean()
    : null
  const itdaVerificationRemarks = [
    ...(application.statusHistory || [])
      .filter(
        (entry) =>
          entry.by?.role === 'itda_admin' ||
          ['under_itda_review', 'itda_verified', 'itda_rejected'].includes(entry.status),
      )
      .map((entry) => ({
        status: entry.status,
        remark: entry.remark || '',
        at: entry.at,
        by: publicActor(entry.by),
      })),
    ...documents
      .filter((document) => document.verifiedBy?.role === 'itda_admin' && document.remark)
      .map((document) => ({
        status: `document_${document.verifiedStatus}`,
        remark: document.remark,
        at: document.updatedAt,
        by: publicActor(document.verifiedBy),
        documentType: document.type,
      })),
  ]
  return response.json({
    application: {
      ...application,
      studentId: application.studentId
        ? {
            ...application.studentId,
            mobile: maskMobile(application.studentId.mobile),
          }
        : null,
      studentProfile,
      documents,
      itdaVerificationRemarks,
    },
  })
})

router.patch('/applications/:id/decision', async (request, response) => {
  const context = await stateContext(request)
  const decision = request.body.decision
  if (!['approve', 'reject'].includes(decision)) {
    throw httpError(400, 'Decision must be approve or reject.')
  }
  const remark = validateDecisionRemark(decision, request.body.remark)
  const id = validId(request.params.id, 'application')
  const current = await Application.findOne({
    _id: id,
    districtId: { $in: context.districtIds },
  }).select('applicationNo studentId districtId schemeId status')
  if (!current) throw httpError(404, 'Application not found.')
  if (current.status !== 'itda_verified') {
    throw httpError(409, 'Only applications verified by the ITDA can receive a State decision.')
  }
  const nextStatus = decision === 'approve' ? 'state_approved' : 'state_rejected'
  const { application } = await transitionApplication({
    application: current,
    toStatus: nextStatus,
    actor: request.user,
    request,
    remark,
    action: `state.application.${decision}`,
    filter: { districtId: { $in: context.districtIds } },
  })
  return response.json({
    application: {
      id: String(application._id),
      applicationNo: application.applicationNo,
      status: application.status,
      remark,
    },
  })
})

async function districtReport(request) {
  const context = await stateContext(request)
  const statusCounts = await Application.aggregate([
    { $match: { districtId: { $in: context.districtIds } } },
    { $group: { _id: { districtId: '$districtId', status: '$status' }, count: { $sum: 1 } } },
  ])
  const countsByDistrict = new Map()
  for (const row of statusCounts) {
    const districtId = String(row._id.districtId)
    const districtCounts = countsByDistrict.get(districtId) || {}
    districtCounts[row._id.status] = row.count
    countsByDistrict.set(districtId, districtCounts)
  }
  const districts = context.districts.map((district) => {
    const byStatus = Object.fromEntries(
      applicationStatuses.map((status) => [
        status,
        countsByDistrict.get(String(district._id))?.[status] || 0,
      ]),
    )
    return {
      districtId: String(district._id),
      districtName: district.name,
      byStatus,
      total: Object.values(byStatus).reduce((sum, count) => sum + count, 0),
    }
  })
  const totals = Object.fromEntries(
    applicationStatuses.map((status) => [
      status,
      districts.reduce((sum, district) => sum + district.byStatus[status], 0),
    ]),
  )
  return { state: context.state, statuses: applicationStatuses, districts, totals }
}

router.get('/reports/district-wise', async (request, response) => {
  return response.json(await districtReport(request))
})

async function itdaReport(request) {
  const context = await stateContext(request)
  const itdas = await Itda.find({
    $or: [{ stateId: context.state._id }, { districtId: { $in: context.districtIds } }],
  })
    .select('_id name code districtId')
    .sort({ name: 1 })
    .lean()
  const statusCounts = await Application.aggregate([
    { $match: { districtId: { $in: context.districtIds } } },
    { $group: { _id: { itdaId: '$itdaId', status: '$status' }, count: { $sum: 1 } } },
  ])
  const countsByItda = new Map()
  for (const row of statusCounts) {
    const itdaId = String(row._id.itdaId)
    const counts = countsByItda.get(itdaId) || {}
    counts[row._id.status] = row.count
    countsByItda.set(itdaId, counts)
  }
  const items = itdas.map((itda) => {
    const byStatus = Object.fromEntries(
      applicationStatuses.map((status) => [
        status,
        countsByItda.get(String(itda._id))?.[status] || 0,
      ]),
    )
    return {
      itdaId: String(itda._id),
      itdaName: itda.name,
      itdaCode: itda.code,
      byStatus,
      total: Object.values(byStatus).reduce((sum, count) => sum + count, 0),
    }
  })
  const totals = Object.fromEntries(
    applicationStatuses.map((status) => [
      status,
      items.reduce((sum, itda) => sum + itda.byStatus[status], 0),
    ]),
  )
  return { state: context.state, statuses: applicationStatuses, itdas: items, totals }
}

router.get('/reports/itda-wise', async (request, response) => {
  return response.json(await itdaReport(request))
})

function csvCell(value) {
  let text = value === undefined || value === null ? '' : String(value)
  if (/^[=+\-@]/.test(text)) text = `'${text}`
  return `"${text.replace(/"/g, '""')}"`
}

router.get('/reports/district-wise.csv', async (request, response) => {
  const report = await districtReport(request)
  const headers = ['district', ...report.statuses, 'total']
  const rows = report.districts.map((district) => [
    district.districtName,
    ...report.statuses.map((status) => district.byStatus[status]),
    district.total,
  ])
  rows.push([
    'TOTAL',
    ...report.statuses.map((status) => report.totals[status]),
    Object.values(report.totals).reduce((sum, count) => sum + count, 0),
  ])
  response.set('Content-Type', 'text/csv; charset=utf-8')
  response.set('Content-Disposition', 'attachment; filename="state-district-applications.csv"')
  return response.send([headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n'))
})

router.get('/reports/district-wise.pdf', async (request, response) => {
  const report = await districtReport(request)
  response.set('Content-Type', 'application/pdf')
  response.set('Content-Disposition', 'attachment; filename="state-district-applications.pdf"')
  const pdf = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 36 })
  pdf.pipe(response)
  pdf.fontSize(18).text('State Admin · District-wise applications')
  pdf.moveDown(0.35)
  pdf
    .fontSize(10)
    .fillColor('#475569')
    .text(`${report.state.name} · Generated ${new Date().toLocaleDateString()}`)
  pdf.moveDown()
  const columnWidth = 82
  const nameWidth = 130
  const totalX = 36 + nameWidth + report.statuses.length * columnWidth
  const rowHeight = 24
  const drawHeader = () => {
    const headerY = pdf.y
    pdf.fontSize(7).fillColor('#166534')
    pdf.text('District', 36, headerY, { width: nameWidth })
    report.statuses.forEach((status, index) => {
      pdf.text(status.replaceAll('_', ' '), 36 + nameWidth + index * columnWidth, headerY, {
        width: columnWidth - 4,
      })
    })
    pdf.text('Total', totalX, headerY, { width: 44 })
    pdf.y = headerY + 18
    pdf.moveDown(0.7)
    pdf
      .strokeColor('#cbd5e1')
      .moveTo(36, pdf.y)
      .lineTo(36 + nameWidth + report.statuses.length * columnWidth + 44, pdf.y)
      .stroke()
    pdf.moveDown(0.35)
  }
  drawHeader()
  const rows = [
    ...report.districts,
    {
      districtName: 'TOTAL',
      byStatus: report.totals,
      total: Object.values(report.totals).reduce((sum, count) => sum + count, 0),
    },
  ]
  for (const district of rows) {
    if (pdf.y > 540) {
      pdf.addPage({ size: 'A4', layout: 'landscape', margin: 36 })
      drawHeader()
    }
    const y = pdf.y
    pdf.fontSize(8).fillColor('#0f172a').text(district.districtName, 36, y, { width: nameWidth })
    report.statuses.forEach((status, index) => {
      pdf.text(String(district.byStatus[status]), 36 + nameWidth + index * columnWidth, y, {
        width: columnWidth - 4,
      })
    })
    pdf.text(String(district.total), totalX, y, { width: 44 })
    pdf.y = y + rowHeight
  }
  pdf.end()
})

async function addStudentNotifications({ request, userIds, title, message, target }) {
  const uniqueIds = [...new Set(userIds.map(String))]
  let recipientCount = 0
  for (let offset = 0; offset < uniqueIds.length; offset += 500) {
    const ids = uniqueIds.slice(offset, offset + 500).map((id) => new mongoose.Types.ObjectId(id))
    const recipients = await User.find({
      _id: { $in: ids },
      role: { $in: studentRoles },
      isActive: true,
      isVerified: true,
    })
      .select('_id')
      .lean()
    if (!recipients.length) continue
    const now = new Date()
    const created = await Notification.insertMany(
      recipients.map(({ _id }) => ({
        userId: _id,
        recipientId: _id,
        title,
        message,
        type: 'state_announcement',
        target,
        createdBy: request.user._id,
        createdAt: now,
        updatedAt: now,
      })),
    )
    recipientCount += created.length
    const io = request.app.get('io')
    if (io) {
      for (const notification of created) {
        io.to(`user:${notification.recipientId}`).emit('notification:new', {
          id: String(notification._id),
          title: notification.title,
          message: notification.message,
          createdAt: notification.createdAt,
          isRead: false,
        })
      }
    }
  }
  return recipientCount
}

async function stateStudentIds(context) {
  const studentFilter = await stateStudentFilter(context)
  const [userIds, profileIds] = await Promise.all([
    User.distinct('_id', studentFilter),
    StudentProfile.distinct('userId', { district: { $in: context.districtIds } }),
  ])
  return [...userIds, ...profileIds]
}

router.post('/notifications', async (request, response) => {
  const context = await stateContext(request)
  const title = requiredText(request.body.title, 'Title', 160)
  const message = requiredText(request.body.message, 'Message', 5000)
  const scope = request.body.scope
  let userIds
  let target
  if (scope === 'all') {
    userIds = await stateStudentIds(context)
    target = { scope: 'state', stateId: String(context.state._id) }
  } else if (scope === 'district') {
    const districtId = validId(request.body.districtId, 'district')
    const district = context.districts.find((item) => String(item._id) === String(districtId))
    if (!district) throw httpError(403, 'The selected district is outside your assigned state.')
    const [profileIds, applicationIds, legacyIds] = await Promise.all([
      StudentProfile.distinct('userId', { district: districtId }),
      Application.distinct('studentId', { districtId }),
      User.distinct('_id', {
        district: district.name,
        role: { $in: studentRoles },
        isActive: true,
        isVerified: true,
      }),
    ])
    userIds = [...profileIds, ...applicationIds, ...legacyIds]
    target = { scope: 'district', districtId: String(districtId) }
  } else if (scope === 'scheme') {
    const schemeId = validId(request.body.schemeId, 'scheme')
    const schemeExists = await Scheme.exists({ _id: schemeId })
    if (!schemeExists) throw httpError(404, 'Scheme not found.')
    userIds = await Application.distinct('studentId', {
      schemeId,
      districtId: { $in: context.districtIds },
    })
    target = { scope: 'scheme_applicants', schemeId: String(schemeId) }
  } else {
    throw httpError(400, 'Notification scope must be all, district, or scheme.')
  }

  const recipientCount = await addStudentNotifications({
    request,
    userIds,
    title,
    message,
    target,
  })
  await AuditLog.create({
    actorId: request.user._id,
    role: request.user.role,
    action: 'state.notification.create',
    entity: 'Notification',
    entityId: target.schemeId || target.districtId || String(context.state._id),
    after: { scope, title, recipientCount, target },
    ip: request.ip || '',
    userAgent: request.get('user-agent') || '',
  })
  return response.status(201).json({ recipientCount, target })
})

export default router
