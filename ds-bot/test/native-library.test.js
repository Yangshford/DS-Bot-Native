import test from 'node:test'
import assert from 'node:assert/strict'
import { entryLimit, loadLibrary, splitProfile } from '../src/client/native-library.js'
import { memberStates } from '../src/client/native-threads.js'

test('library shows personal and room entries even without shared entries and deduplicates shared memory', async () => {
  const targets = ['a', 'b', 'offline', 'room'].map(id => ({ name: id, id, scope: id === 'room' ? 'group' : 'own' }))
  const read = async id => {
    if (id === 'offline') throw Error()
    return { entries: id === 'room' ? [{ scope: 'group' }] : [{ scope: 'own' }, { scope: 'team' }, { scope: 'own', expired: true }] }
  }
  const result = await loadLibrary(targets, read, new AbortController().signal)
  assert.deepEqual(result.failed, ['offline'])
  assert.deepEqual(result.rows.map(r => r.scope), ['own', 'team', 'own', 'group'])
  assert.deepEqual(result.rows.map(r => r.owner), ['a', 'a', 'b', 'room'])
})

test('Markdown is split at headings and safe boundaries without losing text', () => {
  const body = '字'.repeat(297) + '🌱'.repeat(380)
  const parts = splitProfile('# A\n' + body + '\n## B\n- Example')
  assert.ok(parts.every(s => s.length <= entryLimit && s.isWellFormed()))
  assert.equal(parts.at(-1), 'B：Example')
  assert.equal(parts.slice(0, -1).map(s => s.slice(2)).join(''), body)
})

test('live board combines actual member and room work, session parts, approvals and completion', () => {
  const roster = { bots: [{ id: 'a', sessionId: 'a2' }, { id: 'b' }], rooms: [{ id: 'r' }] }
  const status = new Map()
  const sessions = { byId: {} }
  const view = work => memberStates(roster, status, sessions, work)
  assert.equal(view({}), '000')
  assert.equal(view({ rooms: { r: [{ botId: 'b' }] } }), '011')
  assert.equal(view({ bots: { a: {} }, activeRooms: ['r'] }), '101')
  assert.equal(view({ turns: { a2: 45 }, approvals: [{ botId: 'b', roomId: 'r' }] }), '122')
  sessions.byId.a2 = { running: true }
  assert.equal(view({}), '100')
  status.set('a2', { pendingInteraction: {} })
  assert.equal(view({}), '200')
  status.clear()
  sessions.byId.a2.running = false
  assert.equal(view({}), '000')
})
