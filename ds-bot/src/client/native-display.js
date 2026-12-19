export const nativeDefaults = {
  bots: true, groups: true, previews: true, lowPower: true,
  hideDuplicates: true, bubbles: false, fontSize: 0,
}

export function displayOptions(saved) {
  const result = { ...nativeDefaults }
  for (const key of Object.keys(result)) {
    if (typeof saved?.[key] === 'boolean' && key !== 'fontSize') result[key] = saved[key]
  }
  const size = saved?.fontSize
  if (Number.isInteger(size) && size >= 12 && size <= 24) result.fontSize = size
  return result
}

// Use the host's row keys. Never archive a session or change the workspace
// catalog: the same IDs are still needed to open the chat from the Bot list.
export function duplicateRows(roster, catalog) {
  const sessions = new Set()
  const folders = []
  if (roster.ready) {
    for (const map of [roster.byId, roster.roomsById]) {
      for (const id of Object.keys(map)) sessions.add(id)
    }
    for (const item of catalog?.items ?? []) {
      if (!item.sessionIds?.length || !item.sessionIds.every(id => sessions.has(id))) continue
      if (/[\\/]bot[\\/]workspace[\\/]?$/.test(item.path ?? '')) folders.push(item.workspaceId)
    }
  }
  return { sessions, folders }
}

export function duplicateCss(roster, catalog) {
  const { sessions, folders } = duplicateRows(roster, catalog)
  if (!sessions.size) return ''
  const slot = '[data-slot="sidebar.workspaces"] '
  const escape = id => String(id).replace(/[^a-zA-Z0-9_-]/gu, ch => '\\' + ch.codePointAt(0).toString(16) + ' ')
  const rows = Array.from(sessions, id => '[data-row-key="session:' + escape(id) + '"]')
  for (const id of folders) {
    const key = escape(id)
    rows.push('[role="treeitem"][data-row-key="workspace:' + key + '"]',
      '.pw-loose[data-pw-folder="' + key + '"]')
  }
  return slot + ':is(' + rows.join(',') + '){display:none}'
}
