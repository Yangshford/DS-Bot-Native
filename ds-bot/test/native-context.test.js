import test from 'node:test'
import assert from 'node:assert/strict'
import { roomUsageIds, memberUsageIds, usageTotals } from '../src/client/native-usage.js'
import { bubbleTint, displayOptions, tintSheet } from '../src/client/native-display.js'

test('group totals count each current and archived part once and never include direct sessions', () => {
  const room = { id: 'old', sessionId: 'relay', ownParts: ['old'], parts: ['old', 'qa', 'dev1', 'dev2'],
    memberSessions: { qa: 'qa', dev: 'dev2' } }
  const projection = tokenUsage => ({ values: { tokenUsage } })
  const list = { projectionsBySession: { relay: projection({}), old: projection({ outputTokens: 2 }),
    dev1: projection({ uncachedInputTokens: 3 }), dev2: projection({ cacheReadTokens: 6, cacheWriteTokens: 4 }),
    qa: projection({ outputTokens: 10 }), dm: projection({ outputTokens: 900 }) } }
  assert.deepEqual(usageTotals(list, roomUsageIds(room)), { input: 13, cached: 6, output: 12, total: 25, missing: 0 })
  assert.equal(usageTotals(list, ['missing', 'qa', 'qa']).total, 10)
  assert.equal(usageTotals(list, ['missing', 'qa']).missing, 1)
  assert.deepEqual(roomUsageIds({ id: 'new' }), ['new'])
  room.members = ['qa', 'dev', 'former']
  room.memberParts = { dev: ['dev1', 'dev2', 'dev1', 'old', 'shared'], qa: ['shared'], former: ['archive'] }
  const byMember = memberUsageIds(room)
  assert.equal(usageTotals(list, byMember.get('dev')).total, 13)
  assert.deepEqual(byMember.get('qa'), ['qa'])
  assert.deepEqual(byMember.get('former'), ['archive'])
  assert.equal(usageTotals(list, roomUsageIds(room)).total, 25)
})

test('tints resolve the stable bot ID, survive preference edits and reset individually', () => {
  const roster = { byId: { part: { id: 'dev' }, dev: { id: 'dev' } } }
  const colors = { self: '#445566', 'bot:dev': '#00ABcd' }
  const prefs = displayOptions({ bubbleColors: colors })
  const restored = displayOptions({ ...JSON.parse(JSON.stringify(prefs)), bubbles: false })
  assert.deepEqual(restored.bubbleColors, colors)
  assert.equal(bubbleTint(roster, 'part'), bubbleTint(roster, 'dev'))
  assert.ok(tintSheet(colors).includes(bubbleTint(roster, 'part').split(',')[0].slice(4) + ':#00ABcd'))
  assert.deepEqual(displayOptions({ bubbleColors: { ...colors, self: null } }).bubbleColors, { 'bot:dev': '#00ABcd' })
  assert.equal(tintSheet(displayOptions({ bubbleColors: { self: 'red;}', 'bot:x': 'url(test)' } }).bubbleColors), '')
  assert.doesNotMatch(tintSheet({ 'bot:a}*{': '#aabbcc' }), /a\}\*\{/)
})
