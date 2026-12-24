import { isQuietHours, notificationChannelAllowed, orderedAllowedChannels } from '../services/notificationPolicy.js';

describe('notification delivery policy', () => {
  const optedIn = {
    mobile: '9000000000',
    email: 'youth@example.test',
    deviceTokens: ['valid-token'],
    notificationPreferences: { push: true, whatsapp: true, sms: true, email: true },
    notificationConsent: { pushGrantedAt: new Date(), whatsappGrantedAt: new Date(), smsGrantedAt: new Date(), emailGrantedAt: new Date() },
    notificationQuietHours: { enabled: true, startHour: 21, endHour: 8, timezone: 'Asia/Kolkata' },
  };

  it('blocks delivery without an explicit grant and a valid push token', () => {
    expect(notificationChannelAllowed('sms', { ...optedIn, notificationConsent: {} })).toBe(false);
    expect(notificationChannelAllowed('push', { ...optedIn, deviceTokens: [] })).toBe(false);
    expect(orderedAllowedChannels(optedIn)).toEqual(['push', 'whatsapp', 'sms', 'email']);
  });

  it('blocks push and messaging during quiet hours while retaining in-app access', () => {
    expect(isQuietHours(optedIn, new Date('2026-12-17T17:00:00.000Z'))).toBe(true); // 22:30 IST
    expect(isQuietHours(optedIn, new Date('2026-12-17T05:00:00.000Z'))).toBe(false); // 10:30 IST
    expect(isQuietHours({ ...optedIn, notificationQuietHours: { enabled: false } }, new Date())).toBe(false);
  });
});
