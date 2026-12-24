// Loads every ITDA in src/data/itdas.js, with all of its mandals and villages,
// into MongoDB, linked to the Andhra Pradesh state and the right districts.
//
//   npm run seed:itdas -w server
//
// It only adds or updates records (matched by ITDA code, mandal name within
// its ITDA, and village LGD/census code), so it is safe to run more than once
// and leaves existing records, such as demo sample mandals, untouched.
import 'dotenv/config'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import mongoose from 'mongoose'
import { itdas } from '../../src/data/itdas.js'
import State from '../../src/models/State.js'
import District from '../../src/models/District.js'
import Itda from '../../src/models/Itda.js'
import Mandal from '../../src/models/Mandal.js'
import Village from '../../src/models/Village.js'

const STATE_NAME = 'Andhra Pradesh'

// Short codes for districts; matches the NEL/ASR codes the demo seed uses.
const districtCodes = {
  'Alluri Sitharama Raju': 'ASR',
  'Sri Potti Sriramulu Nellore': 'NEL',
  'Parvathipuram Manyam': 'PMY',
  Srikakulam: 'SKL',
  Eluru: 'ELR',
  Nandyal: 'NDL',
  Palnadu: 'PLD',
  Prakasam: 'PKM',
  Tirupati: 'TPT',
  Polavaram: 'PLV',
}

function districtCode(name) {
  return (
    districtCodes[name] ||
    name
      .replace(/[^A-Za-z ]/g, '')
      .split(/\s+/)
      .map((word) => word[0])
      .join('')
      .toUpperCase()
      .slice(0, 24)
  )
}

async function upsertDistrict(name, stateId, cache) {
  if (cache.has(name)) return cache.get(name)
  const district = await District.findOneAndUpdate(
    { stateId, name },
    { $setOnInsert: { stateId, name, code: districtCode(name), isActive: true } },
    { returnDocument: 'after', upsert: true, runValidators: true },
  )
  cache.set(name, district)
  return district
}

export async function seedAllItdas() {
  const state = await State.findOneAndUpdate(
    { code: 'AP' },
    { $setOnInsert: { code: 'AP', name: STATE_NAME, isActive: true } },
    { returnDocument: 'after', upsert: true, runValidators: true },
  )
  const districtCache = new Map()
  const summary = []

  for (const source of itdas) {
    const itdaDistrict = await upsertDistrict(source.district, state._id, districtCache)
    const hq = source.hq || source.hqTown || source.name
    const itda = await Itda.findOneAndUpdate(
      { code: source.id },
      {
        $set: {
          name: source.name,
          hq,
          hqTown: source.hqTown || hq,
          headquarters: hq,
          district: source.district,
          districtCode: itdaDistrict.code,
          districtId: itdaDistrict._id,
          state: STATE_NAME,
          stateId: state._id,
          isActive: source.isActive !== false,
          ...(source.dataYear ? { dataYear: source.dataYear } : {}),
        },
      },
      { returnDocument: 'after', upsert: true, runValidators: true },
    )

    let villageCount = 0
    for (const sourceMandal of source.mandals) {
      const mandalDistrict = sourceMandal.district
        ? await upsertDistrict(sourceMandal.district, state._id, districtCache)
        : itdaDistrict
      const villages = sourceMandal.villages || []
      const mandal = await Mandal.findOneAndUpdate(
        { itdaId: itda._id, name: sourceMandal.name },
        {
          $set: {
            itdaId: itda._id,
            name: sourceMandal.name,
            code: `${source.id}-${sourceMandal.lgdCode || sourceMandal.id}`,
            ...(sourceMandal.lgdCode ? { lgdCode: sourceMandal.lgdCode } : {}),
            stateId: state._id,
            districtId: mandalDistrict._id,
            villageCount: villages.length,
          },
        },
        { returnDocument: 'after', upsert: true, runValidators: true },
      )

      if (villages.length) {
        await Village.bulkWrite(
          villages.map((village) => {
            const lgdCode = String(village.lgdCode || village.censusCode || village.id)
            return {
              updateOne: {
                filter: { lgdCode },
                update: {
                  $set: {
                    lgdCode,
                    code: lgdCode,
                    name: village.name,
                    itdaId: itda._id,
                    mandalId: mandal._id,
                    stateId: state._id,
                    districtId: mandalDistrict._id,
                  },
                },
                upsert: true,
              },
            }
          }),
          { ordered: false },
        )
      }
      villageCount += villages.length
    }
    summary.push({ itda: source.name, mandals: source.mandals.length, villages: villageCount })
  }
  return summary
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI
    if (!mongoUri) throw new Error('Set MONGO_URI in server/.env before running the ITDA seed.')
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10_000 })
    const summary = await seedAllItdas()
    console.table(summary)
    const totals = summary.reduce(
      (sum, row) => ({ mandals: sum.mandals + row.mandals, villages: sum.villages + row.villages }),
      { mandals: 0, villages: 0 },
    )
    console.info(
      `Loaded ${summary.length} ITDAs, ${totals.mandals} mandals and ${totals.villages} villages.`,
    )
  } catch (error) {
    console.error(`ITDA seed aborted: ${error.message}`)
    process.exitCode = 1
  } finally {
    if (mongoose.connection.readyState) await mongoose.disconnect()
  }
}
