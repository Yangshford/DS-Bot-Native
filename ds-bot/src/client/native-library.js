// Matches MEMORY_LIMITS.entry in host/memory-entries.js. Each memory is one line.
export const entryLimit = 300

export function originOf(source) {
  if (source === 'user confirmed') return 'confirmed'
  if (source === 'weekly review') return 'weekly'
  if (source === 'markdown import') return 'import'
  if (source === 'manual entry') return 'manual'
  if (source === 'memory panel') return 'panel'
  if (/^auto(?: |$)/.test(source)) return 'auto'
  if (source?.startsWith('tool ')) return 'tool'
  if (/^(part|group|task) /.test(source)) return 'chat'
  return 'unknown'
}

// Keep an existing single instructions document intact until its owner edits it.
const divider = '\n\n## AGENTS.md\n\n'
export function splitInstructions(text) {
  if (text.startsWith(divider.trimStart())) return ['', text.slice(divider.trimStart().length)]
  const at = text.indexOf(divider)
  return at < 0 ? [text, ''] : [text.slice(0, at), text.slice(at + divider.length)]
}
export const instructionsOf = (role, rules) => rules.trim() ? role + (role ? divider : divider.trimStart()) + rules : role

export function historyMatch(rows, entry) {
  const row = rows.find(item => item.scope === entry.scope && item.entryId === entry.id)
  if (!row || row.restored || row.op === 'remove' || row.text !== entry.text) return null
  return row
}

// The host deduplicates even expired rows. Refresh in place instead of reporting
// a successful add for a row that would remain expired or temporary.
export async function keepMemory(actions, target, entries, text, duration, origin) {
  const normalized = value => value.trim().replace(/\s+/g, ' ').toLowerCase()
  const previous = entries.find(e => e.scope === target.scope && normalized(e.text) === normalized(text))
  if (!previous) await actions.memoryAdd(target.id, target.scope, text, duration, origin)
  else if (previous.expired || (duration === 'long' && previous.until)) {
    await actions.memoryEdit(target.id, previous, previous.text, duration, origin)
  } else return false
  return true
}
export const oneLine = text => text.replace(/\s+/g, ' ').trim().replace(/^(?:[-*•]\s+)+/, '')

export function splitProfile(markdown) {
  const cards = []
  let heading = '', buffer = ''
  const flush = () => {
    if (buffer) cards.push(heading + buffer)
    buffer = ''
  }
  for (const line of markdown.split(/\r?\n/)) {
    const title = /^#{1,6}\s+(.+)$/.exec(line.trim())
    if (title) {
      flush()
      heading = title[1].trim().length <= 60 ? title[1].trim() + '：' : ''
      if (heading) continue
    }
    let text = oneLine(line)
    if (!text) { flush(); continue }
    const limit = entryLimit - heading.length
    if (buffer && buffer.length + text.length + 1 > limit) flush()
    while (text.length > limit) {
      const part = text.slice(0, limit)
      const boundary = Math.max(...['。', '！', '？', '；', '. ', ' '].map(p => part.lastIndexOf(p) + 1))
      const end = boundary > limit / 2 ? boundary : limit - Number(/[\uD800-\uDBFF]$/.test(part))
      cards.push(heading + part.slice(0, end).trim())
      text = text.slice(end).trim()
    }
    buffer = buffer ? buffer + ' ' + text : text
  }
  flush()
  return cards
}

// Each Bot also sees the same shared rows. Include that scope just once.
export async function loadLibrary(targets, read, signal) {
  const rows = [], failed = []
  let shared = false
  for (const target of targets) {
    if (signal.aborted) break
    try {
      const { entries } = await read(target.id)
      for (const entry of entries) {
        if (entry.expired || (entry.scope !== target.scope && !(entry.scope === 'team' && !shared && target.scope === 'own'))) continue
        rows.push({ ...entry, owner: target.id, name: target.name, key: JSON.stringify([entry.scope, target.id, entry.id, entry.topic, entry.text]) })
      }
      if (target.scope === 'own') shared = true
    } catch { failed.push(target.name) }
  }
  rows.sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || (b.added ?? '').localeCompare(a.added ?? ''))
  return { rows, failed }
}
