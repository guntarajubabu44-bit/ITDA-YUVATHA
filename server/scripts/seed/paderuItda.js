import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import mongoose from 'mongoose'
import Itda from '../../src/models/Itda.js'
import Mandal from '../../src/models/Mandal.js'
import GramPanchayat from '../../src/models/GramPanchayat.js'
import Village from '../../src/models/Village.js'
import { parseCsv } from '../../src/services/locationImport.js'

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url))
const backendDirectory = path.resolve(scriptDirectory, '..', '..')
const csvPath = path.join(backendDirectory, 'data', 'paderu_itda_2025.csv')

export const expectedMandalCounts = {
  Ananthagiri: { gps: 24, villages: 320 },
  'Araku Valley': { gps: 14, villages: 172 },
  Chintapalle: { gps: 17, villages: 248 },
  Dumbriguda: { gps: 18, villages: 88 },
  'G. Madugula': { gps: 17, villages: 328 },
  'Gudem Kotha Veedhi': { gps: 16, villages: 173 },
  Hukumpeta: { gps: 33, villages: 169 },
  Koyyuru: { gps: 33, villages: 165 },
  'Munchingi Puttu': { gps: 23, villages: 329 },
  Paderu: { gps: 26, villages: 211 },
  'Peda Bayalu': { gps: 23, villages: 274 },
}

const normalizeName = (value) => String(value || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('en-IN')
const expectedByName = new Map(Object.entries(expectedMandalCounts).map(([name, counts]) => [normalizeName(name), { name, ...counts }]))

export async function loadPaderuCsv(filePath = csvPath) {
  let contents
  try {
    contents = await readFile(filePath, 'utf8')
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
    throw new Error(`Paderu seed CSV is missing: ${filePath}. Add the verified official LGD CSV; see Backend/data/README.md.`)
  }
  const rows = parseCsv(contents)
  const requiredHeaders = ['mandal', 'grampanchayat', 'village', 'villagecode']
  const headers = new Set(Object.keys(rows[0] || {}))
  const missingHeaders = requiredHeaders.filter((header) => !headers.has(header))
  if (missingHeaders.length) throw new Error(`Paderu CSV is missing required columns: ${missingHeaders.join(', ')}.`)
  return rows
}

export function getPaderuCountMismatches(rows) {
  const counts = new Map()
  const villageCodes = new Set()
  const errors = []
  for (const [index, row] of rows.entries()) {
    const mandalName = String(row.mandal || '').trim().replace(/\s+/g, ' ')
    const panchayatName = String(row.grampanchayat || '').trim().replace(/\s+/g, ' ')
    const villageName = String(row.village || '').trim()
    const villageCode = String(row.villagecode || '').trim()
    const expected = expectedByName.get(normalizeName(mandalName))
    if (!mandalName || !panchayatName || !villageName || !villageCode) {
      errors.push(`CSV row ${index + 2} must include mandal, gram_panchayat, village and village_code.`)
      continue
    }
    if (!expected) {
      errors.push(`CSV row ${index + 2} references an unexpected Paderu mandal: ${mandalName}.`)
      continue
    }
    if (villageCodes.has(villageCode)) errors.push(`Duplicate village_code: ${villageCode}.`)
    villageCodes.add(villageCode)
    if (!counts.has(expected.name)) counts.set(expected.name, { villages: 0, gps: new Set() })
    const current = counts.get(expected.name)
    current.villages += 1
    current.gps.add(normalizeName(panchayatName))
  }

  const mismatches = [...errors]
  for (const [mandalName, expected] of expectedByName) {
    const actual = counts.get(mandalName) || { villages: 0, gps: new Set() }
    if (actual.gps.size !== expected.gps || actual.villages !== expected.villages) {
      mismatches.push(`${expected.name}: ${actual.gps.size}/${expected.gps} gram panchayats; ${actual.villages}/${expected.villages} villages.`)
    }
  }
  return mismatches
}

export async function seedPaderuRows(rows) {
  const mismatches = getPaderuCountMismatches(rows)
  if (mismatches.length) {
    console.error('Paderu CSV count mismatch report:')
    for (const mismatch of mismatches) console.error(`- ${mismatch}`)
    throw new Error('Paderu CSV did not match the verified 2025 per-mandal counts; no locations were seeded.')
  }

  const itda = await Itda.findOneAndUpdate(
    { code: 'paderu' },
    {
      $set: {
        name: 'Paderu',
        hq: 'Paderu',
        hqTown: 'Paderu',
        district: 'Alluri Sitharama Raju',
        state: 'Andhra Pradesh',
        dataYear: 2025,
        isActive: true,
      },
    },
    { new: true, upsert: true, runValidators: true },
  )

  const mandalByName = new Map()
  for (const [name, expected] of Object.entries(expectedMandalCounts)) {
    const mandal = await Mandal.findOneAndUpdate(
      { itdaId: itda._id, name },
      { $set: { itdaId: itda._id, name, gpCount: expected.gps, villageCount: expected.villages } },
      { new: true, upsert: true, runValidators: true },
    )
    mandalByName.set(normalizeName(name), mandal)
  }

  const panchayatByParentAndName = new Map()
  for (const row of rows) {
    const mandal = mandalByName.get(normalizeName(row.mandal))
    const key = `${String(mandal._id)}:${normalizeName(row.grampanchayat)}`
    if (panchayatByParentAndName.has(key)) continue
    const gramPanchayat = await GramPanchayat.findOneAndUpdate(
      { itdaId: itda._id, mandalId: mandal._id, name: String(row.grampanchayat).trim().replace(/\s+/g, ' ') },
      { $set: { itdaId: itda._id, mandalId: mandal._id, name: String(row.grampanchayat).trim().replace(/\s+/g, ' ') } },
      { new: true, upsert: true, runValidators: true },
    )
    panchayatByParentAndName.set(key, gramPanchayat)
  }

  for (const row of rows) {
    const mandal = mandalByName.get(normalizeName(row.mandal))
    const key = `${String(mandal._id)}:${normalizeName(row.grampanchayat)}`
    const gramPanchayat = panchayatByParentAndName.get(key)
    const villageCode = String(row.villagecode).trim()
    const existing = await Village.findOne({ lgdCode: villageCode }).select('itdaId').lean()
    if (existing && String(existing.itdaId) !== String(itda._id)) {
      throw new Error(`Village code ${villageCode} already belongs to a different ITDA.`)
    }
    await Village.updateOne(
      { lgdCode: villageCode },
      {
        $set: {
          lgdCode: villageCode,
          code: villageCode,
          name: String(row.village).trim(),
          itdaId: itda._id,
          mandalId: mandal._id,
          gramPanchayatId: gramPanchayat._id,
        },
        $unset: { panchayatId: 1 },
      },
      { upsert: true, runValidators: true },
    )
  }

  const totals = {
    mandals: await Mandal.countDocuments({ itdaId: itda._id }),
    gramPanchayats: await GramPanchayat.countDocuments({ itdaId: itda._id }),
    villages: await Village.countDocuments({ itdaId: itda._id }),
  }
  console.info(`Paderu 2025 seed totals: ${totals.mandals} mandals, ${totals.gramPanchayats} gram panchayats, ${totals.villages} villages.`)
  return totals
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const rows = await loadPaderuCsv()
    const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI
    if (!mongoUri) throw new Error('Set MONGO_URI in the environment before running the Paderu seed.')
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10_000 })
    await seedPaderuRows(rows)
  } catch (error) {
    console.error(`Paderu seed aborted: ${error.message}`)
    process.exitCode = 1
  } finally {
    if (mongoose.connection.readyState) await mongoose.disconnect()
  }
}
