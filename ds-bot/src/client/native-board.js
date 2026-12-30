import { createElement as h, useMemo, useState, useSyncExternalStore } from 'react'
import { WorkDesk } from './native-work.js'
import { jobFor } from '../shared/native-roles.js'
import { Jobs } from './job-presets.js'
import { ChiefPanel, useChiefId } from './native-chief.js'
import { MemoryHub, SwipeCard } from './native-memory.js'
import { language, t } from './i18n.js'
import { isMainOf } from './sources.js'
import { memberStates } from './native-threads.js'
import { BotAvatar, RoomAvatar } from './mark.js'
import { modelLine } from './bot-models-page.js'
import { presetName } from './permission-picker.js'
import { nativePages } from './native-settings.js'
import { nextText, useSchedulesState } from './schedules.js'
import { OWNER, RANGES, summarize } from './usage-data.js'
import { OverviewIcon, GearIcon, RefreshIcon, ArrowUpRightIcon, CalendarIcon, SearchIcon,
  PlusIcon, CloseIcon, MemoryIcon, SlidersIcon, ApiIcon, LockIcon, TerminalIcon, ChevronRightIcon } from './icons.js'

const useSource = source => useSyncExternalStore(source.subscribe, source.getSnapshot)
const label = (zh, en) => language().startsWith('zh') ? zh : en
const name = env => env.dashboard?.title || 'DS Bot'
const button = (className, onClick, text, Icon, props) =>
  h('button', { type: 'button', className, onClick, ...props }, Icon && h(Icon), text)

export function teamWeek(view) {
  return summarize(view, RANGES.find(range => range.id === '7d'), row => {
    const kind = view.owners[row[OWNER]]?.kind
    return kind === 'bot' || kind === 'room'
  })
}

const links = [
  ['general', MemoryIcon], ['bot-models', SlidersIcon], ['schedules', CalendarIcon],
  ['local-agents', TerminalIcon], ['api', ApiIcon], ['secrets', LockIcon],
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
      h('span', { className: 'bt-board-identity' }, h('strong', null, item.name), h('small', null, group ? t('Group chat') : jobFor(item, roster.jobPresets)?.name || item.role || 'Bot')),
      h('span', { className: 'bt-board-tag', 'data-tone': state.tone }, state.text)),
    h('button', {
      className: 'bt-board-member-info', type: 'button', title: label('打开详情与配置', 'Open details'),
      onClick: () => actions.openSettings(group ? 'groups' : 'bots', item.id),
    },
    h('div', { className: 'bt-board-rule' }, group ? label('成员', 'Members') : label('模型', 'Model'), h('span', { title: info }, info || '—')),
    h('div', { className: 'bt-board-line' }, label('权限', 'Permissions'),
      h('span', null, presetName(item.permission ?? roster.permissions?.defaultPreset, roster.permissions) || '—')),
    !group && h('div', { className: 'bt-board-line' }, t('Working folder'),
      h('span', null, (typeof item.workDir === 'string' ? item.workDir : '').split(/[\\/]/).filter(Boolean).at(-1) || label('总工作区', 'Main workspace'))),
    h('div', { className: 'bt-board-line' }, t('Scheduled tasks'), h('span', null, tasks?.length ?? '—'))),
    h('div', { className: 'bt-board-rule' },
      button('bt-board-more', () => actions.openSettings(group ? 'groups' : 'bots', item.id), edit, GearIcon),
      button('bt-board-more', () => actions.openSession(item.id), label('进入会话', 'Open chat'), ArrowUpRightIcon)))
}

function Overview({ env, roster, schedule, go }) {
  // Subscribe to state changes only; token streaming should not repaint the board.
  const snapshot = () => memberStates(roster, env.status.getSnapshot(), env.sessions.getSnapshot(), env.work.getSnapshot())
  const subscribe = useMemo(() => listener => {
    const off = [env.work, env.status, env.sessions].map(source => source.subscribe(listener))
    return () => off.forEach(dispose => dispose())
  }, [env])
  const stateKey = useSyncExternalStore(subscribe, snapshot)
  const [query, search] = useState('')
  const [filter, select] = useState('all')
  const states = [
    { tone: 'idle', text: label('空闲', 'Idle') },
    { tone: 'green', text: label('工作中', 'Working') },
    { tone: 'orange', text: label('待处理', 'Pending') },
  ]
  const describe = (item, group, index) => ({ item, group, state: states[Number(stateKey[index])] })
  const bots = roster.bots.map((item, index) => describe(item, false, index))
  const entries = [...bots, ...roster.rooms.map((item, index) => describe(item, true, bots.length + index))]
  const visible = entries.filter(({ item, group }) =>
    (filter === 'all' || group === (filter === 'groups')) && item.name.toLowerCase().includes(query.trim().toLowerCase()))
  const disabled = !roster.ready || roster.readOnly
  const { actions } = env
  const chief = useChiefId(env, roster)
  const counts = states.map(state => bots.filter(item => item.state === state).length)
  return h('div', null,
    !disabled && !chief && h('div', { className: 'bt-board-line bt-board-toolbar' },
      h('strong', null, label('让 Chief 了解你的工作习惯', 'Teach Chief your working preferences')),
      button('bt-board-btn', () => go('chief'), label('设置数字分身', 'Set up Chief'), ArrowUpRightIcon)),
    h('div', { className: 'bt-board-grid' },
      h('section', { className: 'bt-board-box bt-board-overview' },
        h('div', { className: 'bt-board-line' }, h('strong', null, label('Bot 运行状态', 'Bot status')),
          roster.ready ? 'Bot ' + bots.length + '　' + t('Group chats') + ' ' + roster.rooms.length : '…'),
        h('div', { className: 'bt-board-track' }, states.map(({ tone }, i) => h('i', { key: tone, 'data-tone': tone,
          style: { flex: counts[i] } }))),
        h('div', { className: 'bt-board-legend' }, states.map(({ tone, text }, i) =>
          h('span', { key: tone, 'data-tone': tone }, text, h('b', null, counts[i]))))),
      h(Agenda, { schedule, roster, actions })),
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
      h('section', { className: 'bt-board-box' },
        h('div', { className: 'bt-board-line' }, h('strong', null, label('记忆', 'Memory'))),
        h('div', { className: 'bt-mem-scopes' },
          button('bt-board-btn', () => go('memory'), label('管理长期记忆', 'Manage memories'), MemoryIcon),
          button('bt-board-btn', () => go('review'), label('每周回顾', 'Weekly review'), CalendarIcon)))))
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
  const tabs = [['overview', label('看板', 'Overview')], ['chief', label('我的数字分身', 'My Chief')], ['work', label('任务台', 'Work desk')], ['jobs', label('岗位管理', 'Roles')], ['memory', label('记忆', 'Memory')],
    ['knowledge', label('知识库', 'Knowledge')], ['schedule', t('Scheduled tasks')],
    ...(dashboard?.extra ? [['extra', dashboard.label]] : []), ['settings', label('设置', 'Settings')]]
  return h('div', { className: 'bt-board' },
    h('header', { className: 'bt-board-line' },
      h('span', { className: 'bt-board-logo' }, h(OverviewIcon)),
      h('div', { className: 'bt-board-identity' }, h('strong', null, name(env)), h('small', null, label('团队与记忆', 'Team and memory'))),
      button('bt-board-btn', refresh, label('刷新', 'Refresh'), RefreshIcon, { disabled: busy }),
      button('bt-board-btn', env.closeBoard, null, CloseIcon, { 'aria-label': label('返回会话', 'Back to chat') })),
    h('nav', null, tabs.map(([key, text]) => button('', () => go(key), text, null, { key, 'data-tab': key, 'aria-current': (tab === 'review' ? 'memory' : tab) === key ? 'page' : undefined }))),
    h('div', { className: 'bt-board-body', key: tab },
      tab === 'work' && h(WorkDesk, { env, roster, go, key: revision }),
      tab === 'knowledge' && h(ChiefPanel, { env, roster, library: true, key: revision }),
      tab === 'chief' && h(ChiefPanel, { env, roster, SwipeCard, key: revision }),
      tab === 'jobs' && h(Jobs, { roster, actions }),
      tab === 'overview' && h(Overview, { env, roster, schedule, go }),
      (tab === 'memory' || tab === 'review') && h(MemoryHub, { env, roster, revision, initial: tab === 'review' ? 'review' : 'long' }),
      tab === 'schedule' && h(Agenda, { schedule, roster, actions, full: true }),
      tab === 'extra' && h(dashboard.extra),
      tab === 'settings' && h('div', { className: 'bt-board-grid' },
        h('section', { className: 'bt-board-box' }, h('strong', null, t('DS Bot settings')), h(Tools, { actions, full: true })),
        h('section', { className: 'bt-board-box bt-native-settings' }, h(Preferences, { env })))))
}
