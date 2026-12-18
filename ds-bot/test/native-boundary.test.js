import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

test('the shipped Native client contains no colleague preview panel, sample transport or storage', () => {
  const bundle = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  assert.ok(bundle.includes('bt-native-team'))
  for (const key of ['ds-bot-native-colleagues', 'mock://team/inbox', 'ds-bot.team-preview.v1', 'bt-tw-area']) {
    assert.ok(!bundle.includes(key), 'Unexpected colleague preview in client.js: ' + key)
  }
})
