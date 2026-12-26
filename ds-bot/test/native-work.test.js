import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { install } from '../src/host/native-twin.js'

const ask = { action: 'open', key: 'msg1', request: 'What does the build contain?', kind: 'question', criteria: 'Cite the manifest' }
const task = { ...ask, kind: 'task', specialist: 'Anna' }
const project = { ...ask, kind: 'project', project: 'Reports' }
const approve = { action: 'approve', answer: 'It contains a CSV', evidence: 'manifest line 5' }

async function fixture() {
  const home = await mkdtemp(join(tmpdir(), 'native-work-'))
  const bots = { a: { name: 'Chief', id: 'a' }, b: { name: 'Anna', id: 'b' }, c: { name: 'Private', id: 'c' } }
  const state = { bots, rooms: {}, prefs: {} }
  const work = new Map()
  const links = []
  const sent = []
  const rt = {
    config: { nativeMemory: true }, home, state, load: async () => {}, teamWriteLease: () => 1, assertTeamWriteLease() {},
    isMain: id => id === 'a', botOf: id => bots[id], isPrivate: id => id === 'c',
    findBot: name => Object.values(bots).find(b => b.name === name),
    chatOwners: new Map([['chief','a'],['member','b'],['background','a']]), taskOwners: new Map([['background', {}]]),
    createBot: async options => (bots[options.name] = { ...options, id: options.name }),
    createRoom: async options => (state.rooms.r = { ...options, id: 'r' }),
    closedWorkOf: id => work.get(id)?.closed, resolveWork: id => work.get(id)?.active,
    coordDb: { listCalls: ({ parentWorkId, childWorkId }) => links.filter(l => childWorkId ? l.childWorkId === childWorkId : l.parentWorkId === parentWorkId), getWork: id => work.get(id) },
    workRefOf: id => work.get(id)?.workRef,
  }
  install(rt)
  await rt.nativeTwin({ op: 'bind', revision: 0, id: 'a' })
  const board = async (action = 'view', body = {}) => rt.nativeTwin({ op: 'desk', action, revision: (await rt.nativeTwin({ op: 'view' })).revision, ...body })
  const settings = options => board('settings', { auto: true, create: true, limit: 2, ...options })
  const run = (args, id = 'chief') => rt.chiefWork(args, { agent: { id } }, async (payload, exec, workId) => {
    sent.push(payload)
    work.set(workId, { workRef: 'W' + sent.length, active: { dbWork: { status: 'queued' } } })
    return 'Queued'
  })
  const finish = job => { work.set(job.calls.at(-1).id, { workRef: 'W' + sent.length, closed: { to: job.calls.at(-1).target, status: 'closed' } }) }
  return { rt, board, settings, sent, run, finish, links, work }
}

test('only bound Chief direct chats manage requests, never a teammate or background task', async () => {
  const { run, rt } = await fixture()
  for (const id of ['member','background','unknown']) await assert.rejects(run(ask, id))
  rt.isMain = () => false
  await assert.rejects(run(ask))
})
test('Chief self-review has no delegation and must record evidence', async () => {
  const { run, sent, rt } = await fixture()
  const { id, status } = await run({ ...ask, kind: 'review' })
  assert.equal(status, 'self')
  await assert.rejects(run({ ...approve, id, evidence: '' }))
  assert.equal((await run({ ...approve, id })).status, 'approved')
  install(rt)
  assert.equal((await run({ action: 'status', id })).answer, approve.answer)
  assert.equal(sent.length, 0)
})
test('expert consultation tracks native completion, duplicate intake, revision cap and final approval', async () => {
  const { run, sent, finish, rt } = await fixture()
  const query = { ...ask, specialist: 'Anna' }
  const job = await run(query)
  assert.equal(job.status, 'queued')
  assert.equal(sent[0].deliver_to, 'me')
  assert.equal((await run(query)).id, job.id)
  await assert.rejects(run({ ...query, request: 'another' }))
  await assert.rejects(run({ ...approve, id: job.id }))
  assert.throws(() => rt.guardDeskCall(job.calls[0].id, 'b', 'a', false))
  finish(job)
  const revised = await run({ action: 'rework', id: job.id, gap: 'Missing line number' })
  assert.equal(sent[1].follow_up_to, 'W1')
  finish(revised)
  await assert.rejects(run({ action: 'rework', id: job.id, gap: 'again' }))
  assert.equal((await run({ ...approve, id: job.id })).status, 'approved')
  assert.equal(sent.length, 2)
})
test('owner-only confirmation, matching rules, risk hold and restart', async () => {
  const { run, board, settings, sent, rt } = await fixture()
  const job = await run(task)
  assert.equal(job.status, 'pending')
  assert.equal((await run({ action: 'resume', id: job.id })).status, 'pending')
  install(rt)
  await board('allow', { id: job.id })
  await run({ action: 'resume', id: job.id })
  await settings({ filter: '报表,导出' })
  assert.equal((await run({ ...task, key: '2', request: '计算' })).status, 'pending')
  assert.equal((await run({ ...task, key: '3', request: '报表上线' })).status, 'pending')
  assert.equal((await run({ ...task, key: '4', request: '增加报表' })).status, 'queued')
  assert.equal(sent.length, 2)
  await assert.rejects(run({ ...task, key: '5', specialist: 'Private' }))
  await assert.rejects(run({ ...task, key: '6', specialist: 'Chief' }))
})
test('PM is administrator, receipts gate independent testing and review, existing project reused', async () => {
  const { run, rt, settings, links, work, finish } = await fixture()
  await settings()
  const job = await run(project)
  const { manager, developer, tester } = job.names
  assert.equal(rt.state.rooms.r.admin, manager)
  assert.equal(new Set(rt.state.rooms.r.members).size, 4)
  const parentWorkId = job.calls[0].id
  const check = id => rt.guardDeskCall(parentWorkId, manager, id, false)
  assert.throws(() => check(tester))
  finish(job)
  assert.equal((await run({ action: 'status', id: job.id })).status, 'incomplete')
  await assert.rejects(run({ ...approve, id: job.id }))
  for (const id of [developer, tester]) {
    check(id)
    links.push({ parentWorkId, childWorkId: id, callerBotId: manager, calleeBotId: id })
    work.set(id, { parentWorkId, status: 'done' })
    assert.throws(() => check(id))
    assert.throws(() => rt.guardDeskCall(id, id, manager, false))
  }
  assert.equal((await run({ ...approve, id: job.id })).status, 'approved')
  await settings({ create: false })
  rt.createRoom = rt.createBot = () => assert.fail('duplicate team')
  const next = await run({ ...project, key: 'next' })
  assert.deepEqual(next.names, job.names)
  finish(next)
  await assert.rejects(run({ ...approve, id: next.id }))
})
test('uncertain delivery cannot be resent automatically', async () => {
  const { run, rt, board, sent } = await fixture()
  await assert.rejects(rt.chiefWork({ ...ask, specialist: 'Anna' }, { agent: { id: 'chief' } }, async () => { throw Error('timeout') }))
  const job = (await board()).jobs[0]
  assert.equal(job.status, 'verify')
  await run({ action: 'resume', id: job.id })
  assert.equal(sent.length, 0)
  await board('retry', { id: job.id })
  await run({ action: 'resume', id: job.id })
  assert.equal(sent.length, 1)
})

test('disabled team creation is actionable without dispatching or creating bots', async () => {
  const { run, board, settings, sent, rt } = await fixture()
  await settings({ create: false })
  const job = await run(project)
  assert.equal(job.status, 'team')
  assert.equal((await board()).jobs[0].status, 'team')
  assert.deepEqual(rt.state.rooms, {})
  assert.equal(sent.length, 0)
  await settings()
  assert.equal((await run({ action: 'resume', id: job.id })).status, 'queued')
})

test('reopened Chief sees a bounded summary only from the assigned member and call', async () => {
  const { run, finish, links, rt } = await fixture()
  const job = await run({ ...ask, specialist: 'Anna' })
  finish(job)
  const status = () => run({ action: 'status', id: job.id })
  const call = { childWorkId: job.calls[0].id, calleeBotId: 'b', callerBotId: 'a', resultSummary: 'X'.repeat(1500) }
  links.push({ ...call, callerBotId: 'c' })
  assert.equal((await status()).summary, undefined)
  links.push(call)
  install(rt)
  assert.equal((await status()).summary, 'X'.repeat(1200))
})
