import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import os from 'node:os'
import path from 'node:path'
import { describe, it } from 'node:test'
import {
  expectedMandalCounts,
  getPaderuCountMismatches,
  loadPaderuCsv,
} from './paderuItda.js'

describe('Paderu 2025 seed input', () => {
  it('matches the supplied overall GP and village totals', () => {
    const totals = Object.values(expectedMandalCounts).reduce((sum, mandal) => ({
      gps: sum.gps + mandal.gps,
      villages: sum.villages + mandal.villages,
    }), { gps: 0, villages: 0 })

    assert.equal(totals.gps, 244)
    assert.equal(totals.villages, 2477)
  })

  it('reports absent or mismatched directory records rather than guessing', () => {
    const mismatches = getPaderuCountMismatches([])

    assert.equal(mismatches.length, 11)
    assert.match(mismatches[0], /Ananthagiri: 0\/24 gram panchayats; 0\/320 villages/)
  })

  it('fails with a clear instruction when the official CSV is missing', async () => {
    const missingPath = path.join(os.tmpdir(), `missing-paderu-${randomUUID()}.csv`)

    await assert.rejects(loadPaderuCsv(missingPath), /Paderu seed CSV is missing:.*official LGD CSV/)
  })
})
