import { config } from '../config/env.js'
import { sendEmail } from './email.js'
import { createExotelVoiceNotificationAdapter } from './exotelVoice.js'

export function createEmailNotificationAdapter(send = sendEmail) {
  return {
    channel: 'email',
    async sendNotification(user, { title, message }) {
      await send({
        to: user.email,
        subject: `Yuvatha: ${title}`,
        text: message,
      })
    },
  }
}

export function createMsg91NotificationAdapter({
  authKey = config.msg91AuthKey,
  templateId = config.msg91NotificationTemplateId,
  fetchImpl = globalThis.fetch,
} = {}) {
  return {
    channel: 'sms',
    async sendNotification(user, { title, message }) {
      const response = await fetchImpl('https://control.msg91.com/api/v5/flow/', {
        method: 'POST',
        headers: {
          authkey: authKey,
          'content-type': 'application/json',
          accept: 'application/json',
        },
        body: JSON.stringify({
          template_id: templateId,
          recipients: [
            {
              mobiles: user.mobile.replace(/^\+/, ''),
              VAR1: title.slice(0, 100),
              VAR2: message.slice(0, 1000),
            },
          ],
        }),
        signal: AbortSignal.timeout(10000),
      })
      const payload = await response.json()
      if (!response.ok || String(payload?.type || '').toLowerCase() !== 'success') {
        throw new Error('MSG91 notification SMS delivery failed.')
      }
    },
  }
}

export function createWhatsAppNotificationAdapter({
  accessToken = config.whatsappAccessToken,
  phoneNumberId = config.whatsappPhoneNumberId,
  templateName = config.whatsappTemplateName,
  templateLanguage = config.whatsappTemplateLanguage,
  graphApiVersion = config.whatsappGraphApiVersion,
  fetchImpl = globalThis.fetch,
} = {}) {
  return {
    channel: 'whatsapp',
    async sendNotification(user, { title, message }) {
      const response = await fetchImpl(
        `https://graph.facebook.com/${graphApiVersion}/${phoneNumberId}/messages`,
        {
          method: 'POST',
          headers: {
            authorization: `Bearer ${accessToken}`,
            'content-type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            recipient_type: 'individual',
            to: user.mobile.replace(/^\+/, ''),
            type: 'template',
            template: {
              name: templateName,
              language: { code: templateLanguage },
              components: [
                {
                  type: 'body',
                  parameters: [
                    { type: 'text', text: title.slice(0, 100) },
                    { type: 'text', text: message.slice(0, 1000) },
                  ],
                },
              ],
            },
          }),
          signal: AbortSignal.timeout(10000),
        },
      )
      const payload = await response.json()
      if (!response.ok || !Array.isArray(payload?.messages) || !payload.messages.length) {
        throw new Error('WhatsApp notification delivery failed.')
      }
    },
  }
}

export function createNotificationAdapters({
  emailSender = sendEmail,
  fetchImpl = globalThis.fetch,
} = {}) {
  const adapters = {}
  if (config.smtpHost && config.smtpUser && config.smtpPassword && config.smtpFrom) {
    adapters.email = createEmailNotificationAdapter(emailSender)
  }
  if (config.smsProvider === 'msg91' && config.msg91AuthKey && config.msg91NotificationTemplateId) {
    adapters.sms = createMsg91NotificationAdapter({ fetchImpl })
  }
  if (
    config.whatsappAccessToken &&
    config.whatsappPhoneNumberId &&
    config.whatsappTemplateName &&
    config.whatsappGraphApiVersion
  ) {
    adapters.whatsapp = createWhatsAppNotificationAdapter({ fetchImpl })
  }
  if (
    config.exotelApiKey &&
    config.exotelApiToken &&
    config.exotelAccountSid &&
    config.exotelCallerId &&
    config.exotelAppUrl &&
    config.exotelWebhookBaseUrl &&
    config.exotelWebhookToken
  ) {
    adapters.voice = createExotelVoiceNotificationAdapter({ fetchImpl })
  }
  return adapters
}
