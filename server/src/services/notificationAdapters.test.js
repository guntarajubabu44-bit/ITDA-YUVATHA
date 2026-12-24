import test from 'node:test'
import assert from 'node:assert/strict'
import { createWhatsAppNotificationAdapter } from './notificationAdapters.js'

test('sends WhatsApp messages through an approved template using server credentials', async () => {
  let request
  const adapter = createWhatsAppNotificationAdapter({
    accessToken: 'test-token',
    phoneNumberId: 'phone-id',
    templateName: 'scheme_update',
    templateLanguage: 'en',
    graphApiVersion: 'v22.0',
    fetchImpl: async (url, options) => {
      request = { url, options }
      return { ok: true, json: async () => ({ messages: [{ id: 'wamid.1' }] }) }
    },
  })

  await adapter.sendNotification(
    { mobile: '+919876543210' },
    { title: 'Eligible for a scheme', message: 'A new opportunity matches your profile.' },
  )

  assert.equal(request.url, 'https://graph.facebook.com/v22.0/phone-id/messages')
  assert.equal(request.options.headers.authorization, 'Bearer test-token')
  assert.deepEqual(JSON.parse(request.options.body).template.components[0].parameters, [
    { type: 'text', text: 'Eligible for a scheme' },
    { type: 'text', text: 'A new opportunity matches your profile.' },
  ])
})

test('reports WhatsApp provider rejection', async () => {
  const adapter = createWhatsAppNotificationAdapter({
    accessToken: 'test-token',
    phoneNumberId: 'phone-id',
    templateName: 'scheme_update',
    graphApiVersion: 'v22.0',
    fetchImpl: async () => ({ ok: false, json: async () => ({ error: { message: 'rejected' } }) }),
  })

  await assert.rejects(
    adapter.sendNotification({ mobile: '+919876543210' }, { title: 'Update', message: 'Text' }),
    /WhatsApp notification delivery failed/,
  )
})
