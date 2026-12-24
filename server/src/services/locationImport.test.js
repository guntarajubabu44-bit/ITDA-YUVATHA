import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { parseCsv, parseMultipartLocationUpload } from './locationImport.js'

describe('location CSV upload parsing', () => {
  it('parses quoted commas and UTF-8 multipart file content', () => {
    const csv = '\uFEFFLGD Code,Name,Mandal_LGD_Code\r\n101,"North, East",201\r\n'
    const boundary = 'test-boundary'
    const body = Buffer.from(
      [
        `--${boundary}\r\nContent-Disposition: form-data; name="type"\r\n\r\npanchayats\r\n`,
        `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="places.csv"\r\nContent-Type: text/csv\r\n\r\n${csv}\r\n`,
        `--${boundary}--\r\n`,
      ].join(''),
    )

    const upload = parseMultipartLocationUpload(body, `multipart/form-data; boundary=${boundary}`)
    assert.equal(upload.type, 'panchayats')
    assert.deepEqual(parseCsv(upload.csv), [
      { lgdcode: '101', name: 'North, East', mandallgdcode: '201' },
    ])
  })

  it('rejects malformed or incomplete CSV input', () => {
    assert.throws(() => parseCsv(''), /non-empty CSV/)
    assert.throws(() => parseCsv('lgdCode,name\n101'), /wrong number of columns/)
    assert.throws(
      () => parseMultipartLocationUpload(Buffer.from(''), 'multipart/form-data'),
      /boundary/,
    )
  })
})
