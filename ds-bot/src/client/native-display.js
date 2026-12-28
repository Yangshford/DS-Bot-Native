import { isHex } from './inks.js'
import { roleOf } from '../shared/native-roles.js'
import { folderList } from './native-categories.js'

export const chatWidths = { standard: '880px', wide: '1120px', full: '100%' }

export const nativeDefaults = {
  bubbleColors: {}, botFolders: [], groupFolders: [], bots: true, groups: true, previews: true, lowPower: true,
  hideDuplicates: true, bubbles: true, fontSize: 0, chatWidth: 'wide', teamHeight: 0,
}

export function displayOptions(saved) {
  const result = { ...nativeDefaults }
  for (const key of Object.keys(result)) {
    if (typeof saved?.[key] === 'boolean' && typeof nativeDefaults[key] === 'boolean') result[key] = saved[key]
  }
  if (saved?.bubbleColors && typeof saved.bubbleColors === 'object') {
    result.bubbleColors = Object.fromEntries(Object.entries(saved.bubbleColors)
      .filter(([key, value]) => (key === 'self' || key.startsWith('bot:')) && isHex(value)))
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

// Reserve distinct hues for the first member of each job, even with identical avatars.
// Allocate duplicates in stable id order (including teams larger than the ink palette).
const preferred = { chief: 'rose', manager: 'violet', developer: 'sky', tester: 'tangerine' }
const tones = ['green', 'blue', 'yellow', 'magenta', 'cyan', 'graphite', 'red', ...Object.values(preferred)]
const teamTints = new WeakMap()
function mixedTint(index) {
  const a = index % tones.length
  const b = (a + 1 + Math.floor(index / tones.length) % (tones.length - 1)) % tones.length
  const weight = 58 + (Math.floor(index / (tones.length * (tones.length - 1))) % 20)
  return 'color-mix(in srgb,var(--bt-ink-' + tones[a] + ') ' + weight + '%,var(--bt-ink-' + tones[b] + '))'
}

function fallbackTint(id) {
  let hash = 0
  for (const c of id) hash = (hash * 31 + c.charCodeAt(0)) >>> 0
  return mixedTint(hash)
}

export function senderTint(roster, id) {
  if (!id) return 'var(--bt-accent)'
  const team = roster?.bots ?? roster?.byId
  if (!team) return fallbackTint(id)
  let colors = teamTints.get(team)
  if (!colors) {
    colors = new Map()
    const bots = [...new Map(Object.values(team).map(bot => [bot.id, bot])).values()]
      .sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
    const used = new Set()
    const assign = (bot, tone) => {
      used.add(tone)
      colors.set(bot.id, 'var(--bt-ink-' + tone + ')')
    }
    for (const bot of bots) {
      const tone = preferred[roleOf(bot)]
      if (tone && !used.has(tone)) assign(bot, tone)
    }
    let extra = 0
    for (const bot of bots) {
      if (colors.has(bot.id)) continue
      const tone = tones.find(value => !used.has(value))
      if (tone) assign(bot, tone)
      else colors.set(bot.id, mixedTint(extra++))
    }
    teamTints.set(team, colors)
  }
  return colors.get(roster.byId?.[id]?.id ?? id) ?? fallbackTint(id)
}

// Encode IDs as CSS identifiers. Only validated #RRGGBB values reach the sheet.
const tintKey = id => '--bt-tint-' + Array.from(id, c => c.codePointAt(0).toString(16)).join('-')
export function bubbleTint(roster, id) {
  if (!id) return senderTint(roster, id)
  return 'var(' + tintKey(roster?.byId?.[id]?.id ?? id) + ',' + senderTint(roster, id) + ')'
}

export function tintSheet(colors) {
  const vars = Object.entries(colors).filter(([key]) => key.startsWith('bot:'))
    .map(([key, color]) => tintKey(key.slice(4)) + ':' + color)
  if (colors.self) vars.push('--bt-self-tint:' + colors.self)
  const light = colors.self ? 'body:not([data-ds-dark-theme]) :is(.bt-urow,.bt-uhost,[data-bt-flow]){--bt-user:color-mix(in srgb,var(--bt-main) 74%,var(--bt-self-tint));--bt-user-ink:var(--bt-ink)}' : ''
  return (vars.length ? 'html body{' + vars.join(';') + '}' : '') + light
}
