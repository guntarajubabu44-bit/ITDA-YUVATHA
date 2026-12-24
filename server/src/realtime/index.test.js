import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createEventBuffer,
  queueApplicationStatusChanged,
  realtimeRooms,
} from './index.js'

test('keeps a State decision in admin rooms until ITDA releases it to the student', async () => {
  const emitted = []
  const io = {
    emit() {},
    to(rooms) {
      return {
        emit(event, payload) {
          emitted.push({ rooms, event, payload })
        },
      }
    },
  }
  const application = {
    _id: 'application-1',
    applicationNo: 'YUV-2026-000001',
    status: 'state_approved',
    studentId: 'student-1',
    itdaId: null,
  }
  const buffer = createEventBuffer()

  await queueApplicationStatusChanged(buffer, application, {
    fromStatus: 'itda_verified',
    source: io,
    includeStudent: false,
  })
  buffer.flush(io)

  assert.equal(emitted.length, 1)
  assert.equal(emitted[0].rooms.includes(realtimeRooms.student('student-1')), false)
  assert.equal(emitted[0].rooms.includes(realtimeRooms.super), true)
})
