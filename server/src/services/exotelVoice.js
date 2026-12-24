import { timingSafeEqual } from 'node:crypto'
import CallLog from '../models/CallLog.js'
import Itda from '../models/Itda.js'
import User from '../models/User.js'
import { config } from '../config/env.js'

function providerReady(settings = config) {
  return Boolean(
    settings.exotelApiKey &&
    settings.exotelApiToken &&
    settings.exotelAccountSid &&
    settings.exotelCallerId &&
    settings.exotelAppUrl &&
    settings.exotelWebhookBaseUrl &&
    settings.exotelWebhookToken,
  )
}

function normalizeExotelPhone(value) {
  let digits = String(value || '').replace(/\D/g, '')
  if (digits.startsWith('091') && digits.length === 13) digits = digits.slice(1)
  const national =
    digits.startsWith('91') && digits.length === 12
      ? digits.slice(2)
      : digits.startsWith('0') && digits.length === 11
        ? digits.slice(1)
        : digits
  if (!/^[6-9]\d{9}$/.test(national)) return ''
  return `0${national}`
}

function connectDestinationPhone(value) {
  const exotelPhone = normalizeExotelPhone(value)
  return exotelPhone ? `+91${exotelPhone.slice(1)}` : ''
}

function statusCallbackUrl(settings = config) {
  const base = settings.exotelWebhookBaseUrl.replace(/\/+$/, '')
  return `${base}/api/exotel/voice/callback?token=${encodeURIComponent(settings.exotelWebhookToken)}`
}

function basicAuth(settings) {
  return `Basic ${Buffer.from(`${settings.exotelApiKey}:${settings.exotelApiToken}`).toString('base64')}`
}

function xmlValue(xml, tag) {
  const match = xml.match(new RegExp(`<${tag}>([^<]*)</${tag}>`, 'i'))
  return match?.[1] || ''
}

export function createExotelVoiceNotificationAdapter({
  settings = config,
  fetchImpl = globalThis.fetch,
  CallLogModel = CallLog,
} = {}) {
  return {
    channel: 'voice',
    async sendNotification(user, content) {
      if (!providerReady(settings)) throw new Error('Exotel voice calling is not configured.')
      const phone = normalizeExotelPhone(user.mobile)
      if (!phone) throw new Error('The student does not have a valid mobile number for a call.')
      const itda =
        !user.itdaId && user.assignedItda
          ? await Itda.findById(user.assignedItda).select('code').lean()
          : null

      const log = await CallLogModel.create({
        direction: 'outbound',
        purpose: 'eligibility_notification',
        status: 'queued',
        callerPhone: phone,
        destinationPhone: phone,
        studentId: user._id,
        itdaId: user.itdaId || itda?.code || '',
        route: 'outbound',
      })
      const body = new URLSearchParams({
        From: phone,
        CallerId: settings.exotelCallerId,
        CallType: 'trans',
        Url: settings.exotelAppUrl,
        TimeLimit: '60',
        StatusCallback: statusCallbackUrl(settings),
        CustomField: `eligibility:${String(log._id)}`,
      })
      const endpoint = `${settings.exotelApiBaseUrl.replace(/\/+$/, '')}/v1/Accounts/${encodeURIComponent(settings.exotelAccountSid)}/Calls/connect`
      let response
      try {
        response = await fetchImpl(endpoint, {
          method: 'POST',
          headers: {
            authorization: basicAuth(settings),
            'content-type': 'application/x-www-form-urlencoded',
            accept: 'application/xml',
          },
          body,
          signal: AbortSignal.timeout(10000),
        })
      } catch (error) {
        log.status = 'failed'
        await log.save()
        throw error
      }

      const payload = await response.text()
      if (!response.ok) {
        log.status = 'failed'
        await log.save()
        throw new Error(`Exotel call request failed with status ${response.status}.`)
      }
      const callSid = xmlValue(payload, 'Sid')
      if (!callSid) {
        log.status = 'failed'
        await log.save()
        throw new Error('Exotel accepted the request without returning a call ID.')
      }
      log.providerCallSid = callSid
      log.status = xmlValue(payload, 'Status') || 'queued'
      await log.save()
      return { title: content.title }
    },
  }
}

function sameSecret(provided, expected) {
  if (typeof provided !== 'string' || !expected) return false
  const left = Buffer.from(provided)
  const right = Buffer.from(expected)
  return left.length === right.length && timingSafeEqual(left, right)
}

function phoneSearchValues(value) {
  let digits = String(value || '').replace(/\D/g, '')
  if (digits.startsWith('091') && digits.length === 13) digits = digits.slice(1)
  const national =
    digits.startsWith('91') && digits.length === 12
      ? digits.slice(2)
      : digits.startsWith('0') && digits.length === 11
        ? digits.slice(1)
        : digits
  if (!/^[6-9]\d{9}$/.test(national)) return []
  return [national, `+91${national}`, `91${national}`, `0${national}`]
}

async function findStudentAndItda(phone, UserModel, ItdaModel) {
  const values = phoneSearchValues(phone)
  if (!values.length) return { student: null, itda: null }
  const student = await UserModel.findOne({
    mobile: { $in: values },
    role: { $in: ['student', 'youth'] },
  })
    .select('_id mobile itdaId assignedItda')
    .lean()
  if (!student) return { student: null, itda: null }
  const criteria = []
  if (student.assignedItda) criteria.push({ _id: student.assignedItda })
  if (student.itdaId) criteria.push({ code: student.itdaId })
  const itda = criteria.length
    ? await ItdaModel.findOne({ $or: criteria }).select('_id code').lean()
    : null
  return { student, itda }
}

function connectResponse(numbers, settings, fetchAfterAttempt = true) {
  return {
    fetch_after_attempt: fetchAfterAttempt,
    destination: { numbers },
    outgoing_phone_number: settings.exotelCallerId,
    max_ringing_duration: 30,
    max_conversation_duration: 3600,
  }
}

export async function resolveIncomingCall({
  params,
  settings = config,
  UserModel = User,
  ItdaModel = Itda,
  CallLogModel = CallLog,
}) {
  const callSid = String(params.CallSid || '').slice(0, 120)
  if (!callSid) {
    const error = new Error('Exotel did not provide a call ID.')
    error.status = 400
    throw error
  }
  const callStatus = String(params.DialCallStatus || '').toLowerCase()
  let log = await CallLogModel.findOne({ providerCallSid: callSid })
  if (!callStatus && log?.status === 'routing' && log.destinationPhone) {
    const destination = connectDestinationPhone(log.destinationPhone)
    if (destination) return connectResponse([destination], settings)
  }
  if (['completed', 'failed', 'busy', 'no-answer', 'canceled'].includes(callStatus)) {
    if (log?.staffUserId) {
      await UserModel.updateOne(
        { _id: log.staffUserId, callActiveCallId: log._id },
        { $set: { callActiveCallId: null, callReservedUntil: null } },
      )
      if (!log.triedStaffIds.some((id) => String(id) === String(log.staffUserId))) {
        log.triedStaffIds.push(log.staffUserId)
      }
      log.staffUserId = null
    }
    log.status = callStatus === 'canceled' ? 'failed' : callStatus
    log.lastCallbackAt = new Date()
    await log.save()
    if (callStatus === 'completed') return connectResponse([], settings, false)
    if (log.route === 'backup') return connectResponse([], settings, false)
  }
  if (!log) {
    const { student, itda } = await findStudentAndItda(
      params.CallFrom || params.From,
      UserModel,
      ItdaModel,
    )
    log = await CallLogModel.create({
      providerCallSid: callSid,
      direction: 'inbound',
      purpose: 'student_support',
      status: 'routing',
      callerPhone: String(params.CallFrom || params.From || '').slice(0, 20),
      studentId: student?._id || null,
      itdaId: itda?.code || '',
      route: 'backup',
    })
  }

  if (log.itdaId) {
    const itda = await ItdaModel.findOne({ code: log.itdaId }).select('_id code').lean()
    const now = new Date()
    const scope = itda
      ? {
          role: 'itda_admin',
          status: 'active',
          callAvailability: 'available',
          $and: [
            {
              $or: [{ callActiveCallId: null }, { callReservedUntil: { $lte: now } }],
            },
            { $or: [{ assignedItda: itda._id }, { itdaId: itda.code }] },
          ],
          _id: { $nin: log.triedStaffIds || [] },
        }
      : null
    const staff = scope
      ? await UserModel.findOneAndUpdate(
          scope,
          {
            $set: {
              callActiveCallId: log._id,
              callReservedUntil: new Date(now.getTime() + 65 * 60 * 1000),
              callLastRoutedAt: now,
            },
          },
          { new: false, sort: { callLastRoutedAt: 1, _id: 1 } },
        )
          .select('_id mobile callActiveCallId')
          .lean()
      : null
    if (staff) {
      if (staff.callActiveCallId) {
        await CallLogModel.updateOne(
          { _id: staff.callActiveCallId, status: { $in: ['routing', 'queued', 'in-progress'] } },
          { $set: { status: 'no-answer', lastCallbackAt: now } },
        )
      }
      const destinationPhone = connectDestinationPhone(staff.mobile)
      if (destinationPhone) {
        log.staffUserId = staff._id
        log.destinationPhone = staff.mobile
        log.route = 'staff'
        log.status = 'routing'
        await log.save()
        return connectResponse([destinationPhone], settings)
      }
      await UserModel.updateOne(
        { _id: staff._id, callActiveCallId: log._id },
        {
          $set: {
            callActiveCallId: null,
            callReservedUntil: null,
            callAvailability: 'unavailable',
          },
        },
      )
    }
  }

  const backupPhone = connectDestinationPhone(settings.exotelBackupPhone)
  if (!backupPhone) {
    log.status = 'failed'
    await log.save()
    const error = new Error('No available ITDA admin or valid Exotel backup number is configured.')
    error.status = 503
    throw error
  }
  log.staffUserId = null
  log.destinationPhone = settings.exotelBackupPhone
  log.route = 'backup'
  log.status = 'routing'
  await log.save()
  return connectResponse([backupPhone], settings)
}

export async function updateExotelCallStatus({
  body,
  settings = config,
  UserModel = User,
  CallLogModel = CallLog,
}) {
  if (!sameSecret(body.token, settings.exotelWebhookToken)) {
    const error = new Error('Invalid Exotel callback token.')
    error.status = 401
    throw error
  }
  const callSid = String(body.CallSid || '').slice(0, 120)
  const status = String(body.Status || '').toLowerCase()
  if (
    !callSid ||
    !['queued', 'in-progress', 'completed', 'failed', 'busy', 'no-answer'].includes(status)
  ) {
    const error = new Error('Exotel callback fields are invalid.')
    error.status = 400
    throw error
  }
  const log = await CallLogModel.findOneAndUpdate(
    { providerCallSid: callSid },
    { $set: { status, lastCallbackAt: new Date() } },
    { new: true },
  )
  if (log?.staffUserId && ['completed', 'failed', 'busy', 'no-answer'].includes(status)) {
    await UserModel.updateOne(
      { _id: log.staffUserId, callActiveCallId: log._id },
      { $set: { callActiveCallId: null, callReservedUntil: null } },
    )
  }
  return log
}

export { normalizeExotelPhone, providerReady, sameSecret }
