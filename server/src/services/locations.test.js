import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import Itda from '../models/Itda.js'
import Mandal from '../models/Mandal.js'
import Panchayat from '../models/Panchayat.js'
import GramPanchayat from '../models/GramPanchayat.js'
import Village from '../models/Village.js'
import { itdas } from '../data/itdas.js'
import {
  buildYouthTargetFilter,
  locationPublicRecord,
  normalizeYouthTarget,
  resolveLocationSelection,
} from './locations.js'

async function withLocationLookups(records, callback) {
  const models = [Itda, Mandal, Panchayat, GramPanchayat, Village]
  const originalFindOne = models.map((Model) => Model.findOne)
  try {
    for (const [index, Model] of models.entries()) {
      Model.findOne = async (filter) =>
        records[index].find((record) =>
          Object.entries(filter).every(([key, value]) => String(record[key]) === String(value)),
        ) || null
    }
    return await callback()
  } finally {
    models.forEach((Model, index) => {
      Model.findOne = originalFindOne[index]
    })
  }
}

describe('youth targeting', () => {
  it('combines normalized locations with age, qualification, and interests', () => {
    assert.deepEqual(
      buildYouthTargetFilter({
        itdaCode: 'nellore',
        mandalId: '507f1f77bcf86cd799439011',
        panchayatId: '507f1f77bcf86cd799439012',
        villageId: '507f1f77bcf86cd799439013',
        ageMin: 18,
        ageMax: 25,
        qualification: 'Intermediate',
        interests: ['training', 'health'],
      }),
      {
        role: { $in: ['student', 'youth'] },
        isVerified: true,
        isActive: true,
        itdaId: 'nellore',
        $and: [
          {
            $or: [
              {
                'location.mandalId': {
                  $in: [new mongoose.Types.ObjectId('507f1f77bcf86cd799439011')],
                },
              },
              { mandalId: { $in: ['507f1f77bcf86cd799439011'] } },
            ],
          },
          {
            $or: [
              {
                'location.villageId': {
                  $in: [new mongoose.Types.ObjectId('507f1f77bcf86cd799439013')],
                },
              },
              { villageId: { $in: ['507f1f77bcf86cd799439013'] } },
            ],
          },
        ],
        'location.panchayatId': { $in: [new mongoose.Types.ObjectId('507f1f77bcf86cd799439012')] },
        age: { $gte: 18, $lte: 25 },
        qualification: 'Intermediate',
        interests: { $in: ['training', 'health'] },
      },
    )
  })

  it('keeps an unfiltered target limited to registered active youth', () => {
    assert.deepEqual(buildYouthTargetFilter(), {
      role: { $in: ['student', 'youth'] },
      isVerified: true,
      isActive: true,
    })
  })

  it('combines multiple locations and eligibility filters', () => {
    assert.deepEqual(
      buildYouthTargetFilter({
        itdaCodes: ['nellore', 'paderu'],
        mandalIds: ['507f1f77bcf86cd799439011', '507f1f77bcf86cd799439012'],
        panchayatIds: ['507f1f77bcf86cd799439013'],
        villageIds: ['507f1f77bcf86cd799439014', '507f1f77bcf86cd799439015'],
        ageMin: 18,
        ageMax: 25,
        qualifications: ['degree', 'diploma'],
        interests: ['training', 'health'],
        gender: 'female',
      }),
      {
        role: { $in: ['student', 'youth'] },
        isVerified: true,
        isActive: true,
        itdaId: { $in: ['nellore', 'paderu'] },
        $and: [
          {
            $or: [
              {
                'location.mandalId': {
                  $in: [
                    new mongoose.Types.ObjectId('507f1f77bcf86cd799439011'),
                    new mongoose.Types.ObjectId('507f1f77bcf86cd799439012'),
                  ],
                },
              },
              { mandalId: { $in: ['507f1f77bcf86cd799439011', '507f1f77bcf86cd799439012'] } },
            ],
          },
          {
            $or: [
              {
                'location.villageId': {
                  $in: [
                    new mongoose.Types.ObjectId('507f1f77bcf86cd799439014'),
                    new mongoose.Types.ObjectId('507f1f77bcf86cd799439015'),
                  ],
                },
              },
              { villageId: { $in: ['507f1f77bcf86cd799439014', '507f1f77bcf86cd799439015'] } },
            ],
          },
        ],
        'location.panchayatId': { $in: [new mongoose.Types.ObjectId('507f1f77bcf86cd799439013')] },
        age: { $gte: 18, $lte: 25 },
        qualification: { $in: ['degree', 'diploma'] },
        interests: { $in: ['training', 'health'] },
        gender: 'female',
      },
    )
  })

  it('targets Gram Panchayats and villages on registered Paderu profiles', () => {
    const gramPanchayatId = '507f1f77bcf86cd799439016'
    const villageId = '507f1f77bcf86cd799439017'
    const filter = buildYouthTargetFilter({
      itdaCode: 'paderu',
      gramPanchayatIds: [gramPanchayatId],
      villageIds: [villageId],
      ageMin: 18,
      ageMax: 30,
    })

    assert.equal(filter.itdaId, 'paderu')
    assert.ok(
      filter.$and.some((clause) => clause.$or.some((entry) => entry['location.gramPanchayatId'])),
    )
    assert.ok(filter.$and.some((clause) => clause.$or.some((entry) => entry['location.villageId'])))
    assert.deepEqual(filter.age, { $gte: 18, $lte: 30 })
  })

  it('accepts a static Paderu mandal target while verified village data is pending', async () => {
    const paderu = itdas.find((itda) => itda.id === 'paderu')
    const mandal = paderu.mandals[0]
    const target = await normalizeYouthTarget(
      {
        itdaIds: ['paderu'],
        mandalIds: [mandal.id],
        ageMin: 18,
        ageMax: 30,
      },
      { role: 'state_admin' },
    )

    assert.equal(target.itdaCode, 'paderu')
    assert.equal(target.mandalId, mandal.id)
    assert.ok(
      buildYouthTargetFilter(target).$and.some((clause) =>
        clause.$or.some((entry) => entry.mandalId?.$in?.includes(mandal.id)),
      ),
    )
  })

  it('targets bundled 2025 Nellore villages without requiring database records', async () => {
    const nellore = itdas.find((itda) => itda.id === 'nellore')
    const firstMandal = nellore.mandals[0]
    const firstVillage = firstMandal.villages[0]
    const otherVillage = nellore.mandals[1].villages[0]
    const target = await normalizeYouthTarget(
      {
        itdaIds: ['nellore'],
        mandalIds: [firstMandal.id],
        villageIds: [firstVillage.id],
        ageMin: 18,
        ageMax: 30,
      },
      { role: 'state_admin' },
    )

    assert.equal(target.itdaCode, 'nellore')
    assert.equal(target.mandalId, firstMandal.id)
    assert.equal(target.villageId, firstVillage.id)
    assert.equal(target.villageIds[0], firstVillage.id)
    const filter = buildYouthTargetFilter(target)
    assert.deepEqual(filter.itdaId, { $in: ['nellore'] })
    assert.ok(filter.$and.some((clause) => clause.$or.some((entry) => entry.mandalId)))
    assert.ok(filter.$and.some((clause) => clause.$or.some((entry) => entry.villageId)))
    assert.deepEqual(filter.$and[0], {
      $or: [
        { mandalId: { $in: [firstMandal.id] } },
        { 'censusLocation.mandalCode': { $in: [firstMandal.id] } },
      ],
    })
    await assert.rejects(
      normalizeYouthTarget(
        {
          itdaIds: ['nellore'],
          mandalIds: [firstMandal.id],
          villageIds: [otherVillage.id],
        },
        { role: 'state_admin' },
      ),
      /does not belong to a selected mandal/,
    )
  })

  it('forces ITDA-admin notification scope to the assigned ITDA', async () => {
    const user = { role: 'itda_admin', itdaId: 'nellore' }
    const target = await normalizeYouthTarget({ ageMin: null }, user)

    assert.equal(target.itdaCode, 'nellore')
    await assert.rejects(normalizeYouthTarget({ itdaId: 'paderu' }, user), /assigned ITDA/)
  })

  it('serializes normalized directory records with string Mongo IDs and optional Telugu names', () => {
    assert.deepEqual(
      locationPublicRecord(
        {
          _id: { toString: () => 'mongo-id' },
          lgdCode: '123',
          name: 'Example',
          nameTe: 'తెలుగు',
          revenueDivision: 'Example Division',
        },
        'mandal',
      ),
      {
        id: 'mongo-id',
        locationId: 'mongo-id',
        lgdCode: '123',
        code: '123',
        name: 'Example',
        nameTe: 'తెలుగు',
        type: 'mandal',
        revenueDivision: 'Example Division',
      },
    )
  })

  it('resolves nested location identifiers and rejects mismatched parent selections', async () => {
    const records = [
      [{ _id: 'itda-1', code: 'nellore' }],
      [
        { _id: 'mandal-1', itdaId: 'itda-1', lgdCode: '101' },
        { _id: 'mandal-2', itdaId: 'itda-1', lgdCode: 'different-mandal' },
      ],
      [{ _id: 'panchayat-1', itdaId: 'itda-1', mandalId: 'mandal-1', lgdCode: '201' }],
      [],
      [
        {
          _id: 'village-1',
          itdaId: 'itda-1',
          mandalId: 'mandal-1',
          panchayatId: 'panchayat-1',
          lgdCode: '301',
        },
      ],
    ]
    await withLocationLookups(records, async () => {
      const selected = await resolveLocationSelection(
        {
          itdaId: 'nellore',
          mandalId: '101',
          panchayatId: '201',
          villageId: '301',
        },
        'nellore',
      )
      assert.deepEqual(selected.location, {
        itdaId: 'itda-1',
        mandalId: 'mandal-1',
        panchayatId: 'panchayat-1',
        villageId: 'village-1',
      })
      await assert.rejects(
        resolveLocationSelection(
          {
            itdaId: 'nellore',
            mandalId: 'different-mandal',
            panchayatId: '201',
          },
          'nellore',
        ),
        /selected panchayat does not belong/,
      )
    })
  })

  it('resolves Paderu village selections through a Gram Panchayat parent', async () => {
    const records = [
      [{ _id: 'itda-paderu', code: 'paderu' }],
      [{ _id: 'mandal-paderu', itdaId: 'itda-paderu', lgdCode: '101', name: 'Ananthagiri' }],
      [],
      [
        {
          _id: 'gp-1',
          itdaId: 'itda-paderu',
          mandalId: 'mandal-paderu',
          code: 'gp-1',
          name: 'Verified GP',
        },
      ],
      [
        {
          _id: 'village-1',
          itdaId: 'itda-paderu',
          mandalId: 'mandal-paderu',
          gramPanchayatId: 'gp-1',
          lgdCode: '12345',
        },
      ],
    ]
    await withLocationLookups(records, async () => {
      const selected = await resolveLocationSelection(
        {
          itdaId: 'paderu',
          mandalId: '101',
          gramPanchayatId: 'gp-1',
          villageId: '12345',
        },
        'paderu',
      )
      assert.deepEqual(selected.location, {
        itdaId: 'itda-paderu',
        mandalId: 'mandal-paderu',
        gramPanchayatId: 'gp-1',
        villageId: 'village-1',
      })
    })
  })
})
