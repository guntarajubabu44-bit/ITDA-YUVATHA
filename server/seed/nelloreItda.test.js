import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { loadNelloreSeedData, validateNelloreSeedData } from './nelloreItda.js'

describe('Nellore seed data safety', () => {
  it('aborts on the intentionally empty placeholder data files', async () => {
    await assert.rejects(loadNelloreSeedData(), /no records.*verified LGD data/i)
  })

  it('rejects invalid LGD parent links instead of creating orphan records', () => {
    assert.throws(() => validateNelloreSeedData({
      mandals: [{ lgdCode: 'm1', name: 'Verified Mandal' }],
      panchayats: [{ lgdCode: 'p1', name: 'Verified Panchayat', mandalLgdCode: 'missing' }],
      villages: [{ lgdCode: 'v1', name: 'Verified Village', panchayatLgdCode: 'p1' }],
    }), /unknown mandal LGD code/)
  })
})
