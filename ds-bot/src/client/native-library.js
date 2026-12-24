// Matches MEMORY_LIMITS.entry in host/memory-entries.js. Each memory is one line.
export const entryLimit = 300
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
