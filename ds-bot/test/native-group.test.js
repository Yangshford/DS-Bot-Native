import { test } from 'node:test'
import assert from 'node:assert/strict'
import { senderTint } from '../src/client/native-display.js'
import { roles, roleOf, instructionsOf } from '../src/shared/native-roles.js'
import { historyPage, hasHistory } from '../src/host/native-history.js'
import { install } from '../src/host/prompt.js'

test('group members keep their role colors across sorting, session parts and repeated roles', () => {
  const bots = [{ id: 'a', role: '测试' }, { id: 'b', name: '报表 · 开发Bot' },
    { id: 'c', name: '项目经理' }, { id: 'd', role: 'Chief' }, { id: 'e', role: '开发' }]
  const roster = { bots, byId: { part: bots[1] } }
  assert.equal(senderTint(roster, 'part'), 'var(--bt-ink-sky)')
  assert.equal(senderTint(roster, 'a'), 'var(--bt-ink-tangerine)')
  assert.equal(new Set(bots.map(bot => senderTint(roster, bot.id))).size, bots.length)
  assert.equal(senderTint({ bots: [...bots].reverse() }, 'b'), senderTint(roster, 'b'))
  assert.notEqual(senderTint({}, 'a'), senderTint({}, 'b'))
})

test('known jobs follow their defaults until a custom description overrides them', () => {
  for (const [label, template] of Object.values(roles)) {
    const bot = { role: label, name: '团队 · 测试' }
    assert.equal(instructionsOf(bot), template)
    bot.instructions = '只做初审'
    assert.equal(instructionsOf(bot), '只做初审')
    bot.instructions = '   '
    assert.equal(instructionsOf(bot), template)
  }
  assert.equal(instructionsOf({ name: '其他' }), '')
})

test('managers default to delegation and can override or restore it in existing group sessions', () => {
  const sections = {}
  const bot = { name: '报表 · 项目经理', instructions: '保留原说明' }
  const ctx = { effect: start => start(), systemPrompt: { section: s => { sections[s.name] = s.text } } }
  install({ ctx, selfOf: () => 'pm', botOf: () => bot, isMain: () => false })
  const identity = () => sections['bot-identity']({ agent: { id: 'group-session' } })
  assert.match(identity(), /保留原说明/)
  assert.doesNotMatch(identity(), /delegate_work/)
  bot.instructions = ''
  assert.match(identity(), /delegate_work.*开发.*测试/)
  bot.instructions = roles.manager[1]
  assert.equal(identity().split('delegate_work').length, 2)
  bot.name = '开发'
  bot.instructions = '请等待项目经理'
  assert.doesNotMatch(identity(), /delegate_work/)
  assert.equal(roleOf({ role: 'PM' }), 'manager')
  assert.equal(roleOf({ name: 'npm' }), undefined)
})

test('history pages use DSH 0.4 events or legacy page with the controller receiver', () => {
  for (const name of ['events', 'page']) {
    const controller = { [name](req, signal) { assert.equal(this, controller); return [req, signal] } }
    assert.ok(hasHistory(controller))
    assert.deepEqual(historyPage(controller, 2, 3), [2, 3])
  }
  assert.equal(hasHistory(null), false)
})
