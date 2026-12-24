import assert from 'node:assert/strict'
import test from 'node:test'

process.env.JWT_SECRET = 'a'.repeat(32)
process.env.JWT_REFRESH_SECRET = 'b'.repeat(32)
process.env.OTP_PEPPER = 'c'.repeat(32)
process.env.TOTP_ENCRYPTION_KEY = 'd'.repeat(32)
process.env.VIRUS_SCAN_REQUIRED = 'false'

const {
  configureVirusScanner,
  privateFilePath,
  privateFileStorageDirectory,
  removePrivateFile,
  savePrivateFile,
  validPrivateFilename,
} = await import('./privateFiles.js')

test('validates file signatures, stores under a random private filename, and invokes the scan hook', async () => {
  let scanned = false
  configureVirusScanner(async (buffer) => {
    scanned = buffer.subarray(0, 5).toString('ascii') === '%PDF-'
    return { clean: scanned }
  })

  const file = {
    originalname: 'application.pdf',
    mimetype: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7\nsample'),
    size: 15,
  }
  const filename = await savePrivateFile(file, ['application/pdf'])
  try {
    assert.equal(scanned, true)
    assert.equal(validPrivateFilename(filename), true)
    assert.equal(filename.includes('application'), false)
    assert.ok(privateFilePath(filename).startsWith(privateFileStorageDirectory))
  } finally {
    await removePrivateFile(filename)
  }
})

test('rejects mismatched magic bytes and infected files before storing them', async () => {
  const mismatch = {
    originalname: 'document.pdf',
    mimetype: 'application/pdf',
    buffer: Buffer.from('not a PDF'),
    size: 9,
  }
  await assert.rejects(savePrivateFile(mismatch, ['application/pdf']), {
    status: 400,
  })

  configureVirusScanner(async () => ({ clean: false }))
  const infected = {
    originalname: 'document.pdf',
    mimetype: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7\nsample'),
    size: 15,
  }
  await assert.rejects(savePrivateFile(infected, ['application/pdf']), {
    status: 400,
  })
})
