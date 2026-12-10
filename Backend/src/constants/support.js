export const TICKET_CATEGORIES = Object.freeze([
  'registration',
  'eligibility',
  'opportunity',
  'application',
  'notification',
  'technical',
  'other',
]);

export const TICKET_PRIORITIES = Object.freeze(['low', 'medium', 'high']);

export const TICKET_STATUS = Object.freeze({
  OPEN: 'open',
  IN_PROGRESS: 'in_progress',
  RESOLVED: 'resolved',
  CLOSED: 'closed',
});

export const TICKET_STATUS_LIST = Object.freeze(Object.values(TICKET_STATUS));
