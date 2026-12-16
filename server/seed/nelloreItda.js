import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import mongoose from 'mongoose'
import Itda from '../src/models/Itda.js'
import Mandal from '../src/models/Mandal.js'
import Panchayat from '../src/models/Panchayat.js'
import Village from '../src/models/Village.js'

const dataDirectory = path.join(path.dirname(fileURLToPath(import.meta.url)), 'data')
const expectedCounts = { mandals: 36, panchayats: 940, villages: 1177 }

export async function loadNelloreSeedData(directory = dataDirectory) {
  const files = {
    mandals: 'nellore_mandals.json',
    panchayats: 'nellore_panchayats.json',
    villages: 'nellore_villages.json',
  }
  const records = {}
  for (const [key, file] of Object.entries(files)) {
    let raw
    try {
      raw = await readFile(path.join(directory, file), 'utf8')
    } catch (error) {
      if (error.code === 'ENOENT') throw new Error(`Required Nellore seed file is missing: ${file}`)
      throw error
    }
    if (!raw.trim()) throw new Error(`Required Nellore seed file is empty: ${file}`)
    try {
      records[key] = JSON.parse(raw)
    } catch {
      throw new Error(`Nellore seed file is not valid JSON: ${file}`)
    }
    if (!Array.isArray(records[key]) || records[key].length === 0) {
      throw new Error(`Nellore seed file has no records: ${file}; add verified LGD data before seeding.`)
    }
  }
  validateNelloreSeedData(records)
  return records
}

export function validateNelloreSeedData({ mandals, panchayats, villages }) {
  const ensureRows = (rows, label, parentField) => {
    const codes = new Set()
    for (const row of rows) {
      if (!row || typeof row !== 'object' || !String(row.lgdCode || '').trim() || !String(row.name || '').trim()) {
        throw new Error(`${label} records must include verified lgdCode and name values.`)
      }
      const code = String(row.lgdCode).trim()
      if (codes.has(code)) throw new Error(`Duplicate ${label} LGD code: ${code}`)
      codes.add(code)
      if (parentField && !String(row[parentField] || row.parentLgdCode || '').trim()) {
        throw new Error(`${label} ${code} is missing ${parentField} parent link.`)
      }
    }
    return codes
  }
  const mandalCodes = ensureRows(mandals, 'Mandal')
  const panchayatCodes = ensureRows(panchayats, 'Panchayat', 'mandalLgdCode')
  ensureRows(villages, 'Village', 'panchayatLgdCode')
  for (const row of panchayats) {
    const parent = String(row.mandalLgdCode || row.parentLgdCode).trim()
    if (!mandalCodes.has(parent)) throw new Error(`Panchayat ${row.lgdCode} references unknown mandal LGD code ${parent}.`)
  }
  for (const row of villages) {
    const parent = String(row.panchayatLgdCode || row.parentLgdCode).trim()
    if (!panchayatCodes.has(parent)) throw new Error(`Village ${row.lgdCode} references unknown panchayat LGD code ${parent}.`)
  }
}

async function seed(records) {
  const districtCode = String(process.env.NELLORE_DISTRICT_LGD_CODE || '').trim() || null
  const itda = await Itda.findOneAndUpdate(
    { code: 'nellore' },
    {
      $set: {
        name: 'Nellore',
        hq: 'Nellore',
        headquarters: 'Nellore',
        district: 'Sri Potti Sriramulu Nellore',
        districtCode,
        state: 'Andhra Pradesh',
        isActive: true,
      },
      $setOnInsert: { lgdCode: null },
    },
    { new: true, upsert: true, runValidators: true },
  )

  for (const mandal of records.mandals) {
    await Mandal.updateOne(
      { lgdCode: String(mandal.lgdCode).trim() },
      {
        $set: {
          name: String(mandal.name).trim(),
          ...(mandal.nameTe ? { nameTe: String(mandal.nameTe).trim() } : {}),
          ...(mandal.revenueDivision ? { revenueDivision: String(mandal.revenueDivision).trim() } : {}),
          itdaId: itda._id,
        },
      },
      { upsert: true, runValidators: true },
    )
  }
  const mandals = await Mandal.find({ itdaId: itda._id }).lean()
  const mandalByCode = new Map(mandals.map((entry) => [entry.lgdCode, entry]))

  for (const panchayat of records.panchayats) {
    const parentCode = String(panchayat.mandalLgdCode || panchayat.parentLgdCode).trim()
    const mandal = mandalByCode.get(parentCode)
    if (!mandal) throw new Error(`Panchayat ${panchayat.lgdCode} parent mandal ${parentCode} is not in this ITDA.`)
    await Panchayat.updateOne(
      { lgdCode: String(panchayat.lgdCode).trim() },
      {
        $set: {
          name: String(panchayat.name).trim(),
          ...(panchayat.nameTe ? { nameTe: String(panchayat.nameTe).trim() } : {}),
          itdaId: itda._id,
          mandalId: mandal._id,
        },
      },
      { upsert: true, runValidators: true },
    )
  }
  const panchayats = await Panchayat.find({ itdaId: itda._id }).lean()
  const panchayatByCode = new Map(panchayats.map((entry) => [entry.lgdCode, entry]))

  for (const village of records.villages) {
    const parentCode = String(village.panchayatLgdCode || village.parentLgdCode).trim()
    const panchayat = panchayatByCode.get(parentCode)
    if (!panchayat) throw new Error(`Village ${village.lgdCode} parent panchayat ${parentCode} is not in this ITDA.`)
    await Village.updateOne(
      { lgdCode: String(village.lgdCode).trim() },
      {
        $set: {
          name: String(village.name).trim(),
          ...(village.nameTe ? { nameTe: String(village.nameTe).trim() } : {}),
          itdaId: itda._id,
          mandalId: panchayat.mandalId,
          panchayatId: panchayat._id,
        },
      },
      { upsert: true, runValidators: true },
    )
  }

  const totals = {
    mandals: await Mandal.countDocuments({ itdaId: itda._id }),
    panchayats: await Panchayat.countDocuments({ itdaId: itda._id }),
    villages: await Village.countDocuments({ itdaId: itda._id }),
  }
  for (const [key, expected] of Object.entries(expectedCounts)) {
    if (totals[key] !== expected) console.warn(`Warning: Nellore ${key} count is ${totals[key]}; expected ${expected}.`)
  }
  console.info(`Nellore seed totals: ${totals.mandals} mandals, ${totals.panchayats} panchayats, ${totals.villages} villages.`)
  return totals
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const records = await loadNelloreSeedData()
    const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI
    if (!mongoUri) throw new Error('Set MONGO_URI in the environment before running the Nellore seed.')
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10_000 })
    await seed(records)
  } catch (error) {
    console.error(`Nellore seed aborted: ${error.message}`)
    process.exitCode = 1
  } finally {
    if (mongoose.connection.readyState) await mongoose.disconnect()
  }
}
