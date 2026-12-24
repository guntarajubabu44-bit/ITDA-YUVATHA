import assert from 'node:assert/strict'
import test from 'node:test'
import Application from './Application.js'

test('scheme applications have a unique student and scheme index', () => {
  const index = Application.schema.indexes().find(
    ([keys, options]) => keys.studentId === 1 && keys.schemeId === 1 && options.unique,
  )
  assert.ok(index)
})

