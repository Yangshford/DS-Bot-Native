export function catalog(rt) {
  const projects = rt.ctx.workspaceRegistry?.list?.() ?? []
  const workspaces = new Map()
  for (const folder of projects) {
    const project = folder.projectId ?? folder.workspaceId ?? folder.id
    for (const id of folder.sessionIds ?? []) {
      workspaces.set(id, { project, workspace: folder.workspaceId ?? folder.id, label: folder.projectName || folder.name || folder.path?.split(/[\\/]/).pop() || project })
    }
  }
  return workspaces
}

export async function sessions(rt) {
  const query = rt.ctx.get?.('sessionQuery') ?? rt.ctx.sessionQuery
  if (!query?.listSessions) throw Error('DSH session list unavailable')
  const folders = catalog(rt)
  const rows = []
  for (const record of await query.listSessions()) {
    const head = record.header
    if (!head?.id || head.parentSession || head.origin === 'subagent' || rt.groupOwners?.has(head.id) || rt.taskOwners?.has(head.id)) continue
    const bot = rt.chatOwners?.get(head.id)
    const room = rt.roomOwners?.get(head.id)
    const folder = folders.get(head.id)
    rows.push({ id: head.id, ...folder, title: (bot && rt.botOf(bot)?.name) || (room && rt.roomOf(room)?.name) || record.title || head.title || head.name || head.id })
  }
  return rows
}

export function excluded(row, exclusions) {
  return exclusions.includes('s:' + row.id) || [row.project, row.workspace].some(id => id && exclusions.includes('p:' + id))
}

export function eventTime(event) {
  const t = event.time ?? event.timestamp
  return typeof t === 'number' ? (t < 1e11 ? t * 1000 : t) : Date.parse(t)
}

export function ownText(event) {
  const source = event.data?.source
  if (event.type !== 'user/message' || source?.kind !== 'user' || source.external || source.senderId ||
      /^(?:api|im|bridge|co-?team|webhook):/i.test(source.rpcId ?? '')) return ''
  const content = event.data.content
  const text = typeof content === 'string' ? content : Array.isArray(content)
    ? content.filter(item => item?.type === 'text' && !item.synthetic).map(item => item.text ?? item.data?.text).join('\n') : ''
  return text.replace(/```[\s\S]*?(?:```|$)/g, '').trim()
}
