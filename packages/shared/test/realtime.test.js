import test from 'node:test'
import assert from 'node:assert/strict'
import { REALTIME_EVENTS, realtimeRooms, reconnectDelay } from '../src/realtime.js'

test('names the rooms the server joins from the verified token', () => {
  assert.equal(realtimeRooms.student('a1'), 'student:a1')
  assert.equal(realtimeRooms.itda('i1'), 'itda:i1')
  assert.equal(realtimeRooms.state('s1'), 'state:s1')
  assert.equal(realtimeRooms.super, 'super')
})

test('uses dotted event names', () => {
  assert.deepEqual(Object.values(REALTIME_EVENTS), [
    'application.created',
    'application.status_changed',
    'document.verified',
    'notification.created',
    'report.ready',
    'student.registered',
  ])
})

test('backs off exponentially with jitter up to the maximum', () => {
  assert.equal(reconnectDelay(0, { random: () => 0 }), 500)
  assert.equal(reconnectDelay(0, { random: () => 1 }), 1000)
  assert.equal(reconnectDelay(3, { random: () => 1 }), 8000)
  assert.equal(reconnectDelay(20, { random: () => 1 }), 30_000)
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const delay = reconnectDelay(attempt)
    assert.ok(delay >= 500 && delay <= 30_000)
  }
})
