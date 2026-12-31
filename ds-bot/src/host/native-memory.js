// Use the host's local calendar day. 'until' is inclusive, even across DST.
export function shortUntil(today, requested) {
  const end = new Date(today + 'T00:00:00Z')
  end.setUTCDate(end.getUTCDate() + 6)
  const last = end.toISOString().slice(0, 10)
  return requested && requested < last ? requested : last
}

export function panelMeta(body, day) {
  const source = ({ confirm: 'user confirmed', weekly: 'weekly review', import: 'markdown import', manual: 'manual entry' })[body.origin]
  const meta = { source: typeof source === 'string' ? source : 'memory panel', by: 'user', added: day }
  if (body.duration === 'short') meta.until = shortUntil(day)
  if (body.duration === 'long') meta.until = undefined
  return meta
}
