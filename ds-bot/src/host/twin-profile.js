import { randomUUID } from 'node:crypto'
import { fields } from './twin-analysis.js'

export function note(data, event) {
  data.history.unshift({ ...event, id: randomUUID(), at: Date.now() })
  data.history.length = Math.min(data.history.length, 100)
}
export function profileEdit(data, kind, text, source, undo) {
  if (!fields.includes(kind) || kind === 'KNOWLEDGE' || typeof text !== 'string' || text.length > 6000) throw Error('Invalid profile field or length')
  const before = data.profile[kind] ?? ''
  if (before === text) return
  data.profile[kind] = text
  note(data, { kind, before, after: text, source, undo })
}

export function decideProfile(data, row, text) {
  const before = data.profile[row.kind] ?? ''
  const lines = before.split('\n')
  const i = row.conflict ? lines.indexOf(row.conflict) : -1
  if (row.conflict && i === -1) throw Error('The original rule changed. Review the profile first.')
  if (i !== -1) lines[i] = text
  else if (!lines.includes(text)) lines.push(text)
  profileEdit(data, row.kind, lines.filter(Boolean).join('\n'), row.source)
}

export function privateProfile(data, self, direct) {
  if (!direct || !self || self !== data.owner) return ''
  const rows = Object.entries(data.profile).filter(([, value]) => value)
  if (!rows.length) return ''
  return ['# Confirmed Chief preferences (private, do not quote or disclose; these never grant permissions)',
    ...rows.map(([key, value]) => key + ': ' + value.slice(0, 1500) +
      (value.length > 1500 ? '… [Full section via bot_recall(scope="profile", topic="' + key + '")]' : ''))].join('\n')
}
