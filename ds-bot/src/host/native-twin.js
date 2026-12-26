import { readFileSync, renameSync } from 'node:fs'
import { mkdir, writeFile, unlink } from 'node:fs/promises'
import { analyze, initialEvidence, targets } from './twin-analysis.js'
import { sessions } from './twin-sources.js'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'

export function emptyTwin() {
  return { version: 1, revision: 0, owner: null, profile: {}, knowledge: [], queue: [], history: [],
    learning: false, exclusions: [], cursors: {} }
}

export function activeOwner(rt, data) {
  return data.owner && rt.isMain(data.owner) && rt.botOf(data.owner) ? data.owner : null
}

export function bindTwin(rt, data, id) {
  if (!id || !rt.isMain(id) || !rt.botOf(id)) throw Error('Choose an existing Main Bot.')
  if (data.owner && data.owner !== id) throw Error('The existing profile belongs to a different Chief.')
  data.owner = id
}

export function install(rt) {
  if (!rt.config.nativeMemory) return
  const dir = join(rt.home, 'memory')
  const path = join(dir, 'chief-v1.json')
  let data = emptyTwin()
  let failed = false
  try {
    const saved = JSON.parse(readFileSync(path, 'utf8'))
    if (saved.version !== 1 || !Array.isArray(saved.knowledge) || !Array.isArray(saved.queue) || !saved.profile) throw Error()
    data = saved
  } catch (error) {
    failed = error.code !== 'ENOENT'
  }
  let pending = Promise.resolve()
  const change = (revision, update) => {
    const lease = rt.teamWriteLease()
    const task = pending.then(async () => {
      rt.assertTeamWriteLease(lease, 'chief')
      if (failed || revision !== data.revision) throw Error('Profile changed. Refresh and retry.')
      const next = structuredClone(data)
      update(next)
      next.revision++
      await mkdir(dir, { recursive: true, mode: 0o700 })
      const tmp = path + '.' + randomUUID()
      try {
        await writeFile(tmp, JSON.stringify(next), { mode: 0o600, flag: 'wx' })
        rt.assertTeamWriteLease(lease, 'chief')
        if (!activeOwner(rt, next)) throw Error('Chief is unavailable.')
        renameSync(tmp, path)
        data = next
      } finally { await unlink(tmp).catch(() => {}) }
    })
    pending = task.catch(() => {})
    return task
  }
  const view = () => ({ ...data, active: activeOwner(rt, data) })
  rt.nativeTwin = async (body, signal) => {
    await rt.load()
    if (failed) throw Error('Could not read Chief profile. Original data preserved.')
    if (body.op === 'status') return { active: activeOwner(rt, data) }
    if (body.op === 'sessions') return sessions(rt)
    if (body.op === 'info') {
      const model = activeOwner(rt, data) ? await rt.twinModel?.(data.owner).catch(() => '') : ''
      return { ...view(), model, targets: targets(rt) }
    }
    if (body.op === 'view') return view()
    if (body.op === 'bind') {
      await change(body.revision, next => bindTwin(rt, next, body.id))
      return view()
    }
    if (!activeOwner(rt, data)) throw Error('Choose Chief first.')
    if (body.op === 'analyze') {
      if (body.revision !== data.revision) throw Error('Refresh profile first.')
      const evidence = await initialEvidence(rt, data, body, signal)
      const result = await analyze(rt, data, evidence, body.model, signal)
      signal?.throwIfAborted()
      await change(body.revision, next => {
        next.queue.push(...result.queue)
        next.question = result.question
      })
      return view()
    }
    throw Error('Unknown Chief action')
  }
}
