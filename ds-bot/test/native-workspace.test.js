import { test } from 'node:test'
import assert from 'node:assert/strict'
import { install } from '../src/host/roster.js'

test('bootstrap restores unregistered main chats by cwd and skips archived, private and already-owned sessions', async () => {
  const calls = []
  const folders = [{ path: '/team', sessionIds: ['registered'], attachSession: id => calls.push(['team', id]) }]
  const registry = {
    list: async () => folders,
    archivedSessionIds: ['archived'],
    resolveByPath: async path => folders.find(f => f.path === path),
    create: async path => ({ attachSession: id => calls.push([path, id]) }),
  }
  const bots = Object.fromEntries(['current', 'registered', 'archived', 'private'].map(id => [id, { id }]))
  const rt = {
    ctx: { workspaceRegistry: registry },
    state: { bots, rooms: { room: { id: 'room', sessions: { a: 'internal' } } }, mainBotIds: ['current'] },
    load: async () => {}, syncModels: () => {}, readOnly: () => undefined,
    chatOf: id => id, sessionOfRoom: room => room.id, botOf: id => bots[id],
    defaultTeamFolder: () => '/team',
    readSessionHeader: async id => ({ cwd: id === 'current' ? '/custom' : '/team', origin: id === 'private' ? 'side' : undefined }),
  }
  install(rt)
  await rt.bootstrap()
  assert.deepEqual(calls, [['/custom', 'current'], ['team', 'room']])
})

test('unavailable workspace registration cannot break startup or wake a dormant Bot', async () => {
  for (const list of [() => [{ path: '/team' }], async () => { throw new Error('registry offline') }]) {
    const calls = []
    const rt = {
      ctx: { workspaceRegistry: { list, create: () => calls.push('create') } },
      state: { bots: { chief: { id: 'chief' } }, rooms: {}, mainBotIds: ['chief'] },
      load: async () => {}, syncModels() {}, readOnly: () => undefined, warn() {},
      chatOf: id => id, botOf: id => rt.state.bots[id],
      readSessionHeader: async () => { calls.push('read'); return { cwd: '/team' } },
    }
    install(rt)
    await rt.bootstrap()
    assert.deepEqual(calls, [])
  }
})
