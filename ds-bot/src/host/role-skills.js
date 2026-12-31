import { opendir, lstat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { serviceOf } from './services.js'

// Only inventory standard skill folders. Never read prompts, follow directory
// links, run tools, or accept a file path from the browser.
export async function roleSkills(rt, { botId }, signal, home = homedir()) {
  const found = new Map()
  const add = (name, source) => {
    if (typeof name !== 'string' || !/^[\p{L}\p{N}._:-]{1,128}$/u.test(name)) return
    if (!found.has(name)) found.set(name, new Set())
    found.get(name).add(source)
  }
  let partial = false
  if (botId) {
    await rt.load()
    if (typeof botId !== 'string' || !rt.botOf(botId)) throw Error('Unknown Bot')
    try {
      const catalog = serviceOf(rt.ctx, 'sessionSkillCatalog')
      const limit = AbortSignal.timeout(8000)
      const result = await catalog.list({ sessionId: rt.chatOf(botId) }, signal ? AbortSignal.any([signal, limit]) : limit)
      for (const entry of result.skills) add(entry.name, entry.modelInvocable === false ? 'manual' : 'session')
    } catch { partial = true }
  }
  const roots = [['DSH', rt.dshHome], ...['.agents', '.codex', '.claude', '.cursor', '.gemini'].map(name => [name, join(home, name)])]
  await Promise.all(roots.map(async ([source, root]) => {
    const path = join(root, 'skills')
    try {
      if (!(await lstat(path)).isDirectory()) return
      let seen = 0
      for await (const dir of await opendir(path)) {
        signal?.throwIfAborted()
        if (++seen > 1000) { partial = true; break }
        if (!dir.isDirectory() || dir.name.startsWith('.')) continue
        try {
          if ((await lstat(join(path, dir.name, 'SKILL.md'))).isFile()) add(dir.name, source)
        } catch (error) { if (error.code !== 'ENOENT') partial = true }
      }
    } catch (error) { if (error.code !== 'ENOENT') partial = true }
  }))
  signal?.throwIfAborted()
  return { partial, skills: Array.from(found, ([name, sources]) => ({ name, sources: [...sources].sort() })) }
}
