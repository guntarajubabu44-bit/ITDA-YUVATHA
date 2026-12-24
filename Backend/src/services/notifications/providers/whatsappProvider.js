import { env } from '../../../config/env.js';
import { logger } from '../../../config/logger.js';

/**
 * Sends WhatsApp message via Meta Cloud API abstraction or safe console stub.
 */
export async function defaultWhatsappProvider({ to, message }) {
  if (!to) {
    throw new Error('Recipient mobile number is required for WhatsApp');
  }

  if (env.whatsapp.provider === 'meta' && env.whatsapp.accessToken && env.whatsapp.phoneNumberId) {
    const endpoint = `${env.whatsapp.apiUrl}/${env.whatsapp.phoneNumberId}/messages`;
    const normalizedPhone = to.startsWith('91') ? to : `91${to}`;

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.whatsapp.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: normalizedPhone,
        type: 'text',
        text: { body: message },
      }),
    });

    if (!res.ok) {
      throw new Error(`WhatsApp Meta API failed with HTTP ${res.status}`);
    }

    const payload = await res.json();
    return {
      provider: 'whatsapp-meta',
      messageId: payload.messages?.[0]?.id || `wa-${Date.now()}`,
    };
  }

  logger.debug('[WHATSAPP-CONSOLE] WhatsApp simulated', { to, preview: message.slice(0, 60) });
  return {
    provider: 'whatsapp-console',
    messageId: `wa-sim-${Date.now()}`,
  };
}
