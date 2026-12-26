import { installDesk, workGuidance } from './chief-work.js'
import { saveKnowledge, authorized, recall } from './twin-knowledge.js'
import { startLearning } from './twin-learning.js'
import { privateProfile, profileEdit, decideProfile } from './twin-profile.js'
import { readFileSync, renameSync } from 'node:fs'
import { mkdir, writeFile, unlink } from 'node:fs/promises'
import { analyze, initialEvidence, targets } from './twin-analysis.js'
import { sessions, excluded } from './twin-sources.js'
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
  const dir = join(rt.home, 'chief')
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
  // Active background tasks also appear in chatOwners. Never treat them as private chats.
  const directChat = (id, self) => !!self && !rt.taskOwners?.has(id) && !rt.groupOwners?.has(id) &&
    rt.chatOwners?.get(id) === self
  rt.chiefFor = id => {
    const self = activeOwner(rt, data)
    return !failed && directChat(id, self) ? self : undefined
  }
  installDesk(rt, () => data, change, rt.chiefFor)
  rt.chiefContext = (id, self) => {
    if (failed || !self) return ''
    const direct = directChat(id, self) && activeOwner(rt, data) === self
    const profile = privateProfile(data, self, direct)
    const rows = authorized(rt, data, self, rt.groupOwners?.get(id)?.roomId, directChat(id, self))
    const hint = rows.length ? 'Use bot_recall(scope="knowledge", query="…") to look up approved rules relevant to this work.' : ''
    return [profile, hint, direct && workGuidance].filter(Boolean).join('\n')
  }
  rt.twinRecall = (caller, query, scope, topic) => {
    const direct = !caller.roomId && directChat(caller.sessionId, caller.bot.id)
    if (scope === 'profile') {
      const field = String(topic ?? '').toUpperCase().replace(/\.MD$/, '')
      if (direct && activeOwner(rt, data) === caller.bot.id && Object.hasOwn(data.profile, field)) {
        return data.profile[field]
      }
      return 'No matching private profile section.'
    }
    return recall(authorized(rt, data, caller.bot.id, caller.roomId, direct), query)
  }
  const worker = startLearning(rt, () => data, change)
  rt.chiefLearning = () => Boolean(failed || data.owner)
  const view = () => {
    const result = { ...data, scan: worker.status(), active: activeOwner(rt, data) }
    delete result.desk
    return result
  }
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
      rt.refreshToolScopeForSession?.(rt.chatOf(body.id))
      return view()
    }
    if (!activeOwner(rt, data)) throw Error('Choose Chief first.')
    if (body.op === 'desk') return rt.workBoard(body)
    if (body.op === 'learning') {
      if (body.enabled && (!body.model || body.model !== await rt.twinModel(data.owner))) throw Error('Check the selected model.')
      const rows = await sessions(rt).catch(error => {
        if (body.enabled) throw error
        return []
      })
      await change(body.revision, next => {
        next.exclusions = [...new Set(body.exclusions.filter(id => typeof id === 'string'))]
        const blocked = new Set(rows.filter(r => excluded(r, next.exclusions)).map(r => r.id))
        next.queue = next.queue.filter(q => !blocked.has(q.session) && !(q.session && next.exclusions.includes('s:' + q.session)))
        if (body.enabled && !next.start) next.start = Date.now()
        next.learning = body.enabled === true
        next.learningModel = body.model
      })
      worker.reset()
      return view()
    }
    if (body.op === 'scan') {
      await worker.run(true, signal)
      return view()
    }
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
    if (body.op === 'knowledge') {
      await change(body.revision, next => saveKnowledge(rt, next, { id: body.id, audience: body.audience, source: 'Manual' },
        body.text.trim(), body.id ? 'Edit' : 'Manual'))
      return view()
    }
    if (['profile', 'decide', 'undo'].includes(body.op)) {
      await change(body.revision, next => {
        if (body.op === 'profile') return profileEdit(next, body.kind, body.text, 'Manual')
        if (body.op === 'undo') {
          const event = next.history.find(h => h.id === body.id)
          if (!event || next.profile[event.kind] !== event.after) throw Error('More recent changes exist.')
          return profileEdit(next, event.kind, event.before, 'Undo', body.id)
        }
        const row = next.queue.find(q => q.id === body.id)
        if (!row) throw Error('Missing candidate')
        if (body.text !== undefined) {
          const text = body.text.trim()
          if (!text || text.length > 1200) throw Error('Invalid entry')
          if (row.kind === 'KNOWLEDGE') saveKnowledge(rt, next, row, text)
          else decideProfile(next, row, text)
        }
        next.queue = next.queue.filter(q => q.id !== row.id)
      })
      return view()
    }
    throw Error('Unknown Chief action')
  }
}
