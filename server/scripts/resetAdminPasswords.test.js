import assert from 'node:assert/strict'
import { PassThrough } from 'node:stream'
import { test } from 'node:test'
import { promptLine, selectedAdminRoles } from './resetAdminPasswords.js'

test('limits the reset scope to the requested administrator role', () => {
  assert.deepEqual(selectedAdminRoles(['--role', 'super_admin']), ['super_admin'])
})

test('rejects unknown administrator reset roles', () => {
  assert.throws(() => selectedAdminRoles(['--role', 'student']), /Choose one role/)
})

test('reads the final confirmation line using the promises readline interface', async () => {
  const input = new PassThrough()
  const output = new PassThrough()
  const answer = promptLine('Confirm: ', input, output)

  input.write('RESET ALL 4 ADMIN PASSWORDS\n')

  assert.equal(await answer, 'RESET ALL 4 ADMIN PASSWORDS')
  input.destroy()
  output.destroy()
})
