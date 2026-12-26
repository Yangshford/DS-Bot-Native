import { sessions, excluded, ownText } from './twin-sources.js'
import { analyze } from './twin-analysis.js'

const stamp = event => {
  const t = event.time ?? event.timestamp
  return typeof t === 'number' ? (t < 1e11 ? t * 1000 : t) : Date.parse(t)
}

export async function increment(rt, row, data, signal) {
  const pos = data.cursors[row.id] ?? {}
  let high = pos.high ?? pos.last ?? -1
  const read = {}, evidence = []
  let done = false, before
  for await (const event of rt.eventsBackwards(row.id, signal, 2, read, pos.before)) {
    signal.throwIfAborted()
    if (!Number.isSafeInteger(event.seq)) continue
    if (event.seq <= (pos.last ?? -1)) { done = true; break }
    high = Math.max(high, event.seq)
    before = event.seq - 1
    if (stamp(event) < data.start) { done = true; break }
    const text = ownText(event)
    if (text.length >= 4 && text.length <= 8000 && Number.isFinite(stamp(event)) &&
        !/password|bearer |secret|api[_-]?key|密码|密钥|验证码|PRIVATE KEY|sk-[\w-]{12,}/i.test(text)) {
      evidence.push({ text, source: row.title + ' · #' + event.seq, session: row.id })
    }
    if (evidence.length >= 12) break
  }
  if (!done && !read.complete && before === undefined) throw Error('Incomplete session read')
  return { evidence, cursor: done || read.complete || before < 0 ? { last: high } :
    { last: pos.last ?? -1, high, before } }
}

export function startLearning(rt, get, change) {
  const pending = new Set(), generation = new Map()
  let timer, running, stopped = false, sweep = true, message = ''
  const active = new Set()
  const enabled = () => !stopped && get().learning && rt.isMain(get().owner) && !rt.readOnly()
  function plan(delay = 30000) {
    clearTimeout(timer)
    if (enabled()) {
      timer = setTimeout(() => run().catch(() => {}), delay)
      timer.unref?.()
    }
  }
  function reset() {
    running?.abort()
    pending.clear()
    sweep = true
    plan()
  }
  async function run(manual = false, signal) {
    if (running || !enabled()) throw Error('Learning paused or busy')
    const abort = new AbortController()
    running = abort
    const stop = signal ? AbortSignal.any([signal, abort.signal]) : abort.signal
    const snapshot = get()
    try {
      const rows = await sessions(rt)
      if (sweep || manual) for (const row of rows) pending.add(row.id)
      sweep = false
      const byId = new Map(rows.map(r => [r.id, r]))
      const cursors = {}, evidence = []
      const processed = []
      let examined = 0
      for (const id of pending) {
        stop.throwIfAborted()
        const row = byId.get(id)
        if (!row || excluded(row, snapshot.exclusions)) { pending.delete(id); continue }
        if (active.has(id)) continue
        if (++examined > 12 || evidence.length >= 20) break
        const marker = generation.get(id)
        const page = await increment(rt, row, snapshot, stop)
        if (JSON.stringify(page.cursor) !== JSON.stringify(snapshot.cursors[id])) cursors[id] = page.cursor
        evidence.push(...page.evidence)
        if (page.cursor.before === undefined) processed.push([id, marker])
        await new Promise(resolve => setTimeout(resolve, 12))
      }
      const result = await analyze(rt, snapshot, evidence, snapshot.learningModel, stop)
      stop.throwIfAborted()
      if (Object.keys(cursors).length) await change(snapshot.revision, draft => {
        stop.throwIfAborted()
        Object.assign(draft.cursors, cursors)
        draft.queue.push(...result.queue)
        draft.lastScan = Date.now()
      })
      for (const [id, mark] of processed) if (mark === generation.get(id)) { pending.delete(id); generation.delete(id) }
      message = ''
    } catch (e) {
      if (!stop.aborted) message = 'Scan paused. Check the model and sources, then retry.'
      throw e
    } finally {
      running = null
      if (pending.size || sweep) plan(message ? 300000 : 15000)
    }
  }
  rt.ctx?.on?.('session/event', (session, event) => {
    if (!get().learning) return
    if (event.type === 'user/message') {
      generation.set(session.id, (generation.get(session.id) ?? 0) + 1)
      pending.add(session.id)
      plan()
    }
  })
  rt.ctx?.on?.('agent/status', ({ agent, status }) => {
    if (status === 'idle') active.delete(agent?.id)
    else if (agent?.id) active.add(agent.id)
  })
  rt.ctx?.on?.('agent/disposed', ({ agent }) => active.delete(agent?.id))
  rt.ctx?.on?.('dispose', () => { stopped = true; clearTimeout(timer); running?.abort() })
  rt.load().then(() => plan()).catch(() => {})
  return { run, reset, status: () => ({ pending: pending.size, running: !!running, message }) }
}
