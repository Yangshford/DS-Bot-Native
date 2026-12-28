import { INKS } from './inks.js'
import { Dashboard } from './native-board.js'
import { BOARD_CSS, MEMORY_CSS } from './native-board-css.js'
import { createElement as h, Fragment, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { memo } from './memo.js'
import { createPortal } from 'react-dom'
import { createSource, isMainOf } from './sources.js'
import { activityKey, keepThreadWheel, threadList, threadSignal, threadWorking } from './native-threads.js'
import { FolderDialog, caption } from './native-folders.js'
import { currentPart, outlinePreview, turnOutlineOf } from './text.js'
import { BotAvatar, RoomAvatar } from './mark.js'
import { ChevronRightIcon, FolderIcon, DotsIcon, PinIcon, OverviewIcon, PlusIcon, SearchIcon } from './icons.js'
import { Choice, SettingRow, SwitchRow } from './ui/controls.js'
import { senderTint, displayOptions, duplicateCss, nativeDefaults, sidebarOrderCss } from './native-display.js'
import { installCompiledStyles } from './style-install.js'
import { readServiceMember } from './host-service.js'
import { DESK_CSS } from './native-work.js'
import { useChiefId, CHIEF_CSS } from './native-chief.js'
import { t } from './i18n.js'

const KEY = 'ds-bot.native-sidebar.v1'
const useSource = source => useSyncExternalStore(source.subscribe, source.getSnapshot)

export function teamTarget(roster, id) {
  if (!id || !roster.ready) return undefined
  const bot = roster.byId[id]
  if (bot) return currentPart(bot)
  const room = roster.roomsById[id]
  return room?.sessionId ?? room?.id
}

// DSH's New Session normally reuses the first blank session in its workspace.
// A blank owned by a Bot or a room is reserved, even before its first message.
export function nativeBlank(list, roster, workspace, archived) {
  const members = new Set(workspace.sessionIds)
  const blanks = list.ids.filter(id => list.byId[id]?.blank && members.has(id)
    && list.byId[id].cwd === workspace.path && !archived.includes(id))
  if (!teamTarget(roster, blanks[0])) return null
  return { workspaceId: workspace.workspaceId, sessionId: blanks.find(id => !teamTarget(roster, id)) }
}

function protectNewSession(ctx, env) {
  let pending = false
  return event => {
    const button = event.target.closest?.('button')
    if (!button || button !== event.currentTarget.querySelector('button')) return
    const list = env.sessions.getSnapshot()
    const roster = env.roster.getSnapshot()
    const main = () => Object.values(env.sessions.getSnapshot().byId).find(row => row.retainedBy?.mainView)?.id
    const current = main()
    if (!teamTarget(roster, current)) return
    const catalog = readServiceMember(ctx, 'workspaces', 'list')?.getSnapshot()
    const workspace = catalog?.items.find(item => item.sessionIds.includes(current))
    if (!workspace) return
    const request = nativeBlank(list, roster, workspace, catalog.archivedSessionIds ?? [])
    if (!request) return
    event.stopPropagation()
    if (pending) return
    pending = true
    const seq = env.actions.navSeq()
    ctx.sessions.create(request).then(id => {
      if (main() === current && seq === env.actions.navSeq()) env.actions.openAgentSession(id)
    }).catch(error => env.actions.reportError(error, 'new-session')).finally(() => { pending = false })
  }
}

export function nativePreferences() {
  const state = createSource(nativeDefaults)
  try {
    const saved = JSON.parse(localStorage.getItem(KEY))
    // v1 persisted a false default even when the user only changed a folder.
    state.set(displayOptions(saved?.layoutVersion === 2 ? saved : { ...saved, bubbles: true }))
  } catch { /* Private storage is optional. */ }
  return {
    ...state,
    change(key, value) {
      state.set(old => displayOptions({ ...old, [key]: value }))
      try { localStorage.setItem(KEY, JSON.stringify({ ...state.getSnapshot(), layoutVersion: 2 })) } catch { /* window only */ }
    },
  }
}

function iconButton(label, Icon, onClick, disabled = false) {
  return h('button', { type: 'button', className: 'bt-native-icon', 'aria-label': label, title: label, onClick, disabled }, h(Icon))
}

const ChatRow = memo(function ChatRow({ item, group, env, roster, main, hidden, tail, dialog, previews, inChat, readOnly }) {
  const { actions, sessions, status } = env
  const id = currentPart(item)
  const active = useSyncExternalStore(sessions.subscribe, () => inChat && (sessions.getSnapshot().byId[id]?.retainedBy?.mainView ?? 0) > 0)
  const pending = useSyncExternalStore(status.subscribe, () => status.getSnapshot().get(id)?.pendingInteraction !== undefined)
  const live = useSyncExternalStore(status.subscribe, () => status.getSnapshot().get(id)?.running === true)
  const sessionRunning = useSyncExternalStore(sessions.subscribe, () => sessions.getSnapshot().byId[id]?.running === true)
  const working = useSyncExternalStore(env.work.subscribe, () => threadWorking(env.work.getSnapshot(), item.id, group))
  const completed = useSyncExternalStore(env.botCompletions.subscribe, () => !group && env.botCompletions.getSnapshot()[id] === true)
  const hostUnread = useSyncExternalStore(status.subscribe, () => status.getSnapshot().get(id)?.completionUnread === true)
  const outline = useSyncExternalStore(sessions.subscribe, () => previews && turnOutlineOf(sessions.getSnapshot(), id))
  const preview = useMemo(() => outline && outlinePreview(outline, hidden), [outline, hidden])
  const running = live || sessionRunning || working
  const signal = threadSignal({ pending, running, active, unread: completed || (hostUnread && (group || !hidden?.length)) })
  const hint = pending ? t('Waiting for your answer') : running ? t('Working') : caption('已完成，未读', 'Completed, unread')
  const pinLabel = (item.pinned ? caption('取消置顶', 'Unpin') : caption('置顶', 'Pin')) + ' · ' + item.name
  const [saving, setSaving] = useState(false)
  const togglePin = async () => {
    setSaving(true)
    try { await actions.setFlags(item.id, { pinned: !item.pinned }) }
    catch (error) { actions.reportError(error, 'pin') }
    finally { setSaving(false) }
  }
  const message = group ? item.preview || preview : preview || tail
  const note = pending || running ? hint : message || item.role
  return h('div', { className: 'bt-native-row', key: item.id, 'data-active': active || undefined },
    h('button', {
      className: 'bt-native-open', type: 'button', 'aria-current': active ? 'page' : undefined,
      title: item.name, 'data-bot-id': group ? undefined : item.id, 'data-room-id': group ? item.id : undefined,
      onClick: () => actions.openSession(item.id),
    },
    group ? h(RoomAvatar, { room: item, roster, size: 28 })
      : h(BotAvatar, { bot: item, main, live: false, size: 28 }),
    h('span', { className: 'bt-native-text' },
      h('span', null, item.name),
      previews && note ? h('small', null, note) : null),
    signal && h('i', { className: 'bt-native-dot', 'data-state': signal, role: 'img', 'aria-label': hint, title: hint })),
    group && iconButton(t('Search this group'), SearchIcon, () => { actions.openSession(item.id); actions.openGroupSearch(item.id) }),
    dialog && h('button', { type: 'button', className: 'bt-native-icon bt-native-pin', title: pinLabel, 'aria-label': pinLabel,
      'aria-pressed': !!item.pinned, disabled: saving || readOnly, onClick: togglePin }, h(PinIcon)),
    dialog && iconButton(caption('移动到文件夹', 'Move to folder') + ' · ' + item.name, FolderIcon, () => dialog({ group, member: item })))
})

function WorkspaceFilter({ env }) {
  const { workspaces } = env
  const roster = useSource(env.roster)
  const enabled = useSyncExternalStore(env.prefs.subscribe, () => env.prefs.getSnapshot().hideDuplicates)
  const subscribe = useMemo(() => listener => workspaces ? workspaces.subscribe(listener) : () => {}, [workspaces])
  const catalog = useSyncExternalStore(subscribe, () => workspaces?.getSnapshot())
  const { byId, roomsById, ready, workspaceId } = roster
  const css = useMemo(() => duplicateCss({ byId, roomsById, ready, workspaceId }, catalog), [byId, roomsById, ready, workspaceId, catalog])
  return enabled && css ? h('style', null, css) : null
}

function useThreads(sessions, expanded, items, folders, tails) {
  const key = useSyncExternalStore(sessions.subscribe, () => expanded ? activityKey(items, sessions.getSnapshot()) : '')
  return useMemo(() => expanded ? threadList(items, folders, key, tails) : null, [expanded, items, folders, key, tails])
}

function HeightHandle({ prefs }) {
  const grip = useRef(null)
  const drag = useRef(null)
  const label = caption('调整 Bots 和群聊高度，双击恢复自动高度', 'Resize Bots and group chats. Double-click for automatic height.')
  const measure = () => {
    const handle = grip.current
    if (!handle) return
    const panel = handle.parentElement
    // The immediate column grows with its children. Measure the surrounding
    // viewport instead so dragging never changes its own upper bound.
    const viewport = panel.parentElement.parentElement
    const bottom = Math.min(window.innerHeight, viewport.getBoundingClientRect().bottom)
    const max = Math.max(80, Math.floor(bottom - panel.getBoundingClientRect().top - viewport.scrollTop - 96))
    const current = panel.offsetHeight
    if (panel.style.getPropertyValue('--bt-team-limit') !== max + 'px') panel.style.setProperty('--bt-team-limit', max + 'px')
    handle.setAttribute('aria-valuemax', max)
    handle.setAttribute('aria-valuenow', current)
    return max
  }
  useLayoutEffect(() => {
    const panel = grip.current.parentElement
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(panel.parentElement.parentElement)
    observer.observe(panel.parentElement)
    observer.observe(panel)
    window.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [])
  const reset = () => prefs.change('teamHeight', 0)
  const bounded = (n, max) => Math.max(80, Math.min(max, Math.round(n)))
  const finish = e => {
    const start = drag.current
    if (start?.id !== e.pointerId) return
    drag.current = null
    const panel = e.currentTarget.parentElement
    panel.style.removeProperty('--bt-preview-height')
    if (e.type === 'pointerup' && start.next != null) prefs.change('teamHeight', start.next)
  }
  return h('div', {
    ref: grip, role: 'separator', tabIndex: 0, className: 'bt-team-grip', 'aria-orientation': 'horizontal',
    'aria-label': label, title: label, 'aria-valuemin': 80, onDoubleClick: reset,
    onPointerDown: e => {
      if (e.button !== 0 || drag.current) return
      e.currentTarget.setPointerCapture(e.pointerId)
      drag.current = { id: e.pointerId, y: e.clientY, height: e.currentTarget.parentElement.offsetHeight, max: measure() }
    },
    onPointerMove: e => {
      const start = drag.current
      if (start?.id !== e.pointerId) return
      start.next = bounded(start.height + e.clientY - start.y, start.max)
      e.currentTarget.parentElement.style.setProperty('--bt-preview-height', start.next + 'px')
    },
    onPointerUp: finish, onPointerCancel: finish, onLostPointerCapture: finish,
    onKeyDown: e => {
      if (e.key === 'Enter' || e.key === 'Home') reset()
      else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        const delta = e.key === 'ArrowUp' ? -24 : 24
        prefs.change('teamHeight', bounded(e.currentTarget.parentElement.offsetHeight + delta, measure()))
      } else return
      e.preventDefault()
      e.stopPropagation()
    },
  })
}

function NativeTeam({ env }) {
  const scroll = useRef(null)
  useLayoutEffect(() => {
    const node = scroll.current
    node.addEventListener('wheel', keepThreadWheel, { passive: true })
    return () => node.removeEventListener('wheel', keepThreadWheel)
  }, [])
  const { actions, prefs } = env
  const roster = useSource(env.roster)
  const [target, dialog] = useState(null)
  const inChat = useSyncExternalStore(env.surface.subscribe, () => env.surface.getSnapshot().mode === 'bot')
  const chief = roster.byId[useChiefId(env, roster)]
  const staff = useMemo(() => roster.bots.filter(b => b !== chief && b.id !== chief?.id), [chief, roster.bots])
  const options = useSource(prefs)
  const bootFailed = useSyncExternalStore(env.ui.subscribe, () => env.ui.getSnapshot().bootFailed)
  const bots = useThreads(env.sessions, options.bots, staff, options.botFolders, roster.botTails)
  const rooms = useThreads(env.sessions, options.groups, roster.rooms, options.groupFolders)
  const section = (key, title, entries, group) => {
    const expanded = options[key]
    const bucket = group ? 'groupFolders' : 'botFolders'
    const folders = options[bucket]
    const list = group ? rooms : bots
    const renderRow = item => h(ChatRow, {
      key: item.id, item, group, env, dialog, inChat, readOnly: roster.readOnly, previews: options.previews,
      roster: group ? roster : null, main: !group && isMainOf(roster, item.id),
      hidden: !group ? roster.exchangeTurns?.[currentPart(item)] : undefined,
      tail: !group ? roster.botTails?.[item.id]?.preview : undefined,
    })
    const toggle = id => prefs.change(bucket, folders.map(f => f.id === id ? { ...f, folded: !f.folded } : f))
    const add = group ? t('Create group chat') : t('New Bot')
    return h('section', { 'aria-label': title },
      h('div', { className: 'bt-native-head' },
        h('button', { className: 'bt-native-fold', type: 'button', 'aria-expanded': expanded, onClick: () => prefs.change(key, !expanded) },
          h(ChevronRightIcon), title, h('span', null, entries.length)),
        group ? null : iconButton(t('Search Bots, chats and messages'), SearchIcon, () => actions.openPalette()),
        iconButton(caption('新建文件夹', 'New folder') + ' · ' + title, FolderIcon, () => dialog({ group })),
        iconButton(add, PlusIcon, () => {
          prefs.change(key, true)
          actions.openNewChat(group ? 'group' : 'create')
        }, !roster.ready || roster.readOnly)),
      list?.top.map(renderRow),
      list?.groups.map(({ folder, items, depth, count }) => h('div', { className: 'bt-folder', key: folder.id,
        style: { marginInlineStart: Math.min(depth * 14, 70) }, 'data-depth': depth },
        h('div', { className: 'bt-native-head' },
          h('button', { type: 'button', className: 'bt-native-fold', 'aria-expanded': !folder.folded, onClick: () => toggle(folder.id) },
            h(ChevronRightIcon), h(FolderIcon), h('b', null, folder.name), h('span', null, count)),
          iconButton(caption('新建子文件夹', 'New subfolder') + ' · ' + folder.name, PlusIcon, () => dialog({ group, parent: folder })),
          iconButton(caption('管理文件夹', 'Manage folder') + ' · ' + folder.name, DotsIcon, () => dialog({ group, folder }))),
        !folder.folded && items.map(renderRow))))
  }
  return h('div', { className: 'bt-native-team',
    style: options.teamHeight ? { '--bt-team-height': options.teamHeight + 'px' } : undefined },
    h('div', { ref: scroll, className: 'bt-team-scroll', tabIndex: 0 },
      chief && h('section', null, h('div', { className: 'bt-native-head' }, caption('数字分身', 'Chief')),
        h(ChatRow, { item: chief, group: false, env, inChat, readOnly: roster.readOnly, main: true, previews: options.previews,
          tail: roster.botTails?.[chief.id]?.preview, hidden: roster.exchangeTurns?.[currentPart(chief)] })),
      target && h(FolderDialog, { ...target, folders: options[target.group ? 'groupFolders' : 'botFolders'], close: () => dialog(null),
        save: folders => {
          const key = target.group ? 'groups' : 'bots'
          prefs.change(target.group ? 'groupFolders' : 'botFolders', folders)
          if (!options[key]) prefs.change(key, true)
          dialog(null)
        } }),
      section('bots', 'Bots', staff, false),
      !roster.ready ? h('small', { className: 'bt-native-note' }, bootFailed ? t('The Bot team could not start. The engine’s startup output — its console, or the app’s startup error box — has the cause.') : t('Setting up your Main Bot…')) : null,
      section('groups', t('Group chats'), roster.rooms, true)),
    h(HeightHandle, { prefs }))
}

function FontSize({ prefs, size }) {
  const host = Math.round(parseFloat(getComputedStyle(document.body).getPropertyValue('--dsh-content-font-size'))) || 14
  const current = size || Math.min(24, Math.max(12, host))
  const step = (delta, label) => h('button', {
    type: 'button', 'aria-label': label, disabled: current + delta < 12 || current + delta > 24,
    onClick: () => prefs.change('fontSize', current + delta),
  }, delta < 0 ? '−' : '+')
  return h(SettingRow, { label: t('Bot chat font size') },
    h('div', { className: 'bt-native-size' },
      step(-1, t('Decrease font size')),
      h('output', null, (size || host) + ' px'),
      step(1, t('Increase font size')),
      h('button', { type: 'button', 'aria-pressed': !size, onClick: () => prefs.change('fontSize', 0) }, t('Follow DSH'))))
}

function BubbleColors({ env, colors }) {
  const roster = useSource(env.roster)
  const change = (key, color) => env.prefs.change('bubbleColors', { ...colors, [key]: color })
  const row = (key, name, auto) => {
    const value = colors[key]
    return h('div', { className: 'bt-set-row bt-tint-row', key },
      h('label', { className: 'bt-tint-label' },
        h('span', { className: 'bt-tint-chip', style: { backgroundColor: value || auto } },
          h('input', { type: 'color', 'aria-label': name + ' · 气泡颜色', value: value || INKS.deepseek[0],
            onChange: event => change(key, event.target.value) })),
        h('span', { className: 'bt-tint-sample', style: { '--bt-preview': value || auto } }, name)),
      h('button', { type: 'button', className: 'bt-soft bt-soft-sm', disabled: !value,
        onClick: () => change(key, null) }, value ? '恢复自动' : '自动'))
  }
  return h('details', { className: 'bt-tint-settings' },
    h('summary', null, '气泡颜色'),
    row('self', '我', 'var(--bt-accent)'),
    roster.bots.map(bot => row('bot:' + bot.id, bot.name, senderTint(roster, bot.id))))
}

function Preferences({ env }) {
  const { prefs } = env
  const options = useSource(prefs)
  const widthLabel = caption('聊天宽度', 'Chat width')
  const setting = (key, label) => h(SwitchRow, { label, on: options[key], onChange: value => prefs.change(key, value) })
  return h(Fragment, null,
    h('h3', null, t('Sidebar')),
    h('div', { className: 'bt-native-prefs' },
      setting('bots', t('Expand Bots')), setting('groups', t('Expand group chats')), setting('previews', t('Show message previews')),
      setting('hideDuplicates', t('Hide duplicate Bot and group chats in workspaces'))),
    h('h3', null, t('Bot conversations')),
    h('div', { className: 'bt-native-prefs' },
      h(SettingRow, { label: widthLabel },
        h(Choice, { label: widthLabel, value: options.chatWidth, className: 'bt-native-width', translate: false,
          options: [['standard', caption('标准', 'Standard')], ['wide', caption('加宽', 'Wide')], ['full', caption('全宽', 'Full')]],
          pick: value => prefs.change('chatWidth', value) })),
      h(FontSize, { prefs, size: options.fontSize }),
      setting('bubbles', t('Show Bot replies in bubbles')),
      h(BubbleColors, { env, colors: options.bubbleColors })),
    h('h3', null, t('Performance')),
    h('div', { className: 'bt-native-prefs' }, setting('lowPower', t('Reduce animations and blur on this device'))))
}

// The workspace slot is single-owner. Put our section in the same column, ahead
// of that slot, without replacing its component or moving the host's nodes.
function SidebarLayer({ env, protect, wide, children }) {
  const anchor = useRef(null)
  const [column, setColumn] = useState(null)
  useLayoutEffect(() => {
    if (!wide) return undefined
    const sidebar = anchor.current?.closest('[data-slot="sidebar"]') ?? anchor.current?.closest('[data-slot="sidebar.session.action"]')?.parentElement?.parentElement
    if (!sidebar) return undefined
    const find = () => sidebar.querySelector('[data-slot="sidebar.workspaces"]')?.parentElement ?? null
    let current = find()
    setColumn(current)
    const observer = new MutationObserver(() => {
      if (current && sidebar.contains(current)) return
      const next = find()
      if (next !== current) { current = next; setColumn(next) }
    })
    observer.observe(sidebar, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [wide])
  const team = wide ? h(NativeTeam, { env }) : null
  return h(Fragment, null,
    h('div', { ref: anchor, style: { display: 'contents' }, onClickCapture: protect }, children),
    h(WorkspaceFilter, { env }),
    column ? createPortal(team, column) : team)
}

export function installNativeSidebar(ctx, sources) {
  const env = { ...sources, sessions: ctx.sessions.list, prefs: sources.prefs ?? nativePreferences() }
  env.workspaces = readServiceMember(ctx, 'workspaces', 'list')
  // The HOC keeps New session, Import and any other plugin's children intact.
  const protect = protectNewSession(ctx, env)
  const layer = ({ wide, children }) => h(SidebarLayer, { env, protect, wide }, children)
  const add = (name, options, component) => ctx.slots.inject(name, () => ctx.slots.register({
    name, id: 'ds-bot', registrant: 'ds-bot', ...options,
  }, component))
  const key = 'ds-bot-native-dashboard'
  const offStyle = installCompiledStyles(NATIVE_CSS + BOARD_CSS + MEMORY_CSS + CHIEF_CSS + DESK_CSS, 'native')
  let offBoard, offIcon
  if (ctx.layout.selectPanel && ctx.layout.panelInfo) {
    env.Preferences = Preferences
    env.openBoard = () => ctx.layout.selectPanel(key)
    env.closeBoard = () => {
      if (ctx.layout.panelInfo.getSnapshot().activePanelId === key) ctx.layout.selectPanel(null)
    }
    offBoard = add('main', { key, priority: 0 }, () => h(Dashboard, { env }))
    offIcon = add('sidebar.panellist', { id: key, label: () => env.dashboard?.title || 'DS Bot', order: 25 }, OverviewIcon)
  }
  const offLayer = add('sidebar.session.action', {}, layer)
  return () => { env.closeBoard?.(); offIcon?.(); offBoard?.(); offLayer(); offStyle() }
}

const NATIVE_CSS = `
.bt-folder .bt-native-row{margin-inline-start:15px;border-inline-start:1px solid var(--dsw-alias-border-l3)}
.bt-folder .bt-native-fold{color:var(--dsw-alias-label-primary);gap:6px}
.bt-folder .bt-native-fold b{font:inherit;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bt-folder .bt-native-fold svg:nth-child(2){width:15px;height:15px;transform:none;flex:none}
.bt-folder .bt-native-fold + .bt-native-icon{opacity:0}
.bt-folder:is(:hover,:focus-within) .bt-native-fold + .bt-native-icon{opacity:1}
.bt-folder-parent{display:grid;grid-template-columns:auto minmax(0,1fr);gap:12px;align-items:center}
.bt-folder-choices svg{flex:none}
.bt-folder-dialog{padding:18px;max-width:95vw;color:var(--bt-ink);font-size:14px}
.bt-folder-dialog :is(form,.bt-folder-choices){display:grid;gap:8px;margin-top:12px;max-height:55vh;overflow:auto}
.bt-folder-dialog input{background:var(--bt-hover);color:inherit;border:1px solid var(--bt-line);border-radius:8px;font:inherit;padding:9px;min-width:0}
.bt-folder-dialog footer{display:flex;gap:5px;justify-content:flex-end;margin-top:8px}
.bt-folder-dialog :is(footer,.bt-folder-choices) button{display:flex;align-items:center;gap:8px;text-align:left;background:none;border:none;color:inherit;font:inherit;cursor:pointer;border-radius:8px;padding:8px;overflow-wrap:anywhere}
.bt-folder-dialog button:disabled{opacity:.5;cursor:default}
.bt-folder-dialog button:hover{background:var(--bt-hover)}
.bt-folder-dialog footer .bt-folder-save{background:var(--bt-accent);color:var(--bt-accent-ink);padding-inline:16px}
.bt-folder-dialog footer .bt-folder-danger{margin-inline-end:auto;color:var(--bt-danger)}
body[data-bt-effects=off] .bt-ui-dialog-mask:has(>.bt-folder-dialog),
body[data-bt-effects=off] :is(.bt-native-team,.bt-board,.bt-folder-dialog,.bt-mark,.bt-island) *,
body[data-bt-effects=off] :is(.bt-folder-dialog,.bt-mark,.bt-island,.bt-dialog){transition:none;animation:none;backdrop-filter:none}

.bt-settings.bt-native-detail{--bt-set-nav-w:0px;--bt-set-w:min(780px,calc(100vw - 48px))}
.bt-native-detail .bt-settings-main{width:100%}
body[data-bt-effects=off] .bt-ui-dialog-mask:has(>.bt-settings),
body[data-bt-effects=off] .bt-settings,
body[data-bt-effects=off] .bt-settings :is(.bt-settings-page,.bt-settings-main,.bt-settings-head,.bt-settings-rail,.bt-ov-tile,.bt-ov-face,.bt-thumb,.bt-settings-item),
body[data-bt-effects=off] .bt-settings :is(.bt-settings-page,.bt-ov-section,.bt-ov-tiles)>* {
  animation:none;transition:none;backdrop-filter:none;-webkit-backdrop-filter:none
}
body[data-bt-effects=off] .bt-settings {box-shadow:0 4px 18px rgba(0,0,0,.14)}

:has(>[data-slot="sidebar.session.action"]>.bt-native-team){flex-wrap:wrap}
[data-slot="sidebar.session.action"]>.bt-native-team{flex-basis:100%;order:100;margin-inline:0}
${sidebarOrderCss}
.bt-native-team{display:flex;flex-direction:column;flex:none;min-width:0;min-height:0;margin:8px var(--dsh-sidebar-paint-inset,3px) 0;height:var(--bt-preview-height,var(--bt-team-height,auto));max-height:min(var(--bt-team-limit,65vh),var(--bt-preview-height,var(--bt-team-height,min(32vh,340px))));-webkit-app-region:no-drag;color:var(--dsw-alias-label-primary);font-size:13px}
.bt-team-scroll{flex:1 1 auto;min-height:0;overflow-x:hidden;overflow-y:auto;overscroll-behavior-y:contain;overflow-anchor:none;scrollbar-width:auto;scrollbar-gutter:stable;touch-action:pan-y pinch-zoom;padding:3px 0}
.bt-team-grip{flex:none;display:grid;align-items:center;justify-items:center;height:10px;cursor:row-resize;touch-action:none;user-select:none}
.bt-team-grip::before,.bt-team-grip::after{content:"";grid-area:1/1;width:100%;height:1px;background:var(--dsw-alias-border-l3)}
.bt-team-grip::after{width:36px;height:3px;border-radius:4px;background:var(--dsw-alias-label-secondary);opacity:.55}
.bt-team-grip:is(:hover,:active,:focus-visible)::after{background:var(--bt-accent);opacity:1}
.bt-native-team button,.bt-native-link{appearance:none;display:flex;align-items:center;min-width:0;border:0;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer;padding:0}
.bt-native-team button:disabled{opacity:.4;cursor:default}
.bt-native-head,.bt-native-row{display:flex;align-items:center;gap:2px;border-radius:8px}
.bt-native-head{color:var(--dsw-alias-label-secondary,var(--bt-ink-2));font-size:12px;font-weight:500;margin:3px 0}
.bt-native-fold{flex:1;gap:4px;height:26px}
.bt-native-fold[aria-expanded=true] svg:first-child{transform:rotate(90deg)}
.bt-native-fold span{font-size:11px;opacity:.7}
.bt-native-icon{width:24px;height:24px;justify-content:center;border-radius:6px;flex:none}
.bt-native-icon svg{width:15px;height:15px}
.bt-native-row{padding:0 4px}
.bt-native-row .bt-native-icon{width:21px}
.bt-native-row .bt-native-pin[aria-pressed=true]{opacity:1;color:var(--bt-accent)}
.bt-native-row:hover,.bt-native-icon:hover,.bt-native-link:hover{background:color-mix(in srgb,currentColor 6%,transparent)}
.bt-native-row[data-active]{background:color-mix(in srgb,currentColor 10%,transparent)}
.bt-native-row .bt-native-icon{opacity:0}
.bt-native-row:is(:hover,:focus-within,[data-active]) .bt-native-icon{opacity:.8}
.bt-native-team .bt-native-open{flex:1;gap:8px;padding:5px 2px;min-height:38px}
.bt-native-text{min-width:0;flex:1;line-height:18px;font-weight:500}
.bt-native-text>*{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bt-native-text small,.bt-native-note{font-size:12px;font-weight:400;color:var(--dsw-alias-label-secondary,var(--bt-ink-2))}
.bt-native-dot{width:8px;height:8px;border-radius:50%;flex:none}
.bt-native-dot[data-state=running]{background:var(--bt-green)}
.bt-native-dot[data-state=unread]{background:var(--bt-accent)}
.bt-native-dot[data-state=waiting]{background:var(--bt-warn)}
.bt-native-settings{color:var(--dsw-alias-label-primary);font-size:14px}
.bt-native-build{margin-inline-start:10px;font-size:12px;font-weight:400;color:var(--dsw-alias-label-secondary,var(--bt-ink-2))}
.bt-native-settings h2{font-size:20px;margin:0 0 20px}
.bt-native-settings h3{font-size:14px;margin:20px 0 10px;font-weight:500}
.bt-native-prefs{border:1px solid var(--dsw-alias-border-l3);border-radius:12px;overflow:hidden}
.bt-native-prefs .bt-set-row,.bt-native-prefs .bt-native-link{width:100%;display:flex;justify-content:space-between;align-items:center;padding:12px 16px;box-sizing:border-box}
.bt-native-prefs details[open]>summary svg{transform:rotate(90deg)}
.bt-native-prefs .bt-native-member{gap:10px;padding-block:8px}
.bt-native-member>span:nth-child(2){flex:1;text-overflow:ellipsis;overflow:hidden;white-space:nowrap}
.bt-native-prefs>*+*{border-top:1px solid var(--dsw-alias-border-l3)}
.bt-native-prefs .bt-set-row{gap:8px;flex-wrap:wrap}
.bt-native-prefs .bt-native-width button{padding-inline:9px}
.bt-tint-settings summary{cursor:pointer;padding:12px 16px}
.bt-tint-settings .bt-tint-row{padding-block:6px;flex-wrap:nowrap}
.bt-tint-label{display:flex;align-items:center;gap:12px;min-width:0;cursor:pointer}
.bt-tint-chip{width:24px;height:24px;border-radius:50%;flex:none;border:1px solid var(--bt-line)}
.bt-tint-chip:focus-within{outline:2px solid var(--bt-accent);outline-offset:2px}
.bt-tint-chip input{width:100%;height:100%;opacity:0;cursor:pointer}
.bt-tint-sample{background:color-mix(in srgb,var(--bt-preview) 23%,var(--bt-main));border-inline-start:3px solid var(--bt-preview);border-radius:6px;padding:5px 10px;overflow-wrap:anywhere}
.bt-tint-row button{white-space:nowrap}
.bt-native-size{display:flex;align-items:center;gap:6px;white-space:nowrap}
.bt-native-size button{color:inherit;background:var(--bt-hover);font:inherit;border:0;padding:4px 8px;border-radius:6px;cursor:pointer}
.bt-native-size button[aria-pressed=true]{color:var(--bt-accent)}
.bt-native-size button:disabled{opacity:.4;cursor:default}
@media (hover:none){.bt-native-row .bt-native-icon{opacity:.8}}
@media (max-height:520px){.bt-native-team{max-height:min(var(--bt-team-limit,65vh),var(--bt-preview-height,var(--bt-team-height,22vh)))}}
`
