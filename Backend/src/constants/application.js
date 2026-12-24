export const APPLICATION_STATUS = Object.freeze({
  APPLIED: 'applied',
  SHORTLISTED: 'shortlisted',
  SELECTED: 'selected',
  REJECTED: 'rejected',
  WITHDRAWN: 'withdrawn',
});

export const APPLICATION_STATUS_LIST = Object.freeze(Object.values(APPLICATION_STATUS));

export const ADMIN_UPDATABLE_APPLICATION_STATUSES = Object.freeze([
  APPLICATION_STATUS.SHORTLISTED,
  APPLICATION_STATUS.SELECTED,
  APPLICATION_STATUS.REJECTED,
]);
