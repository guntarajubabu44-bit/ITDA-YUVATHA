import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { inspectYouthDocument } from './youthDocuments.js'

describe('student document validation', () => {
  it('accepts a PDF only when the content signature matches its declared type', () => {
    const { format, contentType } = inspectYouthDocument(Buffer.from('%PDF-1.7 sample'), 'application/pdf')
    assert.deepEqual({ format, contentType }, {
      format: 'pdf',
      contentType: 'application/pdf',
    })
  })

  it('rejects mismatched and unsupported file contents', () => {
    assert.throws(
      () => inspectYouthDocument(Buffer.from('%PDF-1.7 sample'), 'image/png'),
      /does not match its contents/,
    )
    assert.throws(
      () => inspectYouthDocument(Buffer.from('<svg></svg>'), 'image/svg+xml'),
      /does not match its contents/,
    )
  })
})
