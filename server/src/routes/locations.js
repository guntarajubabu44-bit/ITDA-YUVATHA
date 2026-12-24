import { Router } from 'express'
import mongoose from 'mongoose'
import Itda from '../models/Itda.js'
import Mandal from '../models/Mandal.js'
import Panchayat from '../models/Panchayat.js'
import GramPanchayat from '../models/GramPanchayat.js'
import Village from '../models/Village.js'
import { itdas } from '../data/itdas.js'
import { findLocationByIdOrCode, locationPublicRecord } from '../services/locations.js'

const router = Router()
const cacheHeaders = (_request, response, next) => {
  response.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300')
  next()
}

function staticItda(id) {
  return itdas.find((entry) => entry.id === id || entry.slug === id)
}

function staticMandal(id) {
  return itdas.some((entry) => entry.mandals.some((mandal) => mandal.id === id))
}

function staticMandalRecords(entry) {
  const directoryYear = entry.villageData?.year
  const hasStaticVillageDirectory = [2011, 2025].includes(directoryYear)
  return entry.mandals.map((mandal) => ({
    id: mandal.id,
    locationId: mandal.id,
    code: directoryYear === 2011 ? mandal.id : mandal.lgdCode || null,
    ...(hasStaticVillageDirectory
      ? {
          ...(directoryYear === 2011
            ? { censusCode: mandal.id }
            : { villageDirectoryCode: mandal.lgdCode || null }),
          villageCount: mandal.villages?.length || 0,
          villages: (mandal.villages || []).map((village) => ({
            id: village.id,
            ...(directoryYear === 2011
              ? { censusCode: village.censusCode || village.id }
              : { lgdCode: village.lgdCode || village.id, year: directoryYear }),
            ...(village.nameTe || village.localName
              ? { nameTe: village.nameTe || village.localName }
              : {}),
            name: village.name,
          })),
        }
      : {}),
    ...(mandal.gpCount !== undefined ? { gpCount: mandal.gpCount } : {}),
    ...(mandal.villageCount !== undefined ? { villageCount: mandal.villageCount } : {}),
    hasGramPanchayatHierarchy: Boolean(entry.supportsGramPanchayats),
    lgdCode: null,
    name: mandal.name,
    type: 'mandal',
    itdaId: entry.id,
    dataYear: entry.dataYear || entry.villageData?.year || null,
  }))
}

function itemsResponse(response, items) {
  return response.json({ items, isDemo: false })
}

router.get(['/locations/itdas', '/itdas'], cacheHeaders, async (_request, response) => {
  const locationsByCode = new Map()
  if (mongoose.connection.readyState === 1) {
    const records = await Itda.find({ code: { $in: itdas.map((entry) => entry.id) } })
      .select('_id code nameTe hqTown hq headquarters district dataYear isActive')
      .lean()
    for (const record of records) locationsByCode.set(record.code, record)
  }
  return itemsResponse(
    response,
    itdas
      .filter((entry) => entry.isActive !== false)
      .map((entry) => {
        const record = locationsByCode.get(entry.id)
        return {
          id: entry.id,
          slug: entry.slug,
          locationId: record ? String(record._id) : null,
          code: entry.id,
          name: entry.name,
          ...(record?.nameTe ? { nameTe: record.nameTe } : {}),
          district: record?.district || entry.district,
          hqTown:
            record?.hqTown || record?.hq || record?.headquarters || entry.hqTown || entry.hq || '',
          dataYear: entry.villageData?.year || entry.dataYear || record?.dataYear || null,
          hasGramPanchayatHierarchy: Boolean(entry.supportsGramPanchayats),
        }
      }),
  )
})

router.get(
  ['/itdas/:id/mandals', '/locations/itdas/:id/mandals'],
  cacheHeaders,
  async (request, response) => {
    const entry = staticItda(request.params.id)
    if ([2011, 2025].includes(entry?.villageData?.year)) {
      return itemsResponse(response, staticMandalRecords(entry))
    }
    let itda = null
    if (mongoose.connection.readyState === 1) {
      itda = await findLocationByIdOrCode(Itda, entry?.id || request.params.id, 'code')
    }
    if (!entry && !itda) return response.status(404).json({ message: 'ITDA not found.' })
    const metadata = entry || staticItda(itda.code)
    // The registration form requests mandals by the ITDA's database id. When that ITDA
    // has a published village directory, serve it instead of seeded placeholder mandals.
    if ([2011, 2025].includes(metadata?.villageData?.year)) {
      return itemsResponse(response, staticMandalRecords(metadata))
    }
    if (!itda) return itemsResponse(response, staticMandalRecords(metadata))
    const mandals = await Mandal.find({ itdaId: itda._id }).sort({ name: 1 }).lean()
    if (!mandals.length && metadata) return itemsResponse(response, staticMandalRecords(metadata))
    return itemsResponse(
      response,
      mandals.map((mandal) =>
        locationPublicRecord(mandal, 'mandal', {
          itdaId: String(itda._id),
          itdaCode: itda.code,
          hasGramPanchayatHierarchy: Boolean(metadata?.supportsGramPanchayats),
          gpCount: mandal.gpCount,
          villageCount: mandal.villageCount,
          dataYear: itda.dataYear || metadata?.dataYear || null,
        }),
      ),
    )
  },
)

router.get(
  ['/mandals/:id/panchayats', '/locations/mandals/:id/panchayats'],
  cacheHeaders,
  async (request, response) => {
    if (mongoose.connection.readyState !== 1) {
      if (staticMandal(request.params.id)) return itemsResponse(response, [])
      return response.status(404).json({ message: 'Mandal not found.' })
    }
    const mandal = await findLocationByIdOrCode(Mandal, request.params.id)
    if (!mandal) {
      if (staticMandal(request.params.id)) return itemsResponse(response, [])
      return response.status(404).json({ message: 'Mandal not found.' })
    }
    const [gramPanchayats, panchayats] = await Promise.all([
      GramPanchayat.find({ mandalId: mandal._id }).sort({ name: 1 }).lean(),
      Panchayat.find({ mandalId: mandal._id }).sort({ name: 1 }).lean(),
    ])
    return itemsResponse(response, [
      ...gramPanchayats.map((panchayat) => ({
        ...locationPublicRecord(panchayat, 'gram_panchayat', {
          itdaId: String(panchayat.itdaId),
          mandalId: String(mandal._id),
        }),
        hasGramPanchayatHierarchy: true,
      })),
      ...panchayats.map((panchayat) =>
        locationPublicRecord(panchayat, 'panchayat', {
          itdaId: String(panchayat.itdaId),
          mandalId: String(mandal._id),
        }),
      ),
    ])
  },
)

router.get(
  ['/panchayats/:id/villages', '/locations/panchayats/:id/villages'],
  cacheHeaders,
  async (request, response) => {
    if (mongoose.connection.readyState !== 1)
      return response.status(404).json({ message: 'Panchayat not found.' })
    const gramPanchayat = await findLocationByIdOrCode(GramPanchayat, request.params.id, 'code')
    if (gramPanchayat) {
      const villages = await Village.find({ gramPanchayatId: gramPanchayat._id })
        .sort({ name: 1 })
        .lean()
      return itemsResponse(
        response,
        villages.map((village) =>
          locationPublicRecord(village, 'village', {
            itdaId: String(village.itdaId),
            mandalId: String(village.mandalId),
            gramPanchayatId: String(gramPanchayat._id),
          }),
        ),
      )
    }
    const panchayat = await findLocationByIdOrCode(Panchayat, request.params.id)
    if (!panchayat) return response.status(404).json({ message: 'Panchayat not found.' })
    const villages = await Village.find({ panchayatId: panchayat._id }).sort({ name: 1 }).lean()
    return itemsResponse(
      response,
      villages.map((village) =>
        locationPublicRecord(village, 'village', {
          itdaId: String(village.itdaId),
          mandalId: String(village.mandalId),
          panchayatId: String(panchayat._id),
        }),
      ),
    )
  },
)

router.get('/locations/search', cacheHeaders, async (request, response) => {
  const query = typeof request.query.q === 'string' ? request.query.q.trim().slice(0, 80) : ''
  if (!query) return itemsResponse(response, [])
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const pattern = new RegExp(escaped, 'i')
  const staticItems = []
  for (const itda of itdas) {
    if (pattern.test(itda.name))
      staticItems.push({ id: itda.id, type: 'itda', name: itda.name, itdaId: itda.id })
    for (const mandal of itda.mandals) {
      if (pattern.test(mandal.name)) {
        staticItems.push({
          id: mandal.id,
          type: 'mandal',
          name: mandal.name,
          itdaId: itda.id,
          ...(itda.villageData?.year === 2011 ? { censusCode: mandal.id, year: 2011 } : {}),
        })
      }
      for (const village of mandal.villages || []) {
        if (pattern.test(village.name)) {
          staticItems.push({
            id: village.id,
            type: 'village',
            name: village.name,
            itdaId: itda.id,
            mandalId: mandal.id,
            ...(village.censusCode
              ? { censusCode: village.censusCode, year: 2011 }
              : village.lgdCode
                ? { lgdCode: village.lgdCode, year: 2025 }
                : {}),
          })
        }
      }
    }
  }
  let itdaRows = []
  let mandalRows = []
  let panchayatRows = []
  let villageRows = []
  let gramPanchayatRows = []
  if (mongoose.connection.readyState === 1) {
    ;[itdaRows, mandalRows, panchayatRows, gramPanchayatRows, villageRows] = await Promise.all([
      Itda.find({ $or: [{ name: pattern }, { code: pattern }, { district: pattern }] })
        .sort({ name: 1 })
        .limit(20)
        .lean(),
      Mandal.find({
        $or: [{ name: pattern }, { nameTe: pattern }, { lgdCode: pattern }, { code: pattern }],
      })
        .sort({ name: 1 })
        .limit(20)
        .lean(),
      Panchayat.find({ $or: [{ name: pattern }, { nameTe: pattern }, { lgdCode: pattern }] })
        .sort({ name: 1 })
        .limit(20)
        .lean(),
      GramPanchayat.find({ $or: [{ name: pattern }, { nameTe: pattern }, { code: pattern }] })
        .sort({ name: 1 })
        .limit(20)
        .lean(),
      Village.find({
        $or: [{ name: pattern }, { nameTe: pattern }, { lgdCode: pattern }, { code: pattern }],
      })
        .sort({ name: 1 })
        .limit(20)
        .lean(),
    ])
  }
  const normalizedItems = [
    ...itdaRows.map((row) => ({ ...locationPublicRecord(row, 'itda'), itdaCode: row.code })),
    ...mandalRows.map((row) =>
      locationPublicRecord(row, 'mandal', {
        itdaId: String(row.itdaId),
      }),
    ),
    ...panchayatRows.map((row) =>
      locationPublicRecord(row, 'panchayat', {
        itdaId: String(row.itdaId),
        mandalId: String(row.mandalId),
      }),
    ),
    ...gramPanchayatRows.map((row) =>
      locationPublicRecord(row, 'gram_panchayat', {
        itdaId: String(row.itdaId),
        mandalId: String(row.mandalId),
      }),
    ),
    ...villageRows.map((row) =>
      locationPublicRecord(row, 'village', {
        itdaId: String(row.itdaId),
        mandalId: String(row.mandalId),
        panchayatId: String(row.panchayatId),
      }),
    ),
  ]
  return itemsResponse(response, [...staticItems, ...normalizedItems].slice(0, 50))
})

export default router
