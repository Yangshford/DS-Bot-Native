import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { activeOwner, bindTwin, emptyTwin, install } from '../src/host/native-twin.js'

export async function fixture() {
  const home = await mkdtemp(join(tmpdir(), 'native-twin-'))
  const rt = { home, isPrivate: () => false, config: { nativeMemory: true }, load: async () => {}, teamWriteLease: () => 1, assertTeamWriteLease() {},
    botOf: id => ['a','b','c'].includes(id) && { id, name: id }, isMain: id => ['a','b'].includes(id) }
  install(rt)
  return rt
}
test('Bind the chosen Main without falling through on demotion', () => {
  const data = emptyTwin()
  const rt = { botOf: () => ({}), isMain: id => id === 'b' }
  assert.throws(() => bindTwin(rt, data, 'c'))
  bindTwin(rt, data, 'b')
  assert.equal(activeOwner(rt, data), 'b')
  rt.isMain = id => id === 'a'
  assert.equal(activeOwner(rt, data), null)
  assert.throws(() => bindTwin(rt, data, 'a'))
})
test('Persist a single owner, reject stale saves and preserve a restart', async () => {
  const rt = await fixture()
  const cmd = { op: 'bind', revision: 0, id: 'b' }
  await rt.nativeTwin(cmd)
  await assert.rejects(rt.nativeTwin(cmd))
  install(rt)
  assert.deepEqual(await rt.nativeTwin({ op: 'status' }), { active: 'b' })
  assert.equal(JSON.parse(await readFile(join(rt.home, 'chief/chief-v1.json'))).revision, 1)
})

import { excluded, ownText, sessions } from '../src/host/twin-sources.js'
test('Scope includes normal sessions, excludes child runs and filters external evidence', async () => {
  const rt = { ctx: { sessionQuery: { listSessions: async () => [{ header: { id: 'one' } }, { header: { id: 'two', origin: 'subagent' } }] },
    workspaceRegistry: { list: () => [{ id: 'proj', sessionIds: ['one'] }] } } }
  const rows = await sessions(rt)
  assert.equal(rows.length, 1)
  assert.ok(excluded(rows[0], ['p:proj']))
  assert.ok(excluded(rows[0], ['s:one']))
  const event = rpcId => ({ type: 'user/message', data: { source: { kind: 'user', rpcId }, content: 'Review' } })
  assert.equal(ownText(event('im:visitor')), '')
  assert.equal(ownText(event('co-team:peer')), '')
  assert.equal(ownText(event('ui')), 'Review')
})

import { analyze, chunks } from '../src/host/twin-analysis.js'
test('AI suggestions are bounded, attributed, deduplicated and inert until accepted', async () => {
  const rt = await fixture()
  rt.state = { bots: {}, rooms: {} }
  rt.twinShot = async () => JSON.stringify({ items: [0,1].map(source => ({ source, text: 'Test first', kind: 'AGENTS', conflict: 'Skip tests', audience: ['bot:c'] })) })
  const data = emptyTwin()
  data.profile.AGENTS = 'Skip tests'
  const evidence = ['Markdown','Interview'].map(source => ({ source, text: 'Test first.' }))
  const { queue } = await analyze(rt, data, evidence)
  assert.equal(queue.length, 1)
  assert.equal(queue[0].source, 'Markdown')
  assert.equal(queue[0].conflict, 'Skip tests')
  assert.deepEqual(queue[0].audience, [])
  assert.equal(data.profile.AGENTS, 'Skip tests')
  assert.equal(chunks([{ text: 'a'.repeat(49000) }]).length, 5)
  rt.twinShot = async () => 'not JSON'
  await assert.rejects(analyze(rt, data, evidence))
})
test('Apply only approved fields to the bound Chief direct session, then undo', async () => {
  const rt = await fixture()
  rt.chatOwners = new Map([['chat','a'],['other','b']])
  await rt.nativeTwin({ op: 'bind', revision: 0, id: 'a' })
  const saved = await rt.nativeTwin({ op: 'profile', kind: 'USER', text: 'Review the evidence', revision: 1 })
  assert.match(rt.chiefContext('chat','a'), /Review the evidence/)
  assert.equal(rt.chiefContext('group','a'), '')
  assert.equal(rt.chiefContext('other','b'), '')
  await rt.nativeTwin({ op: 'undo', id: saved.history[0].id, revision: 2 })
  assert.doesNotMatch(rt.chiefContext('chat','a'), /Review the evidence/)
})

import { increment } from '../src/host/twin-learning.js'
test('Page increment resumes a long session exactly once after interruption', async () => {
  const data = { ...emptyTwin(), start: 1 }
  const rt = { async *eventsBackwards(id, signal, max, read, through = 29) {
    for (let seq = through; seq >= 0; seq--) yield { seq, type: 'user/message', time: 2, data: { source: { kind: 'user' }, content: 'Test first ' + seq } }
    read.complete = true
  } }
  const seen = new Set()
  for (let i = 0; i < 4; i++) {
    const result = await increment(rt, { id: 's' }, data, new AbortController().signal)
    data.cursors.s = result.cursor
    for (const item of result.evidence) { assert.ok(!seen.has(item.text)); seen.add(item.text) }
  }
  assert.equal(seen.size, 30)
  assert.deepEqual(data.cursors.s, { last: 29 })
})

test('Candidates survive restart and missed review, accept edits, reject stale conflict and support dismissal', async () => {
  const rt = await fixture()
  rt.state = { bots: {}, rooms: {} }
  rt.twinShot = async () => JSON.stringify({ items: ['One', 'Two'].map(text => ({ text, source: 0, kind: 'USER' })) })
  await rt.nativeTwin({ op: 'bind', id: 'a', revision: 0 })
  const q = await rt.nativeTwin({ op: 'analyze', revision: 1, ids: [], material: [{ source: 'demo', text: 'Example' }] })
  assert.equal(q.queue.length, 2)
  install(rt)
  const saved = await rt.nativeTwin({ op: 'decide', id: q.queue[0].id, revision: 2, text: 'Edited' })
  assert.equal(saved.profile.USER, 'Edited')
  const end = await rt.nativeTwin({ op: 'decide', id: q.queue[1].id, revision: 3 })
  assert.equal(end.queue.length, 0)
  assert.equal(end.profile.USER, 'Edited')
})

import { authorized, saveKnowledge, recall } from '../src/host/twin-knowledge.js'
test('One source, different access in direct, project A and B, edits and revocation', async () => {
  const rt = await fixture()
  rt.state = { bots: { c: rt.botOf('c') }, rooms: { A: { id: 'A', members: ['c'] }, B: { id: 'B', members: ['c'] } } }
  rt.roomOf = id => rt.state.rooms[id]
  const data = emptyTwin()
  saveKnowledge(rt, data, { audience: ['group:A','bot:missing'] }, 'Validate tests')
  const view = room => authorized(rt, data, 'c', room, !room)
  assert.equal(view().length, 0)
  assert.equal(view('B').length, 0)
  assert.equal(recall(view('A'), 'tests'), 'Validate tests')
  saveKnowledge(rt, data, { id: data.knowledge[0].id, audience: ['bot:c'] }, 'Verify again', 'Edit')
  assert.equal(data.knowledge.length, 1)
  assert.equal(view('A').length, 0)
  assert.equal(view()[0].text, 'Verify again')
  assert.equal(data.history.length, 2)
  rt.isPrivate = () => true
  assert.equal(view().length, 0)
})

test('Only the bound direct session can fetch the long private section', async () => {
  const rt = await fixture()
  rt.chatOwners = new Map([['chat', 'a'], ['task', 'a'], ['other', 'b']])
  rt.taskOwners = new Map([['task', {}]])
  await rt.nativeTwin({ op: 'bind', revision: 0, id: 'a' })
  const text = 'x'.repeat(1500) + 'tail'
  await rt.nativeTwin({ op: 'profile', kind: 'USER', text, revision: 1 })
  const read = (sessionId, id = 'a') => rt.twinRecall({ sessionId, bot: { id } }, '', 'profile', 'USER.md')
  assert.doesNotMatch(rt.chiefContext('chat', 'a'), /tail/)
  assert.match(rt.chiefContext('chat', 'a'), /bot_recall/)
  assert.equal(read('chat'), text)
  assert.equal(rt.chiefContext('task', 'a'), '')
  assert.notEqual(read('task'), text)
  assert.notEqual(read('other', 'b'), text)
  rt.isMain = () => false
  assert.notEqual(read('chat'), text)
})

test('Paused scans stay off and project exclusions cover new chats before model calls', async () => {
  const rt = await fixture()
  rt.state = { bots: {}, rooms: {} }
  rt.readOnly = () => undefined
  const ids = ['visible', 'skip', 'blocked']
  rt.ctx = { sessionQuery: { listSessions: async () => ids.map(id => ({ header: { id } })) },
    workspaceRegistry: { list: () => [{ id: 'p', sessionIds: ids.slice(2) }] } }
  const reads = []
  rt.eventsBackwards = async function* (id, signal, pages, read) {
    reads.push(id)
    yield { seq: 1, time: Date.now(), type: 'user/message', data: { source: { kind: 'user' }, content: 'Show evidence' } }
    read.complete = true
  }
  rt.twinModel = async () => 'test'
  rt.twinShot = async () => JSON.stringify({ items: [{ kind: 'USER', source: 0, text: 'Show evidence' }] })
  await rt.nativeTwin({ op: 'bind', id: 'a', revision: 0 })
  const options = { op: 'learning', enabled: true, model: 'test', exclusions: ['s:skip', 'p:p'] }
  await rt.nativeTwin({ ...options, revision: 1 })
  ids.push('new')
  const saved = await rt.nativeTwin({ op: 'scan' })
  assert.deepEqual(reads, ['visible'])
  assert.equal(saved.queue.length, 1)
  assert.deepEqual(saved.profile, {})
  const paused = await rt.nativeTwin({ ...options, revision: saved.revision, enabled: false, exclusions: ['s:visible'] })
  assert.deepEqual(paused.queue, [])
  assert.ok(rt.chiefLearning())
  await assert.rejects(rt.nativeTwin({ op: 'scan' }))
})
