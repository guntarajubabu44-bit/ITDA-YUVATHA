import { env } from '../../../config/env.js';

/**
 * Sends WhatsApp message via Meta Cloud API abstraction or safe console stub.
 */
export async function defaultWhatsappProvider({ to, templateName, templateLanguage = 'en', templateParams = [] }) {
  if (!to) {
    throw new Error('Recipient mobile number is required for WhatsApp');
  }

  if (env.isProduction && env.whatsapp.provider === 'console') throw new Error('WhatsApp delivery is not configured for production');

  if (env.whatsapp.provider === 'meta' && env.whatsapp.accessToken && env.whatsapp.phoneNumberId) {
    const approvedTemplate = templateName || env.whatsapp.notificationTemplateName;
    if (!approvedTemplate) throw new Error('An approved WhatsApp template name is required');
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
        type: 'template',
        template: {
          name: approvedTemplate,
          language: { code: templateLanguage || env.whatsapp.notificationTemplateLanguage },
          components: [{
            type: 'body',
            parameters: templateParams.map((text) => ({ type: 'text', text: String(text || '').slice(0, 1024) })),
          }],
        },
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

  if (env.isProduction) throw new Error('Configured WhatsApp provider credentials are missing');
  return {
    provider: 'whatsapp-console',
    messageId: `wa-sim-${Date.now()}`,
  };
}
