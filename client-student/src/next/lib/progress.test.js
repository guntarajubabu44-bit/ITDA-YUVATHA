import { describe, expect, it } from 'vitest'
import { daysUntil, documentsToFix, nextStep, profileIsComplete, trailPosition } from './progress'

const profile = {
  fullName: 'Sita',
  dateOfBirth: '2002-05-14',
  gender: 'female',
  category: 'ST',
  education: 'Degree',
  districtId: 'd1',
  mandalId: 'm1',
  villageId: 'v1',
  address: 'House 4',
  itdaId: 'i1',
}
const scheme = { id: 's1', title: 'Stipend' }
const eligibleMatch = { scheme, result: { eligible: true, matchPercent: 100 } }
const application = (status, extra = {}) => ({
  id: `a-${status}`,
  status,
  scheme: { id: 's9', title: 'Other' },
  updatedAt: '2026-12-10T00:00:00Z',
  ...extra,
})

describe('nextStep', () => {
  it('asks for the profile first', () => {
    expect(nextStep({ profile: { ...profile, address: '' } })).toMatchObject({
      kind: 'profile',
      to: '/profile',
    })
  })

  it('puts a request for more information before anything else', () => {
    const step = nextStep({
      profile,
      applications: [application('more_info_needed')],
      matches: [eligibleMatch],
      drafts: [{ schemeId: 's1' }],
    })
    expect(step).toMatchObject({ kind: 'moreInfo', to: '/applications/a-more_info_needed' })
  })

  it('offers to resume a draft, then to apply for an eligible scheme not applied for', () => {
    expect(
      nextStep({ profile, drafts: [{ schemeId: 's1' }], matches: [eligibleMatch] }),
    ).toMatchObject({
      kind: 'draft',
      to: '/schemes/s1/apply',
    })
    expect(nextStep({ profile, matches: [eligibleMatch] })).toMatchObject({
      kind: 'apply',
      to: '/schemes/s1/apply',
    })
    expect(
      nextStep({
        profile,
        matches: [eligibleMatch],
        applications: [application('submitted', { scheme })],
      }),
    ).toMatchObject({ kind: 'track' })
  })

  it('falls back to exploring schemes', () => {
    expect(nextStep({ profile })).toMatchObject({ kind: 'explore', to: '/schemes' })
  })
})

describe('trailPosition', () => {
  it('places each status on the account → profile → apply → ITDA → State trail', () => {
    expect(trailPosition({ profile: {} }).current).toBe(1)
    expect(trailPosition({ profile }).current).toBe(2)
    expect(
      trailPosition({ profile, applications: [application('under_itda_review')] }),
    ).toMatchObject({
      current: 3,
      blocked: false,
    })
    expect(
      trailPosition({ profile, applications: [application('more_info_needed')] }),
    ).toMatchObject({
      current: 3,
      blocked: true,
    })
    expect(trailPosition({ profile, applications: [application('itda_verified')] }).current).toBe(4)
    expect(trailPosition({ profile, applications: [application('state_approved')] }).current).toBe(
      5,
    )
  })

  it('ignores withdrawn applications and uses the most recently updated one', () => {
    const applications = [
      application('withdrawn', { updatedAt: '2026-12-15T00:00:00Z' }),
      application('itda_verified', { updatedAt: '2026-12-12T00:00:00Z' }),
      application('submitted', { updatedAt: '2026-12-01T00:00:00Z' }),
    ]
    expect(trailPosition({ profile, applications }).current).toBe(4)
  })
})

describe('documentsToFix', () => {
  it('lists rejected and missing required documents', () => {
    const result = documentsToFix({
      requiredDocuments: ['Aadhaar card', 'Fee receipt', 'Caste certificate'],
      documents: [
        { type: 'Aadhaar card', verifiedStatus: 'verified' },
        { type: 'Fee receipt', verifiedStatus: 'rejected', remark: 'Blurred' },
      ],
    })
    expect(result.map(({ type }) => type)).toEqual(['Fee receipt', 'Caste certificate'])
    expect(result[0].document.remark).toBe('Blurred')
  })
})

describe('helpers', () => {
  it('profileIsComplete needs every field', () => {
    expect(profileIsComplete(profile)).toBe(true)
    expect(profileIsComplete({ ...profile, villageId: '' })).toBe(false)
    expect(profileIsComplete(null)).toBe(false)
  })

  it('daysUntil counts calendar days', () => {
    const today = new Date(2026, 11, 19, 22, 0)
    expect(daysUntil(new Date(2026, 11, 19, 1, 0), today)).toBe(0)
    expect(daysUntil(new Date(2026, 11, 25, 9, 0), today)).toBe(6)
    expect(daysUntil('not a date', today)).toBe(null)
  })
})
