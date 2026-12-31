import { test } from 'node:test'
import assert from 'node:assert/strict'
import { keepMemory, instructionsOf, splitInstructions, originOf, historyMatch } from '../src/client/native-library.js'
import { shortUntil } from '../src/host/native-memory.js'

test('Native calendar uses inclusive dates and respects an earlier expiry', () => {
  assert.equal(shortUntil('2026-12-26'), '2027-01-01')
  assert.equal(shortUntil('2028-02-25'), '2028-03-02')
  assert.equal(shortUntil('2026-12-26', '2026-12-27'), '2026-12-27')
})

test('old source labels do not imply who initiated a write', () => {
  assert.equal(originOf('group "Example" #42'), 'chat')
  assert.equal(originOf('memory panel'), 'panel')
  assert.equal(originOf('user confirmed'), 'confirmed')
  assert.equal(originOf(null), 'unknown')
  const text = '# Notes\nKeep all old formatting.\n'
  assert.equal(instructionsOf(...splitInstructions(text)), text)
  assert.deepEqual(splitInstructions(instructionsOf(text, 'Approve first')), [text, 'Approve first'])
  assert.deepEqual(splitInstructions(instructionsOf('', 'Approve first')), ['', 'Approve first'])
})

test('write log lookup rejects stale, removed and other-scope matches', () => {
  const row = { scope: 'team', entryId: 'abcd', text: 'saved', op: 'add' }
  const entry = { scope: row.scope, id: row.entryId, text: row.text }
  assert.equal(historyMatch([row], entry), row)
  for (const patch of [{ scope: 'own' }, { text: 'old' }, { op: 'remove' }, { restored: true }]) {
    assert.equal(historyMatch([{ ...row, ...patch }], entry), null)
  }
})

test('weekly confirmation promotes existing short-term or expired entries without duplicates', async () => {
  const target = { id: 'b2', scope: 'own' }
  const row = { text: 'Use headings', scope: 'own', until: '2026-12-27' }
  const writes = []
  const actions = { memoryEdit: (...args) => writes.push(args) }
  for (const expired of [false, true]) {
    row.expired = expired
    assert.equal(await keepMemory(actions, target, [row], 'Use headings', 'long', 'weekly'), true)
    assert.deepEqual(writes.pop(), ['b2', row, row.text, 'long', 'weekly'])
  }
  assert.equal(await keepMemory(actions, target, [{ ...row, expired: false, until: null }], row.text, 'short', 'manual'), false)
})
