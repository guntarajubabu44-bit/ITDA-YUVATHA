import mongoose from 'mongoose'
import Itda from '../models/Itda.js'
import Mandal from '../models/Mandal.js'
import Panchayat from '../models/Panchayat.js'
import Village from '../models/Village.js'
import { itdas as staticItdas } from '../data/itdas.js'

const models = { mandal: Mandal, panchayat: Panchayat, village: Village }

function badCsv(message) {
  const error = new Error(message)
  error.status = 400
  return error
}

export function parseCsv(text) {
  if (typeof text !== 'string' || !text.trim()) throw badCsv('Upload a non-empty CSV file.')
  const rows = []
  let row = []
  let field = ''
  let quoted = false
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index]
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        field += '"'
        index += 1
      } else if (character === '"') {
        quoted = false
      } else {
        field += character
      }
    } else if (character === '"' && field.length === 0) {
      quoted = true
    } else if (character === ',') {
      row.push(field)
      field = ''
    } else if (character === '\n' || character === '\r') {
      row.push(field)
      field = ''
      if (row.some((cell) => cell.trim())) rows.push(row)
      row = []
      if (character === '\r' && text[index + 1] === '\n') index += 1
    } else {
      field += character
    }
  }
  if (quoted) throw badCsv('The CSV contains an unclosed quoted field.')
  row.push(field)
  if (row.some((cell) => cell.trim())) rows.push(row)
  if (rows.length < 2) throw badCsv('The CSV must include a header and at least one data row.')
  const headers = rows.shift().map((header, index) => {
    const clean = header
      .replace(/^\uFEFF/, '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
    if (!clean) throw badCsv(`CSV header ${index + 1} is empty.`)
    return clean
  })
  if (new Set(headers).size !== headers.length) throw badCsv('CSV headers must be unique.')
  return rows.map((cells, rowIndex) => {
    if (cells.length !== headers.length)
      throw badCsv(`CSV row ${rowIndex + 2} has the wrong number of columns.`)
    return Object.fromEntries(headers.map((header, index) => [header, cells[index].trim()]))
  })
}

export function parseMultipartLocationUpload(body, contentType) {
  if (!Buffer.isBuffer(body)) throw badCsv('Upload the location CSV as a multipart file.')
  const boundaryMatch = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType || '')
  const boundary = boundaryMatch?.[1] || boundaryMatch?.[2]?.trim()
  if (!boundary) throw badCsv('The multipart upload is missing its boundary.')
  const delimiter = Buffer.from(`--${boundary}`)
  const fields = {}
  let cursor = body.indexOf(delimiter)
  while (cursor !== -1) {
    cursor += delimiter.length
    if (body.subarray(cursor, cursor + 2).toString() === '--') break
    if (body.subarray(cursor, cursor + 2).toString() === '\r\n') cursor += 2
    const next = body.indexOf(delimiter, cursor)
    if (next === -1) throw badCsv('The multipart upload is incomplete.')
    let part = body.subarray(cursor, next)
    if (part.subarray(part.length - 2).toString() === '\r\n')
      part = part.subarray(0, part.length - 2)
    const separator = part.indexOf(Buffer.from('\r\n\r\n'))
    if (separator === -1) throw badCsv('The multipart upload contains an invalid part.')
    const headers = part.subarray(0, separator).toString('utf8')
    const disposition = /content-disposition:\s*form-data;([^]*)/i.exec(headers)?.[1] || ''
    const name = /\bname="([^"]+)"/i.exec(disposition)?.[1]
    if (name) fields[name] = part.subarray(separator + 4)
    cursor = next
  }
  const file = fields.file
  const type = fields.type?.toString('utf8').trim().toLowerCase()
  if (!file?.length || !type) throw badCsv('The multipart form must include file and type fields.')
  return { csv: file.toString('utf8').replace(/^\uFEFF/, ''), type }
}

function parentCode(row, type) {
  return type === 'panchayat'
    ? String(row.mandallgdcode || row.parentlgdcode || '').trim()
    : String(row.panchayatlgdcode || row.parentlgdcode || '').trim()
}

function lookupKey(itdaCode, lgdCode) {
  return `${itdaCode}:${lgdCode}`
}

export async function importLocationRows(
  rows,
  user,
  { type: defaultType, itdaCode: targetItdaCode } = {},
) {
  if (!Array.isArray(rows) || rows.length > 5000)
    throw badCsv('Import up to 5,000 location rows at a time.')
  const normalized = rows.map((row, index) => {
    const type = String(defaultType || row.type || '')
      .trim()
      .toLowerCase()
      .replace(/s$/, '')
    if (!models[type]) throw badCsv(`Row ${index + 2} must use type mandal, panchayat, or village.`)
    const lgdCode = String(row.lgdcode || '').trim()
    const name = String(row.name || '').trim()
    const nameTe = String(row.namete || '').trim()
    const revenueDivision = String(row.revenuedivision || '').trim()
    const suppliedItdaCode = String(targetItdaCode || row.itdacode || '').trim()
    if (!lgdCode || !name || name.length > 160 || nameTe.length > 160) {
      throw badCsv(`Row ${index + 2} requires a valid lgdCode and name.`)
    }
    if (user.role === 'itda_admin' && suppliedItdaCode && suppliedItdaCode !== user.itdaId) {
      throw badCsv('ITDA administrators may import only their assigned ITDA.')
    }
    const itdaCode = user.role === 'itda_admin' ? user.itdaId : suppliedItdaCode
    if (!itdaCode) throw badCsv(`Row ${index + 2} requires itdaCode for a state-admin import.`)
    return {
      type,
      lgdCode,
      name,
      nameTe,
      revenueDivision,
      itdaCode,
      parentLgdCode: parentCode(row, type),
    }
  })

  const unique = new Set()
  for (const row of normalized) {
    const key = `${row.type}:${row.lgdCode}`
    if (unique.has(key)) throw badCsv(`Duplicate ${row.type} LGD code in CSV: ${row.lgdCode}`)
    unique.add(key)
  }
  const itdaCodes = [...new Set(normalized.map((row) => row.itdaCode))]
  const itdas = await Itda.find({ code: { $in: itdaCodes } }).lean()
  const itdaByCode = new Map(itdas.map((itda) => [itda.code, itda]))
  for (const code of itdaCodes) {
    if (itdaByCode.has(code)) continue
    const metadata = staticItdas.find((entry) => entry.id === code)
    if (!metadata) throw badCsv(`Unknown ITDA code in CSV: ${code}`)
    const itda = await Itda.findOneAndUpdate(
      { code },
      {
        $setOnInsert: {
          name: metadata.name,
          hq: metadata.hq || metadata.headquarters || metadata.name,
          headquarters: metadata.name,
          district: metadata.district,
          districtCode: null,
          state: 'Andhra Pradesh',
          isActive: true,
          lgdCode: null,
        },
      },
      { new: true, upsert: true },
    ).lean()
    itdaByCode.set(code, itda)
  }

  const existing = {}
  for (const type of Object.keys(models)) {
    const codes = [
      ...new Set(normalized.filter((row) => row.type === type).map((row) => row.lgdCode)),
    ]
    existing[type] = codes.length ? await models[type].find({ lgdCode: { $in: codes } }).lean() : []
  }
  const existingByKey = {}
  for (const type of Object.keys(models)) {
    existingByKey[type] = new Map(existing[type].map((record) => [record.lgdCode, record]))
  }
  const counts = { created: 0, updated: 0 }
  const identities = new Map()
  for (const row of normalized) {
    const key = lookupKey(row.itdaCode, row.lgdCode)
    const previous = identities.get(`${row.type}:${key}`)
    if (previous) throw badCsv(`Duplicate ${row.type} LGD code in CSV: ${row.lgdCode}`)
    const stored = existingByKey[row.type].get(row.lgdCode)
    if (stored && String(stored.itdaId) !== String(itdaByCode.get(row.itdaCode)._id)) {
      throw badCsv(`${row.type} LGD code ${row.lgdCode} already belongs to a different ITDA.`)
    }
    if (stored) counts.updated += 1
    else counts.created += 1
    identities.set(`${row.type}:${key}`, stored?._id || new mongoose.Types.ObjectId())
  }

  const parentCodes = {
    panchayat: [
      ...new Set(
        normalized.filter((row) => row.type === 'panchayat').map((row) => row.parentLgdCode),
      ),
    ],
    village: [
      ...new Set(
        normalized.filter((row) => row.type === 'village').map((row) => row.parentLgdCode),
      ),
    ],
  }
  const existingParents = {
    mandal: parentCodes.panchayat.length
      ? await Mandal.find({ lgdCode: { $in: parentCodes.panchayat } }).lean()
      : [],
    panchayat: parentCodes.village.length
      ? await Panchayat.find({ lgdCode: { $in: parentCodes.village } }).lean()
      : [],
  }
  const parentMaps = {
    mandal: new Map(
      existingParents.mandal.map((record) => [
        lookupKey(String(record.itdaId), record.lgdCode),
        record,
      ]),
    ),
    panchayat: new Map(
      existingParents.panchayat.map((record) => [
        lookupKey(String(record.itdaId), record.lgdCode),
        record,
      ]),
    ),
  }
  for (const row of normalized.filter((entry) => entry.type === 'mandal')) {
    row.itdaId = itdaByCode.get(row.itdaCode)._id
  }
  for (const row of normalized.filter((entry) => entry.type === 'panchayat')) {
    if (!row.parentLgdCode) throw badCsv(`Panchayat ${row.lgdCode} requires mandalLgdCode.`)
    const importedParent = normalized.find(
      (candidate) =>
        candidate.type === 'mandal' &&
        candidate.lgdCode === row.parentLgdCode &&
        candidate.itdaCode === row.itdaCode,
    )
    const storedParent =
      parentMaps.mandal.get(
        lookupKey(String(row.itdaId || itdaByCode.get(row.itdaCode)._id), row.parentLgdCode),
      ) || existingByKey.mandal.get(row.parentLgdCode)
    if (
      !importedParent &&
      (!storedParent || String(storedParent.itdaId) !== String(itdaByCode.get(row.itdaCode)._id))
    ) {
      throw badCsv(`Panchayat ${row.lgdCode} has an invalid mandal parent ${row.parentLgdCode}.`)
    }
    row.itdaId = itdaByCode.get(row.itdaCode)._id
    row.mandalId = importedParent
      ? identities.get(`mandal:${lookupKey(importedParent.itdaCode, importedParent.lgdCode)}`)
      : storedParent._id
  }
  for (const row of normalized.filter((entry) => entry.type === 'village')) {
    if (!row.parentLgdCode) throw badCsv(`Village ${row.lgdCode} requires panchayatLgdCode.`)
    const importedParent = normalized.find(
      (candidate) =>
        candidate.type === 'panchayat' &&
        candidate.lgdCode === row.parentLgdCode &&
        candidate.itdaCode === row.itdaCode,
    )
    const storedParent =
      existingParents.panchayat.find(
        (record) =>
          record.lgdCode === row.parentLgdCode &&
          String(record.itdaId) === String(itdaByCode.get(row.itdaCode)._id),
      ) || existingByKey.panchayat.get(row.parentLgdCode)
    if (
      !importedParent &&
      (!storedParent || String(storedParent.itdaId) !== String(itdaByCode.get(row.itdaCode)._id))
    ) {
      throw badCsv(`Village ${row.lgdCode} has an invalid panchayat parent ${row.parentLgdCode}.`)
    }
    row.itdaId = itdaByCode.get(row.itdaCode)._id
    row.panchayatId = importedParent
      ? identities.get(`panchayat:${lookupKey(importedParent.itdaCode, importedParent.lgdCode)}`)
      : storedParent._id
    const parentMandal = importedParent
      ? importedParent.mandalId
      : await Mandal.findById(storedParent.mandalId).lean()
    if (!parentMandal || String(parentMandal.itdaId) !== String(itdaByCode.get(row.itdaCode)._id)) {
      throw badCsv(`Village ${row.lgdCode} parent panchayat has no valid mandal.`)
    }
    row.mandalId = importedParent ? parentMandal : parentMandal._id
  }

  const orderedTypes = ['mandal', 'panchayat', 'village']
  for (const type of orderedTypes) {
    for (const row of normalized.filter((entry) => entry.type === type)) {
      const set = { name: row.name, itdaId: row.itdaId }
      if (row.nameTe) set.nameTe = row.nameTe
      if (type === 'mandal' && row.revenueDivision) set.revenueDivision = row.revenueDivision
      if (row.mandalId) set.mandalId = row.mandalId
      if (row.panchayatId) set.panchayatId = row.panchayatId
      await models[type].updateOne(
        { lgdCode: row.lgdCode },
        {
          $set: set,
          $setOnInsert: { _id: identities.get(`${type}:${lookupKey(row.itdaCode, row.lgdCode)}`) },
        },
        { upsert: true, runValidators: true },
      )
    }
  }
  const type = String(defaultType || normalized[0]?.type || '').replace(/s$/, '')
  return { type: `${type}s`, total: normalized.length, ...counts }
}
