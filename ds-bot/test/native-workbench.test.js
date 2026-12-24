import test from 'node:test'
import assert from 'node:assert/strict'
import { displayOptions, duplicateCss, duplicateRows } from '../src/client/native-display.js'
import { moveMember, partition } from '../src/client/native-categories.js'
import { decisionKey, scanWeek, reviewSources, suggestions } from '../src/client/native-review.js'

test('local folders preserve ordering and scope, and deletion never removes a chat', () => {
  const botFolders = [{ id: 'a', name: 'Design', folded: true, members: ['b', 'b'] }, { id: 'c', name: 'Code', members: ['b'] }]
  const { botFolders: saved, groupFolders } = displayOptions(JSON.parse(JSON.stringify({ botFolders, groupFolders: [null, ...botFolders] })))
  assert.deepEqual(saved[1].members, [])
  const next = moveMember(saved, 'b', 'c')
  assert.deepEqual(groupFolders[0].members, ['b'])
  const entries = [{ id: 'x' }, { id: 'b' }]
  assert.deepEqual(partition(entries, next).groups[1].items, [entries[1]])
  assert.deepEqual(partition(entries, next.slice(0, 1)).rest, entries)
  assert.deepEqual(partition(entries, moveMember(next, 'b', null)).rest, entries)
})

const roster = { ready: true, byId: { b: { id: 'b', name: 'Writer' } }, roomsById: { r: { id: 'r', name: 'Room' } } }
test('folder suppression only covers dedicated Native workspaces with exclusively owned rows', () => {
  const items = ['C:\\Example\\.dsh\\bot', '/repo/bot', '/home/test/.dsh/bot'].map((path, i) => ({
    workspaceId: 'f' + i, path, sessionIds: i === 2 ? ['b', 'ordinary'] : ['b', 'r'],
  }))
  assert.deepEqual(duplicateRows(roster, { items }).folders, ['f0'])
  const css = duplicateCss(roster, null)
  assert.match(css, /data-session-id="b"/)
  assert.match(css, /data-session-id="r"/)
  assert.doesNotMatch(css, /ordinary/)
})

const from = 1800000000000, until = from + 604800000
const event = (text = '以后写周报先列风险', time = from) => ({ seq: 5, type: 'user/message', time, data: { source: { kind: 'user' }, content: [{ type: 'text', text }] } })
test('review ignores non-user messages, credentials, synthetic prompts and dates outside the window', () => {
  assert.equal(suggestions(event(), from, until).length, 1)
  for (const sample of [event(undefined, from - 1), event(undefined, until), event('请记住 password=example'), event('先写报告'),
    { ...event(), type: 'assistant/message' }, { ...event(), data: { ...event().data, source: { kind: 'scheduled' } } }]) {
    assert.deepEqual(suggestions(sample, from, until), [])
  }
})

test('one queue, separate scopes, selected chats only, backwards paging and error accounting', async () => {
  const sources = reviewSources({ ids: ['personal', 'bad', 'sub'], byId: { personal: {}, bad: {}, sub: { parentSession: 'personal' } } }, roster)
  assert.deepEqual(sources.map(s => s.id), ['personal', 'bad', 'b', 'r'])
  let calls = 0
  const read = async ({ sessionId, beforeSeq }) => {
    calls++
    if (sessionId === 'bad') throw Error('unavailable')
    return { records: [{ event: event() }], hasMore: !beforeSeq }
  }
  const { items, skipped } = await scanWeek({ sources, from, until, read, progress() {}, signal: new AbortController().signal })
  assert.equal(calls, 7)
  assert.equal(skipped, 1)
  assert.deepEqual(items.map(i => i.source.scope), ['team', 'own', 'group'])
  assert.equal(new Set(await Promise.all(items.map(decisionKey))).size, 3)
  const signal = AbortSignal.abort()
  await assert.rejects(scanWeek({ sources, from, until, read, signal, progress() {} }), { name: 'AbortError' })
  assert.equal(calls, 7)
})
