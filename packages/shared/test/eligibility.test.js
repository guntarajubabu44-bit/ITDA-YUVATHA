import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ageOn,
  answersFromProfile,
  evaluateSchemeEligibility,
  rankSchemes,
} from '../src/eligibility.js'

const scheme = {
  id: 's1',
  endDate: '2027-01-31',
  eligibility: {
    ageRange: { min: 18, max: 30 },
    categories: ['ST'],
    education: ['Degree', 'Intermediate'],
    districts: [{ id: 'd1', name: 'Alluri Sitharama Raju' }],
    itdas: [{ id: 'i1', name: 'Paderu', code: 'PDR' }],
  },
}

const allMet = { age: 22, category: 'ST', education: 'degree', districtId: 'd1', itdaId: 'i1' }

test('every rule met gives 100% and eligible', () => {
  const result = evaluateSchemeEligibility(allMet, scheme)
  assert.equal(result.eligible, true)
  assert.equal(result.matchPercent, 100)
  assert.deepEqual(result.missing, [])
})

test('education matching ignores case and surrounding spaces, like the server', () => {
  const result = evaluateSchemeEligibility({ ...allMet, education: '  INTERMEDIATE ' }, scheme)
  assert.equal(result.eligible, true)
})

test('unmet and unknown rules are reported as missing with their limits', () => {
  const result = evaluateSchemeEligibility({ ...allMet, age: 35, itdaId: '' }, scheme)
  assert.equal(result.eligible, false)
  assert.equal(result.matchPercent, 60)
  assert.deepEqual(
    result.missing.map(({ key, met }) => [key, met]),
    [
      ['age', false],
      ['itda', null],
    ],
  )
  assert.equal(result.missing[0].min, 18)
  assert.deepEqual(result.missing[1].allowed, ['Paderu'])
})

test('a scheme with no rules matches everyone', () => {
  const result = evaluateSchemeEligibility({}, { eligibility: {} })
  assert.equal(result.eligible, true)
  assert.equal(result.matchPercent, 100)
})

test('open-ended age ranges are honoured', () => {
  const minimumOnly = { eligibility: { ageRange: { min: 21 } } }
  assert.equal(evaluateSchemeEligibility({ age: 20 }, minimumOnly).eligible, false)
  assert.equal(evaluateSchemeEligibility({ age: 60 }, minimumOnly).eligible, true)
})

test('ageOn counts birthdays correctly and rejects future dates', () => {
  const today = new Date(2026, 11, 19)
  assert.equal(ageOn('2004-12-19', today), 22)
  assert.equal(ageOn('2004-12-20', today), 21)
  assert.equal(ageOn('2030-01-01', today), null)
  assert.equal(ageOn('', today), null)
})

test('answersFromProfile maps the student profile fields', () => {
  const answers = answersFromProfile(
    {
      dateOfBirth: '2004-01-01',
      category: 'ST',
      education: 'Degree',
      districtId: 'd1',
      itdaId: 'i1',
    },
    new Date(2026, 11, 19),
  )
  assert.deepEqual(answers, { ...allMet, education: 'Degree', mandalId: '' })
})

test('target ITDA and mandal constraints are evaluated with the other rules', () => {
  const result = evaluateSchemeEligibility(
    { ...allMet, mandalId: 'm1' },
    { ...scheme, targetItda: { id: 'i1', name: 'Paderu' }, targetMandal: { id: 'm1', name: 'Mandal One' } },
  )
  assert.equal(result.eligible, true)
  assert.equal(result.matchPercent, 100)

  const outside = evaluateSchemeEligibility(
    { ...allMet, mandalId: 'm2' },
    { ...scheme, targetItda: { id: 'i1' }, targetMandal: { id: 'm1', name: 'Mandal One' } },
  )
  assert.equal(outside.eligible, false)
  assert.deepEqual(outside.missing.map(({ key }) => key), ['mandal'])
})

test('rankSchemes puts eligible schemes first, then higher matches', () => {
  const other = { id: 's2', endDate: '2027-01-01', eligibility: { categories: ['SC'] } }
  const open = { id: 's3', endDate: '2027-06-01', eligibility: {} }
  const ranked = rankSchemes(allMet, [other, scheme, open]).map(({ scheme: item }) => item.id)
  assert.deepEqual(ranked, ['s1', 's3', 's2'])
})
