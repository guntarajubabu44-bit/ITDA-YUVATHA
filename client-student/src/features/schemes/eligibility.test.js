import { describe, expect, it } from 'vitest'
import { getSchemeEligibility } from './eligibility'

const profile = {
  dateOfBirth: '2000-01-01',
  gender: 'female',
  category: 'ST',
  education: 'degree',
  districtId: 'district-1',
  mandalId: 'mandal-1',
  villageId: 'village-1',
  itdaId: 'itda-1',
  address: 'Village address',
}

const scheme = {
  eligibility: {
    ageRange: { min: 18, max: 30 },
    categories: ['ST'],
    education: ['Degree'],
    districts: [{ id: 'district-1', name: 'District' }],
    itdas: [{ id: 'itda-1', name: 'ITDA' }],
  },
}

describe('getSchemeEligibility', () => {
  it('accepts a complete profile matching every configured rule', () => {
    expect(getSchemeEligibility(profile, scheme)).toEqual({ eligible: true, reasons: [] })
  })

  it('requires a complete profile before evaluating scheme rules', () => {
    expect(getSchemeEligibility(null, scheme)).toEqual({
      eligible: false,
      reasons: [{ key: 'profile' }],
    })
  })

  it('returns each rule a complete profile does not satisfy', () => {
    const result = getSchemeEligibility(
      {
        ...profile,
        dateOfBirth: '1990-01-01',
        category: 'OC',
        education: '10th',
        districtId: 'district-2',
        itdaId: 'itda-2',
      },
      scheme,
    )

    expect(result.eligible).toBe(false)
    expect(result.reasons.map(({ key }) => key)).toEqual([
      'age',
      'category',
      'education',
      'district',
      'itda',
    ])
  })
})
