import { test } from 'node:test'
import assert from 'node:assert/strict'
import { install } from '../src/host/roster.js'

test('bootstrap restores unregistered main chats by cwd and skips archived, private and already-owned sessions', async () => {
  const calls = []
  const folders = [{ path: '/team', sessionIds: ['registered'], attachSession: id => calls.push(['team', id]) }]
  const registry = {
    list: () => folders,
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
