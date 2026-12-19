import { createElement as h, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { language, t } from './i18n.js'
import { isMainOf } from './sources.js'
import { currentPart } from './text.js'
import { BotAvatar, RoomAvatar } from './mark.js'
import { modelLine } from './bot-models-page.js'
import { presetName } from './permission-picker.js'
import { nativePages } from './native-settings.js'
import { nextText, useSchedulesState } from './schedules.js'
import { OWNER, RANGES, compact, summarize } from './usage-data.js'
import { OverviewIcon, GearIcon, RefreshIcon, ArrowUpRightIcon, CalendarIcon, SearchIcon,
  PlusIcon, CloseIcon, MemoryIcon, SlidersIcon, ConnectorIcon, ImIcon, ApiIcon, LockIcon, TerminalIcon, ChevronRightIcon } from './icons.js'

const useSource = source => useSyncExternalStore(source.subscribe, source.getSnapshot)
const label = (zh, en) => language().startsWith('zh') ? zh : en
const name = env => env.dashboard?.title || 'DS Bot'
const button = (className, onClick, text, Icon, props) =>
  h('button', { type: 'button', className, onClick, ...props }, Icon && h(Icon), text)

export function BoardLink({ env, close }) {
  return button('bt-board-launch', () => { close?.(); env.openBoard() },
    name(env) + label(' 看板', ' dashboard'), OverviewIcon)
}

export function teamWeek(view) {
  return summarize(view, RANGES.find(range => range.id === '7d'), row => {
    const kind = view.owners[row[OWNER]]?.kind
    return kind === 'bot' || kind === 'room'
  })
}

// The host may still be indexing on first open. Never scan on sidebar renders.
function Week({ actions, expanded, open }) {
  const [view, setView] = useState()
  useEffect(() => {
    let stopped = false
    let timer
    let retries = 3
    async function read() {
      try {
        const data = await actions.usage()
        if (stopped) return
        setView(data ?? null)
        if (data?.scanning && retries-- > 0) timer = setTimeout(read, 2500)
      } catch { if (!stopped) setView(null) }
    }
    read()
    return () => { stopped = true; clearTimeout(timer) }
  }, [actions])
  const week = useMemo(() => view && teamWeek(view), [view])
  const max = Math.max(1, ...week?.buckets.map(day => day.sum.total) ?? [])
  return h('section', { className: 'bt-board-box bt-board-week' },
    h('div', { className: 'bt-board-line' },
      h('strong', null, label('近 7 天用量', 'Last 7 days')),
      expanded ? 'Bot · ' + t('Group chats') : button('bt-board-more', open, label('明细', 'Details'), ArrowUpRightIcon)),
    week ? h('div', { className: 'bt-board-line' },
      h('div', null, h('b', null, compact(week.total.total)), ' Token',
        h('small', null, view.scanning ? label('统计中…', 'Indexing…') : label('今日 ', 'Today ') + compact(week.buckets.at(-1).sum.total))),
      h('div', { className: 'bt-board-bars' }, week.buckets.map(({ key, sum }) =>
        h('div', { key, title: key + ' · ' + sum.total + ' Token' },
          h('i', { style: { height: Math.max(2, 46 * sum.total / max) } }), key.slice(8))))) :
      h('p', null, view === null ? label('用量暂不可用', 'Usage unavailable') : '…'),
    expanded && week && (week.owners.size ? [...week.owners].sort((a, b) => b[1].total - a[1].total).map(([i, sum]) =>
      h('div', { key: i, className: 'bt-board-rule' }, view.owners[i].name || t('Group chat'), h('strong', null, compact(sum.total) + ' Token')))
      : h('p', null, label('暂无用量记录', 'No usage recorded'))))
}

const links = [
  ['general', MemoryIcon], ['bot-models', SlidersIcon], ['schedules', CalendarIcon],
  ['connectors', ConnectorIcon], ['im', ImIcon], ['local-agents', TerminalIcon], ['api', ApiIcon], ['secrets', LockIcon],
]

function Tools({ actions, full }) {
  return h('div', { className: 'bt-board-tools' }, links.slice(0, full ? links.length : 4).map(([id, Icon]) =>
    h('button', { key: id, type: 'button', onClick: () => actions.openSettings(id), 'data-page': id },
      h(Icon), h('span', null, t(nativePages.get(id))), h(ChevronRightIcon))))
}

function Agenda({ schedule, actions, roster, full }) {
  const { view, error, retry } = schedule
  const list = (view?.tasks ?? []).filter(task => full || task.status === 'active')
    .sort((a, b) => Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt))
  return h('section', { className: 'bt-board-box' },
    h('div', { className: 'bt-board-line' },
      h('strong', null, full ? t('Scheduled tasks') : label('即将执行', 'Up next')),
      button('bt-board-more', () => actions.openSettings('schedules'), label('管理日程', 'Manage'), ArrowUpRightIcon)),
    error ? button('bt-board-more', retry, label('加载失败，点击重试', 'Loading failed. Retry'), RefreshIcon)
      : !view ? h('p', null, '…') : !list.length ? h('p', null, h(CalendarIcon), label('暂无定时任务', 'No scheduled tasks'))
        : list.slice(0, full ? undefined : 3).map(task => h('div', { className: 'bt-board-rule', key: task.id },
          h('span', null, task.title, h('small', null, roster.roomsById[task.roomId]?.name || roster.byId[task.botId]?.name)),
          h('span', null, nextText(task)))))
}

function Member({ entry, env, roster, schedule }) {
  const { item, group, state } = entry
  const { actions } = env
  const tasks = schedule.view?.tasks.filter(task => task.status === 'active' && (group ? task.roomId : task.botId) === item.id)
  const info = group ? item.members.map(id => roster.byId[id]?.name).filter(Boolean).join(' · ') : modelLine(item, roster)
  const edit = group ? t('Group settings') : t('Edit Bot')
  return h('article', { className: 'bt-board-box bt-board-person' },
    h('div', { className: 'bt-board-line' },
      group ? h(RoomAvatar, { room: item, roster, size: 36 })
        : h(BotAvatar, { bot: item, main: isMainOf(roster, item.id), live: false, size: 36 }),
      h('span', { className: 'bt-board-identity' }, h('strong', null, item.name), h('small', null, group ? t('Group chat') : item.role || 'Bot')),
      h('span', { className: 'bt-board-tag', 'data-tone': state.tone }, state.text)),
    h('button', {
      className: 'bt-board-member-info', type: 'button', title: label('打开详情与配置', 'Open details'),
      onClick: () => { actions.openSession(item.id); actions.showDetails(currentPart(item)) },
    },
    h('div', { className: 'bt-board-rule' }, group ? label('成员', 'Members') : label('模型', 'Model'), h('span', { title: info }, info || '—')),
    h('div', { className: 'bt-board-line' }, label('权限', 'Permissions'),
      h('span', null, presetName(item.permission ?? roster.permissions?.defaultPreset, roster.permissions) || '—')),
    !group && h('div', { className: 'bt-board-line' }, t('Working folder'),
      h('span', null, (typeof item.workDir === 'string' ? item.workDir : '').split(/[\\/]/).filter(Boolean).at(-1) || label('总工作区', 'Main workspace'))),
    h('div', { className: 'bt-board-line' }, t('Scheduled tasks'), h('span', null, tasks?.length ?? '—'))),
    h('div', { className: 'bt-board-rule' },
      button('bt-board-more', () => env.editChat(actions, item), edit, GearIcon),
      button('bt-board-more', () => actions.openSession(item.id), label('进入会话', 'Open chat'), ArrowUpRightIcon)))
}

function Overview({ env, roster, schedule, go, revision }) {
  const status = useSource(env.status)
  const [query, search] = useState('')
  const [filter, select] = useState('all')
  const states = [
    { tone: 'green', text: label('空闲', 'Idle') },
    { tone: 'blue', text: t('Working') },
    { tone: 'orange', text: label('待处理', 'Pending') },
  ]
  const describe = (item, group) => {
    const s = status.get(currentPart(item))
    const state = states[item.blocked || s?.pendingInteraction !== undefined ? 2 : s?.running ? 1 : 0]
    return { item, group, state }
  }
  const bots = roster.bots.map(item => describe(item, false))
  const entries = [...bots, ...roster.rooms.map(item => describe(item, true))]
  const visible = entries.filter(({ item, group }) =>
    (filter === 'all' || group === (filter === 'groups')) && item.name.toLowerCase().includes(query.trim().toLowerCase()))
  const disabled = !roster.ready || roster.readOnly
  const { actions } = env
  const counts = states.map(state => bots.filter(item => item.state === state).length)
  return h('div', null,
    h('div', { className: 'bt-board-grid' },
      h('section', { className: 'bt-board-box bt-board-overview' },
        h('div', { className: 'bt-board-line' }, h('strong', null, label('Bot 运行状态', 'Bot status')),
          roster.ready ? 'Bot ' + bots.length + '　' + t('Group chats') + ' ' + roster.rooms.length : '…'),
        h('div', { className: 'bt-board-track' }, states.map(({ tone }, i) => h('i', { key: tone, 'data-tone': tone,
          style: { flex: counts[i] } }))),
        h('div', { className: 'bt-board-legend' }, states.map(({ tone, text }, i) =>
          h('span', { key: tone, 'data-tone': tone }, text, h('b', null, counts[i]))))),
      h(Week, { actions, key: revision, open: () => go('usage') })),
    h('div', { className: 'bt-board-line bt-board-toolbar' },
      h('strong', null, label('成员看板', 'Team board')),
      h('div', { className: 'bt-board-filter' }, [['all', label('全部', 'All')], ['bots', 'Bots'], ['groups', t('Group chats')]].map(([id, text]) =>
        button('', () => select(id), text, null, { key: id, 'aria-pressed': filter === id }))),
      h('label', null, h(SearchIcon), h('input', { type: 'search', placeholder: label('搜索名称', 'Search by name'), value: query, onChange: e => search(e.target.value) }))),
    h('div', { className: 'bt-board-members' },
      visible.map(entry => h(Member, { key: entry.item.id, entry, env, roster, schedule })),
      !visible.length && query.trim() ? h('p', null, label('没有匹配的结果', 'No matches')) : null,
      !disabled && h('div', { className: 'bt-board-add' },
        filter !== 'groups' && button('', () => actions.openNewChat('create'), t('New Bot'), PlusIcon),
        filter !== 'bots' && button('', () => actions.openNewChat('group'), t('Create group chat'), PlusIcon))),
    h('div', { className: 'bt-board-grid' },
      h('section', { className: 'bt-board-box' },
        h('div', { className: 'bt-board-line' }, h('strong', null, label('常用设置', 'Quick settings')),
          button('bt-board-more', () => go('settings'), label('全部设置', 'All settings'), ArrowUpRightIcon)),
        h(Tools, { actions })),
      h(Agenda, { schedule, roster, actions })))
}

export function Dashboard({ env }) {
  const [tab, go] = useState('overview')
  const [revision, update] = useState(0)
  const [busy, setBusy] = useState(false)
  const roster = useSource(env.roster)
  const { actions, dashboard, Preferences } = env
  const schedule = useSchedulesState(actions)
  const refresh = async () => {
    setBusy(true)
    try { await env.pull(); schedule.retry(); update(n => n + 1) }
    catch (error) { actions.reportError(error, 'dashboard') }
    finally { setBusy(false) }
  }
  const tabs = [['overview', label('仪表盘', 'Overview')], ['schedule', t('Scheduled tasks')], ['usage', label('用量', 'Usage')],
    ...(dashboard?.extra ? [['extra', dashboard.label]] : []), ['settings', label('设置', 'Settings')]]
  return h('div', { className: 'bt-board' },
    h('header', { className: 'bt-board-line' },
      h('span', { className: 'bt-board-logo' }, h(OverviewIcon)),
      h('div', { className: 'bt-board-identity' }, h('strong', null, name(env)), h('small', null, label('团队看板 · 任务调度 · 用量分析', 'Team · Schedules · Usage'))),
      button('bt-board-btn', refresh, label('刷新', 'Refresh'), RefreshIcon, { disabled: busy }),
      button('bt-board-btn', env.closeBoard, null, CloseIcon, { 'aria-label': label('返回会话', 'Back to chat') })),
    h('nav', null, tabs.map(([key, text]) => button('', () => go(key), text, null, { key, 'data-tab': key, 'aria-current': tab === key ? 'page' : undefined }))),
    h('div', { className: 'bt-board-body', key: tab },
      tab === 'overview' && h(Overview, { env, roster, schedule, go, revision }),
      tab === 'usage' && h(Week, { key: revision, actions, expanded: true }),
      tab === 'schedule' && h(Agenda, { schedule, roster, actions, full: true }),
      tab === 'extra' && h(dashboard.extra),
      tab === 'settings' && h('div', { className: 'bt-board-grid' },
        h('section', { className: 'bt-board-box' }, h('strong', null, t('DS Bot settings')), h(Tools, { actions, full: true })),
        h('section', { className: 'bt-board-box bt-native-settings' }, h(Preferences, { env })))))
}
