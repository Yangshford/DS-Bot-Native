import test from 'node:test'
import assert from 'node:assert/strict'
import { createSessionStatusSource, hasContextProperty, readServiceMember, callServiceMethod } from '../src/client/host-service.js'

test('DSH 0.4 uses colon registry keys even when dotted injection names are accepted', () => {
  const guarded = new Proxy({}, { get() { throw Error('unguarded parent property access') } })
  const snapshot = new Map([['bot', { running: true }]])
  let mount, detach, observed = 0
  const ctx = {
    uiSession: guarded,
    reflect: { props: { 'uiSession:sessionStatus': {}, 'sidebarRight:mounted': {}, 'workspaces:list': {}, 'sidebarRight:openTab': {} } },
    get: key => key === 'workspaces' || key === 'sidebarRight' ? guarded : undefined,
    inject(keys, apply) {
      assert.deepEqual(keys.map(k => k.replaceAll('.', ':')), ['uiSession:sessionStatus'])
      mount = () => apply({
        [keys[0]]: { getSnapshot: () => snapshot, subscribe() { observed++; return () => { observed-- } } },
        effect(fn) { detach = fn() },
      })
      return { dispose() { detach?.() } }
    },
  }
  assert.equal(hasContextProperty(ctx, 'sidebarRight.mounted'), true)
  assert.equal(readServiceMember(ctx, 'workspaces', 'list'), undefined)
  assert.equal(callServiceMethod(ctx, 'sidebarRight', 'openTab'), undefined)
  const bridge = createSessionStatusSource(ctx)
  assert.equal(bridge.source.getSnapshot().size, 0)
  mount()
  assert.equal(bridge.source.getSnapshot(), snapshot)
  assert.equal(observed, 1)
  detach()
  assert.equal(observed, 0)
  assert.equal(bridge.source.getSnapshot().size, 0)
  mount()
  bridge.dispose()
  assert.equal(observed, 0)
})
