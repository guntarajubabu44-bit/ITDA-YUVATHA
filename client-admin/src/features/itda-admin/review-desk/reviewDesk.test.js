import { afterEach, describe, expect, it } from 'vitest'
import {
  builtInViews,
  canForward,
  documentChecklist,
  filterQueue,
  nextPendingDocument,
  queueParams,
  shortcutFor,
} from './reviewDesk'

const view = (id) => builtInViews.find((item) => item.id === id)
const item = (overrides) => ({
  id: 'a1',
  status: 'under_itda_review',
  documentCount: 2,
  verifiedDocumentCount: 2,
  mandal: 'Paderu',
  scheme: { id: 's1', title: 'Skills' },
  ...overrides,
})

describe('review desk queue', () => {
  it('only lets fully verified applications under review be forwarded', () => {
    expect(canForward(item())).toBe(true)
    expect(canForward(item({ verifiedDocumentCount: 1 }))).toBe(false)
    expect(canForward(item({ documentCount: 0, verifiedDocumentCount: 0 }))).toBe(false)
    expect(canForward(item({ status: 'submitted' }))).toBe(false)
  })

  it('filters by view, mandal and scheme', () => {
    const items = [
      item({ id: 'ready' }),
      item({ id: 'partial', verifiedDocumentCount: 0 }),
      item({ id: 'new', status: 'submitted', mandal: 'Araku' }),
      item({ id: 'done', status: 'itda_verified' }),
    ]
    expect(filterQueue(items, view('action')).map((entry) => entry.id)).toEqual([
      'ready',
      'partial',
      'new',
    ])
    expect(filterQueue(items, view('ready')).map((entry) => entry.id)).toEqual(['ready'])
    expect(
      filterQueue(items, view('action'), { mandal: 'Araku' }).map((entry) => entry.id),
    ).toEqual(['new'])
    expect(filterQueue(items, view('action'), { scheme: 'other' })).toEqual([])
  })

  it('asks the API only for parameters it already supports', () => {
    expect(queueParams(view('ready'), { q: 'APP-1', mandal: 'x' })).toEqual({
      page: 1,
      limit: 100,
      status: 'under_itda_review',
      q: 'APP-1',
    })
    expect(queueParams(view('action'), {})).toEqual({ page: 1, limit: 100 })
  })
})

describe('document checklist', () => {
  const application = {
    schemeId: { requiredDocuments: ['Income certificate', 'Caste certificate'] },
    documents: [
      { _id: 'd1', type: 'income certificate', verifiedStatus: 'verified' },
      { _id: 'd2', type: 'Photo', verifiedStatus: 'pending' },
    ],
  }

  it('lists required documents, flags missing ones and keeps extra uploads', () => {
    const rows = documentChecklist(application)
    expect(rows.map((row) => [row.type, row.required, row.document?._id || null])).toEqual([
      ['Income certificate', true, 'd1'],
      ['Caste certificate', true, null],
      ['Photo', false, 'd2'],
    ])
  })

  it('moves on to the next document that still needs a decision', () => {
    expect(nextPendingDocument(application, 'd1')?._id).toBe('d2')
    expect(
      nextPendingDocument({ documents: [{ _id: 'x', verifiedStatus: 'verified' }] }, 'x'),
    ).toBeNull()
  })
})

describe('keyboard shortcuts', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  function press(key, target = document.body, extra = {}) {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, ...extra })
    Object.defineProperty(event, 'target', { value: target })
    return shortcutFor(event)
  }

  it('maps J, K, V, R and F', () => {
    expect(['j', 'k', 'v', 'r', 'f', 'J'].map((key) => press(key))).toEqual([
      'next',
      'previous',
      'verify',
      'reject',
      'forward',
      'next',
    ])
  })

  it('stays out of the way while typing, with modifiers, or under a dialog', () => {
    const textarea = document.createElement('textarea')
    expect(press('v', textarea)).toBeNull()
    expect(press('k', document.body, { ctrlKey: true })).toBeNull()
    const dialog = document.createElement('div')
    dialog.setAttribute('role', 'dialog')
    document.body.append(dialog)
    expect(press('f')).toBeNull()
  })
})
