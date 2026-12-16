import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const source = readFileSync(new URL('../src/client/index.js', import.meta.url), 'utf8')

test('opening a Bot closes a covering host panel before opening the session (#3166)', () => {
  const start = source.indexOf('openTeamSession: (')
  const close = source.indexOf('ctx.layout.selectPanel(null)', start)
  const show = source.indexOf('show(target)', start)
  assert.ok(start >= 0 && close > start && show > close)
  assert.doesNotMatch(source, /ensureBotHome|writeMode|overrideTokens/)
})
