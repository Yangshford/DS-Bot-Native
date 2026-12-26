import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bindNativeSettings } from '../src/client/native-settings.js'

test('native member actions never compete with the host task drawer', () => {
  const calls = []
  const actions = {
    openSettings: (...args) => calls.push(['modal', ...args]),
    showDetails: (...args) => calls.push(['drawer', ...args]),
    toggleDetails: () => assert.fail('drawer toggle'),
    renameBot: () => assert.fail('drawer rename'),
  }
  const roster = { byId: { part: { id: 'bot' } }, roomsById: { chat: { id: 'group' } } }
  bindNativeSettings(actions, { getSnapshot: () => roster })
  actions.toggleDetails('part', true)
  actions.showDetails('chat', 'settings')
  actions.renameBot('part')
  actions.renameBot('chat')
  delete roster.byId.part
  actions.showDetails('part')
  actions.showDetails('other', 'computer')
  assert.deepEqual(calls, [
    ['modal', 'bots', 'bot'], ['modal', 'groups', 'group'],
    ['modal', 'bots', 'bot'], ['modal', 'groups', 'group'],
    ['drawer', 'other', 'computer'],
  ])
})
