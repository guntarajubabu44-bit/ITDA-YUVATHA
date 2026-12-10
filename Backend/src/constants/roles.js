export const ROLES = Object.freeze({
  YOUTH: 'youth',
  ITDA_ADMIN: 'itda_admin',
  STATE_ADMIN: 'state_admin',
  SUPER_ADMIN: 'super_admin',
});

export const ALL_ROLES = Object.freeze(Object.values(ROLES));
export const ADMIN_ROLES = Object.freeze([ROLES.ITDA_ADMIN, ROLES.STATE_ADMIN, ROLES.SUPER_ADMIN]);
export const STATE_LEVEL_ROLES = Object.freeze([ROLES.STATE_ADMIN, ROLES.SUPER_ADMIN]);
