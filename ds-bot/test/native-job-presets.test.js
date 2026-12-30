import assert from 'node:assert/strict'
import { test } from 'node:test'
import { editJob, jobAssignment } from '../src/host/job-presets.js'
import { delegatesWork, instructionsOf, jobList, roles } from '../src/shared/native-roles.js'
import { install } from '../src/host/prompt.js'

const runtime = () => ({ state: { bots: {} }, save: async () => {} })

test('a new Bot may remain unassigned regardless of its label, including after a restart', () => {
  const bot = { name: '测试', role: 'PM', ...jobAssignment({}, { jobId: '' }) }
  assert.equal(instructionsOf(JSON.parse(JSON.stringify(bot))), '')
  assert.equal(delegatesWork(bot), false)
  assert.equal(instructionsOf({ ...bot, instructions: '自定义' }), '自定义')
  assert.equal(instructionsOf({ name: '测试' }), roles.tester[1])
  assert.equal(instructionsOf({ name: '测试', instructions: '旧说明' }), '旧说明')
  assert.throws(() => jobAssignment({}, { jobId: '__proto__' }))
  assert.throws(() => jobAssignment({}, { jobId: 'tester', jobMode: 'typo' }))
})

test('two role followers receive the latest skills at prompt time, without overwriting personal settings', async () => {
  const rt = runtime()
  const first = { ...jobAssignment(rt.state, { jobId: 'tester' }), name: 'A', instructions: '项目 A', permission: 'read-only', model: 'existing' }
  const second = { ...first, name: 'B', jobMode: 'inherit' }
  rt.state.bots = { first, second }
  const snapshot = structuredClone(rt.state.bots)
  const sections = {}
  install({ ...rt, ctx: { effect: fn => fn(), systemPrompt: { section: s => { sections[s.name] = s.text } } },
    selfOf: id => id === 'group' ? 'second' : id, botOf: id => rt.state.bots[id], isMain: () => false })
  const prompt = id => sections['bot-identity']({ agent: { id } })
  const draft = { name: 'QA', text: '验收', skills: ['company-qa', 'company-qa'], model: 'other', permission: 'danger-full-access' }
  const saved = await editJob(rt, { action: 'save', id: 'tester', draft })
  assert.match(prompt('first'), /验收[\s\S]*company-qa[\s\S]*项目 A/)
  assert.equal(prompt('group').split('company-qa').length, 2)
  assert.doesNotMatch(prompt('group'), /项目 A/)
  assert.deepEqual(rt.state.bots, snapshot)
  assert.equal(instructionsOf({ ...first, jobMode: 'custom' }, rt.state.jobPresets), '项目 A')
  await assert.rejects(editJob(rt, { action: 'save', id: 'tester', draft }), /更新/)
  await editJob(rt, { action: 'reset', ...saved })
  assert.ok(prompt('group').includes(roles.tester[1]))
  assert.doesNotMatch(prompt('first'), /company-qa/)
})

test('manager delegation is independent of exact prompt text, and can be disabled', () => {
  const bot = { jobId: 'manager', instructions: '只协调本项目' }
  assert.equal(delegatesWork(bot), true)
  assert.equal(delegatesWork({ ...bot, jobMode: 'custom' }), false)
  assert.equal(delegatesWork(bot, [{ id: 'manager', text: '协调', delegate: false }]), false)
  assert.equal(delegatesWork({ ...bot, jobId: '' }), false)
})

test('role lifecycle rejects duplicates, stale writes and removing an assigned role', async () => {
  const rt = runtime()
  const draft = { name: 'Docs', text: 'write', skills: [] }
  const saved = await editJob(rt, { action: 'save', draft })
  await assert.rejects(editJob(rt, { action: 'save', draft }))
  rt.state.bots.writer = jobAssignment(rt.state, { jobId: saved.id })
  await assert.rejects(editJob(rt, { action: 'remove', ...saved }))
  const changed = await editJob(rt, { action: 'save', ...saved, draft: { ...draft, name: 'Writer', text: 'edit' } })
  assert.equal(instructionsOf(rt.state.bots.writer, rt.state.jobPresets), 'edit')
  delete rt.state.bots.writer
  await editJob(rt, { action: 'remove', ...changed })
  assert.equal(jobList(rt.state.jobPresets).length, 5)
  rt.save = async () => { throw Error('save failed') }
  await assert.rejects(editJob(rt, { action: 'save', draft }))
  assert.deepEqual(rt.state.jobPresets, [])
})
