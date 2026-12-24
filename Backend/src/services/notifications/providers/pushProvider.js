import admin from 'firebase-admin';
import { env } from '../../../config/env.js';
import { logger } from '../../../config/logger.js';

let fcmInitialized = false;

function ensureFirebaseApp() {
  if (fcmInitialized) return true;
  if (!env.fcm.projectId || !env.fcm.clientEmail || !env.fcm.privateKey) {
    return false;
  }

  if (!admin.apps.length) {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: env.fcm.projectId,
        clientEmail: env.fcm.clientEmail,
        privateKey: env.fcm.privateKey.replace(/\\n/g, '\n'),
      }),
    });
  }

  fcmInitialized = true;
  return true;
}

/**
 * Sends FCM push notification to one or more device tokens.
 */
export async function defaultPushProvider({ tokens = [], title, body, data = {} }) {
  if (!tokens.length) {
    return { provider: 'fcm', messageId: '', skipped: true, invalidTokens: [] };
  }

  if (!ensureFirebaseApp()) {
    if (env.isProduction) throw new Error('Push delivery is not configured for production');
    logger.debug('[FCM-CONSOLE] Push notification simulated', {
      tokenCount: tokens.length,
      title,
    });
    return {
      provider: 'fcm-console',
      messageId: `fcm-sim-${Date.now()}`,
      invalidTokens: [],
    };
  }

  const stringData = Object.fromEntries(Object.entries(data || {}).map(([k, v]) => [k, String(v)]));

  const response = await admin.messaging().sendEachForMulticast({
    tokens,
    notification: { title, body },
    data: stringData,
  });

  const invalidTokens = [];
  response.responses.forEach((item, idx) => {
    if (!item.success) {
      const code = item.error?.code;
      if (
        code === 'messaging/registration-token-not-registered' ||
        code === 'messaging/invalid-registration-token'
      ) {
        invalidTokens.push(tokens[idx]);
      }
    }
  });

  if (response.successCount === 0 && response.failureCount > 0) {
    const firstErr = response.responses.find((r) => !r.success)?.error;
    throw new Error(firstErr?.message || 'FCM multicast delivery failed');
  }

  return {
    provider: 'fcm',
    messageId: response.responses.find((r) => r.success)?.messageId || '',
    invalidTokens,
  };
}
