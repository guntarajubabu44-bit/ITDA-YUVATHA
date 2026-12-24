import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'

process.env.JWT_ACCESS_SECRET = 'a'.repeat(32)
process.env.JWT_REFRESH_SECRET = 'b'.repeat(32)
process.env.OTP_PEPPER = 'c'.repeat(32)

const { default: app } = await import('./app.js')
const { issueAccessToken } = await import('./utils/auth.js')
const { default: User } = await import('./models/User.js')
const { default: StudentProfile } = await import('./models/StudentProfile.js')
const { default: State } = await import('./models/State.js')
const { default: District } = await import('./models/District.js')
const { default: Itda } = await import('./models/Itda.js')
const { default: Mandal } = await import('./models/Mandal.js')
let server
const nativeFetch = globalThis.fetch

globalThis.fetch = async (...args) => {
  const response = await nativeFetch(...args)
  const parseJson = response.json.bind(response)
  response.json = async () => {
    const body = await parseJson()
    return body?.success === true ? body.data : body
  }
  return response
}

before(async () => {
  server = await new Promise((resolve) => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener))
  })
})

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()))
  })
})

describe('ITDA registration data', () => {
  it('rejects student access tokens from every admin route', async () => {
    const token = issueAccessToken({ _id: '507f1f77bcf86cd799439011', role: 'student' }, 'student')
    const response = await nativeFetch(
      `http://127.0.0.1:${server.address().port}/api/admin/overview`,
      {
        headers: { authorization: `Bearer ${token}` },
      },
    )

    assert.equal(response.status, 403)

    const superResponse = await nativeFetch(
      `http://127.0.0.1:${server.address().port}/api/super/analytics`,
      {
        headers: { authorization: `Bearer ${token}` },
      },
    )
    assert.equal(superResponse.status, 403)

    const stateResponse = await nativeFetch(
      `http://127.0.0.1:${server.address().port}/api/state/applications`,
      {
        headers: { authorization: `Bearer ${token}` },
      },
    )
    assert.equal(stateResponse.status, 403)

    const itdaResponse = await nativeFetch(
      `http://127.0.0.1:${server.address().port}/api/itda/youth`,
      {
        headers: { authorization: `Bearer ${token}` },
      },
    )
    assert.equal(itdaResponse.status, 403)
  })

  it('requires an authenticated administrator for State Admin APIs', async () => {
    const response = await nativeFetch(
      `http://127.0.0.1:${server.address().port}/api/state/applications`,
    )

    assert.equal(response.status, 401)
  })

  it('requires an authenticated ITDA administrator for ITDA APIs', async () => {
    const response = await nativeFetch(`http://127.0.0.1:${server.address().port}/api/itda/youth`)

    assert.equal(response.status, 401)
  })

  it('rejects ITDA tokens and unscoped Super Admin requests from State APIs', async () => {
    const originalFindById = User.findById
    let accountRole
    User.findById = async (id) => ({
      _id: id,
      role: accountRole,
      isActive: true,
      isVerified: true,
      status: 'active',
      tokenVersion: 0,
    })
    try {
      for (const role of ['itda_admin', 'super_admin']) {
        accountRole = role
        const token = issueAccessToken({ _id: '507f1f77bcf86cd799439013', role }, 'admin')
        const response = await nativeFetch(
          `http://127.0.0.1:${server.address().port}/api/state/applications`,
          {
            headers: { authorization: `Bearer ${token}` },
          },
        )

        assert.equal(response.status, 403)

        const itdaResponse = await nativeFetch(
          `http://127.0.0.1:${server.address().port}/api/itda/youth`,
          {
            headers: { authorization: `Bearer ${token}` },
          },
        )
        assert.equal(itdaResponse.status, 403)
      }
    } finally {
      User.findById = originalFindById
    }
  })

  it('limits Super Admin State API access to monitoring and final-decision overrides', async () => {
    const originals = {
      user: User.findById,
      states: State.find,
      districts: District.find,
      itdas: Itda.find,
      mandals: Mandal.find,
    }
    const emptyQuery = {
      select() {
        return this
      },
      sort() {
        return this
      },
      lean: async () => [],
    }
    User.findById = async (id) => ({
      _id: id,
      role: 'super_admin',
      isActive: true,
      isVerified: true,
      status: 'active',
      tokenVersion: 0,
      totpEnabled: true,
    })
    State.find = () => emptyQuery
    District.find = () => emptyQuery
    Itda.find = () => emptyQuery
    Mandal.find = () => emptyQuery

    try {
      const token = issueAccessToken(
        { _id: '507f1f77bcf86cd799439013', role: 'super_admin' },
        'admin',
        { mfa: true },
      )
      const headers = { authorization: `Bearer ${token}` }
      const reviewResponse = await nativeFetch(
        `http://127.0.0.1:${server.address().port}/api/state/review-filters`,
        { headers },
      )
      assert.equal(reviewResponse.status, 200)

      const dashboardResponse = await nativeFetch(
        `http://127.0.0.1:${server.address().port}/api/state/overview`,
        { headers },
      )
      assert.equal(dashboardResponse.status, 403)

      const decisionResponse = await nativeFetch(
        `http://127.0.0.1:${server.address().port}/api/state/applications/507f1f77bcf86cd799439014/decision`,
        {
          method: 'PATCH',
          headers: { ...headers, 'content-type': 'application/json' },
          body: JSON.stringify({ decision: 'approve' }),
        },
      )
      assert.equal(decisionResponse.status, 403)
    } finally {
      User.findById = originals.user
      State.find = originals.states
      District.find = originals.districts
      Itda.find = originals.itdas
      Mandal.find = originals.mandals
    }
  })

  it('rejects administrator access tokens from student profile routes', async () => {
    const token = issueAccessToken({ _id: '507f1f77bcf86cd799439012', role: 'itda_admin' }, 'admin')
    const response = await nativeFetch(
      `http://127.0.0.1:${server.address().port}/api/youth/profile`,
      {
        headers: { authorization: `Bearer ${token}` },
      },
    )

    assert.equal(response.status, 403)
  })

  it('requires an authenticated student for private profile and application routes', async () => {
    for (const path of ['/api/student/profile', '/api/student/applications']) {
      const response = await nativeFetch(`http://127.0.0.1:${server.address().port}${path}`)
      assert.equal(response.status, 401)
    }
  })

  it('lets an authenticated student read and update notification channel opt-ins', async () => {
    const originals = { findById: User.findById, profileUpdate: StudentProfile.updateOne }
    const user = {
      _id: '507f1f77bcf86cd799439015',
      role: 'student',
      isActive: true,
      isVerified: true,
      status: 'active',
      tokenVersion: 0,
      notificationPreferences: { email: false, sms: false, whatsapp: false, voice: false },
      async save() {},
    }
    let profileUpdate
    User.findById = async () => user
    StudentProfile.updateOne = async (...args) => {
      profileUpdate = args
      return { acknowledged: true }
    }
    const token = issueAccessToken({ _id: user._id, role: 'student' }, 'student')
    const headers = { authorization: `Bearer ${token}` }

    try {
      const getResponse = await nativeFetch(
        `http://127.0.0.1:${server.address().port}/api/notification-preferences`,
        { headers },
      )
      const getBody = await getResponse.json()
      assert.equal(getResponse.status, 200)
      assert.deepEqual(getBody.data.preferences, {
        email: false,
        sms: false,
        whatsapp: false,
        voice: false,
      })
      assert.ok(Array.isArray(getBody.data.configuredChannels))

      const patchResponse = await nativeFetch(
        `http://127.0.0.1:${server.address().port}/api/notification-preferences`,
        {
          method: 'PATCH',
          headers: { ...headers, 'content-type': 'application/json' },
          body: JSON.stringify({ preferences: { email: true, whatsapp: true, voice: true } }),
        },
      )
      const patchBody = await patchResponse.json()
      assert.equal(patchResponse.status, 200)
      assert.deepEqual(patchBody.data.preferences, {
        email: true,
        sms: false,
        whatsapp: true,
        voice: true,
      })
      assert.deepEqual(profileUpdate[1].$set, {
        'profileData.notificationPreferences.email': true,
        'profileData.notificationPreferences.whatsapp': true,
        'profileData.notificationPreferences.voice': true,
      })

      const invalidResponse = await nativeFetch(
        `http://127.0.0.1:${server.address().port}/api/notification-preferences`,
        {
          method: 'PATCH',
          headers: { ...headers, 'content-type': 'application/json' },
          body: JSON.stringify({ preferences: { sms: 'yes' } }),
        },
      )
      assert.equal(invalidResponse.status, 400)
    } finally {
      User.findById = originals.findById
      StudentProfile.updateOne = originals.profileUpdate
    }
  })

  it('requires an authenticated administrator for Super Admin APIs', async () => {
    const response = await nativeFetch(
      `http://127.0.0.1:${server.address().port}/api/super/analytics`,
    )

    assert.equal(response.status, 401)
  })

  it('uses the standard envelope for health, successful API responses, and API errors', async () => {
    const response = await nativeFetch(`http://127.0.0.1:${server.address().port}/api/health`)
    const body = await response.json()
    const successResponse = await nativeFetch(`http://127.0.0.1:${server.address().port}/api/itdas`)
    const successBody = await successResponse.json()
    const missingResponse = await nativeFetch(
      `http://127.0.0.1:${server.address().port}/api/not-a-route`,
    )
    const missingBody = await missingResponse.json()

    assert.ok([200, 503].includes(response.status))
    assert.equal(body.success, response.status === 200)
    assert.equal(typeof body.message, 'string')
    assert.equal(body.data.status, response.status === 200 ? 'ok' : 'degraded')
    assert.equal(body.data.database, response.status === 200 ? 'connected' : 'disconnected')
    assert.equal(successBody.success, true)
    assert.equal(typeof successBody.message, 'string')
    assert.ok(Array.isArray(successBody.data.items))
    assert.equal(missingResponse.status, 404)
    assert.equal(missingBody.success, false)
    assert.equal(missingBody.data, null)
  })

  it('lists the supplied ITDA records', async () => {
    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/api/itdas?page=1&limit=50`,
    )
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.deepEqual(
      body.items.map(({ id, name }) => ({ id, name })),
      [
        { id: 'paderu', name: 'Paderu' },
        { id: 'parvathipuram', name: 'Parvathipuram' },
        { id: 'seethampeta', name: 'Seethampeta' },
        { id: 'kr-puram', name: 'K.R. Puram' },
        { id: 'srisailam', name: 'Srisailam' },
        { id: 'nellore', name: 'Nellore' },
        { id: 'rampachodavaram', name: 'Rampachodavaram' },
        { id: 'chintur', name: 'Chintur' },
      ],
    )
    const nellore = body.items.find(({ id }) => id === 'nellore')
    assert.deepEqual(
      {
        locationId: nellore.locationId,
        code: nellore.code,
        name: nellore.name,
        district: nellore.district,
        hqTown: nellore.hqTown,
        dataYear: nellore.dataYear,
        hasGramPanchayatHierarchy: nellore.hasGramPanchayatHierarchy,
      },
      {
        locationId: null,
        code: 'nellore',
        name: 'Nellore',
        district: 'Sri Potti Sriramulu Nellore',
        hqTown: 'Nellore',
        dataYear: 2025,
        hasGramPanchayatHierarchy: false,
      },
    )
    assert.match(response.headers.get('cache-control'), /public/)
  })

  it('accepts the stable ITDA slug for the nested mandal directory', async () => {
    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/api/itdas/nellore/mandals`,
    )
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.equal(body.items.length, 46)
    assert.deepEqual(
      {
        id: body.items[0].id,
        locationId: body.items[0].locationId,
        censusCode: body.items[0].censusCode,
        villageCount: body.items[0].villageCount,
        lgdCode: body.items[0].lgdCode,
        name: body.items[0].name,
        type: body.items[0].type,
        itdaId: body.items[0].itdaId,
      },
      {
        id: 'nellore-515-5167',
        locationId: 'nellore-515-5167',
        censusCode: undefined,
        villageCount: 11,
        lgdCode: null,
        name: 'Allur',
        type: 'mandal',
        itdaId: 'nellore',
      },
    )
    assert.deepEqual(body.items[0].villages[0], {
      id: '591883',
      lgdCode: '591883',
      year: 2025,
      name: 'Anathabotlavari Khandrika',
    })
    assert.match(response.headers.get('cache-control'), /max-age=60/)
  })

  it('returns an empty child list for a legacy static mandal ID', async () => {
    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/api/mandals/nellore-752-5184/panchayats`,
    )
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.deepEqual(body.items, [])
  })

  it('returns Paderu Census 2011 mandals and source village records', async () => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/itdas/paderu`)
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.equal(body.dataYear, 2011)
    assert.equal(body.villageData.year, 2011)
    assert.equal(body.villageData.censusDistrictCode, '544')
    assert.deepEqual(
      body.mandals.map(({ id, name, villages }) => ({
        id,
        name,
        villageCount: villages.length,
      })),
      [
        { id: '04845', name: 'Ananthagiri', villageCount: 315 },
        { id: '04844', name: 'Araku Valley', villageCount: 170 },
        { id: '04849', name: 'Chintapalle', villageCount: 249 },
        { id: '04843', name: 'Dumbriguda', villageCount: 87 },
        { id: '04848', name: 'G.Madugula', villageCount: 328 },
        { id: '04850', name: 'Gudem Kotha Veedhi', villageCount: 174 },
        { id: '04846', name: 'Hukumpeta', villageCount: 168 },
        { id: '04851', name: 'Koyyuru', villageCount: 162 },
        { id: '04841', name: 'Munchingi Puttu', villageCount: 325 },
        { id: '04847', name: 'Paderu', villageCount: 214 },
        { id: '04842', name: 'Peda Bayalu', villageCount: 271 },
      ],
    )
    assert.equal(body.hqTown, 'Paderu')
    assert.equal(
      body.mandals.reduce((total, mandal) => total + mandal.villages.length, 0),
      2463,
    )
    assert.match(body.villageData.sourceUrl, /censusindia\.gov\.in/)
  })

  it('serves Paderu Census 2011 villages by mandal without a Panchayat mapping', async () => {
    const root = `http://127.0.0.1:${server.address().port}/api/locations`
    const itdasResponse = await fetch(`${root}/itdas`)
    const itdasBody = await itdasResponse.json()
    const mandalsResponse = await fetch(`${root}/itdas/paderu/mandals`)
    const mandalsBody = await mandalsResponse.json()
    const panchayatResponse = await fetch(
      `http://127.0.0.1:${server.address().port}/api/mandals/04845/panchayats`,
    )
    const panchayatBody = await panchayatResponse.json()

    assert.equal(itdasResponse.status, 200)
    assert.equal(itdasBody.items.find(({ id }) => id === 'paderu').dataYear, 2011)
    assert.equal(itdasBody.items.find(({ id }) => id === 'paderu').hasGramPanchayatHierarchy, false)
    assert.equal(mandalsResponse.status, 200)
    assert.equal(mandalsBody.items.length, 11)
    assert.equal(
      mandalsBody.items.every((item) => item.hasGramPanchayatHierarchy === false),
      true,
    )
    assert.equal(
      mandalsBody.items.reduce((total, item) => total + item.villageCount, 0),
      2463,
    )
    assert.equal(mandalsBody.items[0].villages[0].censusCode, '584104')
    assert.equal(panchayatResponse.status, 200)
    assert.deepEqual(panchayatBody.items, [])
  })

  it('rejects registration without the required account credentials', async () => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/auth/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Test Youth',
        mobile: '9876543210',
      }),
    })
    const body = await response.json()

    assert.equal(response.status, 400)
    assert.match(body.message, /password of at least 10 characters/)
  })

  it('returns the complete 2025 Nellore directory with 46 mandals and 1,148 villages', async () => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/itdas/nellore`)
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.equal(body.villageData.year, 2025)
    assert.equal(body.mandals.length, 46)
    assert.deepEqual(
      { id: body.mandals[0].id, name: body.mandals[0].name },
      { id: 'nellore-515-5167', name: 'Allur' },
    )
    assert.deepEqual(
      { id: body.mandals.at(-1).id, name: body.mandals.at(-1).name },
      { id: 'nellore-752-5187', name: 'Venkatagiri' },
    )
    assert.equal(
      body.mandals.reduce((count, mandal) => count + mandal.villages.length, 0),
      1148,
    )
    assert.equal(
      new Set(body.mandals.flatMap((mandal) => mandal.villages.map((village) => village.id))).size,
      1148,
    )
    assert.equal(body.mandals[0].villages[0].lgdCode, '591883')
    assert.match(body.villageData.sourceUrl, /lgdirectory\.gov\.in/)
  })

  it('searches Nellore village records by their 2025 LGD name', async () => {
    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/api/locations/search?q=Anathabotlavari%20Khandrika`,
    )
    const body = await response.json()
    const matches = body.items.filter((item) => item.lgdCode === '591883')

    assert.equal(response.status, 200)
    assert.equal(matches.length, 1)
    assert.deepEqual(matches[0], {
      id: '591883',
      type: 'village',
      name: 'Anathabotlavari Khandrika',
      itdaId: 'nellore',
      mandalId: 'nellore-515-5167',
      lgdCode: '591883',
      year: 2025,
    })
  })

  it('searches Paderu Census 2011 villages by their official code and name', async () => {
    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/api/locations/search?q=Karaiguda`,
    )
    const body = await response.json()
    const matches = body.items.filter((item) => item.censusCode === '584104')

    assert.equal(response.status, 200)
    assert.equal(matches.length, 1)
    assert.deepEqual(
      {
        type: matches[0].type,
        name: matches[0].name,
        itdaId: matches[0].itdaId,
        mandalId: matches[0].mandalId,
        year: matches[0].year,
      },
      {
        type: 'village',
        name: 'Karaiguda',
        itdaId: 'paderu',
        mandalId: '04845',
        year: 2011,
      },
    )
  })

  it('returns all 7 Rampachodavaram mandals in the 2025 directory', async () => {
    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/api/itdas/rampachodavaram`,
    )
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.deepEqual(
      body.mandals.map(({ name }) => name),
      [
        'Addateegala',
        'Devipatnam',
        'Gangavaram',
        'Maredumilli',
        'Rajavommangi',
        'Rampachodavaram',
        'Y. Ramavaram',
      ],
    )
  })

  it('returns all 4 Chinturu mandals in the 2025 directory', async () => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/itdas/chintur`)
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.equal(body.villageData.year, 2025)
    assert.deepEqual(
      body.mandals.map(({ name }) => name),
      ['Chinturu', 'Kunavaram', 'Vararamachandrapuram', 'Yetapaka'],
    )
    assert.deepEqual(
      body.mandals.map(({ villages }) => villages.length),
      [91, 57, 62, 72],
    )
    assert.deepEqual(body.mandals[0].villages[0], {
      id: '579181',
      lgdCode: '579181',
      name: 'Agraharapu Koderu',
      status: 'Inhabitant',
    })
  })

  it('returns 404 for an unknown ITDA', async () => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/itdas/unknown`)

    assert.equal(response.status, 404)
  })
})
