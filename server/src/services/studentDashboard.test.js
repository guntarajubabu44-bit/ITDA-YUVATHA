import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  calculateStudentProfileCompleteness,
  isSchemeEligibleForStudent,
  summarizeStudentApplications,
} from './studentDashboard.js'

describe('live student dashboard data', () => {
  it('calculates profile completeness from saved account and profile fields', () => {
    const result = calculateStudentProfileCompleteness(
      { fullName: 'Student', mobile: '9000000000', qualification: 'degree' },
      { dob: new Date('2000-01-01'), gender: 'female', itdaId: 'paderu' },
    )

    assert.equal(result, 60)
  })

  it('summarizes actual application workflow states', () => {
    assert.deepEqual(summarizeStudentApplications([
      { status: 'submitted' },
      { status: 'under_itda_review' },
      { status: 'more_info_needed' },
      { status: 'state_approved' },
      { status: 'state_rejected' },
    ]), {
      total: 5,
      applied: 1,
      under_review: 2,
      shortlisted: 0,
      selected: 1,
      rejected: 1,
    })
  })

  it('filters live schemes using the student profile and account details', () => {
    const student = {
      user: { dateOfBirth: '2000-01-01', qualification: 'Degree', itdaId: 'paderu' },
      profile: { category: 'ST', district: { _id: 'district-1', name: 'District' }, itdaId: { _id: 'itda-1', code: 'paderu' } },
    }
    const scheme = {
      eligibility: {
        ageRange: { min: 18, max: 30 },
        categories: ['ST'],
        education: ['degree'],
        districts: [{ _id: 'district-1', name: 'District' }],
        itdas: [{ _id: 'itda-1', code: 'paderu' }],
      },
    }

    assert.equal(isSchemeEligibleForStudent(scheme, student.user, student.profile), true)
    assert.equal(isSchemeEligibleForStudent({
      ...scheme,
      eligibility: { ...scheme.eligibility, categories: ['BC'] },
    }, student.user, student.profile), false)
  })
})
