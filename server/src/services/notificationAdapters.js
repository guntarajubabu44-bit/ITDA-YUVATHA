import { config } from '../config/env.js'
import { sendEmail } from './email.js'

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
  return adapters
}
