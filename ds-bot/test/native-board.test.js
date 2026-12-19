import { test } from 'node:test'
import assert from 'node:assert/strict'
import { teamWeek } from '../src/client/native-board.js'

test('the dashboard counts only local Bots and their rooms within the displayed week', () => {
  const week = teamWeek({
    now: '2026-12-19 12',
    owners: [{ kind: 'agent' }, { kind: 'bot' }, { kind: 'room' }],
    rows: [
      ['2026-12-19 10', 0, 0, 0, 700, 0, 0, 0, 1],
      ['2026-12-19 10', 1, 0, 0, 22, 0, 0, 2, 1],
      ['2026-12-13 02', 2, 0, 0, 10, 0, 0, 3, 1],
      ['2026-12-12 23', 1, 0, 0, 90, 0, 0, 0, 1],
    ],
  })
  assert.equal(week.total.total, 37)
  assert.deepEqual(week.buckets.map(bucket => bucket.sum.total), [13, 0, 0, 0, 0, 0, 24])
  assert.equal(week.owners.has(0), false)
})
