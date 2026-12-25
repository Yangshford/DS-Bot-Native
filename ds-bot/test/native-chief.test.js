import test from 'node:test'
import assert from 'node:assert/strict'
import { needsSetup } from '../src/client/native-setup.js'
import { swipeChoice } from '../src/client/native-review.js'
import { nativePages } from '../src/client/native-settings.js'
import { senderTint } from '../src/client/native-display.js'

test('Chief setup respects existing instructions and a skip on this device', () => {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  try {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: key => key.endsWith(':later') ? 'later' : null } })
    assert.equal(needsSetup({ id: 'chief', instructions: ' ' }), true)
    assert.equal(needsSetup({ id: 'chief', instructions: 'Keep my rules' }), false)
    assert.equal(needsSetup({ id: 'later' }), false)
  } finally {
    if (old) Object.defineProperty(globalThis, 'localStorage', old)
    else delete globalThis.localStorage
  }
})

test('vertical scrolling, taps and small drags cannot confirm a suggestion', () => {
  assert.equal(swipeChoice(15, 0, 400), '')
  assert.equal(swipeChoice(120, 145, 400), '')
  assert.equal(swipeChoice(-100, 10, 400), 'dismiss')
  assert.equal(swipeChoice(100, 10, 400), 'keep')
})

test('two identical avatars keep distinct colors through sorting', () => {
  const bots = [{ id: 'a' }, { id: 'b' }]
  const a = senderTint({ bots }, 'a')
  assert.notEqual(a, senderTint({ bots }, 'b'))
  assert.equal(a, senderTint({ bots: bots.slice().reverse() }, 'a'))
})

test('Native offers local agent and secret controls without outbound integration pages', () => {
  for (const id of ['connectors', 'api', 'im']) assert.equal(nativePages.has(id), false)
  for (const id of ['local-agents', 'secrets']) assert.equal(nativePages.has(id), true)
})
