import test from 'node:test'
import assert from 'node:assert/strict'
import { activityKey, threadList, threadSignal, threadWorking } from '../src/client/native-threads.js'

const ids = rows => rows.map(row => row.id)

test('new activity moves a current part below pins, with stable ties and saved previews', () => {
  const items = [{ id: 'a', sessionId: 'a2' }, { id: 'b' }, { id: 'c', pinned: true }, { id: 'd' }]
  const sessions = { byId: { a: { updatedAt: 999 }, a2: { updatedAt: 1 }, b: { updatedAt: 2 } } }
  const sorted = () => ids(threadList(items, [], activityKey(items, sessions), { d: { lastAt: 2 } }).top)
  assert.deepEqual(sorted(), ['c', 'b', 'd', 'a'])
  sessions.byId.a2.updatedAt = 3
  assert.deepEqual(sorted(), ['c', 'a', 'b', 'd'])
  items[0].pinned = true
  items[2].pinOrder = 1
  assert.deepEqual(sorted(), ['c', 'a', 'b', 'd'])
})

test('a pinned room appears once above folders and returns to its original folder on unpin', () => {
  const items = [{ id: 'a', lastAt: 8 }, { id: 'b', lastAt: 12 }, { id: 'c', lastAt: 20 }]
  const folders = [{ id: 'f', members: ['a', 'b'], folded: true }]
  const sort = () => threadList(items, folders, '0,0,0')
  items[0].pinned = true
  assert.deepEqual(ids(sort().top), ['a', 'c'])
  assert.deepEqual(ids(sort().groups[0].items), ['b'])
  items[0].pinned = false
  assert.deepEqual(ids(sort().groups[0].items), ['b', 'a'])
  assert.deepEqual(ids(sort().top), ['c'])
  assert.equal(sort().groups[0].folder.folded, true)
})

test('group jobs stay on their group, and unread completion clears on opening', () => {
  const work = { bots: { b: { roomId: 'g' }, c: {} }, rooms: { g: [{ botId: 'b' }] } }
  assert.equal(threadWorking(work, 'g', true), true)
  assert.equal(threadWorking(work, 'b', false), false)
  assert.equal(threadWorking(work, 'c', false), true)
  assert.equal(threadSignal({ running: true, pending: true }), 'waiting')
  assert.equal(threadSignal({ running: true, active: true }), 'running')
  assert.equal(threadSignal({ running: false, unread: true }), 'unread')
  assert.equal(threadSignal({ unread: true, active: true }), null)
  assert.equal(threadSignal({}), null)
})
