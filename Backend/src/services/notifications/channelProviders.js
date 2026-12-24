import { defaultEmailProvider } from './providers/emailProvider.js';
import { defaultPushProvider } from './providers/pushProvider.js';
import { defaultSmsProvider } from './providers/smsProvider.js';
import { defaultWhatsappProvider } from './providers/whatsappProvider.js';
import { env } from '../../config/env.js';
import { testNotificationProvider } from './providers/testProvider.js';

const providers = {
  push: env.isTest ? (payload) => testNotificationProvider('push', payload) : defaultPushProvider,
  sms: env.isTest ? (payload) => testNotificationProvider('sms', payload) : defaultSmsProvider,
  email: env.isTest ? (payload) => testNotificationProvider('email', payload) : defaultEmailProvider,
  whatsapp: env.isTest ? (payload) => testNotificationProvider('whatsapp', payload) : defaultWhatsappProvider,
};

export function setChannelProviders(overrides = {}) {
  Object.assign(providers, overrides);
}

export function resetChannelProviders() {
  providers.push = env.isTest ? (payload) => testNotificationProvider('push', payload) : defaultPushProvider;
  providers.sms = env.isTest ? (payload) => testNotificationProvider('sms', payload) : defaultSmsProvider;
  providers.email = env.isTest ? (payload) => testNotificationProvider('email', payload) : defaultEmailProvider;
  providers.whatsapp = env.isTest ? (payload) => testNotificationProvider('whatsapp', payload) : defaultWhatsappProvider;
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
