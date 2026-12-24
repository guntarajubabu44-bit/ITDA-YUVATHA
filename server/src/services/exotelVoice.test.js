import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createExotelVoiceNotificationAdapter,
  normalizeExotelPhone,
  resolveIncomingCall,
  sameSecret,
  updateExotelCallStatus,
} from './exotelVoice.js'

const settings = {
  exotelApiKey: 'key',
  exotelApiToken: 'token',
  exotelAccountSid: 'account',
  exotelApiBaseUrl: 'https://api.in.exotel.com',
  exotelCallerId: '+918000000000',
  exotelAppUrl: 'https://my.exotel.in/exoml/start/app',
  exotelWebhookBaseUrl: 'https://api.example.test',
  exotelWebhookToken: 'a'.repeat(40),
  exotelBackupPhone: '+919876543210',
}

test('normalizes Indian numbers for Exotel and rejects malformed numbers', () => {
  assert.equal(normalizeExotelPhone('+919876543210'), '09876543210')
  assert.equal(normalizeExotelPhone('09876543210'), '09876543210')
  assert.equal(normalizeExotelPhone('0919876543210'), '09876543210')
  assert.equal(normalizeExotelPhone('1234'), '')
})

test('sends an eligibility call through the configured Exotel flow and records the provider ID', async () => {
  let request
  let savedLog
  const CallLogModel = {
    async create(values) {
      savedLog = { ...values, _id: 'log-1', async save() {} }
      return savedLog
    },
  }
  const adapter = createExotelVoiceNotificationAdapter({
    settings,
    CallLogModel,
    async fetchImpl(url, options) {
      request = { url, options }
      return {
        ok: true,
        status: 200,
        async text() {
          return '<TwilioResponse><Call><Sid>call-1</Sid><Status>queued</Status></Call></TwilioResponse>'
        },
      }
    },
  })

  await adapter.sendNotification(
    { _id: 'student-1', mobile: '+919876543210', itdaId: 'ITDA' },
    {
      title: 'You are eligible',
      message: 'Your profile meets the criteria.',
    },
  )

  assert.equal(request.url, 'https://api.in.exotel.com/v1/Accounts/account/Calls/connect')
  assert.equal(request.options.method, 'POST')
  assert.equal(
    request.options.headers.authorization,
    `Basic ${Buffer.from('key:token').toString('base64')}`,
  )
  const body = new URLSearchParams(request.options.body)
  assert.equal(body.get('From'), '09876543210')
  assert.equal(body.get('Url'), settings.exotelAppUrl)
  assert.match(body.get('StatusCallback'), /\/api\/exotel\/voice\/callback\?token=/)
  assert.equal(savedLog.providerCallSid, 'call-1')
  assert.equal(savedLog.status, 'queued')
})

test('routes unmatched callers to the configured backup number and stores a call log', async () => {
  let created
  const result = await resolveIncomingCall({
    params: { CallSid: 'inbound-1', CallFrom: '+919876543210' },
    settings,
    UserModel: {
      findOne() {
        return {
          select() {
            return this
          },
          async lean() {
            return null
          },
        }
      },
    },
    ItdaModel: {},
    CallLogModel: {
      async findOne() {
        return null
      },
      async create(values) {
        created = { ...values, _id: 'log-2', triedStaffIds: [], async save() {} }
        return created
      },
    },
  })

  assert.deepEqual(result.destination.numbers, ['+919876543210'])
  assert.equal(created.route, 'backup')
  assert.equal(created.status, 'routing')
})

test('reserves an available ITDA admin and moves to the next admin after no answer', async () => {
  const savedLog = {
    _id: 'log-4',
    triedStaffIds: [],
    async save() {},
  }
  let staffIndex = 0
  const reservations = []
  const UserModel = {
    findOne() {
      return {
        select() {
          return this
        },
        async lean() {
          return { _id: 'student-1', mobile: '9876543210', itdaId: 'ITDA' }
        },
      }
    },
    findOneAndUpdate(filter, update, options) {
      reservations.push({ filter, update, options })
      const staff = [
        { _id: 'admin-1', mobile: '9876543211', callActiveCallId: null },
        { _id: 'admin-2', mobile: '9876543212', callActiveCallId: null },
      ][staffIndex++]
      return {
        select() {
          return this
        },
        async lean() {
          return staff
        },
      }
    },
    async updateOne() {},
  }
  const ItdaModel = {
    findOne() {
      return {
        select() {
          return this
        },
        async lean() {
          return { _id: 'itda-1', code: 'ITDA' }
        },
      }
    },
  }
  let lookupCount = 0
  const CallLogModel = {
    async findOne() {
      lookupCount += 1
      return lookupCount === 1 ? null : savedLog
    },
    async create(values) {
      Object.assign(savedLog, values)
      return savedLog
    },
  }

  const first = await resolveIncomingCall({
    params: { CallSid: 'inbound-2', CallFrom: '+919876543210' },
    settings,
    UserModel,
    ItdaModel,
    CallLogModel,
  })
  const second = await resolveIncomingCall({
    params: { CallSid: 'inbound-2', CallFrom: '+919876543210', DialCallStatus: 'no-answer' },
    settings,
    UserModel,
    ItdaModel,
    CallLogModel,
  })

  assert.deepEqual(first.destination.numbers, ['+919876543211'])
  assert.deepEqual(second.destination.numbers, ['+919876543212'])
  assert.deepEqual(reservations[1].filter._id.$nin, ['admin-1'])
  assert.equal(reservations[0].options.new, false)
  assert.equal(reservations[0].update.$set.callReservedUntil instanceof Date, true)
  assert.deepEqual(savedLog.triedStaffIds, ['admin-1'])
})

test('accepts only authenticated Exotel callbacks and releases assigned admins on completion', async () => {
  const released = []
  const saved = { _id: 'log-3', staffUserId: 'admin-1' }
  const CallLogModel = {
    async findOneAndUpdate(_query, update) {
      saved.status = update.$set.status
      return saved
    },
  }
  await assert.rejects(
    updateExotelCallStatus({
      body: { token: 'wrong', CallSid: 'call-2', Status: 'completed' },
      settings,
      CallLogModel,
    }),
    { status: 401 },
  )

  await updateExotelCallStatus({
    body: { token: settings.exotelWebhookToken, CallSid: 'call-2', Status: 'completed' },
    settings,
    CallLogModel,
    UserModel: {
      async updateOne(...args) {
        released.push(args)
      },
    },
  })
  assert.equal(saved.status, 'completed')
  assert.equal(released.length, 1)
  assert.equal(sameSecret(settings.exotelWebhookToken, settings.exotelWebhookToken), true)
})
