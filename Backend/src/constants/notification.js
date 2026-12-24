export const NOTIFICATION_CHANNELS = Object.freeze(['in_app', 'push', 'sms', 'email', 'whatsapp']);

export const EXTERNAL_CHANNELS = Object.freeze(['push', 'whatsapp', 'sms', 'email']);

export const NOTIFICATION_DELIVERY_STATUS = Object.freeze([
  'queued',
  'sent',
  'failed',
  'delivered',
  'read',
  'skipped',
]);

export const NOTIFICATION_KINDS = Object.freeze([
  'opportunity_published',
  'reminder_3d',
  'reminder_1d',
  'application_applied',
  'application_shortlisted',
  'application_selected',
  'application_rejected',
  'application_withdrawn',
  'general',
]);
