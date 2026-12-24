import mongoose from 'mongoose'
import Application, { applicationStatuses } from '../models/Application.js'
import District from '../models/District.js'
import Itda from '../models/Itda.js'
import Mandal from '../models/Mandal.js'
import Scheme from '../models/Scheme.js'
import StudentProfile from '../models/StudentProfile.js'

const cacheTtlMs = 60 * 1000
const maxCacheEntries = 100
const reportCache = new Map()

function httpError(status, message) {
  const error = new Error(message)
  error.status = status
  return error
}

function dateOnly(value, label) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw httpError(400, `${label} must be a date in YYYY-MM-DD format.`)
  }
  const date = new Date(`${value}T00:00:00.000Z`)
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw httpError(400, `${label} is not a valid date.`)
  }
  return date
}

export function parseReportDateRange(query, now = new Date()) {
  const to = query.to || now.toISOString().slice(0, 10)
  const toDate = dateOnly(to, 'End date')
  const defaultFromDate = new Date(toDate)
  defaultFromDate.setUTCFullYear(defaultFromDate.getUTCFullYear() - 1)
  const from = query.from || defaultFromDate.toISOString().slice(0, 10)
  const fromDate = dateOnly(from, 'Start date')
  const endDateExclusive = new Date(toDate)
  endDateExclusive.setUTCDate(endDateExclusive.getUTCDate() + 1)

  if (fromDate > toDate) throw httpError(400, 'Start date must be on or before end date.')
  if (endDateExclusive.getTime() - fromDate.getTime() > 3660 * 24 * 60 * 60 * 1000) {
    throw httpError(400, 'Report date ranges cannot exceed ten years.')
  }

  return { from, to, startDate: fromDate, endDateExclusive }
}

export function collapseStatusGroups(rows, statuses = applicationStatuses) {
  const groups = new Map()
  for (const row of rows) {
    const id = row.id === null || row.id === undefined ? null : String(row.id)
    const key = id || '__unassigned__'
    const group = groups.get(key) || {
      id,
      name: row.name || 'Unassigned',
      total: 0,
      byStatus: Object.fromEntries(statuses.map((status) => [status, 0])),
    }
    if (Object.hasOwn(group.byStatus, row.status)) {
      group.byStatus[row.status] += row.count
      group.total += row.count
    }
    groups.set(key, group)
  }
  return [...groups.values()].sort((first, second) => first.name.localeCompare(second.name))
}

async function applicationScope(user) {
  if (user.role === 'super_admin') {
    return { match: {}, key: { role: user.role } }
  }

  if (user.role === 'state_admin') {
    const stateId = user.assignedState?._id || user.assignedState
    if (!mongoose.isValidObjectId(stateId)) {
      throw httpError(403, 'A State Admin must have an assigned state to view reports.')
    }
    const districts = await District.distinct('_id', { stateId })
    return {
      match: { districtId: { $in: districts } },
      key: {
        role: user.role,
        stateId: String(stateId),
        districtIds: districts.map(String).sort(),
      },
    }
  }

  if (user.role === 'itda_admin') {
    const assignedItda = user.assignedItda?._id || user.assignedItda
    const itda = mongoose.isValidObjectId(assignedItda)
      ? await Itda.findById(assignedItda).select('_id').lean()
      : user.itdaId
        ? await Itda.findOne({ code: user.itdaId }).select('_id').lean()
        : null
    if (!itda) throw httpError(403, 'An ITDA Admin must have an assigned ITDA to view reports.')
    return {
      match: { itdaId: itda._id },
      key: { role: user.role, itdaId: String(itda._id) },
    }
  }

  throw httpError(403, 'You do not have permission to view reports.')
}

function dimensionPipeline(match, { field, model, nameField }) {
  const pipeline = [{ $match: match }]
  let dimensionExpression = `$${field}`
  if (field === 'mandal') {
    pipeline.push(
      {
        $lookup: {
          from: StudentProfile.collection.name,
          localField: 'studentId',
          foreignField: 'userId',
          as: '_profile',
        },
      },
      { $unwind: { path: '$_profile', preserveNullAndEmptyArrays: true } },
    )
    dimensionExpression = {
      $ifNull: ['$_profile.profileData.mandal', '$_profile.mandal'],
    }
  }

  pipeline.push({
    $group: {
      _id: { dimension: dimensionExpression, status: '$status' },
      count: { $sum: 1 },
    },
  })

  if (model) {
    pipeline.push({
      $lookup: {
        from: model.collection.name,
        localField: '_id.dimension',
        foreignField: '_id',
        as: '_dimension',
      },
    })
  } else {
    pipeline.push({
      $lookup: {
        from: Mandal.collection.name,
        localField: '_id.dimension',
        foreignField: '_id',
        as: '_dimension',
      },
    })
  }

  pipeline.push({
    $project: {
      _id: 0,
      id: {
        $cond: [{ $eq: ['$_id.dimension', null] }, null, { $toString: '$_id.dimension' }],
      },
      name: {
        $ifNull: [{ $arrayElemAt: [`$_dimension.${nameField || 'name'}`, 0] }, 'Unassigned'],
      },
      status: '$_id.status',
      count: 1,
    },
  })
  return pipeline
}

function monthKey(date) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`
}

function completeMonthlyTrend(rows, startDate, endDateExclusive) {
  const counts = new Map(rows.map((row) => [row.month, row.count]))
  const lastDate = new Date(endDateExclusive.getTime() - 1)
  const cursor = new Date(Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), 1))
  const trend = []
  while (cursor <= lastDate) {
    const month = monthKey(cursor)
    trend.push({ month, total: counts.get(month) || 0 })
    cursor.setUTCMonth(cursor.getUTCMonth() + 1)
  }
  return trend
}

async function loadReport(match, range) {
  const trendPipeline = [
    { $match: match },
    {
      $group: {
        _id: {
          $dateToString: { format: '%Y-%m', date: '$createdAt', timezone: 'UTC' },
        },
        count: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
    { $project: { _id: 0, month: '$_id', count: 1 } },
  ]
  const aggregate = (pipeline) => Application.aggregate(pipeline).allowDiskUse(true).exec()
  const [districtRows, mandalRows, itdaRows, schemeRows, monthlyRows] = await Promise.all([
    aggregate(dimensionPipeline(match, { field: 'districtId', model: District })),
    aggregate(dimensionPipeline(match, { field: 'mandal' })),
    aggregate(dimensionPipeline(match, { field: 'itdaId', model: Itda })),
    aggregate(dimensionPipeline(match, { field: 'schemeId', model: Scheme, nameField: 'title' })),
    aggregate(trendPipeline),
  ])
  const district = collapseStatusGroups(districtRows)
  const mandal = collapseStatusGroups(mandalRows)
  const itda = collapseStatusGroups(itdaRows)
  const scheme = collapseStatusGroups(schemeRows)
  const totalsByStatus = Object.fromEntries(
    applicationStatuses.map((status) => [
      status,
      district.reduce((total, item) => total + item.byStatus[status], 0),
    ]),
  )

  return {
    range: { from: range.from, to: range.to },
    statuses: applicationStatuses,
    totalApplications: Object.values(totalsByStatus).reduce((total, count) => total + count, 0),
    totalsByStatus,
    district,
    mandal,
    itda,
    scheme,
    monthlyTrend: completeMonthlyTrend(monthlyRows, range.startDate, range.endDateExclusive),
  }
}

function cachedReport(key, loader) {
  const now = Date.now()
  const existing = reportCache.get(key)
  if (existing && existing.expiresAt > now) return existing.promise
  if (existing) reportCache.delete(key)

  while (reportCache.size >= maxCacheEntries) {
    reportCache.delete(reportCache.keys().next().value)
  }

  const entry = { expiresAt: now + cacheTtlMs }
  entry.promise = loader().then(
    (value) => {
      entry.expiresAt = Date.now() + cacheTtlMs
      entry.value = value
      return value
    },
    (error) => {
      reportCache.delete(key)
      throw error
    },
  )
  reportCache.set(key, entry)
  return entry.promise
}

export async function getApplicationReports(user, query = {}, now = new Date()) {
  const range = parseReportDateRange(query, now)
  const scope = await applicationScope(user)
  const match = {
    $and: [scope.match, { createdAt: { $gte: range.startDate, $lt: range.endDateExclusive } }],
  }
  const key = JSON.stringify({ scope: scope.key, from: range.from, to: range.to })
  return cachedReport(key, () => loadReport(match, range))
}

export function clearReportCache() {
  reportCache.clear()
}
