import { folderList } from './native-categories.js'

export const chatWidths = { standard: '880px', wide: '1120px', full: '100%' }

export const nativeDefaults = {
  botFolders: [], groupFolders: [], bots: true, groups: true, previews: true, lowPower: true,
  hideDuplicates: true, bubbles: true, fontSize: 0, chatWidth: 'wide', teamHeight: 0,
}

export function displayOptions(saved) {
  const result = { ...nativeDefaults }
  for (const key of Object.keys(result)) {
    if (typeof saved?.[key] === 'boolean' && typeof nativeDefaults[key] === 'boolean') result[key] = saved[key]
  }
  result.botFolders = folderList(saved?.botFolders)
  result.groupFolders = folderList(saved?.groupFolders)
  if (Number.isSafeInteger(saved?.teamHeight) && saved.teamHeight >= 80) result.teamHeight = saved.teamHeight
  if (typeof saved?.chatWidth === 'string' && Object.hasOwn(chatWidths, saved.chatWidth)) result.chatWidth = saved.chatWidth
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
      for (const id of Object.keys(map)) if (id && id !== 'undefined' && id !== 'null') sessions.add(id)
    }
    for (const item of catalog?.items ?? []) {
      if (!item.sessionIds?.length || !item.sessionIds.every(id => sessions.has(id))) continue
      if (item.workspaceId === roster.workspaceId || /[\\/](?:bot[\\/]workspace|\.dsh[\\/]bot)[\\/]?$/.test(item.path ?? '')) folders.push(item.workspaceId)
    }
  }
  return { sessions, folders }
}

export function duplicateCss(roster, catalog) {
  const { sessions, folders } = duplicateRows(roster, catalog)
  if (!sessions.size) return ''
  const slot = '[data-slot="sidebar.workspaces"] '
  const escape = id => String(id).replace(/[^a-zA-Z0-9_-]/gu, ch => '\\' + ch.codePointAt(0).toString(16) + ' ')
  const rows = Array.from(sessions, id => {
    const key = escape(id)
    return '[data-row-key="session:' + key + '"],[data-session-id="' + key + '"]'
  })
  for (const id of folders) {
    const key = escape(id)
    rows.push('[role="treeitem"][data-row-key="workspace:' + key + '"]',
      '.pw-loose[data-pw-folder="' + key + '"]')
  }
  const selector = ':is(' + rows.join(',') + ')'
  const hidden = slot + selector + ',.pw-tree ' + selector + '{display:none}'
  if (!folders.length) return hidden
  const excluded = folders.map(id => '[data-pw-folder="' + escape(id) + '"]').join(',')
  // Suppress the empty heading only when every standalone folder is hidden.
  return hidden + '.pw-tree .pw-heading:has(+.pw-loose):not(:has(~.pw-loose:not(:is(' + excluded + ')))){display:none}'
}

// Co-Team keeps its dock immediately before the workspace with a DOM observer.
// Sort only siblings in our column, leaving that adjacency intact in either load order.
export const sidebarOrderCss = `
.bt-native-team{order:-1}
:has(> .bt-native-team) > [data-co-team-sidebar]{order:-2}
`

// Share colors across direct and group chats. Sidebar sorting never changes them.
const tones = ['violet', 'sky', 'tangerine', 'rose', 'green', 'blue', 'yellow', 'magenta', 'cyan', 'red', 'graphite']
const teamTints = new WeakMap()
export function senderTint(roster, id) {
  const team = roster?.bots
  if (!team) return 'var(--bt-accent)'
  let colors = teamTints.get(team)
  if (!colors) {
    colors = new Map(team.map(bot => bot.id).sort().map((key, i) =>
      [key, i < tones.length ? 'var(--bt-ink-' + tones[i] + ')'
        : 'color-mix(in srgb,var(--bt-ink-' + tones[i % tones.length] + ') 58%,var(--bt-ink-' + tones[(i + 1 + Math.floor(i / tones.length)) % tones.length] + '))']))
    teamTints.set(team, colors)
  }
  return colors.get(id) ?? 'var(--bt-accent)'
}
