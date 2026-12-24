import { defaultEmailProvider } from './providers/emailProvider.js';
import { defaultPushProvider } from './providers/pushProvider.js';
import { defaultSmsProvider } from './providers/smsProvider.js';
import { defaultWhatsappProvider } from './providers/whatsappProvider.js';

const providers = {
  push: defaultPushProvider,
  sms: defaultSmsProvider,
  email: defaultEmailProvider,
  whatsapp: defaultWhatsappProvider,
};

export function setChannelProviders(overrides = {}) {
  Object.assign(providers, overrides);
}

export function resetChannelProviders() {
  providers.push = defaultPushProvider;
  providers.sms = defaultSmsProvider;
  providers.email = defaultEmailProvider;
  providers.whatsapp = defaultWhatsappProvider;
}

export async function sendPush(payload) {
  return providers.push(payload);
}

export async function sendSms(payload) {
  return providers.sms(payload);
}

export async function sendEmail(payload) {
  return providers.email(payload);
}

export async function sendWhatsapp(payload) {
  return providers.whatsapp(payload);
}

/**
 * Common dispatcher routing external channel deliveries behind one uniform interface.
 */
export async function dispatchChannel(channel, payload) {
  switch (channel) {
    case 'push':
      return sendPush(payload);
    case 'sms':
      return sendSms(payload);
    case 'email':
      return sendEmail(payload);
    case 'whatsapp':
      return sendWhatsapp(payload);
    default:
      throw new Error(`Unsupported notification channel: ${channel}`);
  }
}
