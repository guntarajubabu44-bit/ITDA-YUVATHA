import { env } from '../../../config/env.js';
import { logger } from '../../../config/logger.js';

/**
 * Sends SMS via configured provider abstraction (msg91 | twilio | console).
 */
export async function defaultSmsProvider({ to, message }) {
  if (!to) {
    throw new Error('Recipient mobile number is required for SMS');
  }

  const provider = env.sms.provider;

  if (provider === 'msg91' && env.sms.msg91AuthKey) {
    const res = await fetch('https://control.msg91.com/api/v5/flow/', {
      method: 'POST',
      headers: {
        authkey: env.sms.msg91AuthKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        template_id: env.sms.msg91TemplateId,
        sender: env.sms.msg91SenderId,
        short_url: '0',
        mobiles: to.startsWith('91') ? to : `91${to}`,
        message,
      }),
    });
    if (!res.ok) {
      throw new Error(`MSG91 SMS failed with HTTP ${res.status}`);
    }
    const payload = await res.json();
    return { provider: 'msg91', messageId: payload.request_id || `msg91-${Date.now()}` };
  }

  if (provider === 'twilio' && env.sms.twilioAccountSid && env.sms.twilioAuthToken) {
    const auth = Buffer.from(`${env.sms.twilioAccountSid}:${env.sms.twilioAuthToken}`).toString(
      'base64'
    );
    const params = new URLSearchParams({
      To: to.startsWith('+') ? to : `+91${to}`,
      From: env.sms.twilioPhoneNumber,
      Body: message,
    });

    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${env.sms.twilioAccountSid}/Messages.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      }
    );
    if (!res.ok) {
      throw new Error(`Twilio SMS failed with HTTP ${res.status}`);
    }
    const payload = await res.json();
    return { provider: 'twilio', messageId: payload.sid || `twilio-${Date.now()}` };
  }

  logger.debug('[SMS-CONSOLE] SMS simulated', { to, preview: message.slice(0, 60) });
  return {
    provider: 'sms-console',
    messageId: `sms-sim-${Date.now()}`,
  };
}
