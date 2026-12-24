import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  calculateAge,
  normalizeAdminMobile,
  normalizeLoginIdentifier,
  normalizeMobile,
} from './auth.js'

describe('authentication input helpers', () => {
  it('normalizes ten digit and +91 mobile numbers', () => {
    assert.equal(normalizeMobile('9876543210'), '+919876543210')
    assert.equal(normalizeMobile('+91 98765 43210'), '+919876543210')
    assert.equal(normalizeMobile('12345'), null)
  })

  it('accepts valid international E.164 mobile numbers for administrator accounts', () => {
    assert.equal(normalizeAdminMobile('+1 (202) 555-0123'), '+12025550123')
    assert.equal(normalizeAdminMobile('9876543210'), '+919876543210')
    assert.equal(normalizeAdminMobile('2025550123'), null)
    assert.equal(normalizeAdminMobile('+0123456789'), null)
  })

  it('normalizes mobile or email login identifiers', () => {
    assert.deepEqual(normalizeLoginIdentifier('+91 98765 43210'), {
      mobile: '+919876543210',
    })
    assert.deepEqual(normalizeLoginIdentifier('  STUDENT@EXAMPLE.COM '), {
      email: 'student@example.com',
    })
    assert.equal(normalizeLoginIdentifier('not-an-identifier'), null)
  })

  it('calculates age using the birthday boundary', () => {
    assert.equal(calculateAge('2000-06-11', new Date('2026-06-10T12:00:00')), 25)
    assert.equal(calculateAge('2000-06-11', new Date('2026-06-11T12:00:00')), 26)
    assert.equal(calculateAge('2030-01-01', new Date('2026-01-01')), null)
  })
})
