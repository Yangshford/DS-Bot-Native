import { test } from 'node:test'
import assert from 'node:assert/strict'
import { directorySource, workRoots, fileReference } from '../src/client/native-directories.js'
import { groupContinuity } from '../src/host/group-continuity.js'

const bot = { id: 'qa', name: 'QA', workDir: '/lab', extraDirs: ['/shared', '/review'] }
const room = { id: 'room', name: 'Reports', members: ['qa', 'old'], sessions: { qa: 'child' }, extraDirs: ['/shared'] }
const roster = { roomsById: { part: room }, byId: { qa: bot, old: { private: true, workDir: '/private' } } }

test('directory choices respect room overrides, deduplicate roots and exclude private bots', () => {
  assert.deepEqual(workRoots(roster, 'part').map(row => row.root), ['/shared', '/lab', '/review'])
  assert.deepEqual(workRoots(roster, 'unknown'), [])
  const fixed = { ...room, workDir: '/project' }
  assert.deepEqual(workRoots({ ...roster, roomsById: { part: fixed } }, 'part').map(row => row.root), ['/project', '/shared'])
  assert.deepEqual(workRoots(roster, 'qa').map(row => row.root), ['/lab', '/shared', '/review'])
  assert.equal(fileReference('C:\\work area', 'one.png'), '@"C:/work area/one.png" ')
  assert.equal(fileReference('/base', 'line\nbreak'), null)
})

test('bare @ never scans roots; drilling reads only one page and reuses it', async () => {
  const calls = []
  const source = directorySource({ getSnapshot: () => roster }, async (endpoint, params) => {
    calls.push({ endpoint, ...params })
    return { root: params.root, entries: [{ kind: 'file', name: 'demo.xlsx', path: 'report 1/demo.xlsx' }] }
  })
  const rows = query => source.candidates({ sessionId: 'part' }, { query })
  assert.equal((await rows('')).length, 3)
  assert.equal(calls.length, 0)
  const query = '+2/report%201/'
  const file = (await rows(query)).at(-1)
  await rows(query)
  assert.equal(calls.length, 1)
  assert.deepEqual(calls[0], { endpoint: 'workspace-list', sessionId: 'part', botId: 'qa', root: '/lab', path: 'report 1', limit: 40, quick: true, filter: '' })
  assert.equal(source.onPick({ candidate: file }).text, '@"/lab/report 1/demo.xlsx" ')
})

test('direct chat gets bounded projected group excerpts only, never a private or background session', () => {
  const log = [
    { who: 'User', text: 'old' },
    { who: 'User', text: 'secret' },
    { botId: 'qa', text: 'done' },
    { botId: 'other', text: 'excluded' },
    { who: 'User', text: 'x'.repeat(800) },
  ]
  const rt = { selfOf: () => 'qa', chatOf: () => 'dm', botOf: () => bot,
    roomsOf: () => [{ ...room, log }, { ...room, members: [], name: 'removed', log }],
    projectRoomLine: (_, line) => ({ ...line, text: line.text.replace('secret', 'masked') }) }
  const text = groupContinuity(rt, 'dm')
  assert.match(text, /Reports.*masked.*done/)
  assert.doesNotMatch(text, /excluded|secret|removed|old|x{181}/)
  for (const id of ['child', 'room', 'task', 'archive']) assert.equal(groupContinuity(rt, id), '')
  assert.equal(groupContinuity({ ...rt, botOf: () => ({ private: true }) }, 'dm'), '')
})
