import { EXTERNAL_CHANNELS } from '../constants/notification.js';

export const NOTIFICATION_DAILY_CAP = 3;

export function notificationChannelAllowed(channel, user) {
  const prefs = user?.notificationPreferences || {};
  const consent = user?.notificationConsent || {};
  if (channel === 'push') return prefs.push === true && Boolean(consent.pushGrantedAt) && Array.isArray(user.deviceTokens) && user.deviceTokens.length > 0;
  if (channel === 'sms') return prefs.sms === true && Boolean(consent.smsGrantedAt) && Boolean(user.mobile);
  if (channel === 'whatsapp') return prefs.whatsapp === true && Boolean(consent.whatsappGrantedAt) && Boolean(user.mobile);
  if (channel === 'email') return prefs.email === true && Boolean(consent.emailGrantedAt) && Boolean(user.email);
  return false;
}

export function isQuietHours(user, now = new Date()) {
  const quiet = user?.notificationQuietHours || {};
  if (quiet.enabled === false) return false;
  const timeZone = quiet.timezone || 'Asia/Kolkata';
  let parts;
  try {
    parts = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', hourCycle: 'h23' }).formatToParts(now);
  } catch {
    parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', hourCycle: 'h23' }).formatToParts(now);
  }
  const hour = Number(parts.find((part) => part.type === 'hour')?.value);
  const start = Number.isInteger(quiet.startHour) ? quiet.startHour : 21;
  const end = Number.isInteger(quiet.endHour) ? quiet.endHour : 8;
  return start > end ? hour >= start || hour < end : hour >= start && hour < end;
}

export function orderedAllowedChannels(user) {
  return EXTERNAL_CHANNELS.filter((channel) => notificationChannelAllowed(channel, user));
}
