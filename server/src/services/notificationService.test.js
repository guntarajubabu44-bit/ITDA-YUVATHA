import test from 'node:test'
import assert from 'node:assert/strict'
import { dispatchConfiguredChannels } from './notificationService.js'
import { logger } from '../utils/logger.js'

test('dispatches configured channels only when the recipient opted in', async () => {
  const sent = []
  const user = {
    _id: 'student-1',
    email: 'student@example.com',
    mobile: '+919876543210',
    notificationPreferences: { email: true, sms: false },
  }
  const channelAdapters = {
    email: { async sendNotification() { sent.push('email') } },
    sms: { async sendNotification() { sent.push('sms') } },
  }

  await dispatchConfiguredChannels(user, { title: 'Approved', message: 'Your application passed.' }, channelAdapters)

  assert.deepEqual(sent, ['email'])
})

test('attempts remaining configured channels when one provider fails', async (t) => {
  const sent = []
  t.mock.method(logger, 'error', () => {})
  const channelAdapters = {
    email: {
      async sendNotification() {
        sent.push('email')
        throw new Error('Provider unavailable')
      },
    },
    sms: { async sendNotification() { sent.push('sms') } },
  }

  await assert.doesNotReject(
    dispatchConfiguredChannels(
      {
        _id: 'student-1',
        email: 'student@example.com',
        mobile: '+919876543210',
        notificationPreferences: { email: true, sms: true },
      },
      { title: 'Approved', message: 'Your application passed.' },
      channelAdapters,
    ),
  )
  assert.deepEqual(sent, ['email', 'sms'])
})

test('sends WhatsApp only after the user explicitly opts in', async () => {
  const sent = []
  const channelAdapters = {
    whatsapp: { async sendNotification() { sent.push('whatsapp') } },
  }
  await dispatchConfiguredChannels(
    { _id: 'student-1', mobile: '+919876543210', notificationPreferences: { whatsapp: false } },
    { title: 'Update', message: 'A new scheme is available.' },
    channelAdapters,
  )
  assert.deepEqual(sent, [])

  await dispatchConfiguredChannels(
    { _id: 'student-1', mobile: '+919876543210', notificationPreferences: { whatsapp: true } },
    { title: 'Update', message: 'A new scheme is available.' },
    channelAdapters,
  )
  assert.deepEqual(sent, ['whatsapp'])
})
