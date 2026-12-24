import { randomBytes } from 'node:crypto'
import User from '../models/User.js'

const prefixes = {
  super_admin: 'SUP',
  state_admin: 'STA',
  itda_admin: 'ITD',
}

export async function generateAdminLoginId(role) {
  const prefix = prefixes[role]
  if (!prefix) throw new TypeError('A valid administrator role is required.')

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const loginId = `${prefix}-${randomBytes(6).toString('hex').toUpperCase()}`
    if (!(await User.exists({ loginId }))) return loginId
  }

  throw new Error('Unable to generate a unique administrator login ID.')
}
