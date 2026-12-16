import assert from 'node:assert/strict'
import test from 'node:test'
import mongoose from 'mongoose'
import Itda from '../models/Itda.js'
import State from '../models/State.js'
import { authorizeRoles, scopeGuard } from './authenticate.js'

function queryResult(value) {
  return {
    select() {
      return this
    },
    async lean() {
      return value
    },
  }
}

function responseRecorder() {
  return {
    statusCode: 200,
    status(code) {
      this.statusCode = code
      return this
    },
    json(body) {
      this.body = body
      return this
    },
  }
}

test('ITDA scope guard rejects an explicitly requested different ITDA', async () => {
  const originalFindById = Itda.findById
  const ownItdaId = new mongoose.Types.ObjectId()
  Itda.findById = () => queryResult({ _id: ownItdaId, code: 'paderu', stateId: null })
  const request = {
    user: { role: 'itda_admin', assignedItda: ownItdaId, itdaId: 'paderu' },
    params: {},
    query: {},
    body: { target: { itdaIds: ['nellore'] } },
  }
  const response = responseRecorder()
  let nextCalled = false

  try {
    await scopeGuard(request, response, () => {
      nextCalled = true
    })
    assert.equal(response.statusCode, 403)
    assert.equal(nextCalled, false)
  } finally {
    Itda.findById = originalFindById
  }
})

test('state scope guard rejects an ITDA outside the assigned state', async () => {
  const originalStateFindById = State.findById
  const originalItdaFind = Itda.find
  const assignedStateId = new mongoose.Types.ObjectId()
  const assignedItdaId = new mongoose.Types.ObjectId()
  State.findById = () => queryResult({ _id: assignedStateId, code: 'AP' })
  Itda.find = () => queryResult([{ _id: assignedItdaId, code: 'paderu' }])
  const request = {
    user: { role: 'state_admin', assignedState: assignedStateId },
    params: {},
    query: {},
    body: { target: { itdaIds: ['nellore'] } },
  }
  const response = responseRecorder()
  let nextCalled = false

  try {
    await scopeGuard(request, response, () => {
      nextCalled = true
    })
    assert.equal(response.statusCode, 403)
    assert.equal(nextCalled, false)
  } finally {
    State.findById = originalStateFindById
    Itda.find = originalItdaFind
  }
})

test('super administrator role gate excludes state and ITDA administrators', () => {
  const gate = authorizeRoles('super_admin')
  const response = responseRecorder()
  let nextCalled = false

  gate({ user: { role: 'state_admin' } }, response, () => {
    nextCalled = true
  })

  assert.equal(response.statusCode, 403)
  assert.equal(nextCalled, false)

  gate({ user: { role: 'super_admin' } }, response, () => {
    nextCalled = true
  })
  assert.equal(nextCalled, true)
})

test('state administrator role gate excludes ITDA and Super Admin accounts', () => {
  const gate = authorizeRoles('state_admin')
  const response = responseRecorder()
  let nextCalled = false

  gate({ user: { role: 'itda_admin' } }, response, () => {
    nextCalled = true
  })

  assert.equal(response.statusCode, 403)
  assert.equal(nextCalled, false)

  gate({ user: { role: 'super_admin' } }, response, () => {
    nextCalled = true
  })
  assert.equal(response.statusCode, 403)

  gate({ user: { role: 'state_admin' } }, response, () => {
    nextCalled = true
  })
  assert.equal(nextCalled, true)
})
