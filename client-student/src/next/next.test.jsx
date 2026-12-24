import { describe, expect, it } from 'vitest'
import i18n from '../i18n'
import { NS } from './i18n'
import { describeMissing } from './components/MatchSummary'
import { educationOptions, itdaOptions } from './components/SchemeFinder'
import { deleteDraft, draftKey, listDrafts, loadDraft, saveDraft } from './lib/drafts'
import { validateStep } from './pages/ProfileWizard'
import { checkDocument } from './pages/ApplyFlow'
import { timelineItems } from './pages/Tracker'

const t = i18n.getFixedT('en', NS)
const policy = { min: 18, max: 30 }

describe('translations', () => {
  it('falls back to English for keys not yet translated into Telugu or Hindi', () => {
    expect(i18n.getFixedT('hi', NS)('landing.hero.find')).toBe('Check my schemes')
    expect(i18n.getFixedT('te', NS)('common.languages.te')).toBe('తెలుగు')
  })
})

describe('describeMissing', () => {
  it('writes each unmet rule as a plain sentence', () => {
    expect(describeMissing(t, { key: 'age', met: false, min: 18, max: 30 })).toBe(
      'Age must be 18 to 30',
    )
    expect(describeMissing(t, { key: 'age', met: false, min: 21, max: null })).toBe(
      'Age must be at least 21',
    )
    expect(describeMissing(t, { key: 'category', met: false, allowed: ['SC', 'ST'] })).toBe(
      'Only for category: SC, ST',
    )
    expect(describeMissing(t, { key: 'itda', met: null, allowed: ['Paderu'] })).toBe(
      'Tell us your ITDA area',
    )
  })
})

describe('Scheme Finder options', () => {
  const schemes = [
    { eligibility: { education: ['degree', 'B.Tech'], itdas: [{ id: 'i1', name: 'Paderu' }] } },
    {
      eligibility: {
        education: ['Degree'],
        itdas: [
          { id: 'i1', name: 'Paderu' },
          { id: 'i2', code: 'KRP' },
        ],
      },
    },
  ]

  it('adds education levels named by schemes without case duplicates', () => {
    const options = educationOptions(schemes)
    expect(options.filter((option) => option.toLowerCase() === 'degree')).toHaveLength(1)
    expect(options).toContain('B.Tech')
  })

  it('takes ITDA options from the schemes so their ids match the rules', () => {
    expect(itdaOptions(schemes)).toEqual([
      { value: 'i1', label: 'Paderu' },
      { value: 'i2', label: 'KRP' },
    ])
  })
})

describe('profile wizard validation', () => {
  const values = {
    fullName: 'Sita',
    email: '',
    dateOfBirth: '2002-05-14',
    gender: 'female',
    category: 'ST',
    education: 'Degree',
    districtId: 'd1',
    mandalId: 'm1',
    villageId: '',
    address: '',
  }

  it('checks age against the eligibility policy', () => {
    expect(validateStep('personal', values, null, policy, t)).toEqual({})
    const errors = validateStep(
      'personal',
      { ...values, dateOfBirth: '1980-01-01', email: 'bad' },
      null,
      policy,
      t,
    )
    expect(errors.dateOfBirth).toBe('You must be 18 to 30 years old.')
    expect(errors.email).toMatch(/valid email/)
  })

  it('requires the full location', () => {
    expect(Object.keys(validateStep('location', values, null, policy, t))).toEqual([
      'villageId',
      'address',
    ])
  })

  it('accepts only small JPG or PNG photos', () => {
    const gif = new File(['x'], 'a.gif', { type: 'image/gif' })
    const big = new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'a.png', { type: 'image/png' })
    expect(validateStep('photo', values, gif, policy, t).photo).toBe('Choose a JPG or PNG photo.')
    expect(validateStep('photo', values, big, policy, t).photo).toBe(
      'The photo must be 2 MB or smaller.',
    )
    expect(validateStep('photo', values, null, policy, t)).toEqual({})
  })
})

describe('application documents', () => {
  it('accepts PDF and JPG up to 2 MB, like the server', () => {
    expect(checkDocument(new File(['x'], 'a.pdf', { type: 'application/pdf' }), 'Aadhaar', t)).toBe(
      '',
    )
    expect(checkDocument(new File(['x'], 'a.png', { type: 'image/png' }), 'Aadhaar', t)).toMatch(
      /JPG photo or a PDF/,
    )
  })
})

describe('tracker timeline', () => {
  it('lists newest first and labels automatic ITDA decisions', () => {
    const items = timelineItems(
      {
        timeline: [
          { status: 'submitted', at: '2026-12-01T10:00:00Z', remark: '', by: 'Sita' },
          {
            status: 'itda_verified',
            at: '2026-12-01T16:00:00Z',
            remark:
              'No ITDA decision within 5 hours, so the application was forwarded for State review automatically.',
            by: 'Officer',
          },
        ],
      },
      t,
      'en',
    )
    expect(items.map((item) => item.title)).toEqual(['Verified by ITDA', 'Submitted'])
    expect(JSON.stringify(items[0].description)).toContain(
      'Decided automatically by the system because ITDA did not act in time.',
    )
  })
})

describe('drafts', () => {
  it('saves, lists, loads and deletes drafts even without IndexedDB', async () => {
    const key = draftKey('apply', 'user-1', 'scheme-1')
    expect(key).toBe('apply:user-1:scheme-1')
    await saveDraft(key, { schemeId: 'scheme-1', step: 1 })
    expect((await loadDraft(key)).value).toEqual({ schemeId: 'scheme-1', step: 1 })
    expect((await listDrafts('apply:user-1:')).map((draft) => draft.key)).toEqual([key])
    expect(await listDrafts('apply:user-2:')).toEqual([])
    await deleteDraft(key)
    expect(await loadDraft(key)).toBe(null)
  })
})
