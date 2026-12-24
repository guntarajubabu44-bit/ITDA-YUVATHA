import assert from 'node:assert/strict'
import test from 'node:test'
import { sanitizeInput } from './sanitizeInput.js'

test('sanitizes Mongo operators and XSS payloads in body, query, and params', async () => {
  const request = Object.create({
    get() {
      return ''
    },
    get query() {
      return { search: '<script>alert(1)</script>', $where: 'malicious' }
    },
  })
  request.body = { name: '<script>alert(1)</script>', filter: { $ne: null } }
  request.params = { id: '<img src=x onerror=alert(1)>' }
  const response = {}

  await new Promise((resolve, reject) => {
    sanitizeInput(request, response, (error) => (error ? reject(error) : resolve()))
  })

  assert.equal(Object.hasOwn(request, 'query'), true)
  assert.equal(Object.hasOwn(request.query, '$where'), false)
  assert.equal(Object.hasOwn(request.body.filter, '$ne'), false)
  assert.doesNotMatch(request.body.name, /<script>/i)
  assert.doesNotMatch(request.query.search, /<script>/i)
  assert.doesNotMatch(request.params.id, /<img/i)
})
