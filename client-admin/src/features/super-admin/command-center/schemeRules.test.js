import { describe, expect, it } from 'vitest'
import {
  emptyScheme,
  previewEligibility,
  ruleSummary,
  schemePayload,
  schemeProblems,
} from './schemeRules'

const complete = {
  ...emptyScheme,
  title: 'Skills grant',
  department: 'Tribal Welfare',
  description: 'Training support',
  benefits: 'Fees paid',
  startDate: '2027-01-01',
  endDate: '2027-03-31',
  category: 'employment',
  ageMin: '18',
  ageMax: '30',
  categories: ['ST'],
  education: 'Intermediate, Degree',
  districts: ['d1'],
  requiredDocuments: 'Income certificate\nCaste certificate',
}

describe('scheme builder rules', () => {
  it('builds the same body the schemes page sends, as a draft', () => {
    expect(schemePayload(complete)).toEqual({
      title: 'Skills grant',
      department: 'Tribal Welfare',
      category: 'employment',
      schemeType: 'government',
      targetItdaId: null,
      targetMandalId: null,
      description: 'Training support',
      benefits: 'Fees paid',
      availableSeats: null,
      selectionCriteria: '',
      contactDetails: '',
      startDate: '2027-01-01',
      endDate: '2027-03-31',
      status: 'draft',
      requiredDocuments: ['Income certificate', 'Caste certificate'],
      eligibility: {
        ageRange: { min: 18, max: 30 },
        categories: ['ST'],
        education: ['Intermediate', 'Degree'],
        districts: ['d1'],
        itdas: [],
      },
    })
  })

  it('reports the problems the API would reject', () => {
    expect(schemeProblems(complete)).toEqual([])
    expect(schemeProblems({ ...complete, ageMin: '40' })).toContain(
      'Maximum age must be at least the minimum age.',
    )
    expect(schemeProblems({ ...complete, endDate: '2026-12-01' })).toContain(
      'The end date must be on or after the start date.',
    )
    expect(schemeProblems({ ...complete, ageMax: '17.5' })).toContain(
      'Maximum age must be a whole number from 0 to 120.',
    )
    expect(schemeProblems(emptyScheme)).toHaveLength(6)
  })

  it('describes the rules in plain language', () => {
    expect(ruleSummary(complete, { districts: { d1: 'Alluri Sitharama Raju' } })).toEqual([
      'Aged 18 to 30',
      'Category ST',
      'Education: Intermediate or Degree',
      'Living in Alluri Sitharama Raju district',
    ])
    expect(ruleSummary(emptyScheme)).toEqual([])
  })

  it('previews a sample applicant against the draft rules', () => {
    const applicant = {
      age: '22',
      category: 'ST',
      education: 'degree',
      districtId: 'd1',
      itdaId: '',
    }
    expect(previewEligibility(complete, applicant).eligible).toBe(true)
    const tooOld = previewEligibility(complete, { ...applicant, age: '31' })
    expect(tooOld.eligible).toBe(false)
    expect(tooOld.missing.map((rule) => [rule.key, rule.met])).toEqual([['age', false]])
    expect(previewEligibility(complete, { ...applicant, category: '' }).missing[0]).toMatchObject({
      key: 'category',
      met: null,
    })
  })
})
