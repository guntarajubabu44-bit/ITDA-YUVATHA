import test from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import Application, { applicationStatuses } from '../models/Application.js'
import District from '../models/District.js'
import Itda from '../models/Itda.js'
import Scheme from '../models/Scheme.js'
import {
  clearReportCache,
  collapseStatusGroups,
  getApplicationReports,
  parseReportDateRange,
} from './reporting.js'

test('defaults the report range to the previous year through the current UTC day', () => {
  const range = parseReportDateRange({}, new Date('2026-12-14T13:00:00.000Z'))

  assert.equal(range.from, '2025-12-14')
  assert.equal(range.to, '2026-12-14')
  assert.equal(range.endDateExclusive.toISOString(), '2026-12-15T00:00:00.000Z')
})

test('includes the complete selected end date', () => {
  const range = parseReportDateRange({ from: '2026-01-03', to: '2026-01-05' })

  assert.equal(range.startDate.toISOString(), '2026-01-03T00:00:00.000Z')
  assert.equal(range.endDateExclusive.toISOString(), '2026-01-06T00:00:00.000Z')
})

test('rejects invalid and overlong date ranges', () => {
  assert.throws(
    () => parseReportDateRange({ from: '2026-02-01', to: '2026-01-01' }),
    (error) => error.status === 400,
  )
  assert.throws(
    () => parseReportDateRange({ from: '2026-02-30', to: '2026-03-01' }),
    (error) => error.status === 400,
  )
  assert.throws(
    () => parseReportDateRange({ from: '2010-01-01', to: '2026-01-01' }),
    (error) => error.status === 400,
  )
})

test('collapses aggregation rows into complete per-status breakdowns', () => {
  const groups = collapseStatusGroups([
    { id: 'district-1', name: 'District One', status: 'submitted', count: 3 },
    { id: 'district-1', name: 'District One', status: 'itda_verified', count: 2 },
  ])

  assert.equal(groups.length, 1)
  assert.equal(groups[0].total, 5)
  assert.equal(groups[0].byStatus.submitted, 3)
  assert.equal(groups[0].byStatus.itda_verified, 2)
  assert.equal(groups[0].byStatus.state_rejected, 0)
  assert.deepEqual(Object.keys(groups[0].byStatus), applicationStatuses)
})

test('caches the role-scoped aggregation result and groups schemes by title', async () => {
  const originalAggregate = Application.aggregate
  const pipelines = []
  Application.aggregate = (pipeline) => {
    pipelines.push(pipeline)
    return {
      allowDiskUse() {
        return this
      },
      async exec() {
        return []
      },
    }
  }
  clearReportCache()

  try {
    const user = { role: 'super_admin' }
    const query = { from: '2026-01-01', to: '2026-01-31' }
    const first = await getApplicationReports(user, query)
    const second = await getApplicationReports(user, query)

    assert.deepEqual(second, first)
    assert.equal(pipelines.length, 5)
    const schemePipeline = pipelines.find((pipeline) =>
      pipeline.some((stage) => stage.$lookup?.from === Scheme.collection.name),
    )
    assert.ok(schemePipeline)
    assert.equal(
      schemePipeline.at(-1).$project.name.$ifNull[0].$arrayElemAt[0],
      '$_dimension.title',
    )
  } finally {
    Application.aggregate = originalAggregate
    clearReportCache()
  }
})

test('limits State Admin aggregation pipelines to assigned-state districts', async () => {
  const originalAggregate = Application.aggregate
  const originalDistinct = District.distinct
  const districtId = new mongoose.Types.ObjectId('507f1f77bcf86cd799439012')
  const stateId = '507f1f77bcf86cd799439011'
  const pipelines = []
  Application.aggregate = (pipeline) => {
    pipelines.push(pipeline)
    return {
      allowDiskUse() {
        return this
      },
      async exec() {
        return []
      },
    }
  }
  District.distinct = async (field, filter) => {
    assert.equal(field, '_id')
    assert.equal(String(filter.stateId), stateId)
    return [districtId]
  }
  clearReportCache()

  try {
    await getApplicationReports(
      { role: 'state_admin', assignedState: stateId },
      { from: '2026-01-01', to: '2026-01-31' },
    )
    assert.equal(pipelines.length, 5)
    for (const pipeline of pipelines) {
      assert.deepEqual(pipeline[0].$match.$and[0].districtId.$in, [districtId])
    }
  } finally {
    Application.aggregate = originalAggregate
    District.distinct = originalDistinct
    clearReportCache()
  }
})

test('limits ITDA Admin aggregation pipelines to the assigned ITDA', async () => {
  const originalAggregate = Application.aggregate
  const originalFindById = Itda.findById
  const itdaId = new mongoose.Types.ObjectId('507f1f77bcf86cd799439013')
  const pipelines = []
  Application.aggregate = (pipeline) => {
    pipelines.push(pipeline)
    return {
      allowDiskUse() {
        return this
      },
      async exec() {
        return []
      },
    }
  }
  Itda.findById = () => ({
    select() {
      return this
    },
    async lean() {
      return { _id: itdaId }
    },
  })
  clearReportCache()

  try {
    await getApplicationReports(
      { role: 'itda_admin', assignedItda: itdaId },
      { from: '2026-01-01', to: '2026-01-31' },
    )
    assert.equal(pipelines.length, 5)
    for (const pipeline of pipelines) {
      assert.equal(String(pipeline[0].$match.$and[0].itdaId), String(itdaId))
    }
  } finally {
    Application.aggregate = originalAggregate
    Itda.findById = originalFindById
    clearReportCache()
  }
})
