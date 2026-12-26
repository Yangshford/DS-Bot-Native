import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { activeOwner, bindTwin, emptyTwin, install } from '../src/host/native-twin.js'

export async function fixture() {
  const home = await mkdtemp(join(tmpdir(), 'native-twin-'))
  const rt = { home, config: { nativeMemory: true }, load: async () => {}, teamWriteLease: () => 1, assertTeamWriteLease() {},
    botOf: id => ['a','b','c'].includes(id) && { id, name: id }, isMain: id => ['a','b'].includes(id) }
  install(rt)
  return rt
}
test('Bind the chosen Main without falling through on demotion', () => {
  const data = emptyTwin()
  const rt = { botOf: () => ({}), isMain: id => id === 'b' }
  assert.throws(() => bindTwin(rt, data, 'c'))
  bindTwin(rt, data, 'b')
  assert.equal(activeOwner(rt, data), 'b')
  rt.isMain = id => id === 'a'
  assert.equal(activeOwner(rt, data), null)
  assert.throws(() => bindTwin(rt, data, 'a'))
})
test('Persist a single owner, reject stale saves and preserve a restart', async () => {
  const rt = await fixture()
  const cmd = { op: 'bind', revision: 0, id: 'b' }
  await rt.nativeTwin(cmd)
  await assert.rejects(rt.nativeTwin(cmd))
  install(rt)
  assert.deepEqual(await rt.nativeTwin({ op: 'status' }), { active: 'b' })
  assert.equal(JSON.parse(await readFile(join(rt.home, 'memory/chief-v1.json'))).revision, 1)
})
