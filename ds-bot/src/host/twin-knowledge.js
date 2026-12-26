import { randomUUID } from 'node:crypto'
import { targets } from './twin-analysis.js'
import { note } from './twin-profile.js'

export function saveKnowledge(rt, data, row, text, action = 'Chief') {
  const previous = data.knowledge.find(k => row.conflict ? k.text === row.conflict : k.id === row.id)
  if (!previous && (row.conflict || action === 'Edit')) throw Error('This rule changed. Reload first.')
  if (!text || text.length > 1200 || data.knowledge.some(k => k !== previous && k.text === text)) throw Error('Empty, duplicate or oversized knowledge entry')
  const allowed = new Set(targets(rt).map(x => x.id))
  const audience = [...new Set(row.audience.filter(id => allowed.has(id)))]
  const entry = { id: previous?.id ?? randomUUID(), text, audience, at: Date.now(), source: previous?.source ?? row.source }
  data.knowledge = [entry, ...data.knowledge.filter(k => k !== previous)]
  note(data, { kind: 'KNOWLEDGE', source: action, entry: entry.id, before: previous?.text, after: text,
    from: previous?.audience ?? [], to: audience })
}

export function authorized(rt, data, self, roomId, direct) {
  if (!rt.botOf(self) || rt.isPrivate(self)) return []
  if (roomId) {
    const room = rt.roomOf(roomId)
    if (!room || room.archived || !room.members.includes(self)) return []
    return data.knowledge.filter(k => k.audience.includes('group:' + roomId))
  }
  if (!direct) return []
  return data.knowledge.filter(k => k.audience.includes('bot:' + self))
}

export function recall(entries, query) {
  const terms = String(query ?? '').toLowerCase().trim().split(/\s+/).filter(Boolean)
  return entries.filter(row => terms.every(t => row.text.toLowerCase().includes(t)))
    .slice(0, 12).map(row => row.text).join('\n') || 'No matching authorized knowledge.'
}
